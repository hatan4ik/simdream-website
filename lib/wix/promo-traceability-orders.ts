import 'server-only';

import type { VerifiedPromotionClaim } from './birthday-pricing-claim';
import { disableWixGiftCardV1 } from './gift-cards-v1';
import { parseLedgerNoteTag } from './gift-certificate-codec';
import { restoreUsedWixCouponByCode } from './gift-certificate-coupons';
import type { WixOrderWebhookAppliedCoupon, WixOrderWebhookEvent } from './loyalty-webhooks';
import { getManagedWixAppCredentials, WixUpstreamError } from './managed-app-auth';
import { stampContactPromoTraceability, type ContactPromoTraceabilityStamp } from './promo-traceability-contacts';
import { fetchOrderGiftCardPayments, type OrderGiftCardPayment } from './promo-traceability-gift-cards';
import { maskGiftCardCode, queryPromoLedgerItems, upsertPromoLedgerEntry, type PromoInstrumentKind } from './promo-traceability-ledger';

export { fetchOrderGiftCardPayments };

const WINGMAN_CODE_RE = /^WINGMAN-/i;
const WINGMAN_NAME_REF_RE = /Wingman ref:([A-Za-z0-9_-]+)/i;
const GIFT_CERTIFICATE_CODE_RE = /^SDGC-/i;
const GIFT_CERTIFICATE_NAME_RE = /^Gift Cert \d+m/i;
const LOYALTY_VOUCHER_CODE_RE = /^CREW-/i;
const LOYALTY_VOUCHER_NAME_RE = /crew club|loyalty|voucher/i;
const ORDER_LEDGER_PRELOAD_LIMIT = 100;

function classifyCoupon(coupon: WixOrderWebhookAppliedCoupon): { instrumentKind: PromoInstrumentKind; referrerContactId?: string } {
  const refMatch = coupon.name ? WINGMAN_NAME_REF_RE.exec(coupon.name) : null;
  if (WINGMAN_CODE_RE.test(coupon.code) || refMatch?.[1]) {
    return { instrumentKind: 'WINGMAN_REFERRAL', ...(refMatch?.[1] ? { referrerContactId: refMatch[1].trim() } : {}) };
  }
  if (GIFT_CERTIFICATE_CODE_RE.test(coupon.code) || (coupon.name && GIFT_CERTIFICATE_NAME_RE.test(coupon.name))) {
    return { instrumentKind: 'GIFT_CERTIFICATE' };
  }
  if (LOYALTY_VOUCHER_CODE_RE.test(coupon.code) || (coupon.name && LOYALTY_VOUCHER_NAME_RE.test(coupon.name))) {
    return { instrumentKind: 'LOYALTY_VOUCHER' };
  }
  return { instrumentKind: 'PROMO_COUPON' };
}

const formatOrderRefSuffix = (orderNumber: string | undefined): string =>
  orderNumber?.trim() ? ` (#${orderNumber.trim()})` : '';
const normalizedAppliedCoupons = (event: WixOrderWebhookEvent): WixOrderWebhookAppliedCoupon[] =>
  event.appliedCoupons?.length ? event.appliedCoupons : event.appliedCouponCodes.map((code) => ({ code }));

/** Best-effort Wix Dashboard traceability for paid eCom orders (`PromoAndReferralLedger` + Contacts). Never throws. */
export async function recordOrderPaidTraceability(input: {
  event: WixOrderWebhookEvent; claims?: readonly VerifiedPromotionClaim[]; bookingId?: string; now?: Date;
}): Promise<void> {
  if (!getManagedWixAppCredentials()) return;
  const { event, bookingId } = input;
  const claims = input.claims ?? [];
  const redeemedAt = (input.now ?? new Date()).toISOString();
  const orderSuffix = formatOrderRefSuffix(event.orderNumber);
  const contactId = event.contactId?.trim() || undefined;

  try {
    const coupons = normalizedAppliedCoupons(event);
    const [giftCardPayments, preloadedOrderItems] = await Promise.all([
      fetchOrderGiftCardPayments(event.orderId),
      queryPromoLedgerItems({ orderId: { $eq: event.orderId } }, ORDER_LEDGER_PRELOAD_LIMIT),
    ]);
    if (coupons.length === 0 && claims.length === 0 && giftCardPayments.length === 0) return;

    const common = {
      orderId: event.orderId,
      preloadedOrderItems,
      ...(event.orderNumber ? { orderNumber: event.orderNumber } : {}),
      ...(bookingId?.trim() ? { bookingId: bookingId.trim() } : {}),
      ...(contactId ? { customerContactId: contactId } : {}),
      ...(event.customerEmail ? { customerEmail: event.customerEmail } : {}),
      ...(event.customerPhone ? { customerPhone: event.customerPhone } : {}),
      ...(event.customerName ? { customerName: event.customerName } : {}),
      ...(typeof event.orderTotalIls === 'number' ? { orderTotalIls: event.orderTotalIls } : {}),
      redeemedAt,
    };
    const contactStamp: ContactPromoTraceabilityStamp = {};
    const writeTasks: Array<Promise<unknown>> = [];

    const restoredTag = `restoredForOrder:${event.orderId}`.toLowerCase();
    const isRestoredOrReversed = (row?: { data: Record<string, unknown> }) =>
      String(row?.data.status ?? '').toUpperCase() === 'REVERSED' ||
      (typeof row?.data.notes === 'string' && row.data.notes.split(/[;|]/).some((p) => p.trim().toLowerCase() === restoredTag));
    for (const coupon of coupons) {
      const { instrumentKind, referrerContactId } = classifyCoupon(coupon);
      if (instrumentKind === 'GIFT_CERTIFICATE') {
        const normalizedCode = coupon.code.trim().toUpperCase();
        writeTasks.push((async () => {
          const existingCerts = await queryPromoLedgerItems(
            { code: { $eq: normalizedCode }, instrumentKind: { $eq: 'GIFT_CERTIFICATE' } },
            10
          );
          const issuedRow = existingCerts[0];
          if (issuedRow && isRestoredOrReversed(issuedRow)) return;
          if (issuedRow) {
            const purchaseOrderId = typeof issuedRow.data.orderId === 'string' ? issuedRow.data.orderId.trim() : '';
            const purchaseOrderNumber = typeof issuedRow.data.orderNumber === 'string' ? issuedRow.data.orderNumber.trim() : '';
            const existingDiscount = typeof issuedRow.data.discountIls === 'number' ? issuedRow.data.discountIls : undefined;
            const existingOrderTotal = typeof issuedRow.data.orderTotalIls === 'number' ? issuedRow.data.orderTotalIls : undefined;
            await upsertPromoLedgerEntry({
              existingItem: issuedRow, code: normalizedCode, instrumentKind: 'GIFT_CERTIFICATE', status: 'REDEEMED',
              ...(purchaseOrderId ? { orderId: purchaseOrderId } : {}),
              ...(purchaseOrderNumber ? { orderNumber: purchaseOrderNumber } : {}),
              ...(bookingId?.trim() ? { bookingId: bookingId.trim() } : {}),
              ...(existingDiscount !== undefined ? { discountIls: existingDiscount } : coupon.amountIls ? { discountIls: coupon.amountIls } : {}),
              ...(existingOrderTotal !== undefined ? { orderTotalIls: existingOrderTotal } : {}),
              redeemedAt, notes: `redeemedOrder:${event.orderId}`,
            });
          } else {
            await upsertPromoLedgerEntry({
              ...common, code: normalizedCode, instrumentKind, status: 'REDEEMED',
              deterministicId: `order-${event.orderId}-coupon-${normalizedCode}`,
              ...(coupon.amountIls ? { discountIls: coupon.amountIls } : {}),
              notes: [coupon.name, `redeemedOrder:${event.orderId}`].filter(Boolean).join(';'),
            });
          }
        })());
      } else {
        const detId = `order-${event.orderId}-coupon-${coupon.code}`;
        if (!isRestoredOrReversed(preloadedOrderItems.find((row) => row.id === detId))) {
          writeTasks.push(upsertPromoLedgerEntry({
            ...common, code: coupon.code, instrumentKind, status: 'REDEEMED', deterministicId: detId,
            ...(referrerContactId ? { referrerContactId } : {}), ...(coupon.amountIls ? { discountIls: coupon.amountIls } : {}), ...(coupon.name ? { notes: coupon.name } : {}),
          }));
        }
      }
      if (!contactStamp.lastPromoUsed) contactStamp.lastPromoUsed = `${coupon.code}${orderSuffix}`;
      if (instrumentKind === 'WINGMAN_REFERRAL') contactStamp.wingmanStatus = `REDEEMED${orderSuffix}`;
    }

    const seenClaimKeys = new Set<string>();
    const hasReversedRow = (detId: string) => isRestoredOrReversed(preloadedOrderItems.find((row) => row.id === detId));
    for (const claim of claims) {
      if (claim.promoKind === 'loyalty') {
        const code = claim.holdId?.trim() ? `HOLD-${claim.holdId.trim()}` : `LOYALTY-${event.orderId}`;
        if (seenClaimKeys.has(code)) continue;
        seenClaimKeys.add(code);
        const detId = `order-${event.orderId}-loyalty-${claim.holdId?.trim() || 'direct'}`;
        if (!hasReversedRow(detId)) {
          writeTasks.push(upsertPromoLedgerEntry({
            ...common, code, instrumentKind: 'LOYALTY_POINTS', status: 'REDEEMED', deterministicId: detId,
            ...(claim.discountIls ? { discountIls: claim.discountIls } : {}), ...(claim.upgradeId ? { notes: `upgrade:${claim.upgradeId}` } : {}),
          }));
        }
        if (!contactStamp.lastPromoUsed) {
          const label = claim.upgradeId ? `CREW-UPGRADE (${claim.upgradeId})` : claim.discountIls ? `CREW-POINTS (₪${claim.discountIls})` : 'CREW-POINTS';
          contactStamp.lastPromoUsed = `${label}${orderSuffix}`;
        }
      } else if (claim.promoKind === 'birthday') {
        const code = `BIRTHDAY-${claim.birthdayMonthDay || event.orderId}`;
        if (seenClaimKeys.has(code)) continue;
        seenClaimKeys.add(code);
        const detId = `order-${event.orderId}-birthday`;
        if (!hasReversedRow(detId)) {
          writeTasks.push(upsertPromoLedgerEntry({
            ...common, code, instrumentKind: 'BIRTHDAY', status: 'REDEEMED', deterministicId: detId,
            ...(claim.discountPercent ? { notes: `birthday:${claim.discountPercent}%` } : {}),
          }));
        }
        if (!contactStamp.lastPromoUsed) contactStamp.lastPromoUsed = `${code}${orderSuffix}`;
      }
    }

    const giftCardStampLabels: string[] = [];
    const gcBuckets = new Map<string, Array<{ gc: OrderGiftCardPayment; idx: number }>>();
    for (let idx = 0; idx < giftCardPayments.length; idx += 1) {
      const gc = giftCardPayments[idx]!;
      const maskedCode = maskGiftCardCode(gc.obfuscatedCode);
      const bucket = gcBuckets.get(maskedCode) ?? [];
      bucket.push({ gc, idx });
      gcBuckets.set(maskedCode, bucket);
      giftCardStampLabels.push(gc.amountIls > 0 ? `${maskedCode} (₪${gc.amountIls})` : maskedCode);
    }
    // Same-suffix split-tender gift cards run sequentially to avoid racing an unattached issued row.
    for (const [maskedCode, bucket] of gcBuckets) {
      writeTasks.push((async () => {
        for (const { gc, idx } of bucket) {
          const detId = `order-${event.orderId}-gc-${gc.giftCardPaymentId || idx}`;
          if (hasReversedRow(detId)) continue;
          await upsertPromoLedgerEntry({
            ...common, code: maskedCode, instrumentKind: 'GIFT_CARD', status: 'REDEEMED', deterministicId: detId,
            giftCardCode: maskedCode, giftCardPaidIls: gc.amountIls,
            ...(gc.giftCardPaymentId ? { giftCardPaymentId: gc.giftCardPaymentId } : {}),
            ...(gc.giftCardId ? { giftCardId: gc.giftCardId, notes: `giftCardId:${gc.giftCardId}` } : {}),
          });
        }
      })());
    }
    if (giftCardStampLabels.length === 1) {
      const gc = giftCardPayments[0]!;
      const meta = [gc.amountIls > 0 ? `₪${gc.amountIls}` : '', event.orderNumber ? `#${event.orderNumber}` : ''].filter(Boolean).join(', ');
      contactStamp.lastGiftCardUsed = meta ? `${maskGiftCardCode(gc.obfuscatedCode)} (${meta})` : maskGiftCardCode(gc.obfuscatedCode);
    } else if (giftCardStampLabels.length > 1) {
      contactStamp.lastGiftCardUsed = `${giftCardStampLabels.join(', ')}${orderSuffix}`;
    }

    if (contactId && Object.keys(contactStamp).length > 0) {
      writeTasks.push(stampContactPromoTraceability(contactId, contactStamp));
    }
    await Promise.all(writeTasks);
  } catch (error) {
    console.warn('Promo order-paid traceability failed', error instanceof Error ? error.name : 'unknown');
  }
}

const RESTORABLE_COUPON_KINDS = new Set<string>(['WINGMAN_REFERRAL', 'LOYALTY_VOUCHER', 'PROMO_COUPON']);
const KEEP_ISSUED_KINDS = new Set<string>(['LOYALTY_VOUCHER', 'WINGMAN_REFERRAL']);
const hasLedgerNoteToken = (notes: string, token: string): boolean =>
  new RegExp(`(?:^|[;|]\\s*)${token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:\\s*[;|]|$)`).test(notes);

type CouponRestoreOutcome = 'restored' | 'still-available' | 'non-retryable' | 'error-transient';

function isTransientCouponRestoreError(error: unknown): boolean {
  if (error instanceof WixUpstreamError) {
    if (error.status === undefined) return true;
    return error.status === 429 || error.status === 408 || error.status >= 500;
  }
  if (error instanceof TypeError) return true;
  if (typeof error === 'object' && error !== null && 'name' in error) {
    const name = String((error as { name?: unknown }).name);
    return name === 'TimeoutError' || name === 'AbortError' || name === 'TypeError';
  }
  return false;
}

/**
 * Wix Dashboard traceability for canceled/refunded orders:
 * marks matching `PromoAndReferralLedger` rows for `orderId` as `REVERSED`, restores one use on
 * exhausted single-use coupons redeemed by this flight (`restoredForOrder:<orderId>` idempotency),
 * skips refunded `GIFT_CERTIFICATE` rows (`purchaseRefunded:1`), and updates `Wingman Status`.
 * Non-throwing by default; pass `{ strict: true }` (webhook route) to rethrow transient restore errors.
 */
export async function recordOrderReversedTraceability(
  event: WixOrderWebhookEvent,
  now: Date = new Date(),
  options?: { strict?: boolean }
): Promise<void> {
  if (!getManagedWixAppCredentials()) return;
  const reversedAt = now.toISOString();
  const orderSuffix = formatOrderRefSuffix(event.orderNumber);
  const restoredNote = `restoredForOrder:${event.orderId}`;
  let firstTransientError: unknown = null;

  const tryRestoreCoupon = async (code: string): Promise<CouponRestoreOutcome> => {
    try {
      const result = await restoreUsedWixCouponByCode(code);
      if (result === 'restored' || result === 'still-available') return result;
      return 'non-retryable';
    } catch (error) {
      console.warn('Coupon restore on order reversal failed', error instanceof Error ? error.name : 'unknown');
      if (isTransientCouponRestoreError(error)) {
        if (firstTransientError === null) firstTransientError = error;
        return 'error-transient';
      }
      return 'non-retryable';
    }
  };

  try {
    const existingRows = await queryPromoLedgerItems({ orderId: { $eq: event.orderId } }, ORDER_LEDGER_PRELOAD_LIMIT, { strict: options?.strict === true });
    let isWingman = event.appliedCouponCodes.some((code) => WINGMAN_CODE_RE.test(code));
    let ledgerContactId: string | undefined;

    for (const row of existingRows) {
      const kind = typeof row.data.instrumentKind === 'string' ? row.data.instrumentKind : '';
      const rowStatus = typeof row.data.status === 'string' ? row.data.status.toUpperCase() : '';
      const rowNotes = typeof row.data.notes === 'string' ? row.data.notes : '';
      if (kind === 'GIFT_CERTIFICATE' || (kind === 'GIFT_CARD' && rowStatus === 'ISSUED' && parseLedgerNoteTag(rowNotes, 'giftCardId'))) continue;
      if (kind === 'WINGMAN_REFERRAL') isWingman = true;
      if (!ledgerContactId && typeof row.data.customerContactId === 'string' && row.data.customerContactId.trim()) ledgerContactId = row.data.customerContactId.trim();
      const rowCode = typeof row.data.code === 'string' ? row.data.code.trim() : '';
      // Preserve PAYOUT_SENT rows so refunded post-24h orders stay in annual-cap/idempotency queries; auto-disable the reward card on full cancel/refund.
      if (kind === 'WINGMAN_REFERRAL' && rowStatus === 'PAYOUT_SENT') {
        const payoutGcId = typeof row.data.payoutGiftCardId === 'string' ? row.data.payoutGiftCardId.trim() : '';
        const shouldClawback = Boolean(payoutGcId) && (event.eventType === 'order_canceled' || event.eventType === 'order_refunded') && !hasLedgerNoteToken(rowNotes, 'payoutClawbackAttempted:1');
        const disabled = shouldClawback ? await disableWixGiftCardV1(payoutGcId).catch(() => false) : false;
        const note = [`orderRefundedAfterPayout:${event.orderId}`, ...(shouldClawback ? ['payoutClawbackAttempted:1', disabled ? 'payoutGiftCardDisabled:1' : 'payoutClawbackRequired:1'] : [])].join(' | ');
        const saved = await upsertPromoLedgerEntry({ status: 'PAYOUT_SENT', orderId: event.orderId, reversedAt, existingItem: row, ...(event.orderNumber ? { orderNumber: event.orderNumber } : {}), notes: note });
        if (!saved && options?.strict) throw new WixUpstreamError('Failed to persist Wingman payout reversal note.', 503);
        continue;
      }
      const alreadyRestored = hasLedgerNoteToken(rowNotes, restoredNote);
      if (alreadyRestored && (KEEP_ISSUED_KINDS.has(kind) || (kind === 'PROMO_COUPON' && rowStatus === 'REVERSED'))) continue;
      const shouldRestore = RESTORABLE_COUPON_KINDS.has(kind) && rowStatus === 'REDEEMED' && rowCode && !alreadyRestored;
      const outcome = shouldRestore ? await tryRestoreCoupon(rowCode) : null;
      if (outcome === 'error-transient') continue;
      const isLiveCoupon = outcome === 'restored' || outcome === 'still-available';
      const keepIssued = isLiveCoupon && KEEP_ISSUED_KINDS.has(kind);
      const saved = await upsertPromoLedgerEntry({
        status: keepIssued ? 'ISSUED' : 'REVERSED', orderId: event.orderId, reversedAt, existingItem: row,
        ...(event.orderNumber ? { orderNumber: event.orderNumber } : {}),
        ...(isLiveCoupon ? { notes: restoredNote } : {}),
      });
      if (!saved && options?.strict) throw new WixUpstreamError('Failed to persist promo reversal ledger entry.', 503);
    }
    // Restore any SDGC-* Flight Gift Certificate coupon redeemed on this canceled flight order
    // (purchase orders are handled exclusively by revokeGiftCertificateOrderReversed).
    for (const rawCode of event.appliedCouponCodes) {
      if (!GIFT_CERTIFICATE_CODE_RE.test(rawCode)) continue;
      const normalizedCode = rawCode.trim().toUpperCase();
      const certRows = await queryPromoLedgerItems({ code: { $eq: normalizedCode }, instrumentKind: { $eq: 'GIFT_CERTIFICATE' } }, 5, { strict: options?.strict === true });
      const certRow = certRows[0];
      if (!certRow) continue;
      const certStatus = String(certRow.data.status ?? '').toUpperCase();
      const certNotes = String(certRow.data.notes ?? '');
      if (certStatus !== 'REDEEMED') continue;
      if (parseLedgerNoteTag(certNotes, 'purchaseRefunded') === '1') continue;
      if (!hasLedgerNoteToken(certNotes, `redeemedOrder:${event.orderId}`) || hasLedgerNoteToken(certNotes, restoredNote)) continue;
      const outcome = await tryRestoreCoupon(normalizedCode);
      if (outcome === 'restored' || outcome === 'still-available') {
        const saved = await upsertPromoLedgerEntry({
          existingItem: certRow, code: normalizedCode, instrumentKind: 'GIFT_CERTIFICATE',
          status: 'ISSUED', reversedAt, notes: restoredNote,
        });
        if (!saved && options?.strict) throw new WixUpstreamError('Failed to persist promo reversal ledger entry.', 503);
      }
    }
    const contactId = event.contactId?.trim() || ledgerContactId;
    if (isWingman && contactId) {
      await stampContactPromoTraceability(contactId, { wingmanStatus: `REVERSED${orderSuffix}` });
    }
  } catch (error) {
    console.warn('Promo order-reversed traceability failed', error instanceof Error ? error.name : 'unknown');
    if (options?.strict && firstTransientError === null) throw error;
  }

  if (options?.strict && firstTransientError !== null) {
    throw firstTransientError;
  }
}

/** Best-effort traceability on Wingman friend coupon issuance (`ISSUED` + Contact stamp). Never throws. */
export async function recordWingmanClaimTraceability(input: {
  code: string; friendContactId?: string; friendEmail: string; friendPhone: string; friendName?: string;
  referrerContactId: string; referrerEmail?: string; referrerName?: string; discountIls: number; now: Date;
}): Promise<void> {
  if (!getManagedWixAppCredentials()) return;
  try {
    await upsertPromoLedgerEntry({
      code: input.code, instrumentKind: 'WINGMAN_REFERRAL', status: 'ISSUED',
      customerEmail: input.friendEmail, customerPhone: input.friendPhone,
      referrerContactId: input.referrerContactId, discountIls: input.discountIls, claimedAt: input.now.toISOString(),
      ...(input.friendContactId ? { customerContactId: input.friendContactId } : {}),
      ...(input.friendName ? { customerName: input.friendName } : {}),
      ...(input.referrerEmail ? { referrerEmail: input.referrerEmail } : {}),
    });
    if (input.friendContactId) {
      const referredBy = input.referrerName && input.referrerEmail
        ? `${input.referrerName} (${input.referrerEmail})`
        : input.referrerEmail || input.referrerName || input.referrerContactId;
      await stampContactPromoTraceability(input.friendContactId, {
        referredBy, wingmanCodeIssued: input.code, wingmanStatus: 'CLAIMED',
      });
    }
  } catch (error) {
    console.warn('Wingman claim traceability failed', error instanceof Error ? error.name : 'unknown');
  }
}

/** Best-effort traceability when Wingman referrer ₪100 Gift Card payout is minted (`PAYOUT_SENT`). Never throws. */
export async function recordWingmanPayoutTraceability(input: {
  orderId: string; couponCode?: string; buyerContactId?: string; buyerEmail?: string; buyerPhone?: string;
  buyerName?: string; referrerContactId: string; referrerEmail?: string; payoutGiftCardId: string; now: Date; notes?: string;
}): Promise<void> {
  if (!getManagedWixAppCredentials()) return;
  try {
    const trimmedCode = input.couponCode?.trim();
    const existingByOrder = await queryPromoLedgerItems({ orderId: { $eq: input.orderId } }, 10);
    const existing =
      existingByOrder.find((item) => item.data.instrumentKind === 'WINGMAN_REFERRAL') ??
      (trimmedCode
        ? (await queryPromoLedgerItems({ code: { $eq: trimmedCode } }, 10)).find(
            (item) => item.data.instrumentKind === 'WINGMAN_REFERRAL' || !item.data.instrumentKind
          )
        : undefined);
    const resolvedCode =
      trimmedCode ||
      (typeof existing?.data.code === 'string' && existing.data.code.trim() ? existing.data.code.trim() : undefined) ||
      `WINGMAN-${input.orderId}`;
    await upsertPromoLedgerEntry({
      code: resolvedCode, instrumentKind: 'WINGMAN_REFERRAL', status: 'PAYOUT_SENT',
      deterministicId: `order-${input.orderId}-wingman-${resolvedCode}`,
      orderId: input.orderId, referrerContactId: input.referrerContactId,
      payoutGiftCardId: input.payoutGiftCardId, settledAt: input.now.toISOString(),
      ...(input.buyerContactId ? { customerContactId: input.buyerContactId } : {}),
      ...(input.buyerEmail ? { customerEmail: input.buyerEmail } : {}),
      ...(input.buyerPhone ? { customerPhone: input.buyerPhone } : {}),
      ...(input.buyerName ? { customerName: input.buyerName } : {}),
      ...(input.referrerEmail ? { referrerEmail: input.referrerEmail } : {}),
      ...(input.notes ? { notes: input.notes } : {}),
      ...(existing ? { existingItem: existing } : {}),
    });
    if (input.buyerContactId) {
      await stampContactPromoTraceability(input.buyerContactId, { wingmanStatus: 'PAYOUT_SENT' });
    }
  } catch (error) {
    console.warn('Wingman payout traceability failed', error instanceof Error ? error.name : 'unknown');
  }
}
