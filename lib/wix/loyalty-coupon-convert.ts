import 'server-only';

import { z } from 'zod';
import { cancelResponseBody, UPSTREAM_READ_TIMEOUT_MS } from '@/lib/http/timeouts';
import {
  FLIGHT_VOUCHER_BY_RANK, PLAN_VOUCHER_BY_RANK, PLAN_VOUCHER_CONVERSION_TIERS,
  PLAN_VOUCHER_MIN_ORDER_ILS, PROMOCODE_CONVERSION_TIERS, PROMOCODE_MIN_ORDER_ILS, type CrewRankId,
} from '@/lib/loyalty/loyalty-rules';
import { getWixLoyaltyAccountByContactId, resolveLiveWixAccountRank } from './loyalty';
import { sha256Hex12 } from './loyalty-referral-wix';
import { fetchManagedWixApi, formatBearerHeader, getManagedWixAppAuthEpoch } from './managed-app-auth';

const WIX_LOYALTY_REWARDS_URL = 'https://www.wixapis.com/loyalty-rewards/v1/rewards';
const WIX_LOYALTY_REDEEM_MY_COUPON_URL = 'https://www.wixapis.com/loyalty-coupons/v1/coupons/redeem-my-coupon';
const WIX_LOYALTY_CREATE_COUPON_URL = 'https://www.wixapis.com/loyalty-coupons/v1/coupons';
const WIX_LOYALTY_MY_COUPONS_URL = 'https://www.wixapis.com/loyalty-coupons/v1/coupons/my-coupons';
const WIX_LOYALTY_QUERY_COUPONS_URL = 'https://www.wixapis.com/loyalty-coupons/v1/coupons/query';
const REWARD_CACHE_TTL_MS = 5 * 60_000;
const IDEMPOTENCY_TTL_MS = 10 * 60_000;
const RECENT_COUPON_DUPLICATE_WINDOW_MS = 60_000;
const MAX_IDEMPOTENCY_ENTRIES = 500;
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
export class WixLoyaltyConversionError extends Error {
  constructor(message: string, readonly status?: number) { super(message); this.name = 'WixLoyaltyConversionError'; }
}
export class WixLoyaltyDuplicateConversionError extends WixLoyaltyConversionError {
  readonly code = 'duplicate-request' as const;
  constructor(message = 'This voucher conversion request has already been processed.') { super(message, 409); this.name = 'WixLoyaltyDuplicateConversionError'; }
}
export class WixLoyaltyTierMismatchError extends WixLoyaltyConversionError {
  readonly code = 'tier-mismatch' as const;
  constructor(message = 'Requested voucher amount does not match your current Crew Club rank tier.') { super(message, 409); this.name = 'WixLoyaltyTierMismatchError'; }
}

const numericLike = z.union([z.number(), z.string()]);
const rewardItemSchema = z.object({
  id: z.string().optional(), _id: z.string().optional(), active: z.boolean().optional(), type: z.string().optional(),
  couponReward: z.object({
    scope: z.object({ namespace: z.string().optional() }).loose().optional(),
    fixedAmount: z.object({ amount: numericLike.optional(), configsByTier: z.array(z.object({ amount: numericLike.optional(), costInPoints: numericLike.optional() }).loose()).optional() }).loose().optional(),
    pointsCost: numericLike.optional(),
  }).loose().optional(),
}).loose();
const listRewardsResponseSchema = z.object({ rewards: z.array(rewardItemSchema).default([]) }).loose();

const loyaltyCouponSchema = z.object({
  id: z.string().optional(), _id: z.string().optional(), status: z.string().optional(),
  rewardId: z.string().optional(), rewardName: z.string().optional(), createdDate: z.string().optional(), _createdDate: z.string().optional(),
  refundable: z.boolean().optional(),
  couponReference: z.object({
    code: z.string().optional(), name: z.string().optional(), deleted: z.boolean().optional(),
    specification: z.object({
      name: z.string().optional(), moneyOffAmount: numericLike.optional(),
      scope: z.object({ namespace: z.string().optional() }).loose().optional(),
    }).loose().optional(),
  }).loose().optional(),
}).loose();
const redeemCouponResponseSchema = z.object({ coupon: loyaltyCouponSchema.optional() }).loose();
const listCouponsResponseSchema = z.object({
  loyaltyCoupons: z.array(loyaltyCouponSchema).optional(),
  coupons: z.array(loyaltyCouponSchema).optional(),
}).loose();

let cachedRewards: { epoch: number; expiresAtMs: number; flight?: string; plan?: string } | null = null;
const conversionIdempotencyCache = new Map<string, { status: 'pending' | 'done'; expiresAtMs: number }>();

/** Test seam: clears the in-memory Wix Loyalty Rewards ID cache and conversion idempotency map. */
export function resetLoyaltyRewardCacheForTests(): void { cachedRewards = null; conversionIdempotencyCache.clear(); }
/** Test seam: clears only the per-isolate coupon conversion idempotency map. */
export function resetLoyaltyCouponIdempotencyForTests(): void { conversionIdempotencyCache.clear(); }

function pruneIdempotencyCache(nowMs: number): void {
  for (const [key, entry] of conversionIdempotencyCache) {
    if (entry.expiresAtMs <= nowMs) conversionIdempotencyCache.delete(key);
  }
  while (conversionIdempotencyCache.size >= MAX_IDEMPOTENCY_ENTRIES) {
    const oldest = conversionIdempotencyCache.keys().next().value;
    if (oldest === undefined) break;
    conversionIdempotencyCache.delete(oldest);
  }
}

const onConversionError = (status: number, message: string) => new WixLoyaltyConversionError(message, status);

async function callManagedLoyaltyCouponsApi(
  method: 'GET' | 'POST', url: string, body: unknown | undefined, readOnly: boolean
): Promise<{ response: Response; epoch: number }> {
  const response = await fetchManagedWixApi(url, { method, body, readOnly, onError: onConversionError });
  return { response, epoch: getManagedWixAppAuthEpoch() };
}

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

function rewardMatchesTierSpec(reward: z.infer<typeof rewardItemSchema>, spec: ResolvedVoucherSpec): boolean {
  const fixed = reward.couponReward?.fixedAmount;
  if (fixed?.configsByTier?.length) {
    return fixed.configsByTier.some((t) => Math.round(Number(t.amount)) === spec.amountIls && Math.round(Number(t.costInPoints)) === spec.pointsCost);
  }
  return Math.round(Number(fixed?.amount)) === spec.amountIls && (reward.couponReward?.pointsCost === undefined || Math.round(Number(reward.couponReward.pointsCost)) === spec.pointsCost);
}

async function resolveLoyaltyRewardId(spec: ResolvedVoucherSpec): Promise<string> {
  const envId = (spec.scope === 'flight' ? process.env.WIX_LOYALTY_FLIGHT_REWARD_ID : process.env.WIX_LOYALTY_PLAN_REWARD_ID)?.trim();
  if (envId) return envId;

  const currentEpoch = getManagedWixAppAuthEpoch();
  if (cachedRewards && cachedRewards.epoch === currentEpoch && Date.now() < cachedRewards.expiresAtMs && cachedRewards[spec.scope]) {
    return cachedRewards[spec.scope]!;
  }

  const { response, epoch } = await callManagedLoyaltyCouponsApi('GET', WIX_LOYALTY_REWARDS_URL, undefined, true);
  if (!response.ok) {
    await cancelResponseBody(response);
    throw new WixLoyaltyConversionError(`Wix Loyalty Rewards lookup returned HTTP ${response.status}.`, response.status);
  }
  let parsed: z.infer<typeof listRewardsResponseSchema>;
  try {
    parsed = listRewardsResponseSchema.parse(await response.json());
  } catch {
    throw new WixLoyaltyConversionError('Wix Loyalty Rewards lookup returned a malformed payload.', 502);
  }

  const pickFor = (ns: 'bookings' | 'pricingPlans'): string | undefined => {
    const active = parsed.rewards.filter((r) => Boolean((r.id ?? r._id ?? '').trim()) && r.active === true && r.type === 'COUPON_REWARD' && r.couponReward?.scope?.namespace === ns);
    const chosen = (ns === spec.wixNamespace ? active.find((r) => rewardMatchesTierSpec(r, spec)) : undefined) ?? active[0];
    return chosen ? (chosen.id ?? chosen._id ?? '').trim() : undefined;
  };
  const flight = pickFor('bookings');
  const plan = pickFor('pricingPlans');
  if (getManagedWixAppAuthEpoch() === epoch) {
    cachedRewards = { epoch, expiresAtMs: Date.now() + REWARD_CACHE_TTL_MS, flight, plan };
  }

  const matched = spec.scope === 'flight' ? flight : plan;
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
  memberId: string;
  contactId: string;
  amountIls?: number;
  scope?: LoyaltyVoucherScope;
  idempotencyKey?: string;
  memberAccessToken?: string | null;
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
  if (reqKey) {
    const nowMs = Date.now();
    pruneIdempotencyCache(nowMs);
    idemCacheKey = await sha256Hex12(`${account.accountId}:${reqKey}`);
    const existing = conversionIdempotencyCache.get(idemCacheKey);
    if (existing && existing.expiresAtMs > nowMs) throw new WixLoyaltyDuplicateConversionError();
    conversionIdempotencyCache.set(idemCacheKey, { status: 'pending', expiresAtMs: nowMs + IDEMPOTENCY_TTL_MS });
  }

  let response: Response | null = null;
  try {
    const rewardId = await resolveLoyaltyRewardId(spec);
    if (reqKey && (await hasRecentActiveCouponForReward({ accountId: account.accountId, memberAccessToken: input.memberAccessToken, rewardId, spec, nowMs: Date.now() }))) {
      if (idemCacheKey) conversionIdempotencyCache.set(idemCacheKey, { status: 'done', expiresAtMs: Date.now() + IDEMPOTENCY_TTL_MS });
      throw new WixLoyaltyDuplicateConversionError();
    }
    const memberToken = input.memberAccessToken?.trim();
    if (memberToken) {
      try {
        // Deliberately no abort timeout on mutating coupon redemption POST.
        const memberRes = await fetch(WIX_LOYALTY_REDEEM_MY_COUPON_URL, {
          method: 'POST',
          headers: { Authorization: formatBearerHeader(memberToken), 'Content-Type': 'application/json' },
          body: JSON.stringify({ rewardId }),
        });
        if (memberRes.status === 401 || memberRes.status === 403) await cancelResponseBody(memberRes);
        else response = memberRes;
      } catch {
        throw new WixLoyaltyConversionError('Wix loyalty coupon redemption request failed.', 502);
      }
    }
    if (!response) {
      response = (await callManagedLoyaltyCouponsApi('POST', WIX_LOYALTY_CREATE_COUPON_URL, { rewardId, loyaltyAccountId: account.accountId }, false)).response;
    }

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      if ((response.status === 400 || response.status === 409 || response.status === 428) && INSUFFICIENT_POINTS_RE.test(errText)) {
        throw new WixLoyaltyInsufficientBalanceError();
      }
      throw new WixLoyaltyConversionError(`Wix loyalty coupon redemption returned HTTP ${response.status}.`, response.status);
    }
  } catch (error) {
    if (idemCacheKey && !(error instanceof WixLoyaltyDuplicateConversionError)) conversionIdempotencyCache.delete(idemCacheKey);
    throw error;
  }

  let parsed: z.infer<typeof redeemCouponResponseSchema>;
  try {
    parsed = redeemCouponResponseSchema.parse(await response.json());
  } catch {
    if (idemCacheKey) conversionIdempotencyCache.delete(idemCacheKey);
    throw new WixLoyaltyConversionError('Wix loyalty coupon redemption returned a malformed payload.', 502);
  }
  const code = parsed.coupon?.couponReference?.code?.trim() ?? '';
  if (!code) {
    if (idemCacheKey) conversionIdempotencyCache.delete(idemCacheKey);
    throw new WixLoyaltyConversionError('Wix loyalty coupon redemption response missing coupon code.', 502);
  }
  if (idemCacheKey) {
    conversionIdempotencyCache.set(idemCacheKey, { status: 'done', expiresAtMs: Date.now() + IDEMPOTENCY_TTL_MS });
  }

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
  const scope: MemberLoyaltyVoucherRecord['scope'] = ns === 'bookings' ? 'flight' : ns === 'pricingPlans' ? 'plan' : 'other';
  const name = coupon.rewardName?.trim() || coupon.couponReference?.name?.trim() || spec?.name?.trim() || '';
  const rawMoneyOff = spec?.moneyOffAmount !== undefined ? Number(spec.moneyOffAmount) : NaN;
  const nameAmountMatch = /₪\s*(\d+)|\b(800|650|400|200|150|100|50)\b/.exec(name);
  const fallbackAmount = nameAmountMatch ? Number(nameAmountMatch[1] ?? nameAmountMatch[2]) : 0;
  const amountIls = Number.isFinite(rawMoneyOff) && rawMoneyOff > 0 ? Math.round(rawMoneyOff) : fallbackAmount;

  return { id: (coupon.id ?? coupon._id ?? code).trim(), code, name, amountIls, scope, status, createdAt: coupon.createdDate ?? coupon._createdDate ?? '' };
}

async function fetchRawMemberLoyaltyCoupons(input: {
  accountId?: string | null;
  memberAccessToken?: string | null;
}): Promise<Array<z.infer<typeof loyaltyCouponSchema>>> {
  let rawCoupons: Array<z.infer<typeof loyaltyCouponSchema>> | null = null;
  const memberToken = input.memberAccessToken?.trim();
  if (memberToken) {
    try {
      const res = await fetch(WIX_LOYALTY_MY_COUPONS_URL, {
        method: 'GET',
        headers: { Authorization: formatBearerHeader(memberToken) },
        signal: AbortSignal.timeout(UPSTREAM_READ_TIMEOUT_MS),
      });
      if (res.ok) {
        const parsed = listCouponsResponseSchema.parse(await res.json());
        rawCoupons = parsed.loyaltyCoupons ?? parsed.coupons ?? [];
      } else {
        await cancelResponseBody(res);
      }
    } catch {
      rawCoupons = null;
    }
  }
  const accountId = input.accountId?.trim();
  if (rawCoupons === null && accountId) {
    const { response } = await callManagedLoyaltyCouponsApi(
      'POST',
      WIX_LOYALTY_QUERY_COUPONS_URL,
      { query: { filter: { accountId: { $eq: accountId } }, sort: [{ fieldName: 'createdDate', order: 'DESC' }], cursorPaging: { limit: 50 } } },
      true
    );
    if (!response.ok) {
      await cancelResponseBody(response);
      throw new WixLoyaltyConversionError(`Wix Loyalty Coupons query returned HTTP ${response.status}.`, response.status);
    }
    const parsed = listCouponsResponseSchema.parse(await response.json());
    rawCoupons = parsed.loyaltyCoupons ?? parsed.coupons ?? [];
  }
  return rawCoupons ?? [];
}

/** Cross-isolate double-spend guard: detects an ACTIVE coupon for the same reward minted within 60s. */
async function hasRecentActiveCouponForReward(input: {
  accountId: string;
  memberAccessToken?: string | null;
  rewardId: string;
  spec: ResolvedVoucherSpec;
  nowMs: number;
}): Promise<boolean> {
  const rawCoupons = await fetchRawMemberLoyaltyCoupons(input).catch(() => []);
  for (const coupon of rawCoupons) {
    if (coupon.refundable === true || coupon.couponReference?.deleted) continue;
    if (coupon.status?.trim().toUpperCase() !== 'ACTIVE') continue;
    const createdMs = Date.parse(coupon.createdDate ?? coupon._createdDate ?? '');
    if (!Number.isFinite(createdMs)) continue;
    const ageMs = input.nowMs - createdMs;
    if (ageMs < -30_000 || ageMs >= RECENT_COUPON_DUPLICATE_WINDOW_MS) continue;
    const couponRewardId = coupon.rewardId?.trim();
    if (couponRewardId) {
      if (couponRewardId === input.rewardId) return true;
      continue;
    }
    const mapped = mapLoyaltyCouponRecord(coupon);
    if (mapped && mapped.scope === input.spec.scope && mapped.amountIls === input.spec.amountIls) return true;
  }
  return false;
}

/** Lists a member's non-refundable native Wix Loyalty Coupons (newest first). */
export async function listMemberWixLoyaltyCoupons(input: {
  accountId?: string | null;
  memberId?: string | null;
  memberAccessToken?: string | null;
}): Promise<MemberLoyaltyVoucherRecord[]> {
  const rawCoupons = await fetchRawMemberLoyaltyCoupons(input);
  return rawCoupons
    .map(mapLoyaltyCouponRecord)
    .filter((item): item is MemberLoyaltyVoucherRecord => item !== null)
    .sort((a, b) => Date.parse(b.createdAt || '0') - Date.parse(a.createdAt || '0'));
}
