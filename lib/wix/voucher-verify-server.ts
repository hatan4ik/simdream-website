import 'server-only';

import { z } from 'zod';
import { AVAILABILITY_TOTAL_TIMEOUT_MS, UPSTREAM_READ_TIMEOUT_MS } from '@/lib/http/timeouts';
import {
  getManagedWixAppAuthEpoch,
  getManagedWixAppCredentials,
  getManagedWixAppToken,
  invalidateManagedWixAppToken,
  WixManagedAppAuthError,
} from './managed-app-auth';
import type { VerifiedVoucherOrCodeResult } from './verify-voucher-or-code';

const GIFT_CARDS_SEARCH_URL = 'https://www.wixapis.com/gift-cards/v1/gift-cards/search';
const COUPONS_QUERY_URL = 'https://www.wixapis.com/stores/v2/coupons/query';
const COUPON_PAGE_LIMIT = 100;
const MAX_COUPON_PAGES = 20;
const COUPON_CACHE_TTL_MS = 60_000;

const giftCardSearchResponseSchema = z
  .object({
    giftCards: z
      .array(
        z
          .object({
            code: z.string().optional(),
            codeSuffix: z.string().optional(),
            status: z.string().optional(),
            expirationDate: z.string().nullable().optional(),
            balance: z.object({ amount: z.union([z.string(), z.number()]).optional() }).loose().optional(),
            initialValue: z.object({ amount: z.union([z.string(), z.number()]).optional() }).loose().optional(),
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
    percentOffRate: z.union([z.number(), z.string()]).nullable().optional(),
    moneyOffAmount: z.union([z.number(), z.string()]).nullable().optional(),
    startTime: z.union([z.number(), z.string()]).nullable().optional(),
    expirationTime: z.union([z.number(), z.string()]).nullable().optional(),
    usageLimit: z.number().nullable().optional(),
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
            expirationTime: z.union([z.number(), z.string()]).nullable().optional(),
            specification: couponSpecSchema.optional(),
          })
          .loose()
      )
      .default([]),
    totalResults: z.number().optional(),
  })
  .loose();

export class WixVoucherVerifyUnavailableError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message);
    this.name = 'WixVoucherVerifyUnavailableError';
  }
}

function parseNonNegativeAmount(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) && value >= 0 ? value : null;
  if (typeof value === 'string' && value.trim()) {
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
  }
  return null;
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

async function postReadOnlyWixJson(url: string, body: unknown, forceRefresh = false): Promise<Response> {
  const creds = getManagedWixAppCredentials();
  if (!creds) {
    throw new WixVoucherVerifyUnavailableError(
      'Wix managed app credentials are required for read-only code verification.',
      503
    );
  }
  let token: string;
  try {
    token = await getManagedWixAppToken(creds, forceRefresh);
  } catch (error) {
    if (error instanceof WixManagedAppAuthError) {
      throw new WixVoucherVerifyUnavailableError(error.message, error.status);
    }
    throw error;
  }

  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: token,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(UPSTREAM_READ_TIMEOUT_MS),
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'TimeoutError') {
      throw new WixVoucherVerifyUnavailableError('Wix verification read timed out.', 504);
    }
    throw new WixVoucherVerifyUnavailableError('Wix verification request failed.', 502);
  }

  if (response.status === 401 && !forceRefresh) {
    invalidateManagedWixAppToken();
    return postReadOnlyWixJson(url, body, true);
  }
  return response;
}

async function lookupWixGiftCard(normalizedCode: string, nowMs: number): Promise<VerifiedVoucherOrCodeResult | null> {
  const response = await postReadOnlyWixJson(GIFT_CARDS_SEARCH_URL, {
    search: {
      filter: { code: { $eq: normalizedCode } },
      paging: { limit: 5 },
    },
  });
  if (!response.ok) {
    throw new WixVoucherVerifyUnavailableError(`Wix Gift Cards search returned HTTP ${response.status}.`, response.status);
  }
  const parsed = giftCardSearchResponseSchema.parse(await response.json());
  for (const card of parsed.giftCards) {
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

type WixCouponRecord = z.infer<typeof couponsQueryResponseSchema>['coupons'][number];

let couponCatalogCache: { epoch: number; expiresAtMs: number; coupons: WixCouponRecord[] } | null = null;

async function fetchAllWixCoupons(): Promise<WixCouponRecord[]> {
  const epoch = getManagedWixAppAuthEpoch();
  const nowRealMs = Date.now();
  if (couponCatalogCache && couponCatalogCache.epoch === epoch && nowRealMs < couponCatalogCache.expiresAtMs) {
    return couponCatalogCache.coupons;
  }

  const allCoupons: WixCouponRecord[] = [];
  let offset = 0;
  const startedAt = Date.now();
  let completed = false;
  for (let page = 0; page < MAX_COUPON_PAGES; page += 1) {
    if (Date.now() - startedAt > AVAILABILITY_TOTAL_TIMEOUT_MS) {
      throw new WixVoucherVerifyUnavailableError(
        `Wix Coupons query took longer than ${AVAILABILITY_TOTAL_TIMEOUT_MS} ms across its pages.`,
        504
      );
    }
    const response = await postReadOnlyWixJson(COUPONS_QUERY_URL, {
      query: { paging: { limit: COUPON_PAGE_LIMIT, offset } },
    });
    if (!response.ok) {
      throw new WixVoucherVerifyUnavailableError(`Wix Coupons query returned HTTP ${response.status}.`, response.status);
    }
    const parsed = couponsQueryResponseSchema.parse(await response.json());
    allCoupons.push(...parsed.coupons);
    offset += parsed.coupons.length;
    if (parsed.coupons.length < COUPON_PAGE_LIMIT || (typeof parsed.totalResults === 'number' && offset >= parsed.totalResults)) {
      completed = true;
      break;
    }
  }
  if (!completed) {
    throw new WixVoucherVerifyUnavailableError(
      `Wix Coupons query exceeded the safe ${MAX_COUPON_PAGES}-page catalog limit.`,
      502
    );
  }
  if (getManagedWixAppAuthEpoch() === epoch) {
    couponCatalogCache = {
      epoch,
      expiresAtMs: Date.now() + COUPON_CACHE_TTL_MS,
      coupons: allCoupons,
    };
  }
  return allCoupons;
}

async function lookupWixCoupon(normalizedCode: string, nowMs: number): Promise<VerifiedVoucherOrCodeResult | null> {
  const coupons = await fetchAllWixCoupons();
  for (const coupon of coupons) {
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
    return {
      kind: 'wix-coupon',
      code: rawCouponCode,
      ...(percentageOff !== null && percentageOff > 0 ? { percentageOff } : {}),
      ...(discountIls !== null && discountIls > 0 ? { discountIls } : {}),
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
  const normalizedCode = rawCode.trim().toUpperCase();
  if (!normalizedCode) return null;
  if (!getManagedWixAppCredentials()) {
    throw new WixVoucherVerifyUnavailableError(
      'Wix managed app credentials are required for read-only code verification.',
      503
    );
  }

  const nowMs = now.getTime();
  // Query Gift Card first (single exact lookup) so valid gift cards skip the multi-page coupon scan.
  let giftCardError: unknown = null;
  try {
    const giftCard = await lookupWixGiftCard(normalizedCode, nowMs);
    if (giftCard) return giftCard;
  } catch (error) {
    giftCardError = error;
  }

  let couponError: unknown = null;
  try {
    const coupon = await lookupWixCoupon(normalizedCode, nowMs);
    if (coupon) return coupon;
  } catch (error) {
    couponError = error;
  }

  if (giftCardError) throw giftCardError;
  if (couponError) throw couponError;

  return null;
}
