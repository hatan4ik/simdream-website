import 'server-only';

import { z } from 'zod';
import { createTtlCache } from '@/lib/cache/ttl-cache';
import { AVAILABILITY_TOTAL_TIMEOUT_MS, cancelResponseBody, UPSTREAM_READ_TIMEOUT_MS } from '@/lib/http/timeouts';
import {
  FLIGHT_VOUCHER_BY_RANK, PLAN_VOUCHER_BY_RANK, PLAN_VOUCHER_CONVERSION_TIERS,
  PLAN_VOUCHER_MIN_ORDER_ILS, PROMOCODE_CONVERSION_TIERS, PROMOCODE_MIN_ORDER_ILS, type CrewRankId,
} from '@/lib/loyalty/loyalty-rules';
import { sha256Hex } from '@/lib/security/web-crypto';
import { getWixLoyaltyAccountByContactId, resolveLiveWixAccountRank } from './loyalty';
import { fetchWixRest } from './http';
import { fetchManagedWixApi, fetchManagedWixJson, formatBearerHeader, getManagedWixAppAuthEpoch, WixUpstreamError } from './managed-app-auth';
import { paginateWixCursor } from './pagination';
import { upsertPromoLedgerEntry } from './promo-traceability-ledger';
import { cursorMetaSchema, moneyLike, numericLike, parseMoneyNumber } from './schemas';

const WIX_LOYALTY_REWARDS_URL = 'https://www.wixapis.com/loyalty-rewards/v1/rewards';
const WIX_LOYALTY_REDEEM_MY_COUPON_URL = 'https://www.wixapis.com/loyalty-coupons/v1/coupons/redeem-my-coupon';
const WIX_LOYALTY_CREATE_COUPON_URL = 'https://www.wixapis.com/loyalty-coupons/v1/coupons';
const WIX_LOYALTY_MY_COUPONS_URL = 'https://www.wixapis.com/loyalty-coupons/v1/coupons/my-coupons';
const WIX_LOYALTY_QUERY_COUPONS_URL = 'https://www.wixapis.com/loyalty-coupons/v1/coupons/query';
const REWARD_CACHE_TTL_MS = 5 * 60_000;
const IDEMPOTENCY_TTL_MS = 10 * 60_000;
const RECENT_COUPON_DUPLICATE_WINDOW_MS = 60_000;
const MAX_IDEMPOTENCY_ENTRIES = 500;
const MAX_COUPON_QUERY_PAGES = 5;
const INSUFFICIENT_POINTS_RE = /insufficient|not[\s_-]*enough|point|balance/i;

export type LoyaltyVoucherScope = 'flight' | 'plan';

export interface ConvertLoyaltyCouponResult {
  id?: string; code: string; amountIls: number; pointsSpent: number;
  scope: LoyaltyVoucherScope; minOrderIls: number; remainingBalanceIls: number;
}

export interface MemberLoyaltyVoucherRecord {
  id: string; code: string; name: string; amountIls: number;
  scope: 'flight' | 'plan' | 'other'; status: 'ACTIVE' | 'APPLIED' | 'PENDING' | 'ARCHIVED'; createdAt: string;
}

interface ResolvedVoucherSpec {
  scope: LoyaltyVoucherScope; amountIls: number; pointsCost: number; minOrderIls: number; wixNamespace: 'bookings' | 'pricingPlans';
}

export class WixLoyaltyInsufficientBalanceError extends Error {
  constructor(message = 'Insufficient Flight Points for this voucher tier.') { super(message); this.name = 'WixLoyaltyInsufficientBalanceError'; }
}
export class WixLoyaltyConversionError extends WixUpstreamError {}
export class WixLoyaltyDuplicateConversionError extends WixLoyaltyConversionError {
  readonly code = 'duplicate-request' as const;
  constructor(message = 'This voucher conversion request has already been processed.') { super(message, 409); }
}
export class WixLoyaltyTierMismatchError extends WixLoyaltyConversionError {
  readonly code = 'tier-mismatch' as const;
  constructor(message = 'Requested voucher amount does not match your current Crew Club rank tier.') { super(message, 409); }
}

const rewardItemSchema = z.object({
  id: z.string().optional(), _id: z.string().optional(), active: z.boolean().optional(), type: z.string().optional(),
  couponReward: z.object({
    scope: z.object({ namespace: z.string().optional() }).loose().optional(),
    minimumSubtotal: moneyLike.optional(),
    fixedAmount: z.object({ amount: numericLike.optional(), configsByTier: z.array(z.object({ tierId: z.string().optional(), amount: numericLike.optional(), costInPoints: numericLike.optional() }).loose()).optional() }).loose().optional(),
    pointsCost: numericLike.optional(),
  }).loose().optional(),
}).loose();
type RewardItem = z.infer<typeof rewardItemSchema>;
const listRewardsResponseSchema = z.object({ rewards: z.array(rewardItemSchema).default([]) }).loose();

const loyaltyCouponSchema = z.object({
  id: z.string().optional(), _id: z.string().optional(), status: z.string().optional(),
  rewardId: z.string().optional(), rewardName: z.string().optional(), createdDate: z.string().optional(), _createdDate: z.string().optional(),
  refundable: z.boolean().optional(),
  couponReference: z.object({
    code: z.string().optional(), name: z.string().optional(), deleted: z.boolean().optional(),
    specification: z.object({ name: z.string().optional(), moneyOffAmount: numericLike.optional(), minimumSubtotal: moneyLike.optional(), scope: z.object({ namespace: z.string().optional() }).loose().optional() }).loose().optional(),
  }).loose().optional(),
}).loose();
const redeemCouponResponseSchema = z.object({ coupon: loyaltyCouponSchema.optional() }).loose();
const listCouponsResponseSchema = z.object({ loyaltyCoupons: z.array(loyaltyCouponSchema).optional(), coupons: z.array(loyaltyCouponSchema).optional(), pagingMetadata: cursorMetaSchema.optional(), metadata: cursorMetaSchema.optional() }).loose();

const rewardsListCache = createTtlCache<string, RewardItem[]>({ maxEntries: 1, ttlMs: REWARD_CACHE_TTL_MS, epoch: getManagedWixAppAuthEpoch });
const conversionIdempotencyCache = createTtlCache<string, { status: 'pending' | 'done' }>({ maxEntries: MAX_IDEMPOTENCY_ENTRIES, ttlMs: IDEMPOTENCY_TTL_MS });

/** Test seam: clears the in-memory Wix Loyalty Rewards cache and conversion idempotency map. */
export function resetLoyaltyRewardCacheForTests(): void { rewardsListCache.clear(); conversionIdempotencyCache.clear(); }
/** Test seam: clears only the per-isolate coupon conversion idempotency map. */
export function resetLoyaltyCouponIdempotencyForTests(): void { conversionIdempotencyCache.clear(); }

const onConversionError = (status: number, message: string) => new WixLoyaltyConversionError(message, status);

function validateRequestedVoucherInputs(scope: LoyaltyVoucherScope, amountIls?: number): void {
  if (scope !== 'plan' && scope !== 'flight') throw new WixLoyaltyConversionError('Unsupported Crew Club voucher scope.', 400);
  const isPlan = scope === 'plan';
  const validTiers: readonly number[] = isPlan ? PLAN_VOUCHER_CONVERSION_TIERS : PROMOCODE_CONVERSION_TIERS;
  if (amountIls !== undefined && !validTiers.includes(amountIls)) {
    throw new WixLoyaltyConversionError(isPlan ? 'Unsupported Crew Club Flight Track voucher conversion tier.' : 'Unsupported Crew Club Flight voucher conversion tier.', 400);
  }
}

function resolveVoucherSpec(scope: LoyaltyVoucherScope, rankId: CrewRankId): ResolvedVoucherSpec {
  const isPlan = scope === 'plan';
  const byRank = isPlan ? PLAN_VOUCHER_BY_RANK : FLIGHT_VOUCHER_BY_RANK;
  const tierSpec = byRank[rankId] ?? byRank.cadet;
  return { scope, amountIls: tierSpec.amountIls, pointsCost: tierSpec.pointsCost, minOrderIls: isPlan ? PLAN_VOUCHER_MIN_ORDER_ILS : PROMOCODE_MIN_ORDER_ILS, wixNamespace: isPlan ? 'pricingPlans' : 'bookings' };
}

function rewardMatchesScope(reward: RewardItem, spec: ResolvedVoucherSpec): boolean {
  const ns = reward.couponReward?.scope?.namespace?.trim();
  if (ns) return ns === spec.wixNamespace;
  const minSub = parseMoneyNumber(reward.couponReward?.minimumSubtotal);
  return minSub !== undefined && Math.round(minSub) === spec.minOrderIls;
}

function rewardMatchesTierSpec(reward: RewardItem, spec: ResolvedVoucherSpec, tierId?: string | null): boolean {
  const fixed = reward.couponReward?.fixedAmount;
  if (fixed?.configsByTier?.length) {
    const tid = tierId?.trim();
    if (tid && fixed.configsByTier.some((t) => t.tierId?.trim() === tid)) return true;
    return fixed.configsByTier.some((t) => {
      const amt = parseMoneyNumber(t.amount), pts = parseMoneyNumber(t.costInPoints);
      return amt !== undefined && Math.round(amt) === spec.amountIls && (pts === undefined || Math.round(pts) === spec.pointsCost);
    });
  }
  const amt = parseMoneyNumber(fixed?.amount), pts = parseMoneyNumber(reward.couponReward?.pointsCost);
  return amt !== undefined && Math.round(amt) === spec.amountIls && (pts === undefined || Math.round(pts) === spec.pointsCost);
}

async function resolveLoyaltyRewardId(spec: ResolvedVoucherSpec, tierId?: string | null): Promise<string> {
  const envId = (spec.scope === 'flight' ? process.env.WIX_LOYALTY_FLIGHT_REWARD_ID : process.env.WIX_LOYALTY_PLAN_REWARD_ID)?.trim();
  if (envId) return envId;

  const rewards = await rewardsListCache.getOrLoad('default', async () =>
    (await fetchManagedWixJson(WIX_LOYALTY_REWARDS_URL, {
      method: 'GET',
      readOnly: true,
      onError: onConversionError,
      operation: 'Wix Loyalty Rewards lookup',
      parse: listRewardsResponseSchema,
    })).rewards
  );

  const scoped = rewards.filter((r) => Boolean((r.id ?? r._id ?? '').trim()) && r.active === true && r.type === 'COUPON_REWARD' && rewardMatchesScope(r, spec));
  const tid = tierId?.trim();
  const chosen = (tid ? scoped.find((r) => r.couponReward?.fixedAmount?.configsByTier?.some((t) => t.tierId?.trim() === tid)) : undefined) ?? scoped.find((r) => rewardMatchesTierSpec(r, spec, tid)) ?? scoped[0];
  const matched = chosen ? (chosen.id ?? chosen._id ?? '').trim() : '';
  if (!matched) throw new WixLoyaltyConversionError(`No active Wix Loyalty reward configured for ${spec.scope} voucher.`, 503);
  return matched;
}

/**
 * Atomically converts Crew Club Flight Points into a native tiered Wix Loyalty Coupon via
 * Wix Loyalty Rewards V1 + Loyalty Coupons V1 (single atomic call, Wix-generated code):
 * - `scope: 'flight'` (default): tiered ₪50/₪100/₪150/₪200 Wix Bookings coupon (min ₪450).
 * - `scope: 'plan'`: tiered ₪200/₪400/₪650/₪800 Wix Pricing Plans coupon (min ₪2,500).
 */
export async function convertWixLoyaltyCreditsToCoupon(input: {
  memberId: string; contactId: string; amountIls?: number; scope?: LoyaltyVoucherScope;
  idempotencyKey?: string; memberAccessToken?: string | null; customerEmail?: string; customerName?: string;
}): Promise<ConvertLoyaltyCouponResult> {
  const scope = input.scope ?? 'flight';
  validateRequestedVoucherInputs(scope, input.amountIls);
  const account = await getWixLoyaltyAccountByContactId(input.contactId, { strict: true, maxPages: 4 });
  if (!account) throw new WixLoyaltyInsufficientBalanceError();

  // Always derive tier from the live Wix Loyalty Account (`tier.name` -> `tier.points` -> 'cadet').
  const liveRankId: CrewRankId = resolveLiveWixAccountRank(account);
  const spec = resolveVoucherSpec(scope, liveRankId);
  if (input.amountIls !== undefined && input.amountIls !== spec.amountIls) {
    throw new WixLoyaltyTierMismatchError();
  }
  if (account.balanceIls < spec.pointsCost) throw new WixLoyaltyInsufficientBalanceError();

  const reqKey = input.idempotencyKey?.trim();
  let idemCacheKey: string | null = null;
  // shortcut: Wix Loyalty Coupons V1 exposes no idempotency header; per-isolate `conversionIdempotencyCache`
  // + 60s `hasRecentActiveCouponForReward` read covers single-isolate and sequential multi-isolate retries,
  // while simultaneous same-key requests hitting two distinct isolates before either commits can race.
  if (reqKey) {
    const nowMs = Date.now();
    idemCacheKey = await sha256Hex(`${account.accountId}:${reqKey}`, 12);
    if (conversionIdempotencyCache.get(idemCacheKey, nowMs)) throw new WixLoyaltyDuplicateConversionError();
    conversionIdempotencyCache.set(idemCacheKey, { status: 'pending' }, { nowMs });
  }

  let response: Response | null = null;
  try {
    const rewardId = await resolveLoyaltyRewardId(spec, account.tierId);
    if (await hasRecentActiveCouponForReward({ accountId: account.accountId, memberAccessToken: input.memberAccessToken, rewardId, spec, nowMs: Date.now() })) {
      if (idemCacheKey) conversionIdempotencyCache.set(idemCacheKey, { status: 'done' });
      throw new WixLoyaltyDuplicateConversionError();
    }
    const memberToken = input.memberAccessToken?.trim();
    if (memberToken) {
      try {
        // Deliberately no abort timeout on mutating coupon redemption POST.
        const memberRes = await fetchWixRest(WIX_LOYALTY_REDEEM_MY_COUPON_URL, {
          method: 'POST',
          headers: { Authorization: formatBearerHeader(memberToken) },
          body: { rewardId },
        });
        if (memberRes.status === 401 || memberRes.status === 403) await cancelResponseBody(memberRes);
        else response = memberRes;
      } catch {
        throw new WixLoyaltyConversionError('Wix loyalty coupon redemption request failed.', 502);
      }
    }
    if (!response) {
      response = await fetchManagedWixApi(WIX_LOYALTY_CREATE_COUPON_URL, {
        method: 'POST',
        body: { rewardId, loyaltyAccountId: account.accountId },
        readOnly: false,
        onError: onConversionError,
      });
    }

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      if ((response.status === 400 || response.status === 409 || response.status === 428) && INSUFFICIENT_POINTS_RE.test(errText)) {
        throw new WixLoyaltyInsufficientBalanceError();
      }
      throw new WixLoyaltyConversionError(`Wix loyalty coupon redemption returned HTTP ${response.status}.`, response.status);
    }
    // HTTP 2xx means Wix already spent points; lock idempotency key even if response parsing later fails.
    if (idemCacheKey) conversionIdempotencyCache.set(idemCacheKey, { status: 'done' });
  } catch (error) {
    if (idemCacheKey && !(error instanceof WixLoyaltyDuplicateConversionError)) conversionIdempotencyCache.delete(idemCacheKey);
    throw error;
  }

  let parsed: z.infer<typeof redeemCouponResponseSchema>;
  try {
    parsed = redeemCouponResponseSchema.parse(await response.json());
  } catch {
    throw new WixLoyaltyConversionError('Wix loyalty coupon redemption returned a malformed payload.', 502);
  }
  const code = parsed.coupon?.couponReference?.code?.trim() ?? '';
  if (!code) throw new WixLoyaltyConversionError('Wix loyalty coupon redemption response missing coupon code.', 502);

  const id = (parsed.coupon?.id ?? parsed.coupon?._id ?? '').trim();
  const rawMoneyOff = parsed.coupon?.couponReference?.specification?.moneyOffAmount;
  const parsedMoneyOff = rawMoneyOff !== undefined ? Number(rawMoneyOff) : NaN;
  const actualAmountIls = Number.isFinite(parsedMoneyOff) && parsedMoneyOff > 0 ? Math.round(parsedMoneyOff) : spec.amountIls;
  const tierTable = spec.scope === 'plan' ? PLAN_VOUCHER_BY_RANK : FLIGHT_VOUCHER_BY_RANK;
  const matchedTier = Object.values(tierTable).find((tier) => tier.amountIls === actualAmountIls);
  const pointsSpent = matchedTier ? matchedTier.pointsCost : spec.pointsCost;

  const refreshedAccount = await getWixLoyaltyAccountByContactId(input.contactId, { maxPages: 1 }).catch(() => null);
  const accountUpdated = Boolean(
    refreshedAccount &&
      (refreshedAccount.balanceIls < account.balanceIls ||
        (refreshedAccount.revision && account.revision && refreshedAccount.revision !== account.revision))
  );
  const remainingBalanceIls = accountUpdated && refreshedAccount
    ? refreshedAccount.balanceIls
    : Math.max(0, account.balanceIls - pointsSpent);

  await upsertPromoLedgerEntry({
    code, instrumentKind: 'LOYALTY_VOUCHER', status: 'ISSUED', customerContactId: input.contactId,
    ...(input.customerEmail?.trim() ? { customerEmail: input.customerEmail.trim() } : {}),
    ...(input.customerName?.trim() ? { customerName: input.customerName.trim() } : {}),
    discountIls: actualAmountIls, claimedAt: new Date().toISOString(),
    notes: `scope:${spec.scope}; pointsSpent:${pointsSpent}${id ? `; couponId:${id}` : ''}`,
  });

  return {
    ...(id ? { id } : {}), code, amountIls: actualAmountIls, pointsSpent,
    scope: spec.scope, minOrderIls: spec.minOrderIls, remainingBalanceIls,
  };
}

function mapLoyaltyCouponRecord(coupon: z.infer<typeof loyaltyCouponSchema>): MemberLoyaltyVoucherRecord | null {
  if (coupon.refundable === true) return null;
  const code = coupon.couponReference?.code?.trim() ?? '';
  if (!code) return null;
  const upper = coupon.status?.trim().toUpperCase();
  if (!coupon.couponReference?.deleted && upper === 'FAILED') return null;
  const status: MemberLoyaltyVoucherRecord['status'] = coupon.couponReference?.deleted
    ? 'ARCHIVED'
    : upper === 'ACTIVE' || upper === 'APPLIED' || upper === 'PENDING' || upper === 'ARCHIVED'
      ? upper
      : 'PENDING';

  const spec = coupon.couponReference?.specification;
  const ns = spec?.scope?.namespace;
  const name = coupon.rewardName?.trim() || coupon.couponReference?.name?.trim() || spec?.name?.trim() || '';
  const minSub = parseMoneyNumber(spec?.minimumSubtotal);
  const scope: MemberLoyaltyVoucherRecord['scope'] = ns === 'bookings' ? 'flight' : ns === 'pricingPlans' ? 'plan'
    : minSub !== undefined && Math.round(minSub) === PLAN_VOUCHER_MIN_ORDER_ILS ? 'plan'
    : minSub !== undefined && Math.round(minSub) === PROMOCODE_MIN_ORDER_ILS ? 'flight'
    : /^CREW-PLAN-/i.test(code) || /CREW-PLAN-/i.test(name) || /\btrack\b/i.test(name) ? 'plan'
    : /^CREW-/i.test(code) || /CREW-/i.test(name) || /\bflight\b/i.test(name) ? 'flight' : 'other';
  const rawMoneyOff = spec?.moneyOffAmount !== undefined ? Number(spec.moneyOffAmount) : NaN;
  const nameAmountMatch = /₪\s*(\d+)|\b(800|650|400|200|150|100|50)\b/.exec(name);
  const amountIls = Number.isFinite(rawMoneyOff) && rawMoneyOff > 0 ? Math.round(rawMoneyOff) : (nameAmountMatch ? Number(nameAmountMatch[1] ?? nameAmountMatch[2]) : 0);

  return { id: (coupon.id ?? coupon._id ?? code).trim(), code, name, amountIls, scope, status, createdAt: coupon.createdDate ?? coupon._createdDate ?? '' };
}

function nextCouponCursor(parsed: z.infer<typeof listCouponsResponseSchema>): string | undefined {
  const meta = parsed.pagingMetadata ?? parsed.metadata;
  const next = meta?.cursors?.next?.trim();
  return next && meta?.hasNext !== false ? next : undefined;
}

async function fetchRawMemberLoyaltyCoupons(input: {
  accountId?: string | null; memberAccessToken?: string | null; maxPages?: number; pageLimit?: number;
}): Promise<Array<z.infer<typeof loyaltyCouponSchema>>> {
  const maxPages = Math.max(1, input.maxPages ?? MAX_COUPON_QUERY_PAGES);
  const pageLimit = Math.max(1, Math.min(50, input.pageLimit ?? 50));
  let rawCoupons: Array<z.infer<typeof loyaltyCouponSchema>> | null = null;
  const memberToken = input.memberAccessToken?.trim();
  if (memberToken) {
    try {
      const { items } = await paginateWixCursor<z.infer<typeof loyaltyCouponSchema>>({
        maxPages,
        timeoutMs: AVAILABILITY_TOTAL_TIMEOUT_MS,
        fetchPage: async ({ cursor, remainingMs }) => {
          const url = cursor ? `${WIX_LOYALTY_MY_COUPONS_URL}?cursorPaging.cursor=${encodeURIComponent(cursor)}` : WIX_LOYALTY_MY_COUPONS_URL;
          const res = await fetchWixRest(url, {
            method: 'GET',
            headers: { Authorization: formatBearerHeader(memberToken) },
            timeoutMs: Math.min(UPSTREAM_READ_TIMEOUT_MS, remainingMs),
          });
          if (!res.ok) {
            await cancelResponseBody(res);
            throw new WixLoyaltyConversionError(`Wix Loyalty my-coupons returned HTTP ${res.status}.`, res.status);
          }
          const parsed = listCouponsResponseSchema.parse(await res.json());
          const next = nextCouponCursor(parsed);
          return { items: parsed.loyaltyCoupons ?? parsed.coupons ?? [], hasNext: Boolean(next), nextCursor: next };
        },
      });
      rawCoupons = items;
    } catch { rawCoupons = null; }
  }
  const accountId = input.accountId?.trim();
  if (rawCoupons === null && accountId) {
    const { items } = await paginateWixCursor<z.infer<typeof loyaltyCouponSchema>>({
      maxPages,
      timeoutMs: AVAILABILITY_TOTAL_TIMEOUT_MS,
      fetchPage: async ({ cursor, remainingMs }) => {
        const parsed = await fetchManagedWixJson(WIX_LOYALTY_QUERY_COUPONS_URL, {
          method: 'POST',
          body: { query: { filter: { accountId: { $eq: accountId } }, sort: [{ fieldName: 'createdDate', order: 'DESC' }], cursorPaging: cursor ? { limit: pageLimit, cursor } : { limit: pageLimit } } },
          readOnly: true,
          timeoutMs: Math.min(UPSTREAM_READ_TIMEOUT_MS, remainingMs),
          onError: onConversionError,
          operation: 'Wix Loyalty Coupons query',
          parse: listCouponsResponseSchema,
        });
        const next = nextCouponCursor(parsed);
        return { items: parsed.loyaltyCoupons ?? parsed.coupons ?? [], hasNext: Boolean(next), nextCursor: next };
      },
    });
    rawCoupons = items;
  }
  return rawCoupons ?? [];
}

/** Cross-isolate double-spend guard: detects an ACTIVE or PENDING coupon for the same reward minted within 60s. */
async function hasRecentActiveCouponForReward(input: { accountId: string; memberAccessToken?: string | null; rewardId: string; spec: ResolvedVoucherSpec; nowMs: number }): Promise<boolean> {
  let rawCoupons: Array<z.infer<typeof loyaltyCouponSchema>>;
  try {
    rawCoupons = await fetchRawMemberLoyaltyCoupons({ accountId: input.accountId, memberAccessToken: input.memberAccessToken });
  } catch {
    throw new WixLoyaltyConversionError('Unable to verify recent Crew Club voucher redemptions. Please try again shortly.', 503);
  }
  for (const coupon of rawCoupons) {
    if (coupon.refundable === true || coupon.couponReference?.deleted) continue;
    const st = coupon.status?.trim().toUpperCase();
    if (st !== 'ACTIVE' && st !== 'PENDING') continue;
    const createdMs = Date.parse(coupon.createdDate ?? coupon._createdDate ?? '');
    if (!Number.isFinite(createdMs)) continue;
    const ageMs = input.nowMs - createdMs;
    if (ageMs < -30_000 || ageMs >= RECENT_COUPON_DUPLICATE_WINDOW_MS) continue;
    const couponRewardId = coupon.rewardId?.trim();
    if (couponRewardId) { if (couponRewardId === input.rewardId) return true; continue; }
    const mapped = mapLoyaltyCouponRecord(coupon);
    if (mapped && mapped.scope === input.spec.scope && mapped.amountIls === input.spec.amountIls) return true;
  }
  return false;
}

/** Lists a member's non-refundable native Wix Loyalty Coupons (newest first). */
export async function listMemberWixLoyaltyCoupons(input: {
  accountId?: string | null; memberId?: string | null; memberAccessToken?: string | null; maxPages?: number; pageLimit?: number;
}): Promise<MemberLoyaltyVoucherRecord[]> {
  const rawCoupons = await fetchRawMemberLoyaltyCoupons(input);
  return rawCoupons
    .map(mapLoyaltyCouponRecord)
    .filter((item): item is MemberLoyaltyVoucherRecord => item !== null)
    .sort((a, b) => Date.parse(b.createdAt || '0') - Date.parse(a.createdAt || '0'));
}
