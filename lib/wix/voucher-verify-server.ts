import 'server-only';

import { z } from 'zod';
import { packageIdForWixService } from './catalog';
import { fetchManagedWixJson, getManagedWixAppCredentials, WixUpstreamError } from './managed-app-auth';
import { numericLike, parseMoneyNumber } from './schemas';
import type { VerifiedVoucherOrCodeResult } from './verify-voucher-or-code';

const GIFT_CARDS_SEARCH_URL = 'https://www.wixapis.com/gift-cards/v1/gift-cards/search';
const COUPONS_QUERY_URL = 'https://www.wixapis.com/stores/v2/coupons/query';
const COUPON_QUERY_LIMIT = 10;

const giftCardSearchResponseSchema = z
  .object({
    giftCards: z
      .array(
        z
          .object({
            code: z.string().optional(),
            codeSuffix: z.string().optional(),
            status: z.string().optional(),
            disabledDate: z.string().nullable().optional(),
            expirationDate: z.string().nullable().optional(),
            balance: z.object({ amount: numericLike.optional() }).loose().optional(),
            initialValue: z.object({ amount: numericLike.optional() }).loose().optional(),
          })
          .loose()
      )
      .default([]),
  })
  .loose();

const couponSpecSchema = z
  .object({
    code: z.string().optional(),
    active: z.boolean().nullable().optional(),
    percentOffRate: numericLike.nullable().optional(),
    moneyOffAmount: numericLike.nullable().optional(),
    startTime: numericLike.nullable().optional(),
    expirationTime: numericLike.nullable().optional(),
    usageLimit: z.number().nullable().optional(),
    scope: z
      .object({
        namespace: z.string().optional(),
        group: z
          .object({
            name: z.string().optional(),
            entityId: z.string().optional(),
          })
          .loose()
          .optional(),
      })
      .loose()
      .optional(),
  })
  .loose();

const couponsQueryResponseSchema = z
  .object({
    coupons: z
      .array(
        z
          .object({
            code: z.string().optional(),
            active: z.boolean().nullable().optional(),
            expired: z.boolean().nullable().optional(),
            numberOfUsages: z.number().nullable().optional(),
            expirationTime: numericLike.nullable().optional(),
            specification: couponSpecSchema.optional(),
          })
          .loose()
      )
      .default([]),
    totalResults: z.number().optional(),
  })
  .loose();

export class WixVoucherVerifyUnavailableError extends WixUpstreamError {}

const onVoucherVerifyError = (status: number, message: string) => new WixVoucherVerifyUnavailableError(message, status);

function parseNonNegativeAmount(value: unknown): number | null {
  const num = parseMoneyNumber(value);
  return num !== undefined && num >= 0 ? num : null;
}

function parseTimestampMs(value: number | string | null | undefined): number | null {
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || value <= 0) return null;
    return value < 1e12 ? value * 1000 : value;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return null;
    if (/^\d+$/.test(trimmed)) {
      const numeric = Number(trimmed);
      if (!Number.isFinite(numeric) || numeric <= 0) return null;
      return numeric < 1e12 ? numeric * 1000 : numeric;
    }
    const parsed = Date.parse(trimmed);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  }
  return null;
}

function maskedGiftCardCode(rawCode: string, wixCode?: string, codeSuffix?: string): string {
  if (wixCode && wixCode.includes('*') && !wixCode.includes(rawCode)) return wixCode;
  const suffix = codeSuffix?.trim() || rawCode.slice(-4);
  return `****${suffix}`;
}

async function lookupWixGiftCard(normalizedCode: string, nowMs: number): Promise<VerifiedVoucherOrCodeResult | null> {
  const parsed = await fetchManagedWixJson(GIFT_CARDS_SEARCH_URL, {
    method: 'POST',
    body: { search: { filter: { code: { $eq: normalizedCode } }, paging: { limit: 5 } } },
    readOnly: true,
    onError: onVoucherVerifyError,
    operation: 'Wix Gift Cards search',
    parse: giftCardSearchResponseSchema,
    rethrowParseErrors: true,
  });
  for (const card of parsed.giftCards) {
    if (card.disabledDate?.trim()) continue;
    if (card.status && card.status.toUpperCase() !== 'ACTIVE') continue;
    const expiryMs = parseTimestampMs(card.expirationDate);
    if (expiryMs !== null && expiryMs <= nowMs) continue;
    const balance = parseNonNegativeAmount(card.balance?.amount);
    if (balance === null || balance <= 0) continue;
    const initialValue = parseNonNegativeAmount(card.initialValue?.amount);
    return {
      kind: 'wix-gift-card',
      code: maskedGiftCardCode(normalizedCode, card.code, card.codeSuffix),
      currentBalanceIls: balance,
      ...(initialValue !== null && initialValue > 0 ? { initialValueIls: initialValue } : {}),
      ...(expiryMs !== null ? { expiryDate: new Date(expiryMs).toISOString() } : {}),
      isActive: true,
    };
  }
  return null;
}

async function lookupWixCoupon(
  rawTrimmed: string,
  normalizedCode: string,
  nowMs: number
): Promise<VerifiedVoucherOrCodeResult | null> {
  const codeVariants = Array.from(
    new Set([rawTrimmed, normalizedCode, rawTrimmed.toUpperCase(), rawTrimmed.toLowerCase()].filter(Boolean))
  );
  const parsed = await fetchManagedWixJson(COUPONS_QUERY_URL, {
    method: 'POST',
    body: {
      query: {
        filter: JSON.stringify({ 'specification.code': { $hasSome: codeVariants } }),
        paging: { limit: COUPON_QUERY_LIMIT },
      },
    },
    readOnly: true,
    onError: onVoucherVerifyError,
    operation: 'Wix Coupons query',
    parse: couponsQueryResponseSchema,
    rethrowParseErrors: true,
  });
  for (const coupon of parsed.coupons) {
    const spec = coupon.specification;
    const rawCouponCode = (spec?.code ?? coupon.code ?? '').trim();
    if (!rawCouponCode || rawCouponCode.toUpperCase() !== normalizedCode) continue;

    const isActiveFlag = spec?.active ?? coupon.active ?? true;
    if (!isActiveFlag || coupon.expired === true) continue;

    const startMs = parseTimestampMs(spec?.startTime);
    if (startMs !== null && startMs > nowMs) continue;

    const expirationMs = parseTimestampMs(spec?.expirationTime ?? coupon.expirationTime);
    if (expirationMs !== null && expirationMs <= nowMs) continue;

    if (
      typeof spec?.usageLimit === 'number' &&
      spec.usageLimit > 0 &&
      typeof coupon.numberOfUsages === 'number' &&
      coupon.numberOfUsages >= spec.usageLimit
    ) {
      continue;
    }

    const percentageOff = parseNonNegativeAmount(spec?.percentOffRate);
    const discountIls = parseNonNegativeAmount(spec?.moneyOffAmount);
    const scopedEntityId =
      spec?.scope?.namespace === 'bookings' && spec.scope.group?.name === 'service'
        ? spec.scope.group.entityId?.trim()
        : undefined;
    const scopedPackageId = scopedEntityId ? packageIdForWixService(scopedEntityId) ?? undefined : undefined;
    const isGiftCertificate = Boolean(
      /^SDGC-/i.test(rawCouponCode) || (scopedPackageId && percentageOff === 100)
    );
    return {
      kind: 'wix-coupon',
      code: rawCouponCode,
      ...(percentageOff !== null && percentageOff > 0 ? { percentageOff } : {}),
      ...(discountIls !== null && discountIls > 0 ? { discountIls } : {}),
      ...(scopedPackageId ? { scopedPackageId } : {}),
      ...(isGiftCertificate ? { isGiftCertificate: true } : {}),
      ...(expirationMs !== null ? { expiryDate: new Date(expirationMs).toISOString() } : {}),
      isActive: true,
    };
  }
  return null;
}

/**
 * Read-only server verification for Wix Gift Cards and Wix Coupons on `/vouchers`.
 * Never creates a Wix booking, Cart V2, or contact record. Returns `null` when
 * Wix confirms no active Gift Card or Coupon matches; throws when upstream reads fail.
 */
export async function verifyWixVoucherOrCouponCode(
  rawCode: string,
  now = new Date()
): Promise<VerifiedVoucherOrCodeResult | null> {
  const rawTrimmed = rawCode.trim();
  const normalizedCode = rawTrimmed.toUpperCase();
  if (!normalizedCode) return null;
  if (!getManagedWixAppCredentials()) {
    throw new WixVoucherVerifyUnavailableError(
      'Wix managed app credentials are required for read-only code verification.',
      503
    );
  }

  const nowMs = now.getTime();
  // Query Gift Card first (single exact lookup), then indexed Coupon query if no active gift card matches.
  let giftCardError: unknown = null;
  try {
    const giftCard = await lookupWixGiftCard(normalizedCode, nowMs);
    if (giftCard) return giftCard;
  } catch (error) {
    giftCardError = error;
  }

  let couponError: unknown = null;
  try {
    const coupon = await lookupWixCoupon(rawTrimmed, normalizedCode, nowMs);
    if (coupon) return coupon;
  } catch (error) {
    couponError = error;
  }

  if (giftCardError) throw giftCardError;
  if (couponError) throw couponError;

  return null;
}
