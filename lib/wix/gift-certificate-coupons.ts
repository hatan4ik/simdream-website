import 'server-only';

import { z } from 'zod';
import {
  giftCertificateValidityDateYmd,
  type GiftCertificatePackageId,
} from '@/lib/catalog/gift-voucher-packages';
import { cancelResponseBody } from '@/lib/http/timeouts';
import { israelLocalToInstant } from '@/lib/scheduler/israel-clock';
import { importHmacKey, signHmacSha256 } from '@/lib/security/web-crypto';
import {
  formatGiftCertificateCodeFromBytes,
  generateGiftCertificateCode,
} from './gift-certificate-codec';
import { getWixLoyaltyCliWebhookSecret, getWixLoyaltyReferralSecret } from './loyalty-config';
import {
  fetchManagedWixApi,
  fetchManagedWixJson,
  getManagedWixAppCredentials,
  WixUpstreamError,
} from './managed-app-auth';

const WIX_COUPONS_BASE_URL = 'https://www.wixapis.com/stores/v2/coupons';
const WIX_COUPONS_QUERY_URL = 'https://www.wixapis.com/stores/v2/coupons/query';
const GIFT_CERT_COUPON_NAME_MAX_LEN = 50;
const DUPLICATE_COUPON_RE = /duplicate|already\s*exists|unique|conflict/i;
const MAX_CODE_MINT_ATTEMPTS = 4;

const createCouponResponseSchema = z
  .object({
    id: z.string().optional(),
    coupon: z.object({ id: z.string().optional(), _id: z.string().optional() }).loose().optional(),
  })
  .loose();

const queryCouponsResponseSchema = z
  .object({
    coupons: z
      .array(
        z
          .object({
            id: z.string().optional(),
            _id: z.string().optional(),
            expired: z.boolean().optional(),
            specification: z
              .object({
                code: z.string().optional(),
                tags: z.array(z.string()).optional(),
                active: z.boolean().optional(),
                usageLimit: z.number().optional(),
                limitPerCustomer: z.number().optional(),
              })
              .loose()
              .optional(),
            numberOfUsages: z.number().optional(),
          })
          .loose()
      )
      .default([]),
    totalResults: z.number().optional(),
  })
  .loose();

const COUPON_CODE_QUERY_BATCH_SIZE = 100;
const COUPON_QUERY_MAX_PAGES = 5;

export interface WixCouponLiveStatus {
  id: string;
  code: string;
  active: boolean;
  expired: boolean;
  numberOfUsages: number;
  usageLimit?: number;
}

/**
 * Queries live Wix Coupons V2 status for up to N codes using the documented
 * `specification.code: { $hasSome }` filter (chunks <= 100, offset pagination).
 * Keys are uppercase coupon codes; missing codes are omitted from the returned map.
 */
export async function queryWixCouponsByCodes(
  codes: readonly string[]
): Promise<Map<string, WixCouponLiveStatus>> {
  const uniqueCodes = [...new Set(codes.map((c) => c.trim().toUpperCase()).filter(Boolean))];
  const byCode = new Map<string, WixCouponLiveStatus>();
  if (uniqueCodes.length === 0 || !getManagedWixAppCredentials()) return byCode;

  for (let i = 0; i < uniqueCodes.length; i += COUPON_CODE_QUERY_BATCH_SIZE) {
    const chunk = uniqueCodes.slice(i, i + COUPON_CODE_QUERY_BATCH_SIZE);
    let offset = 0;
    for (let page = 0; page < COUPON_QUERY_MAX_PAGES; page += 1) {
      const parsed = await fetchManagedWixJson(WIX_COUPONS_QUERY_URL, {
        method: 'POST',
        body: {
          query: {
            filter: JSON.stringify({ 'specification.code': { $hasSome: chunk } }),
            paging: { limit: COUPON_CODE_QUERY_BATCH_SIZE, offset },
          },
        },
        readOnly: true,
        onError: (status, message) => new WixUpstreamError(message, status),
        operation: 'Wix Coupons live status query',
        parse: queryCouponsResponseSchema,
      });

      for (const entry of parsed.coupons) {
        const rawCode = entry.specification?.code?.trim().toUpperCase();
        if (!rawCode) continue;
        const candidate: WixCouponLiveStatus = {
          id: (entry.id ?? entry._id ?? '').trim(),
          code: rawCode,
          active: entry.specification?.active !== false,
          expired: entry.expired === true,
          numberOfUsages: typeof entry.numberOfUsages === 'number' && Number.isFinite(entry.numberOfUsages) ? entry.numberOfUsages : 0,
          ...(typeof entry.specification?.usageLimit === 'number' ? { usageLimit: entry.specification.usageLimit } : {}),
        };
        const existing = byCode.get(rawCode);
        if (!existing) {
          byCode.set(rawCode, candidate);
        } else if (existing.numberOfUsages === 0 && (candidate.numberOfUsages > 0 || (candidate.active && !candidate.expired && (!existing.active || existing.expired)))) {
          byCode.set(rawCode, candidate);
        }
      }

      offset += parsed.coupons.length;
      const total = typeof parsed.totalResults === 'number' ? parsed.totalResults : 0;
      if (parsed.coupons.length < COUPON_CODE_QUERY_BATCH_SIZE || (total > 0 && offset >= total)) break;
    }
  }
  return byCode;
}

function resolveGiftCertificateHmacSecret(): string | null {
  const configured =
    getWixLoyaltyCliWebhookSecret() ??
    getWixLoyaltyReferralSecret() ??
    process.env.WIX_BIRTHDAY_CLAIM_SECRET?.trim() ??
    process.env.WIX_LOYALTY_REFERRAL_SECRET?.trim();
  if (configured) return configured;
  return getManagedWixAppCredentials()?.clientSecret.trim() || null;
}

async function deriveDeterministicGiftCertificateCode(input: {
  orderId: string;
  lineIdx: number;
  unitIdx: number;
  durationMinutes: number;
  attempt: number;
}): Promise<string> {
  const secret = resolveGiftCertificateHmacSecret();
  if (!secret) return generateGiftCertificateCode(input.durationMinutes);
  const key = await importHmacKey(secret, ['sign']);
  const baseMsg = `giftcert:${input.orderId}:${input.lineIdx}:${input.unitIdx}`;
  const payload = input.attempt > 0 ? `${baseMsg}:${input.attempt}` : baseMsg;
  const digest = await signHmacSha256(key, payload);
  return formatGiftCertificateCodeFromBytes(input.durationMinutes, digest);
}

async function lookupExistingCouponByCode(
  code: string,
  expectedOrderId: string
): Promise<{ status: 'matched'; couponId: string } | { status: 'different-order' } | { status: 'not-found' }> {
  const parsed = await fetchManagedWixJson(WIX_COUPONS_QUERY_URL, {
    method: 'POST',
    body: {
      query: {
        filter: JSON.stringify({ 'specification.code': { $eq: code } }),
        paging: { limit: 5 },
      },
    },
    readOnly: true,
    onError: (status, message) => new WixUpstreamError(message, status),
    operation: 'Wix Gift Certificate duplicate coupon lookup',
    parse: queryCouponsResponseSchema,
  });

  const normalized = code.trim().toUpperCase();
  const matched = parsed.coupons.find(
    (entry) => (entry.specification?.code ?? '').trim().toUpperCase() === normalized
  );
  if (!matched) return { status: 'not-found' };

  const tags = matched.specification?.tags ?? [];
  const orderTag = tags.find((t) => t.startsWith('order:'));
  if (orderTag !== `order:${expectedOrderId}`) {
    return { status: 'different-order' };
  }
  const couponId = (matched.id ?? matched._id ?? '').trim();
  return couponId ? { status: 'matched', couponId } : { status: 'not-found' };
}

/**
 * Mints (or recovers on cross-isolate duplicate) a single-use, 2-year, 100%-off
 * Bookings-service-scoped Wix Coupon V2 using a deterministic HMAC-SHA-256 code.
 */
export async function mintWixGiftCertificateCoupon(input: {
  orderId: string;
  orderNumber?: string;
  lineIdx: number;
  unitIdx: number;
  packageId: GiftCertificatePackageId;
  durationMinutes: number;
  wixServiceId: string;
  nowMs: number;
}): Promise<{ couponId: string; code: string; expiresAtIso: string }> {
  const validityYmd = giftCertificateValidityDateYmd(new Date(input.nowMs));
  const expiresDate = israelLocalToInstant(validityYmd, '23:59:59');
  const expiresMs = expiresDate.getTime();
  const expiresAtIso = expiresDate.toISOString();
  const orderLabel = input.orderNumber?.trim() ? `#${input.orderNumber.trim()}` : input.orderId.slice(0, 12);
  const couponName = `Gift Cert ${input.durationMinutes}m | Order ${orderLabel}`.slice(0, GIFT_CERT_COUPON_NAME_MAX_LEN);

  for (let attempt = 0; attempt < MAX_CODE_MINT_ATTEMPTS; attempt++) {
    const code = await deriveDeterministicGiftCertificateCode({
      orderId: input.orderId,
      lineIdx: input.lineIdx,
      unitIdx: input.unitIdx,
      durationMinutes: input.durationMinutes,
      attempt,
    });
    const specification = {
      name: couponName,
      code,
      active: true,
      startTime: String(input.nowMs),
      expirationTime: String(expiresMs),
      scope: {
        namespace: 'bookings',
        group: { name: 'service', entityId: input.wixServiceId },
      },
      percentOffRate: 100,
      usageLimit: 1,
      limitedToOneItem: true,
      tags: ['gift-certificate', `pkg:${input.packageId}`, `order:${input.orderId}`],
    };

    const response = await fetchManagedWixApi(WIX_COUPONS_BASE_URL, {
      method: 'POST',
      body: { specification },
      readOnly: false,
      onError: (status, message) => new WixUpstreamError(message, status),
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      const isDuplicate =
        (response.status === 400 || response.status === 409) &&
        (response.status === 409 || DUPLICATE_COUPON_RE.test(errText));
      if (isDuplicate) {
        const recovered = await lookupExistingCouponByCode(code, input.orderId);
        if (recovered.status === 'matched') return { couponId: recovered.couponId, code, expiresAtIso };
        if (recovered.status === 'different-order') continue;
        throw new WixUpstreamError('Duplicate Gift Certificate coupon could not be verified yet; retry required.', 503);
      }
      throw new WixUpstreamError(`Wix Gift Certificate coupon creation returned HTTP ${response.status}.`, response.status);
    }

    const parsed = createCouponResponseSchema.safeParse(await response.json().catch(() => null));
    const couponId = parsed.success ? (parsed.data.id ?? parsed.data.coupon?.id ?? parsed.data.coupon?._id ?? '').trim() : '';
    if (!couponId) {
      throw new WixUpstreamError('Wix Gift Certificate coupon creation returned no coupon ID.', 502);
    }
    return { couponId, code, expiresAtIso };
  }

  throw new WixUpstreamError('Failed to generate a unique Gift Certificate coupon code.', 409);
}

/** Deactivates a Wix Gift Certificate coupon (`PATCH active: false`); tolerates 404, throws on other errors. */
export async function deactivateWixGiftCertificateCoupon(couponId: string): Promise<void> {
  const response = await fetchManagedWixApi(
    `${WIX_COUPONS_BASE_URL}/${encodeURIComponent(couponId)}`,
    {
      method: 'PATCH',
      body: { fieldMask: { paths: ['active'] }, specification: { active: false } },
      readOnly: false,
    }
  );
  await cancelResponseBody(response);
  if (!response.ok && response.status !== 404) {
    throw new WixUpstreamError(
      `Gift certificate coupon deactivation returned HTTP ${response.status}.`,
      response.status
    );
  }
}

type RestoreWixCouponResult = 'restored' | 'not-found' | 'inactive' | 'not-limited' | 'still-available';

/**
 * Restores one use on an exhausted, active, usage-limited Wix Coupon V2 when the flight order
 * that redeemed it is canceled/refunded (`numberOfUsages` is read-only in Wix, so we bump
 * `usageLimit` — and `limitPerCustomer` when set — by 1 above `numberOfUsages` via `fieldMask`).
 * Never resurrects manually deactivated (`active: false`) coupons.
 */
export async function restoreUsedWixCouponByCode(code: string): Promise<RestoreWixCouponResult> {
  const normalized = code.trim().toUpperCase();
  if (!normalized || !getManagedWixAppCredentials()) return 'not-found';

  const parsed = await fetchManagedWixJson(WIX_COUPONS_QUERY_URL, {
    method: 'POST',
    body: { query: { filter: JSON.stringify({ 'specification.code': { $eq: normalized } }), paging: { limit: 5 } } },
    readOnly: true,
    onError: (status, message) => new WixUpstreamError(message, status),
    operation: 'Wix coupon restore lookup',
    parse: queryCouponsResponseSchema,
  });

  const matched = parsed.coupons.find(
    (entry) => (entry.specification?.code ?? '').trim().toUpperCase() === normalized
  );
  const couponId = (matched?.id ?? matched?._id ?? '').trim();
  const spec = matched?.specification;
  if (!matched || !couponId || !spec) return 'not-found';
  if (spec.active === false) return 'inactive';
  if (typeof spec.usageLimit !== 'number' || spec.usageLimit <= 0) return 'not-limited';
  const usedCount = typeof matched.numberOfUsages === 'number' && Number.isFinite(matched.numberOfUsages) ? matched.numberOfUsages : 0;
  if (usedCount < spec.usageLimit) return 'still-available';

  const hasPerCustomer =
    typeof spec.limitPerCustomer === 'number' &&
    spec.limitPerCustomer > 0 &&
    spec.limitPerCustomer === spec.usageLimit;
  const fieldPaths = hasPerCustomer ? ['active', 'usageLimit', 'limitPerCustomer'] : ['active', 'usageLimit'];
  // shortcut: Wix Coupons V2 lacks If-Match/revision guards; single-use codes are safe,
  // while concurrent reversals on a shared PROMO_COUPON have a read-modify-write window.
  const response = await fetchManagedWixApi(
    `${WIX_COUPONS_BASE_URL}/${encodeURIComponent(couponId)}`,
    {
      method: 'PATCH',
      body: {
        fieldMask: { paths: fieldPaths },
        specification: {
          active: true,
          usageLimit: usedCount + 1,
          ...(hasPerCustomer ? { limitPerCustomer: (spec.limitPerCustomer ?? 0) + 1 } : {}),
        },
      },
      readOnly: false,
    }
  );
  await cancelResponseBody(response);
  if (!response.ok) {
    throw new WixUpstreamError(`Wix coupon restore returned HTTP ${response.status}.`, response.status);
  }
  return 'restored';
}
