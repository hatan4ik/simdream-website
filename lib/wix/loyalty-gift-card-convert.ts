import 'server-only';

import {
  FRIEND_GIFTCARD_CONVERSION_ILS,
  FRIEND_GIFTCARD_CONVERSION_POINTS,
} from '@/lib/loyalty/loyalty-rules';
import {
  createWixGiftCardV1,
  disableWixGiftCardV1,
  listWixGiftCardsByEmail,
  sendWixGiftCardEmail,
} from './gift-cards-v1';
import { adjustWixLoyaltyPoints, formatTaggedLoyaltyDescription, getWixLoyaltyAccountByContactId, WixLoyaltyUpstreamError } from './loyalty';
import { WixLoyaltyInsufficientBalanceError } from './loyalty-coupon-convert';
import { ensureWixLoyaltyAccountRevision } from './loyalty-hold-reconcile';
import { sha256Hex12 } from './loyalty-referral-wix';
import { WixUpstreamError } from './managed-app-auth';
import { maskGiftCardCode, upsertPromoLedgerEntry } from './promo-traceability-ledger';
import { parseNonNegativeIls } from './schemas';

const MAX_PERSONALIZED_MESSAGE_LENGTH = 500;
const DEFAULT_GIFT_CARD_MESSAGE = 'SimDream Boeing 737 MAX Flight Gift Card';

export class WixGiftCardDuplicateError extends Error {
  readonly code = 'duplicate-request' as const;
  readonly status = 409;
  constructor(message = 'This friend gift card conversion request has already been processed.') {
    super(message);
    this.name = 'WixGiftCardDuplicateError';
  }
}

export class WixGiftCardConversionError extends WixUpstreamError {}

export interface ConvertLoyaltyGiftCardResult {
  giftCardId: string;
  code: string;
  codeSuffix: string;
  codeObfuscated?: boolean;
  amountIls: typeof FRIEND_GIFTCARD_CONVERSION_ILS;
  pointsSpent: typeof FRIEND_GIFTCARD_CONVERSION_POINTS;
  emailSent: boolean;
  remainingBalanceIls: number;
  nextEligibleAt: string | null;
}

export interface MemberGiftCardRecord {
  id: string;
  codeSuffix: string;
  initialValueIls: number;
  balanceIls: number;
  recipientEmail?: string;
  recipientName?: string;
  senderEmail?: string;
  senderName?: string;
  createdAt: string;
  disabled: boolean;
}

const onGiftCardConversionError = (status: number, message: string) => new WixGiftCardConversionError(message, status);

async function giftCardIdempotencyTag(reqKey: string): Promise<string> {
  return `[gc-conv:${await sha256Hex12(reqKey)}]`;
}

/** Atomically converts 2,200 Flight Points into a never-expiring ₪200 Wix Friend Gift Card (unlimited conversions). */
export async function convertWixLoyaltyCreditsToGiftCard(input: {
  memberId: string;
  contactId: string;
  senderEmail?: string;
  senderName?: string;
  friendName?: string;
  friendEmail?: string;
  personalMessage?: string;
  idempotencyKey?: string;
  nowMs?: number;
}): Promise<ConvertLoyaltyGiftCardResult> {
  const account = await getWixLoyaltyAccountByContactId(input.contactId, { strict: true, maxPages: 4 });
  if (!account) throw new WixLoyaltyInsufficientBalanceError('Insufficient Flight Points for a ₪200 Friend Gift Card.');

  const reqKey = input.idempotencyKey?.trim() || crypto.randomUUID();
  const gcTag = await giftCardIdempotencyTag(reqKey);
  if (input.idempotencyKey?.trim()) {
    const netTagDelta = account.transactions.reduce(
      (sum, tx) => (tx.description.includes(gcTag) ? sum + tx.amountIls : sum),
      0
    );
    if (netTagDelta < 0) throw new WixGiftCardDuplicateError();
  }
  if (account.balanceIls < FRIEND_GIFTCARD_CONVERSION_POINTS) {
    throw new WixLoyaltyInsufficientBalanceError('Insufficient Flight Points for a ₪200 Friend Gift Card.');
  }

  const revision = await ensureWixLoyaltyAccountRevision(account.accountId, account.revision);
  const adjusted = await adjustWixLoyaltyPoints({
    accountId: account.accountId,
    amount: -FRIEND_GIFTCARD_CONVERSION_POINTS,
    description: formatTaggedLoyaltyDescription(`Friend Gift Card ₪${FRIEND_GIFTCARD_CONVERSION_ILS}`, gcTag),
    idempotencyKey: `convert-gc:${input.memberId}:${reqKey}`,
    revision,
    requireRevision: true,
  });

  const friendEmail = input.friendEmail?.trim();
  const friendName = input.friendName?.trim();
  const senderEmail = input.senderEmail?.trim();
  const senderName = input.senderName?.trim();
  const deliveryEmail = friendEmail || senderEmail;
  const deliveryName = friendEmail ? friendName : senderName;
  const baseMessage = input.personalMessage?.trim() || DEFAULT_GIFT_CARD_MESSAGE;
  const personalizedMessage = baseMessage.slice(0, MAX_PERSONALIZED_MESSAGE_LENGTH).trimEnd();

  let giftCardId = '';
  let code = '';
  let codeSuffix = '';
  let definiteHttpRejection = false;
  let requestDispatched = false;
  try {
    const created = await createWixGiftCardV1({
      amountIls: FRIEND_GIFTCARD_CONVERSION_ILS,
      idempotencyKey: `crew-gc:${input.memberId}:${reqKey}`,
      notificationInfo: {
        ...(deliveryEmail ? { recipient: { email: deliveryEmail, ...(deliveryName ? { name: deliveryName } : {}) } } : {}),
        ...(senderEmail ? { sender: { email: senderEmail, ...(senderName ? { name: senderName } : {}) } } : {}),
        personalizedMessage,
      },
      onError: onGiftCardConversionError,
      onDispatchStateChange: (dispatched) => { requestDispatched = dispatched; },
      onHttpStatus: (status) => { definiteHttpRejection = status >= 400 && status < 500 && status !== 408; },
      onGiftCardId: (id) => { giftCardId = id; },
    });
    giftCardId = created.giftCardId;
    code = created.code;
    codeSuffix = created.codeSuffix;
  } catch (error) {
    let disabled = false;
    if (giftCardId) {
      disabled = await disableWixGiftCardV1(giftCardId, onGiftCardConversionError);
      if (!disabled) {
        console.error('Crew Club friend gift card disable unsuccessful; skipping points rollback');
        throw new WixGiftCardConversionError('Wix Gift Card could not be finalized or disabled.', 502);
      }
    }
    if (!disabled && !definiteHttpRejection && requestDispatched) {
      console.error(
        'Crew Club friend gift card creation outcome ambiguous (network/gateway/parse failure without giftCardId); skipping automatic points refund',
        { gcTag, errorName: error instanceof Error ? error.name : 'unknown' }
      );
      if (error instanceof WixGiftCardConversionError) throw error;
      throw new WixGiftCardConversionError('Failed to confirm Friend Gift Card creation.', 503);
    }
    const rollbackInput = {
      accountId: account.accountId,
      amount: FRIEND_GIFTCARD_CONVERSION_POINTS,
      description: formatTaggedLoyaltyDescription(`Friend Gift Card ₪${FRIEND_GIFTCARD_CONVERSION_ILS} rollback`, gcTag),
      idempotencyKey: `convert-gc-rollback:${input.memberId}:${reqKey}`,
    };
    try {
      await adjustWixLoyaltyPoints(rollbackInput);
    } catch (rollbackError) {
      if (rollbackError instanceof WixLoyaltyUpstreamError && rollbackError.status === 409) {
        try {
          await adjustWixLoyaltyPoints(rollbackInput);
        } catch (retryError) {
          console.error('Crew Club friend gift card rollback retry failed', retryError instanceof Error ? retryError.name : 'unknown');
        }
      } else {
        console.error('Crew Club friend gift card rollback failed', rollbackError instanceof Error ? rollbackError.name : 'unknown');
      }
    }
    if (error instanceof WixGiftCardConversionError) throw error;
    throw new WixGiftCardConversionError('Failed to mint Friend Gift Card.', 503);
  }

  const emailSent = deliveryEmail ? await sendWixGiftCardEmail(giftCardId, deliveryEmail) : false;
  const codeObfuscated = code.includes('*');
  const resolvedSuffix = codeSuffix || code.slice(-4);
  const maskedCode = maskGiftCardCode(code, resolvedSuffix);
  await upsertPromoLedgerEntry({
    code: maskedCode,
    instrumentKind: 'GIFT_CARD',
    status: 'ISSUED',
    customerContactId: input.contactId,
    ...(deliveryEmail ? { customerEmail: deliveryEmail } : {}),
    ...(deliveryName ? { customerName: deliveryName } : {}),
    giftCardCode: maskedCode,
    discountIls: FRIEND_GIFTCARD_CONVERSION_ILS,
    claimedAt: new Date(input.nowMs ?? Date.now()).toISOString(),
    notes: `giftCardId:${giftCardId}; pointsSpent:${FRIEND_GIFTCARD_CONVERSION_POINTS}${senderEmail && friendEmail ? `; sender:${senderEmail}` : ''}`,
  });
  return {
    giftCardId,
    code,
    codeSuffix: resolvedSuffix,
    ...(codeObfuscated ? { codeObfuscated: true } : {}),
    amountIls: FRIEND_GIFTCARD_CONVERSION_ILS,
    pointsSpent: FRIEND_GIFTCARD_CONVERSION_POINTS,
    emailSent,
    remainingBalanceIls: adjusted.newBalanceIls,
    nextEligibleAt: null,
  };
}

/** Lists ILS Wix Gift Cards associated with a member's email address (active first, then newest first). */
export async function listMemberLoyaltyGiftCards(memberEmail: string, nowMs: number = Date.now()): Promise<MemberGiftCardRecord[]> {
  const trimmed = memberEmail.trim();
  if (!trimmed) return [];
  const normalizedEmail = trimmed.toLowerCase();
  const giftCards = await listWixGiftCardsByEmail(trimmed, onGiftCardConversionError);
  return giftCards
    .reduce<MemberGiftCardRecord[]>((acc, card) => {
      const id = (card.id ?? card._id ?? '').trim();
      if (!id) return acc;
      const currency = card.currency?.trim().toUpperCase();
      if (currency && currency !== 'ILS') return acc;
      const recipientEmail = card.notificationInfo?.recipient?.email?.trim();
      const recipientName = card.notificationInfo?.recipient?.name?.trim();
      const senderEmail = card.notificationInfo?.sender?.email?.trim();
      const senderName = card.notificationInfo?.sender?.name?.trim();
      if (senderEmail?.toLowerCase() !== normalizedEmail && recipientEmail?.toLowerCase() !== normalizedEmail) {
        return acc;
      }
      const expirationMs = card.expirationDate ? Date.parse(card.expirationDate) : NaN;
      const expired = Number.isFinite(expirationMs) && expirationMs <= nowMs;
      acc.push({
        id,
        codeSuffix: card.codeSuffix?.trim() || (card.code ? card.code.trim().slice(-4) : ''),
        initialValueIls: parseNonNegativeIls(card.initialValue?.amount) ?? 0,
        balanceIls: parseNonNegativeIls(card.balance?.amount) ?? 0,
        ...(recipientEmail ? { recipientEmail } : {}),
        ...(recipientName ? { recipientName } : {}),
        ...(senderEmail ? { senderEmail } : {}),
        ...(senderName ? { senderName } : {}),
        createdAt: card.createdDate ?? card._createdDate ?? '',
        disabled: Boolean(card.disabledDate) || expired,
      });
      return acc;
    }, [])
    .sort((a, b) => {
      const aActive = !a.disabled && a.balanceIls > 0 ? 1 : 0;
      const bActive = !b.disabled && b.balanceIls > 0 ? 1 : 0;
      if (aActive !== bActive) return bActive - aActive;
      return (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0);
    });
}
