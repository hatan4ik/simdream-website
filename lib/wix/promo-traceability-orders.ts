import 'server-only';

import { z } from 'zod';
import type { VerifiedPromotionClaim } from './birthday-pricing-claim';
import { restoreUsedWixCouponByCode } from './gift-certificate-coupons';
import type { WixOrderWebhookAppliedCoupon, WixOrderWebhookEvent } from './loyalty-webhooks';
import { fetchManagedWixJson, getManagedWixAppCredentials } from './managed-app-auth';
import {
  stampContactPromoTraceability,
  type ContactPromoTraceabilityStamp,
} from './promo-traceability-contacts';
import {
  maskGiftCardCode,
  queryPromoLedgerItems,
  upsertPromoLedgerEntry,
  type PromoInstrumentKind,
} from './promo-traceability-ledger';
import { numericLike, parseNonNegativeIls } from './schemas';

interface OrderGiftCardPayment {
  giftCardPaymentId?: string;
  giftCardId?: string;
  appId?: string;
  obfuscatedCode: string;
  amountIls: number;
}

const WIX_ECOM_ORDER_PAYMENTS_BASE_URL = 'https://www.wixapis.com/ecom/v1/payments/orders';
const WINGMAN_CODE_RE = /^WINGMAN-/i;
const WINGMAN_NAME_REF_RE = /Wingman ref:([A-Za-z0-9_-]+)/i;
const GIFT_CERTIFICATE_CODE_RE = /^SDGC-/i;
const GIFT_CERTIFICATE_NAME_RE = /^Gift Cert \d+m/i;
const LOYALTY_VOUCHER_CODE_RE = /^CREW-/i;
const LOYALTY_VOUCHER_NAME_RE = /crew club|loyalty|voucher/i;

const giftCardDetailsSchema = z.object({
  giftCardPaymentId: z.string().optional(), giftCardId: z.string().optional(),
  appId: z.string().optional(), voided: z.boolean().optional(), obfuscatedCode: z.string().optional(),
}).loose();
const orderPaymentSchema = z.object({
  status: z.string().optional(), amount: z.object({ amount: numericLike.optional() }).loose().optional(),
  giftcardPaymentDetails: giftCardDetailsSchema.optional(), giftCardPaymentDetails: giftCardDetailsSchema.optional(),
}).loose();
const orderPaymentsResponseSchema = z.object({
  orderTransactions: z.object({ payments: z.array(orderPaymentSchema).default([]) }).loose().optional(),
  payments: z.array(orderPaymentSchema).optional(),
}).loose();

/**
 * Fetches approved, non-voided Gift Card payments on a Wix eCom order via Order Transactions V1.
 * Reads lowercase `giftcardPaymentDetails` (with `giftCardPaymentDetails` fallback) and masks codes.
 * Best-effort: returns `[]` on any error and never throws.
 */
export async function fetchOrderGiftCardPayments(orderId: string): Promise<OrderGiftCardPayment[]> {
  const trimmedOrderId = orderId.trim();
  if (!trimmedOrderId || !getManagedWixAppCredentials()) return [];
  try {
    const parsed = await fetchManagedWixJson(
      `${WIX_ECOM_ORDER_PAYMENTS_BASE_URL}/${encodeURIComponent(trimmedOrderId)}`,
      {
        method: 'GET',
        readOnly: true,
        operation: 'Order gift card payments lookup',
        parse: orderPaymentsResponseSchema,
      }
    );
    const results: OrderGiftCardPayment[] = [];
    for (const payment of parsed.orderTransactions?.payments ?? parsed.payments ?? []) {
      if (payment.status?.trim().toUpperCase() !== 'APPROVED') continue;
      const details = payment.giftcardPaymentDetails ?? payment.giftCardPaymentDetails;
      if (!details || details.voided === true) continue;
      const giftCardPaymentId = details.giftCardPaymentId?.trim();
      const giftCardId = details.giftCardId?.trim();
      const appId = details.appId?.trim();
      results.push({
        ...(giftCardPaymentId ? { giftCardPaymentId } : {}),
        ...(giftCardId ? { giftCardId } : {}),
        ...(appId ? { appId } : {}),
        obfuscatedCode: maskGiftCardCode(details.obfuscatedCode),
        amountIls: parseNonNegativeIls(payment.amount?.amount) ?? 0,
      });
    }
    return results;
  } catch (error) {
    console.warn('Order gift card payments error', error instanceof Error ? error.name : 'unknown');
    return [];
  }
}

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

/**
 * Best-effort Wix Dashboard traceability for a paid eCom order:
 * records coupons, Wingman referrals, loyalty holds, birthday claims, and Gift Card payments
 * into `PromoAndReferralLedger` and stamps customer Contact extended fields. Never throws.
 */
export async function recordOrderPaidTraceability(input: {
  event: WixOrderWebhookEvent;
  claims?: readonly VerifiedPromotionClaim[];
  bookingId?: string;
  now?: Date;
}): Promise<void> {
  if (!getManagedWixAppCredentials()) return;
  const { event, bookingId } = input;
  const claims = input.claims ?? [];
  const redeemedAt = (input.now ?? new Date()).toISOString();
  const orderSuffix = formatOrderRefSuffix(event.orderNumber);
  const contactId = event.contactId?.trim() || undefined;

  try {
    const giftCardPayments = await fetchOrderGiftCardPayments(event.orderId);
    const coupons = normalizedAppliedCoupons(event);
    if (coupons.length === 0 && claims.length === 0 && giftCardPayments.length === 0) return;

    const common = {
      orderId: event.orderId,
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

    for (const coupon of coupons) {
      const { instrumentKind, referrerContactId } = classifyCoupon(coupon);
      if (instrumentKind === 'GIFT_CERTIFICATE') {
        const existingCerts = await queryPromoLedgerItems(
          { code: { $eq: coupon.code }, instrumentKind: { $eq: 'GIFT_CERTIFICATE' } },
          10
        );
        const issuedRow = existingCerts[0];
        if (issuedRow) {
          const purchaseOrderId = typeof issuedRow.data.orderId === 'string' ? issuedRow.data.orderId.trim() : '';
          const purchaseOrderNumber =
            typeof issuedRow.data.orderNumber === 'string' ? issuedRow.data.orderNumber.trim() : '';
          const existingDiscount =
            typeof issuedRow.data.discountIls === 'number' ? issuedRow.data.discountIls : undefined;
          const existingOrderTotal =
            typeof issuedRow.data.orderTotalIls === 'number' ? issuedRow.data.orderTotalIls : undefined;
          await upsertPromoLedgerEntry({
            existingItem: issuedRow,
            code: coupon.code,
            instrumentKind: 'GIFT_CERTIFICATE',
            status: 'REDEEMED',
            ...(purchaseOrderId ? { orderId: purchaseOrderId } : {}),
            ...(purchaseOrderNumber ? { orderNumber: purchaseOrderNumber } : {}),
            ...(bookingId?.trim() ? { bookingId: bookingId.trim() } : {}),
            ...(existingDiscount !== undefined
              ? { discountIls: existingDiscount }
              : coupon.amountIls
                ? { discountIls: coupon.amountIls }
                : {}),
            ...(existingOrderTotal !== undefined ? { orderTotalIls: existingOrderTotal } : {}),
            redeemedAt,
            notes: `redeemedOrder:${event.orderId}`,
          });
        } else {
          await upsertPromoLedgerEntry({
            ...common,
            code: coupon.code,
            instrumentKind,
            status: 'REDEEMED',
            deterministicId: `order-${event.orderId}-coupon-${coupon.code}`,
            ...(coupon.amountIls ? { discountIls: coupon.amountIls } : {}),
            notes: [coupon.name, `redeemedOrder:${event.orderId}`].filter(Boolean).join(';'),
          });
        }
      } else {
        await upsertPromoLedgerEntry({
          ...common, code: coupon.code, instrumentKind, status: 'REDEEMED',
          deterministicId: `order-${event.orderId}-coupon-${coupon.code}`,
          ...(referrerContactId ? { referrerContactId } : {}),
          ...(coupon.amountIls ? { discountIls: coupon.amountIls } : {}),
          ...(coupon.name ? { notes: coupon.name } : {}),
        });
      }
      if (!contactStamp.lastPromoUsed) contactStamp.lastPromoUsed = `${coupon.code}${orderSuffix}`;
      if (instrumentKind === 'WINGMAN_REFERRAL') contactStamp.wingmanStatus = `REDEEMED${orderSuffix}`;
    }

    const seenClaimKeys = new Set<string>();
    for (const claim of claims) {
      if (claim.promoKind === 'loyalty') {
        const code = claim.holdId?.trim() ? `HOLD-${claim.holdId.trim()}` : `LOYALTY-${event.orderId}`;
        if (seenClaimKeys.has(code)) continue;
        seenClaimKeys.add(code);
        await upsertPromoLedgerEntry({
          ...common, code, instrumentKind: 'LOYALTY_POINTS', status: 'REDEEMED',
          deterministicId: `order-${event.orderId}-loyalty-${claim.holdId?.trim() || 'direct'}`,
          ...(claim.discountIls ? { discountIls: claim.discountIls } : {}),
          ...(claim.upgradeId ? { notes: `upgrade:${claim.upgradeId}` } : {}),
        });
        if (!contactStamp.lastPromoUsed) {
          const label = claim.upgradeId ? `CREW-UPGRADE (${claim.upgradeId})` : claim.discountIls ? `CREW-POINTS (₪${claim.discountIls})` : 'CREW-POINTS';
          contactStamp.lastPromoUsed = `${label}${orderSuffix}`;
        }
      } else if (claim.promoKind === 'birthday') {
        const code = `BIRTHDAY-${claim.birthdayMonthDay || event.orderId}`;
        if (seenClaimKeys.has(code)) continue;
        seenClaimKeys.add(code);
        await upsertPromoLedgerEntry({
          ...common, code, instrumentKind: 'BIRTHDAY', status: 'REDEEMED',
          deterministicId: `order-${event.orderId}-birthday`,
          ...(claim.discountPercent ? { notes: `birthday:${claim.discountPercent}%` } : {}),
        });
        if (!contactStamp.lastPromoUsed) contactStamp.lastPromoUsed = `${code}${orderSuffix}`;
      }
    }

    const giftCardStampLabels: string[] = [];
    for (let idx = 0; idx < giftCardPayments.length; idx += 1) {
      const gc = giftCardPayments[idx]!;
      const maskedCode = maskGiftCardCode(gc.obfuscatedCode);
      await upsertPromoLedgerEntry({
        ...common, code: maskedCode, instrumentKind: 'GIFT_CARD', status: 'REDEEMED',
        deterministicId: `order-${event.orderId}-gc-${gc.giftCardPaymentId || idx}`,
        giftCardCode: maskedCode, giftCardPaidIls: gc.amountIls,
        ...(gc.giftCardPaymentId ? { giftCardPaymentId: gc.giftCardPaymentId } : {}),
        ...(gc.giftCardId ? { giftCardId: gc.giftCardId, notes: `giftCardId:${gc.giftCardId}` } : {}),
      });
      giftCardStampLabels.push(gc.amountIls > 0 ? `${maskedCode} (₪${gc.amountIls})` : maskedCode);
    }
    if (giftCardStampLabels.length === 1) {
      const gc = giftCardPayments[0]!;
      const meta = [gc.amountIls > 0 ? `₪${gc.amountIls}` : '', event.orderNumber ? `#${event.orderNumber}` : ''].filter(Boolean).join(', ');
      contactStamp.lastGiftCardUsed = meta ? `${maskGiftCardCode(gc.obfuscatedCode)} (${meta})` : maskGiftCardCode(gc.obfuscatedCode);
    } else if (giftCardStampLabels.length > 1) {
      contactStamp.lastGiftCardUsed = `${giftCardStampLabels.join(', ')}${orderSuffix}`;
    }

    if (contactId && Object.keys(contactStamp).length > 0) {
      await stampContactPromoTraceability(contactId, contactStamp);
    }
  } catch (error) {
    console.warn('Promo order-paid traceability failed', error instanceof Error ? error.name : 'unknown');
  }
}

const RESTORABLE_COUPON_KINDS = new Set<string>(['WINGMAN_REFERRAL', 'LOYALTY_VOUCHER', 'PROMO_COUPON']);

/**
 * Best-effort Wix Dashboard traceability for canceled/refunded orders:
 * marks matching `PromoAndReferralLedger` rows for `orderId` as `REVERSED`, restores one use on
 * exhausted single-use coupons redeemed by this flight (`restoredForOrder:<orderId>` idempotency),
 * and updates `Wingman Status` on the Contact when a Wingman referral was involved. Never throws.
 */
export async function recordOrderReversedTraceability(event: WixOrderWebhookEvent, now: Date = new Date()): Promise<void> {
  if (!getManagedWixAppCredentials()) return;
  const reversedAt = now.toISOString();
  const orderSuffix = formatOrderRefSuffix(event.orderNumber);
  const restoredNote = `restoredForOrder:${event.orderId}`;
  const tryRestoreCoupon = async (code: string): Promise<boolean> => {
    try { return (await restoreUsedWixCouponByCode(code)) === 'restored'; }
    catch (error) { console.warn('Coupon restore on order reversal failed', error instanceof Error ? error.name : 'unknown'); return false; }
  };
  try {
    const existingRows = await queryPromoLedgerItems({ orderId: { $eq: event.orderId } }, 10);
    let isWingman = event.appliedCouponCodes.some((code) => WINGMAN_CODE_RE.test(code));
    let ledgerContactId: string | undefined;

    for (const row of existingRows) {
      const kind = typeof row.data.instrumentKind === 'string' ? row.data.instrumentKind : '';
      if (kind === 'GIFT_CERTIFICATE') continue;
      if (kind === 'WINGMAN_REFERRAL') isWingman = true;
      if (!ledgerContactId && typeof row.data.customerContactId === 'string' && row.data.customerContactId.trim()) {
        ledgerContactId = row.data.customerContactId.trim();
      }
      const rowStatus = typeof row.data.status === 'string' ? row.data.status.toUpperCase() : '';
      const rowCode = typeof row.data.code === 'string' ? row.data.code.trim() : '';
      const rowNotes = typeof row.data.notes === 'string' ? row.data.notes : '';
      const alreadyRestored = rowNotes.includes(restoredNote);
      if (alreadyRestored && (kind === 'LOYALTY_VOUCHER' || kind === 'WINGMAN_REFERRAL')) continue;
      const shouldRestore = RESTORABLE_COUPON_KINDS.has(kind) && rowStatus === 'REDEEMED' && rowCode && !alreadyRestored;
      const restored = shouldRestore ? await tryRestoreCoupon(rowCode) : false;
      const keepIssued = restored && (kind === 'LOYALTY_VOUCHER' || kind === 'WINGMAN_REFERRAL');
      await upsertPromoLedgerEntry({
        status: keepIssued ? 'ISSUED' : 'REVERSED', orderId: event.orderId, reversedAt, existingItem: row,
        ...(event.orderNumber ? { orderNumber: event.orderNumber } : {}),
        ...(restored ? { notes: restoredNote } : {}),
      });
    }
    // Restore any SDGC-* Flight Gift Certificate coupon redeemed on this canceled flight order
    // (purchase orders are handled exclusively by revokeGiftCertificateOrderReversed).
    for (const rawCode of event.appliedCouponCodes) {
      if (!GIFT_CERTIFICATE_CODE_RE.test(rawCode)) continue;
      const certRows = await queryPromoLedgerItems({ code: { $eq: rawCode.trim() }, instrumentKind: { $eq: 'GIFT_CERTIFICATE' } }, 5);
      const certRow = certRows[0];
      if (!certRow) continue;
      const certStatus = String(certRow.data.status ?? '').toUpperCase();
      const certNotes = String(certRow.data.notes ?? '');
      if (certRow.data.orderId === event.orderId || certStatus !== 'REDEEMED') continue;
      if (!certNotes.includes(`redeemedOrder:${event.orderId}`) || certNotes.includes(restoredNote)) continue;
      if (await tryRestoreCoupon(rawCode)) {
        await upsertPromoLedgerEntry({
          existingItem: certRow, code: rawCode.trim(), instrumentKind: 'GIFT_CERTIFICATE',
          status: 'ISSUED', reversedAt, notes: restoredNote,
        });
      }
    }
    const contactId = event.contactId?.trim() || ledgerContactId;
    if (isWingman && contactId) {
      await stampContactPromoTraceability(contactId, { wingmanStatus: `REVERSED${orderSuffix}` });
    }
  } catch (error) {
    console.warn('Promo order-reversed traceability failed', error instanceof Error ? error.name : 'unknown');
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
  buyerName?: string; referrerContactId: string; referrerEmail?: string; payoutGiftCardId: string; now: Date;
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
      ...(existing ? { existingItem: existing } : {}),
    });
    if (input.buyerContactId) {
      await stampContactPromoTraceability(input.buyerContactId, { wingmanStatus: 'PAYOUT_SENT' });
    }
  } catch (error) {
    console.warn('Wingman payout traceability failed', error instanceof Error ? error.name : 'unknown');
  }
}
