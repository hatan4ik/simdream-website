import 'server-only';

import { GIFT_CARD_DESIGNS, giftCardDesignForAmount, type GiftCardDesignId } from '@/lib/catalog/gift-card-designs';
import { isSendgridConfiguredNow } from '@/lib/sendgrid-transport';
import { isBasicEmailAddress, normalizeMemberEmail } from '@/lib/utils';
import { WIX_GIFT_CARD_PRODUCT_ID, WIX_GIFT_CARDS_APP_ID } from './catalog';
import { sendDigitalGiftCardEmails } from './gift-card-email';
import { createWixGiftCardV1, disableWixGiftCardV1, findWixOrderGiftCards, sendWixGiftCardEmail } from './gift-cards-v1';
import { parseLedgerNoteTag } from './gift-certificate-codec';
import type { WixOrderWebhookEvent, WixOrderWebhookLineItem } from './loyalty-webhooks';
import { getManagedWixAppCredentials, WixUpstreamError } from './managed-app-auth';
import { insertPromoLedgerEntry, maskGiftCardCode, queryPromoLedgerItemsPaginated, upsertPromoLedgerEntry } from './promo-traceability-ledger';

const GIFT_CARD_LEDGER_QUERY_LIMIT = 100;
const MAX_GIFT_CARD_QUANTITY_PER_LINE = 100;
const EMAIL_CLAIM_RETRY_COOLDOWN_MS = 60_000;
const GIFT_CARD_VALIDITY_MONTHS = 60;
const PAGE_LANGUAGE_RE = /\bpage language (he|en|ru|fr|ar|es|de)\b/i;

function parseSafeEmail(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const normalized = normalizeMemberEmail(raw);
  return isBasicEmailAddress(normalized) ? normalized : undefined;
}

function cleanText(raw: unknown, maxLength: number): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  return trimmed ? trimmed.slice(0, maxLength) : undefined;
}

function resolveDesignId(variantId: string | undefined, amountIls: number): GiftCardDesignId | undefined {
  if (variantId) {
    const byVariant = GIFT_CARD_DESIGNS.find((design) => design.wixVariantId === variantId);
    if (byVariant) return byVariant.id;
  }
  return giftCardDesignForAmount(amountIls)?.id;
}

function resolveAmountIls(item: WixOrderWebhookLineItem): number | null {
  const unitPrice = item.priceIls && item.quantity > 0 ? item.priceIls / item.quantity : undefined;
  if (unitPrice !== undefined && Number.isFinite(unitPrice) && unitPrice > 0) {
    return Math.round(unitPrice * 100) / 100;
  }
  const opts = item.catalogOptions;
  const custom = Number(opts?.customAmount);
  if (Number.isFinite(custom) && custom > 0) return Math.round(custom * 100) / 100;
  const variantId = typeof opts?.variantId === 'string' ? opts.variantId : undefined;
  const design = variantId ? GIFT_CARD_DESIGNS.find((d) => d.wixVariantId === variantId) : undefined;
  return design ? design.amountIls : null;
}

function extractPageLanguage(buyerNote: string | undefined): string | undefined {
  if (!buyerNote) return undefined;
  const match = buyerNote.match(PAGE_LANGUAGE_RE);
  return match?.[1]?.toLowerCase();
}

function computeExpiryIso(now: Date): string {
  const expiry = new Date(now);
  expiry.setUTCMonth(expiry.getUTCMonth() + GIFT_CARD_VALIDITY_MONTHS);
  return expiry.toISOString();
}

function shouldRetryEmail(existingNotes: string, nowMs: number, sentTag = 'emailSent', failedTag = 'emailFailedAt'): boolean {
  if (parseLedgerNoteTag(existingNotes, sentTag) === '1' || (sentTag === 'emailSent' && parseLedgerNoteTag(existingNotes, 'wixEmailSent') === '1')) {
    return false;
  }
  const failedAtMs = Number(parseLedgerNoteTag(existingNotes, failedTag) ?? NaN);
  const claimedAtMs = Number(parseLedgerNoteTag(existingNotes, 'emailClaimedAt') ?? NaN);
  if (Number.isFinite(failedAtMs) && (!Number.isFinite(claimedAtMs) || failedAtMs >= claimedAtMs)) return true;
  if (Number.isFinite(claimedAtMs) && nowMs - claimedAtMs <= EMAIL_CLAIM_RETRY_COOLDOWN_MS) return false;
  return true;
}

interface IssuedDigitalGiftCardSummary {
  orderId: string;
  giftCardId: string;
  codeSuffix: string;
  amountIls: number;
  alreadyIssued: boolean;
  emailDelivered: boolean;
}

/**
 * Fallback fulfillment for purchased Digital Gift Cards (`WIX_GIFT_CARD_PRODUCT_ID`, ₪50–₪1,000):
 * - Checks `PromoAndReferralLedger` and native Wix `source: "ORDER"` cards first so we never double-issue.
 * - If Wix did not mint a card on `ORDER_PAID`, idempotently mints one via Gift Cards V1 (+60m expiry),
 *   records its masked code in `PromoAndReferralLedger`, and delivers our localized SendGrid designed
 *   Gift Card email (falling back to Wix native `send-email` if SendGrid is unavailable or fails).
 */
export async function fulfillDigitalGiftCardOrderPaid(
  event: WixOrderWebhookEvent,
  now: Date = new Date(),
  options?: { siteOrigin?: string }
): Promise<IssuedDigitalGiftCardSummary[]> {
  if (!getManagedWixAppCredentials()) return [];

  const giftCardItems = event.lineItems
    .map((item, lineIdx) => ({ item, lineIdx }))
    .filter(
      ({ item }) =>
        item.serviceId?.trim() === WIX_GIFT_CARD_PRODUCT_ID ||
        item.appId?.trim() === WIX_GIFT_CARDS_APP_ID
    );
  if (giftCardItems.length === 0) return [];

  const existingRows = await queryPromoLedgerItemsPaginated(
    { orderId: { $eq: event.orderId }, instrumentKind: { $eq: 'GIFT_CARD' } },
    { limit: GIFT_CARD_LEDGER_QUERY_LIMIT, strict: true }
  );
  const existingById = new Map(existingRows.map((row) => [row.id, row]));

  const createdAfterIso = new Date(now.getTime() - 7 * 86_400_000).toISOString();
  const nativeOrderCards = await findWixOrderGiftCards(event.orderId, { createdAfterIso, maxPages: 2 });
  const language = extractPageLanguage(event.buyerNote);
  const senderEmail = parseSafeEmail(event.customerEmail);
  const nowMs = now.getTime();
  const pdfDeadlineAtMs = Date.now() + 2_500;
  const issued: IssuedDigitalGiftCardSummary[] = [];
  let anyEmailFailed = false;

  const handleExistingRow = async (
    existing: { id: string; data: Record<string, unknown> },
    deterministicId: string,
    amountIls: number,
    ctx: { targetEmail?: string; recipientEmail?: string; recipientName: string; senderName: string; designId?: GiftCardDesignId; imageUrl?: string; isDirectToRecipient: boolean }
  ): Promise<IssuedDigitalGiftCardSummary | undefined> => {
    const notes = String(existing.data.notes ?? '');
    const giftCardId = parseLedgerNoteTag(notes, 'giftCardId') ?? '';
    const maskedCode = String(existing.data.code ?? '').trim();
    const codeSuffix = maskedCode.slice(-4);
    const status = String(existing.data.status ?? '').toUpperCase();
    if (status === 'ISSUED' && !giftCardId) {
      const claimedAtMs = Number(parseLedgerNoteTag(notes, 'emailClaimedAt') ?? NaN);
      const canRecover = Boolean(parseLedgerNoteTag(notes, 'mintFailedAt')) || !Number.isFinite(claimedAtMs) || nowMs - claimedAtMs > EMAIL_CLAIM_RETRY_COOLDOWN_MS;
      if (!canRecover) throw new WixUpstreamError('Digital gift card minting is currently in progress.', 503);
      return undefined;
    }
    let emailDelivered = false;
    if (status === 'ISSUED' && giftCardId) {
      const needsRecipientRetry = Boolean(ctx.targetEmail && shouldRetryEmail(notes, nowMs));
      let recipientSucceededOnRetry = false;
      if (needsRecipientRetry && ctx.targetEmail) {
        // Unmasked codes are never stored in the ledger, so retries delegate to Wix's native email sender.
        emailDelivered = await sendWixGiftCardEmail(giftCardId, ctx.targetEmail);
        recipientSucceededOnRetry = emailDelivered;
        const ok = await upsertPromoLedgerEntry({ existingItem: existing, deterministicId, code: maskedCode || undefined, giftCardCode: maskedCode || undefined, instrumentKind: 'GIFT_CARD', status: 'ISSUED', orderId: event.orderId, notes: emailDelivered ? `emailClaimedAt:${nowMs} | wixEmailSent:1` : `emailClaimedAt:${nowMs} | emailFailedAt:${nowMs}` });
        if (!ok) console.warn('[gift-card] Failed to update recipient email status in ledger', { orderId: event.orderId, deterministicId });
        if (!emailDelivered) anyEmailFailed = true;
      }
      if ((!needsRecipientRetry || recipientSucceededOnRetry) && ctx.isDirectToRecipient && senderEmail && parseLedgerNoteTag(notes, 'wixOrderCard') !== '1' && isSendgridConfiguredNow() && shouldRetryEmail(notes, nowMs, 'buyerReceiptSent', 'buyerReceiptFailedAt')) {
        const res = await sendDigitalGiftCardEmails({
          code: maskedCode || `****-${codeSuffix}`, amountIls, designId: ctx.designId, imageUrl: ctx.imageUrl,
          expiresAtIso: parseLedgerNoteTag(notes, 'expiresAt') ?? computeExpiryIso(now), recipientName: ctx.recipientName,
          recipientEmail: ctx.recipientEmail, senderName: ctx.senderName, senderEmail, orderNumber: event.orderNumber,
          orderId: event.orderId, language, siteOrigin: options?.siteOrigin, pdfDeadlineAtMs, skipRecipient: true,
        });
        emailDelivered = emailDelivered || res.senderDelivered;
        const ok = await upsertPromoLedgerEntry({ existingItem: existing, deterministicId, code: maskedCode || undefined, giftCardCode: maskedCode || undefined, instrumentKind: 'GIFT_CARD', status: 'ISSUED', orderId: event.orderId, notes: res.senderDelivered ? `emailClaimedAt:${nowMs} | buyerReceiptSent:1` : `emailClaimedAt:${nowMs} | buyerReceiptFailedAt:${nowMs}` });
        if (!ok) console.warn('[gift-card] Failed to update buyer receipt status in ledger', { orderId: event.orderId, deterministicId });
        if (!res.senderDelivered) anyEmailFailed = true;
      }
    }
    return { orderId: event.orderId, giftCardId, codeSuffix, amountIls, alreadyIssued: true, emailDelivered };
  };

  const usedNativeCardIds = new Set(
    existingRows.map((row) => parseLedgerNoteTag(String(row.data.notes ?? ''), 'giftCardId')).filter((id): id is string => Boolean(id))
  );
  for (const { item, lineIdx } of giftCardItems) {
    const rawQty = Math.round(item.quantity || 1);
    if (rawQty > MAX_GIFT_CARD_QUANTITY_PER_LINE) {
      console.error('[gift-card] Line item quantity exceeded cap', { orderId: event.orderId, lineIdx, rawQty });
    }
    const quantity = Math.max(1, Math.min(MAX_GIFT_CARD_QUANTITY_PER_LINE, rawQty));
    const amountIls = resolveAmountIls(item);
    if (amountIls === null) {
      throw new WixUpstreamError('Unable to determine Gift Card amount for paid order.', 502);
    }
    const opts = item.catalogOptions ?? {};
    const variantId = cleanText(opts.variantId, 64);
    const designId = resolveDesignId(variantId, amountIls);
    const recipientEmail = parseSafeEmail(opts.recipientEmail);
    const recipientName = cleanText(opts.recipientName, 200) || event.customerName || '';
    const senderName = cleanText(opts.senderName, 200) || event.customerName || '';
    const personalMessage = cleanText(opts.message, 500);
    const targetEmail = recipientEmail || senderEmail;
    const isDirectToRecipient = Boolean(recipientEmail) && recipientEmail !== senderEmail;
    const rowCtx = { targetEmail, recipientEmail, recipientName, senderName, designId, imageUrl: item.imageUrl, isDirectToRecipient };

    for (let unitIdx = 0; unitIdx < quantity; unitIdx++) {
      const deterministicId = `giftcard_${event.orderId}_${lineIdx}_${unitIdx}`;
      const existing = existingById.get(deterministicId);
      let recoveryRow: { id: string; data: Record<string, unknown> } | undefined;
      if (existing) {
        const handled = await handleExistingRow(existing, deterministicId, amountIls, rowCtx);
        if (handled) { issued.push(handled); continue; }
        recoveryRow = existing;
      }

      // If Wix Gift Cards V1 already created a native `source: "ORDER"` card matching this unused unit & denomination, record & skip minting.
      const nativeCard = !recoveryRow ? nativeOrderCards.find((card) => {
        if (!card.id || usedNativeCardIds.has(card.id)) return false;
        const cardAmount = card.initialValue?.amount;
        return cardAmount == null || Math.abs(Number(cardAmount) - amountIls) < 0.01;
      }) : undefined;
      if (nativeCard?.id) {
        usedNativeCardIds.add(nativeCard.id);
        const masked = maskGiftCardCode(nativeCard.code, nativeCard.codeSuffix);
        const notes = `giftCardId:${nativeCard.id};wixOrderCard:1;wixEmailSent:1${variantId ? `;variantId:${variantId}` : ''}${designId ? `;design:${designId}` : ''}`;
        const nativeOutcome = await insertPromoLedgerEntry({
          deterministicId, code: masked, giftCardCode: masked, instrumentKind: 'GIFT_CARD', status: 'ISSUED', orderId: event.orderId,
          ...(event.orderNumber ? { orderNumber: event.orderNumber } : {}), ...(event.contactId ? { customerContactId: event.contactId } : {}),
          ...(targetEmail ? { customerEmail: targetEmail } : {}), ...(recipientName ? { customerName: recipientName } : {}),
          discountIls: amountIls, orderTotalIls: event.orderTotalIls ?? amountIls, claimedAt: now.toISOString(), notes,
        });
        if (nativeOutcome === 'failed') throw new WixUpstreamError('Failed to persist native Digital Gift Card ledger entry.', 503);
        if (nativeOutcome === 'conflict') {
          const refreshed = await queryPromoLedgerItemsPaginated({ orderId: { $eq: event.orderId }, instrumentKind: { $eq: 'GIFT_CARD' } }, { limit: GIFT_CARD_LEDGER_QUERY_LIMIT, strict: true });
          const raced = refreshed.find((row) => row.id === deterministicId);
          if (!raced) throw new WixUpstreamError('Failed to reload conflicting Digital Gift Card ledger entry.', 503);
          existingById.set(deterministicId, raced);
          const handled = await handleExistingRow(raced, deterministicId, amountIls, rowCtx);
          if (handled) { issued.push(handled); continue; }
          recoveryRow = raced;
        } else {
          issued.push({ orderId: event.orderId, giftCardId: nativeCard.id, codeSuffix: (nativeCard.codeSuffix ?? '').trim() || masked.slice(-4), amountIls, alreadyIssued: true, emailDelivered: true });
          continue;
        }
      }

      const expiresAtIso = computeExpiryIso(now);
      const claimNotes = [...(variantId ? [`variantId:${variantId}`] : []), ...(designId ? [`design:${designId}`] : []), `expiresAt:${expiresAtIso}`, `emailClaimedAt:${nowMs}`, 'minting:1'].join(';');
      const baseClaim = {
        deterministicId, instrumentKind: 'GIFT_CARD' as const, status: 'ISSUED' as const, orderId: event.orderId,
        ...(event.orderNumber ? { orderNumber: event.orderNumber } : {}), ...(event.contactId ? { customerContactId: event.contactId } : {}),
        ...(targetEmail ? { customerEmail: targetEmail } : {}), ...(recipientName ? { customerName: recipientName } : {}),
        ...(senderEmail && recipientEmail && senderEmail !== recipientEmail ? { referrerEmail: senderEmail } : {}),
        discountIls: amountIls, orderTotalIls: event.orderTotalIls ?? amountIls, claimedAt: now.toISOString(),
      };
      if (!recoveryRow) {
        const claimOutcome = await insertPromoLedgerEntry({ ...baseClaim, code: '', notes: claimNotes });
        if (claimOutcome === 'failed') throw new WixUpstreamError('Failed to persist Digital Gift Card claim entry.', 503);
        if (claimOutcome === 'conflict') {
          const refreshed = await queryPromoLedgerItemsPaginated({ orderId: { $eq: event.orderId }, instrumentKind: { $eq: 'GIFT_CARD' } }, { limit: GIFT_CARD_LEDGER_QUERY_LIMIT, strict: true });
          const raced = refreshed.find((row) => row.id === deterministicId);
          if (!raced) throw new WixUpstreamError('Failed to reload conflicting Digital Gift Card ledger entry.', 503);
          existingById.set(deterministicId, raced);
          const handled = await handleExistingRow(raced, deterministicId, amountIls, rowCtx);
          if (handled) { issued.push(handled); continue; }
          recoveryRow = raced;
        }
      }

      const notificationInfo: Record<string, unknown> = {
        ...(targetEmail ? { recipient: { email: targetEmail, ...(recipientName ? { name: recipientName } : {}) } } : {}),
        ...(senderEmail || senderName
          ? { sender: { ...(senderEmail ? { email: senderEmail } : {}), ...(senderName ? { name: senderName } : {}) } }
          : {}),
        ...(personalMessage ? { personalizedMessage: personalMessage } : {}),
      };
      let minted: Awaited<ReturnType<typeof createWixGiftCardV1>>;
      try {
        minted = await createWixGiftCardV1({
          amountIls, expirationDate: expiresAtIso, idempotencyKey: `order-gc:${event.orderId}:${lineIdx}:${unitIdx}`, notificationInfo,
        });
      } catch (error) {
        await upsertPromoLedgerEntry({ ...(recoveryRow ? { existingItem: recoveryRow } : {}), ...baseClaim, code: '', notes: `mintFailedAt:${nowMs}` });
        throw error;
      }

      const maskedCode = maskGiftCardCode(minted.code, minted.codeSuffix);
      const notes = `giftCardId:${minted.giftCardId};${claimNotes.replace(';minting:1', '')} | minting:0`;
      let afterMintRow = recoveryRow;
      try {
        const afterMintRows = await queryPromoLedgerItemsPaginated({ orderId: { $eq: event.orderId }, instrumentKind: { $eq: 'GIFT_CARD' } }, { limit: GIFT_CARD_LEDGER_QUERY_LIMIT, strict: true });
        afterMintRow = afterMintRows.find((row) => row.id === deterministicId) ?? recoveryRow;
      } catch (err) {
        console.warn('[gift-card] Post-mint reversal check query failed; saving minted card', err instanceof Error ? err.name : 'unknown');
      }
      if (String(afterMintRow?.data.status ?? '').toUpperCase() === 'REVERSED') {
        const disabled = await disableWixGiftCardV1(minted.giftCardId);
        if (!disabled) throw new WixUpstreamError('Failed to disable Digital Gift Card after concurrent reversal.', 503);
        const revoked = await upsertPromoLedgerEntry({ existingItem: afterMintRow, ...baseClaim, code: maskedCode, giftCardCode: maskedCode, status: 'REVERSED', reversedAt: now.toISOString(), notes });
        if (!revoked) throw new WixUpstreamError('Failed to persist Digital Gift Card reversal.', 503);
        issued.push({ orderId: event.orderId, giftCardId: minted.giftCardId, codeSuffix: minted.codeSuffix, amountIls, alreadyIssued: false, emailDelivered: false });
        continue;
      }
      const ledgerPayload = { ...baseClaim, code: maskedCode, giftCardCode: maskedCode, notes };
      const saved = await upsertPromoLedgerEntry({ ...(afterMintRow ? { existingItem: afterMintRow } : {}), ...ledgerPayload });
      if (!saved) throw new WixUpstreamError('Failed to persist Digital Gift Card ledger entry.', 503);

      let emailDelivered = false;
      const tags: string[] = [];
      let receiptFailed = false;
      if (isSendgridConfiguredNow()) {
        const sendgridResult = await sendDigitalGiftCardEmails({
          code: minted.code, amountIls, designId, imageUrl: item.imageUrl, expiresAtIso, recipientName,
          recipientEmail, senderName, senderEmail, personalMessage, orderNumber: event.orderNumber, orderId: event.orderId, language, siteOrigin: options?.siteOrigin, pdfDeadlineAtMs,
        });
        emailDelivered = isDirectToRecipient ? sendgridResult.recipientDelivered : sendgridResult.senderDelivered;
        if (emailDelivered) {
          tags.push('emailSent:1');
          if (isDirectToRecipient && senderEmail) {
            if (sendgridResult.senderDelivered) tags.push('buyerReceiptSent:1');
            else {
              tags.push(`buyerReceiptFailedAt:${nowMs}`);
              receiptFailed = true;
            }
          }
        }
      }
      if (!emailDelivered && targetEmail) {
        emailDelivered = await sendWixGiftCardEmail(minted.giftCardId, targetEmail);
        if (emailDelivered) {
          tags.push('wixEmailSent:1');
          if (isDirectToRecipient && senderEmail && isSendgridConfiguredNow()) {
            tags.push(`buyerReceiptFailedAt:${nowMs}`);
            receiptFailed = true;
          }
        }
      }

      if (tags.length > 0) {
        if (!(await upsertPromoLedgerEntry({ ...ledgerPayload, notes: `${notes} | ${tags.join(' | ')}` }))) {
          console.warn('[gift-card] Failed to persist email tags in ledger', { orderId: event.orderId, deterministicId });
        }
      } else if (targetEmail) {
        if (!(await upsertPromoLedgerEntry({ ...ledgerPayload, notes: `${notes} | emailFailedAt:${nowMs}` }))) {
          console.warn('[gift-card] Failed to persist emailFailedAt in ledger', { orderId: event.orderId, deterministicId });
        }
        anyEmailFailed = true;
      }
      if (receiptFailed) anyEmailFailed = true;

      issued.push({
        orderId: event.orderId,
        giftCardId: minted.giftCardId,
        codeSuffix: minted.codeSuffix,
        amountIls,
        alreadyIssued: false,
        emailDelivered,
      });
    }
  }

  if (anyEmailFailed) {
    throw new WixUpstreamError('Digital gift card email delivery failed.', 503);
  }
  return issued;
}

/**
 * Disables unredeemed fallback-issued Digital Gift Cards minted for a cancelled/refunded order
 * and marks their `PromoAndReferralLedger` entries `REVERSED`.
 */
export async function revokeDigitalGiftCardOrderReversed(
  event: WixOrderWebhookEvent,
  now: Date = new Date()
): Promise<number> {
  if (!getManagedWixAppCredentials()) return 0;

  const rows = await queryPromoLedgerItemsPaginated(
    { orderId: { $eq: event.orderId }, instrumentKind: { $eq: 'GIFT_CARD' } },
    { limit: GIFT_CARD_LEDGER_QUERY_LIMIT, strict: true }
  );
  let revokedCount = 0;

  for (const row of rows) {
    const status = String(row.data.status ?? '').toUpperCase();
    const notes = String(row.data.notes ?? '');
    const giftCardId = parseLedgerNoteTag(notes, 'giftCardId');
    if (status !== 'ISSUED' || !giftCardId) continue;

    const disabled = await disableWixGiftCardV1(giftCardId);
    if (!disabled) {
      throw new WixUpstreamError('Failed to disable Digital Gift Card on order reversal.', 503);
    }
    const saved = await upsertPromoLedgerEntry({
      existingItem: row,
      code: String(row.data.code ?? '').trim() || undefined,
      instrumentKind: 'GIFT_CARD',
      status: 'REVERSED',
      orderId: event.orderId,
      reversedAt: now.toISOString(),
      notes: 'revokedByOrderReversal',
    });
    if (!saved) {
      throw new WixUpstreamError('Failed to persist Digital Gift Card reversal in ledger.', 503);
    }
    revokedCount += 1;
  }

  return revokedCount;
}
