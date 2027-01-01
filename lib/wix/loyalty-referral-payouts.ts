import 'server-only';

import { z } from 'zod';
import { AVAILABILITY_TOTAL_TIMEOUT_MS, UPSTREAM_READ_TIMEOUT_MS } from '@/lib/http/timeouts';
import { createTtlCache } from '@/lib/cache/ttl-cache';
import { listWixGiftCardsByEmail } from './gift-cards-v1';
import { searchUsedWingmanPaidOrders, type WixReferralOrder } from './loyalty-referral-wix';
import { fetchManagedWixJson, getManagedWixAppAuthEpoch, WixUpstreamError } from './managed-app-auth';
import { paginateWixOffset } from './pagination';
import { queryPromoLedgerItems, queryPromoLedgerItemsPaginated } from './promo-traceability-ledger';
import { parseTimestampMs } from './voucher-verify-server';

const WIX_COUPONS_QUERY_URL = 'https://www.wixapis.com/stores/v2/coupons/query';
const pendingWingmanCouponsSchema = z.object({
  coupons: z.array(z.object({
    numberOfUsages: z.number().optional(), expired: z.boolean().nullable().optional(),
    specification: z.object({ active: z.boolean().nullable().optional(), expirationTime: z.union([z.number(), z.string()]).nullable().optional() }).loose().optional(),
  }).loose()).default([]),
  totalResults: z.number().int().nonnegative().optional(),
}).loose();

const WINGMAN_GC_ORDER_TAG_RE = /\[wingman-gc:([^\]\s]+)\]/i;
const WINGMAN_GC_REF_TAG_RE = /\[ref:([^\]\s]+)\]/i;
const LEDGER_REFERRER_QUERY_LIMIT = 100;
const LEDGER_REFERRER_MAX_PAGES = 15;
const WINGMAN_READ_CACHE_TTL_MS = 60_000;
const MAX_WINGMAN_ORDERS_CACHE_ENTRIES = 4;
const MAX_WINGMAN_REFERRER_CACHE_ENTRIES = 128;

interface WingmanPayoutIndex {
  issuedOrderIds: Set<string>;
  annualKeysByRefLower: Map<string, Set<string>>;
  disabledGiftCardIds: Set<string>;
  ledgerPayoutsByGiftCardId: Map<string, Array<{ orderId?: string; refKeyLower?: string; payoutKey?: string }>>;
}

export type WingmanGiftCardLike = Awaited<ReturnType<typeof listWixGiftCardsByEmail>>[number];
type WingmanLedgerRow = Awaited<ReturnType<typeof queryPromoLedgerItems>>[number];

const wingmanOrdersCache = createTtlCache<string, WixReferralOrder[]>({
  maxEntries: MAX_WINGMAN_ORDERS_CACHE_ENTRIES,
  ttlMs: WINGMAN_READ_CACHE_TTL_MS,
  epoch: getManagedWixAppAuthEpoch,
});

const wingmanReferrerPayoutsCache = createTtlCache<string, { issuedOrderIds: Set<string>; annualCount: number }>({
  maxEntries: MAX_WINGMAN_REFERRER_CACHE_ENTRIES,
  ttlMs: WINGMAN_READ_CACHE_TTL_MS,
  epoch: getManagedWixAppAuthEpoch,
});

export function clearWingmanPayoutCaches(): void {
  wingmanOrdersCache.clear();
  wingmanReferrerPayoutsCache.clear();
}

export async function fetchWingmanOrdersCached(
  ordersSinceIso: string,
  onError: (status: number, message: string) => Error
): Promise<WixReferralOrder[]> {
  const cached = wingmanOrdersCache.get(ordersSinceIso);
  if (cached) return cached;
  const epoch = getManagedWixAppAuthEpoch();
  let ok = true;
  const orders = await searchUsedWingmanPaidOrders(onError, { sinceIso: ordersSinceIso }).catch(() => {
    ok = false;
    return [] as WixReferralOrder[];
  });
  if (ok) wingmanOrdersCache.set(ordersSinceIso, orders, { epoch });
  else console.warn('Wingman orders cache load failed; returning empty list');
  return orders;
}

export function createWingmanPayoutIndex(): WingmanPayoutIndex {
  return {
    issuedOrderIds: new Set<string>(),
    annualKeysByRefLower: new Map<string, Set<string>>(),
    disabledGiftCardIds: new Set<string>(),
    ledgerPayoutsByGiftCardId: new Map(),
  };
}

export function recordIssuedWingmanPayout(
  index: WingmanPayoutIndex,
  refKeyLower: string,
  orderId: string
): void {
  index.issuedOrderIds.add(orderId);
  addAnnualKey(index, refKeyLower, orderId);
  wingmanReferrerPayoutsCache.deleteWhere((key) => key.startsWith(`${refKeyLower}|`));
}

function addAnnualKey(index: WingmanPayoutIndex, refKeyLower: string, payoutKey: string): void {
  let set = index.annualKeysByRefLower.get(refKeyLower);
  if (!set) {
    set = new Set<string>();
    index.annualKeysByRefLower.set(refKeyLower, set);
  }
  set.add(payoutKey);
}

function extractIsoDateMs(value: unknown): number {
  const raw = value && typeof value === 'object' && '$date' in value ? (value as { $date?: unknown }).$date : value;
  return parseTimestampMs(raw as number | string | null | undefined) ?? NaN;
}

/** Indexes Wingman Gift Cards returned by `GET /gift-cards/v1/gift-cards?email=...`. */
function indexWingmanGiftCardEntities(
  index: WingmanPayoutIndex,
  cards: readonly WingmanGiftCardLike[],
  currentYear: number
): void {
  for (const card of cards) {
    const id = (card.id ?? card._id ?? '').trim();
    const msg = card.notificationInfo?.personalizedMessage ?? '';
    const orderId = WINGMAN_GC_ORDER_TAG_RE.exec(msg)?.[1]?.trim();
    const refId = WINGMAN_GC_REF_TAG_RE.exec(msg)?.[1]?.trim();
    if (card.disabledDate) {
      if (id) {
        index.disabledGiftCardIds.add(id);
        const linked = index.ledgerPayoutsByGiftCardId.get(id);
        if (linked) {
          for (const entry of linked) {
            if (entry.orderId) index.issuedOrderIds.delete(entry.orderId);
            if (entry.refKeyLower) {
              const linkedSet = index.annualKeysByRefLower.get(entry.refKeyLower);
              if (linkedSet) {
                if (entry.orderId) linkedSet.delete(entry.orderId);
                if (entry.payoutKey) linkedSet.delete(entry.payoutKey);
                linkedSet.delete(id);
              }
            }
          }
          index.ledgerPayoutsByGiftCardId.delete(id);
        }
      }
      if (orderId) index.issuedOrderIds.delete(orderId);
      if (refId) {
        const refSet = index.annualKeysByRefLower.get(refId.toLowerCase());
        if (refSet) {
          if (orderId) refSet.delete(orderId);
          if (id) refSet.delete(id);
        }
      }
      continue;
    }
    if (orderId) index.issuedOrderIds.add(orderId);
    const createdMs = refId ? extractIsoDateMs(card.createdDate ?? card._createdDate) : NaN;
    if (refId && Number.isFinite(createdMs) && new Date(createdMs).getUTCFullYear() === currentYear) {
      const payoutKey = orderId || id;
      if (payoutKey) addAnnualKey(index, refId.toLowerCase(), payoutKey);
    }
  }
}

/** Indexes `PromoAndReferralLedger` `WINGMAN_REFERRAL` / `PAYOUT_SENT` rows, skipping disabled gift cards. */
export function indexWingmanLedgerRows(
  index: WingmanPayoutIndex,
  rows: readonly WingmanLedgerRow[],
  currentYear: number
): void {
  for (const row of rows) {
    const payoutGiftCardId = typeof row.data.payoutGiftCardId === 'string' ? row.data.payoutGiftCardId.trim() : '';
    if (payoutGiftCardId && index.disabledGiftCardIds.has(payoutGiftCardId)) continue;
    const orderId = typeof row.data.orderId === 'string' ? row.data.orderId.trim() : '';
    if (orderId) index.issuedOrderIds.add(orderId);
    const refId = typeof row.data.referrerContactId === 'string' ? row.data.referrerContactId.trim() : '';
    const refKeyLower = refId ? refId.toLowerCase() : '';
    let addedPayoutKey: string | undefined;
    if (refKeyLower) {
      const settledMs = [row.data.settledAt, row.data.claimedAt, row.data._createdDate]
        .map(extractIsoDateMs)
        .find((ms) => Number.isFinite(ms));
      if (settledMs !== undefined && new Date(settledMs).getUTCFullYear() === currentYear) {
        const payoutKey = orderId || payoutGiftCardId || row.id;
        if (payoutKey) {
          addAnnualKey(index, refKeyLower, payoutKey);
          addedPayoutKey = payoutKey;
        }
      }
    }
    if (payoutGiftCardId) {
      let linked = index.ledgerPayoutsByGiftCardId.get(payoutGiftCardId);
      if (!linked) {
        linked = [];
        index.ledgerPayoutsByGiftCardId.set(payoutGiftCardId, linked);
      }
      linked.push({
        ...(orderId ? { orderId } : {}),
        ...(refKeyLower ? { refKeyLower } : {}),
        ...(addedPayoutKey ? { payoutKey: addedPayoutKey } : {}),
      });
    }
  }
}

async function loadReferrerWingmanPayouts(input: {
  referrerContactId: string;
  emails?: readonly string[];
  currentYear: number;
  strict: boolean;
  onError?: (status: number, message: string) => Error;
}): Promise<{ issuedOrderIds: Set<string>; annualCount: number; ok: boolean }> {
  const uniqueEmails = [...new Set((input.emails ?? []).map((e) => e.trim().toLowerCase()).filter(Boolean))];
  let ok = true;

  const ledgerFilter: Record<string, unknown> = {
    instrumentKind: { $eq: 'WINGMAN_REFERRAL' },
    status: { $eq: 'PAYOUT_SENT' },
    referrerContactId: { $eq: input.referrerContactId },
    settledAt: { $gte: { $date: `${input.currentYear - 1}-01-01T00:00:00.000Z` } },
  };
  const ledgerPromise = queryPromoLedgerItemsPaginated(
    ledgerFilter,
    { limit: LEDGER_REFERRER_QUERY_LIMIT, maxPages: LEDGER_REFERRER_MAX_PAGES, strict: input.strict }
  ).catch((error) => {
    if (input.strict) throw error;
    ok = false;
    return [] as WingmanLedgerRow[];
  });

  const giftCardPromises = uniqueEmails.map((email) =>
    listWixGiftCardsByEmail(email, input.onError).catch((error) => {
      if (input.strict) throw error;
      ok = false;
      return [] as WingmanGiftCardLike[];
    })
  );

  const [ledgerRows, ...cardLists] = await Promise.all([ledgerPromise, ...giftCardPromises]);
  const index = createWingmanPayoutIndex();
  for (const cards of cardLists) indexWingmanGiftCardEntities(index, cards, input.currentYear);
  indexWingmanLedgerRows(index, ledgerRows, input.currentYear);

  return {
    issuedOrderIds: index.issuedOrderIds,
    annualCount: index.annualKeysByRefLower.get(input.referrerContactId.toLowerCase())?.size ?? 0,
    ok,
  };
}

/** O(1) cached lookup of a single referrer's Wingman payouts (strict for claim, best-effort for status). */
export async function fetchReferrerWingmanPayoutsCached(input: {
  referrerContactId: string;
  emails?: readonly string[];
  currentYear: number;
  strict: boolean;
  onError?: (status: number, message: string) => Error;
}): Promise<{ issuedOrderIds: Set<string>; annualCount: number }> {
  const normalizedEmails = [...new Set((input.emails ?? []).map((e) => e.trim().toLowerCase()).filter(Boolean))].sort();
  const cacheKey = `${input.referrerContactId.toLowerCase()}|${input.currentYear}|${normalizedEmails.join(',')}`;
  if (input.strict) {
    return wingmanReferrerPayoutsCache.getOrLoad(cacheKey, async () => {
      const res = await loadReferrerWingmanPayouts(input);
      return { issuedOrderIds: res.issuedOrderIds, annualCount: res.annualCount };
    });
  }
  const cached = wingmanReferrerPayoutsCache.get(cacheKey);
  if (cached) return cached;
  const epoch = getManagedWixAppAuthEpoch();
  const res = await loadReferrerWingmanPayouts(input);
  const value = { issuedOrderIds: res.issuedOrderIds, annualCount: res.annualCount };
  if (res.ok) wingmanReferrerPayoutsCache.set(cacheKey, value, { epoch });
  return value;
}

/** Merges O(1) email-scoped Wix Gift Cards into the settlement payout index (memoized per email). */
export async function mergeReferrerEmailGiftCards(input: {
  index: WingmanPayoutIndex;
  emails: readonly string[];
  currentYear: number;
  emailCache: Map<string, WingmanGiftCardLike[]>;
  onError: (status: number, message: string) => Error;
  deadlineAtMs?: number;
}): Promise<void> {
  if (input.emails.length === 0) return;
  const cardLists = await Promise.all(
    input.emails.map(async (email) => {
      const key = email.trim().toLowerCase();
      if (!key) return [] as WingmanGiftCardLike[];
      if (!input.emailCache.has(key)) {
        input.emailCache.set(
          key,
          await listWixGiftCardsByEmail(
            key,
            input.onError,
            input.deadlineAtMs !== undefined ? { deadlineAtMs: input.deadlineAtMs } : undefined
          )
        );
      }
      return input.emailCache.get(key) ?? [];
    })
  );
  for (const cards of cardLists) indexWingmanGiftCardEntities(input.index, cards, input.currentYear);
}

/** Queries `PromoAndReferralLedger` `WINGMAN_REFERRAL` / `PAYOUT_SENT` rows (one referrer per query, bounded concurrency of 4). */
export async function loadBatchWingmanLedgerPayouts(input: {
  referrerContactIds: readonly string[];
  strict?: boolean;
  deadlineAtMs?: number;
  settledSinceIso?: string;
}): Promise<WingmanLedgerRow[]> {
  const uniqueIds = [...new Set(input.referrerContactIds.map((id) => id.trim()).filter(Boolean))];
  if (uniqueIds.length === 0) return [];
  const rows: WingmanLedgerRow[] = [];
  const CONCURRENCY = 4;
  for (let i = 0; i < uniqueIds.length; i += CONCURRENCY) {
    if (input.deadlineAtMs !== undefined && input.deadlineAtMs - Date.now() <= 0) {
      if (input.strict) throw new WixUpstreamError('Promo ledger batch query exceeded the total read deadline.', 504);
      break;
    }
    const chunk = uniqueIds.slice(i, i + CONCURRENCY);
    const chunkResults = await Promise.all(
      chunk.map((refId) =>
        queryPromoLedgerItemsPaginated(
          {
            instrumentKind: { $eq: 'WINGMAN_REFERRAL' },
            status: { $eq: 'PAYOUT_SENT' },
            referrerContactId: { $eq: refId },
            ...(input.settledSinceIso ? { settledAt: { $gte: { $date: input.settledSinceIso } } } : {}),
          },
          {
            limit: LEDGER_REFERRER_QUERY_LIMIT,
            maxPages: LEDGER_REFERRER_MAX_PAGES,
            strict: input.strict === true,
            deadlineAtMs: input.deadlineAtMs,
          }
        )
      )
    );
    for (const batchRows of chunkResults) rows.push(...batchRows);
  }
  return rows;
}

/** Counts active, unredeemed Wingman coupons issued for one referrer inside the lookback window. */
export async function countPendingWingmanCouponsForReferrer(
  couponName: string, sinceMs: number, nowMs: number, onError: (status: number, message: string) => Error
): Promise<number> {
  const filter = JSON.stringify({ 'specification.name': { $eq: couponName }, dateCreated: { $gte: sinceMs } });
  const sort = JSON.stringify([{ dateCreated: 'desc' }]);
  let count = 0;
  await paginateWixOffset({
    pageSize: 100,
    maxPages: LEDGER_REFERRER_MAX_PAGES,
    advanceByCount: true,
    timeoutMs: AVAILABILITY_TOTAL_TIMEOUT_MS,
    strict: true,
    onError,
    operation: 'Wix Coupons query',
    fetchPage: async ({ offset, remainingMs }) => {
      const parsed = await fetchManagedWixJson(WIX_COUPONS_QUERY_URL, {
        method: 'POST', body: { query: { filter, sort, paging: { limit: 100, offset } } },
        readOnly: true, timeoutMs: Math.min(UPSTREAM_READ_TIMEOUT_MS, remainingMs), onError, operation: 'Wix Coupons query', parse: pendingWingmanCouponsSchema,
      });
      for (const c of parsed.coupons) {
        if (c.expired === true || c.specification?.active === false || (typeof c.numberOfUsages === 'number' && c.numberOfUsages > 0)) continue;
        const rawExp = c.specification?.expirationTime;
        const expNum = typeof rawExp === 'number' ? rawExp : typeof rawExp === 'string' && rawExp.trim() ? Number(rawExp) : NaN;
        if (Number.isFinite(expNum) && (expNum < 1e12 ? expNum * 1000 : expNum) <= nowMs) continue;
        count += 1;
      }
      const nextOffset = offset + parsed.coupons.length;
      const hasMore = parsed.coupons.length === 100 && (parsed.totalResults === undefined || nextOffset < parsed.totalResults);
      return { items: parsed.coupons, hasMore };
    },
  });
  return count;
}
