import 'server-only';

import { z } from 'zod';
import { cancelResponseBody } from '@/lib/http/timeouts';
import {
  FRIEND_GIFTCARD_CONVERSION_ILS,
  FRIEND_GIFTCARD_CONVERSION_POINTS,
} from '@/lib/loyalty/loyalty-rules';
import { adjustWixLoyaltyPoints, formatTaggedLoyaltyDescription, getWixLoyaltyAccountByContactId, WixLoyaltyUpstreamError, type WixLoyaltyTransaction } from './loyalty';
import { WixLoyaltyInsufficientBalanceError } from './loyalty-coupon-convert';
import { sha256Hex12 } from './loyalty-referral-wix';
import { fetchManagedWixApi } from './managed-app-auth';

const WIX_GIFT_CARDS_BASE_URL = 'https://www.wixapis.com/gift-cards/v1/gift-cards';
const MAX_PERSONALIZED_MESSAGE_LENGTH = 500;
const DEFAULT_GIFT_CARD_MESSAGE = 'SimDream Boeing 737 MAX Flight Gift Card';

export class WixGiftCardCooldownError extends Error {
  readonly code = 'cooldown' as const;
  readonly status = 409;
  constructor(readonly nextEligibleAt: string, message = 'A friend gift card conversion is already within the 30-day cooldown window.') { super(message); this.name = 'WixGiftCardCooldownError'; }
}
export class WixGiftCardDuplicateError extends Error {
  readonly code = 'duplicate-request' as const;
  readonly status = 409;
  constructor(message = 'This friend gift card conversion request has already been processed.') { super(message); this.name = 'WixGiftCardDuplicateError'; }
}
export class WixGiftCardConversionError extends Error {
  constructor(message: string, readonly status?: number) { super(message); this.name = 'WixGiftCardConversionError'; }
}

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

const amountSchema = z.object({ amount: z.union([z.string(), z.number()]).optional() }).loose();
const partySchema = z.object({ email: z.string().optional(), name: z.string().optional() }).loose();
const giftCardItemSchema = z.object({
  id: z.string().optional(), _id: z.string().optional(), code: z.string().optional(), codeSuffix: z.string().optional(),
  currency: z.string().optional(),
  initialValue: amountSchema.optional(), balance: amountSchema.optional(),
  createdDate: z.string().optional(), _createdDate: z.string().optional(),
  expirationDate: z.string().nullable().optional(), disabledDate: z.string().nullable().optional(),
  notificationInfo: z.object({ recipient: partySchema.optional(), sender: partySchema.optional() }).loose().optional(),
}).loose();
const createGiftCardResponseSchema = z.object({ giftCard: giftCardItemSchema.optional(), id: z.string().optional(), code: z.string().optional() }).loose();
const listGiftCardsResponseSchema = z.object({ giftCards: z.array(giftCardItemSchema).default([]) }).loose();

async function giftCardIdempotencyTag(reqKey: string): Promise<string> {
  return `[gc-conv:${await sha256Hex12(reqKey)}]`;
}

function parseAmountIls(raw: string | number | undefined): number {
  const n = typeof raw === 'number' ? raw : typeof raw === 'string' && raw.trim() ? Number(raw) : NaN;
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : 0;
}

const onGiftCardConversionError = (status: number, message: string) => new WixGiftCardConversionError(message, status);

function callManagedGiftCardsApi(
  method: 'GET' | 'POST',
  url: string,
  body: unknown | undefined,
  readOnly: boolean
): Promise<Response> {
  return fetchManagedWixApi(url, { method, body, readOnly, onError: onGiftCardConversionError });
}

/** Returns ISO timestamp when member is next eligible for a ₪200 Friend Gift Card, or `null` (unlimited conversions). */
export function computeNextGiftCardEligibleAt(_transactions?: readonly WixLoyaltyTransaction[], _nowMs?: number): string | null {
  return null;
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
  if (input.idempotencyKey?.trim() && account.transactions.some((tx) => tx.description.includes(gcTag))) {
    throw new WixGiftCardDuplicateError();
  }
  if (account.balanceIls < FRIEND_GIFTCARD_CONVERSION_POINTS) {
    throw new WixLoyaltyInsufficientBalanceError('Insufficient Flight Points for a ₪200 Friend Gift Card.');
  }

  const adjusted = await adjustWixLoyaltyPoints({
    accountId: account.accountId,
    amount: -FRIEND_GIFTCARD_CONVERSION_POINTS,
    description: formatTaggedLoyaltyDescription(`Friend Gift Card ₪${FRIEND_GIFTCARD_CONVERSION_ILS}`, gcTag),
    idempotencyKey: `convert-gc:${input.memberId}:${reqKey}`,
    revision: account.revision,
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
  try {
    const response = await callManagedGiftCardsApi('POST', WIX_GIFT_CARDS_BASE_URL, {
      giftCard: {
        initialValue: { amount: String(FRIEND_GIFTCARD_CONVERSION_ILS) },
        currency: 'ILS',
        source: 'MANUAL',
        notificationInfo: {
          ...(deliveryEmail ? { recipient: { email: deliveryEmail, ...(deliveryName ? { name: deliveryName } : {}) } } : {}),
          ...(senderEmail ? { sender: { email: senderEmail, ...(senderName ? { name: senderName } : {}) } } : {}),
          personalizedMessage,
        },
      },
      idempotencyKey: `crew-gc:${input.memberId}:${reqKey}`,
    }, false);
    if (!response.ok) {
      definiteHttpRejection = response.status >= 400;
      await cancelResponseBody(response);
      throw new WixGiftCardConversionError(`Wix Gift Card creation returned HTTP ${response.status}.`, response.status);
    }
    const parsed = createGiftCardResponseSchema.parse(await response.json());
    giftCardId = (parsed.giftCard?.id ?? parsed.giftCard?._id ?? parsed.id ?? '').trim();
    code = (parsed.giftCard?.code ?? parsed.code ?? '').trim();
    codeSuffix = (parsed.giftCard?.codeSuffix ?? '').trim() || code.slice(-4);
    if (!giftCardId || !code) throw new WixGiftCardConversionError('Wix Gift Card creation response missing id or code.', 502);
  } catch (error) {
    let disabled = false;
    if (giftCardId) {
      try {
        const disableRes = await callManagedGiftCardsApi(
          'POST',
          `${WIX_GIFT_CARDS_BASE_URL}/${encodeURIComponent(giftCardId)}/disable`,
          {},
          false
        );
        disabled = disableRes.ok;
        await cancelResponseBody(disableRes);
      } catch (disableError) {
        console.error('Crew Club friend gift card disable failed', disableError instanceof Error ? disableError.name : 'unknown');
      }
      if (!disabled) {
        console.error('Crew Club friend gift card disable unsuccessful; skipping points rollback');
        throw new WixGiftCardConversionError('Wix Gift Card could not be finalized or disabled.', 502);
      }
    }
    if (!disabled && !definiteHttpRejection) {
      console.error(
        'Crew Club friend gift card creation outcome ambiguous (network/parse failure without giftCardId); skipping automatic points refund',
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

  let emailSent = false;
  if (deliveryEmail) {
    try {
      const emailRes = await callManagedGiftCardsApi('POST', `${WIX_GIFT_CARDS_BASE_URL}/${encodeURIComponent(giftCardId)}/send-email`, { recipientEmail: deliveryEmail }, false);
      emailSent = emailRes.ok;
      await cancelResponseBody(emailRes);
    } catch {
      emailSent = false;
    }
  }
  const codeObfuscated = code.includes('*');
  return {
    giftCardId,
    code,
    codeSuffix: codeSuffix || code.slice(-4),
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
  const response = await callManagedGiftCardsApi('GET', `${WIX_GIFT_CARDS_BASE_URL}?email=${encodeURIComponent(trimmed)}`, undefined, true);
  if (!response.ok) {
    await cancelResponseBody(response);
    throw new WixGiftCardConversionError(`Wix Gift Cards list returned HTTP ${response.status}.`, response.status);
  }
  const parsed = listGiftCardsResponseSchema.parse(await response.json());
  return parsed.giftCards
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
        initialValueIls: parseAmountIls(card.initialValue?.amount),
        balanceIls: parseAmountIls(card.balance?.amount),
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
