import 'server-only';

import { createTtlCache } from '@/lib/cache/ttl-cache';
import { listWixGiftCardsByEmail } from './gift-cards-v1';
import { searchUsedWingmanPaidOrders, type WixReferralOrder } from './loyalty-referral-wix';
import { getManagedWixAppAuthEpoch } from './managed-app-auth';
import { queryPromoLedgerItems } from './promo-traceability-ledger';

const WINGMAN_GC_ORDER_TAG_RE = /\[wingman-gc:([^\]\s]+)\]/i;
const WINGMAN_GC_REF_TAG_RE = /\[ref:([^\]\s]+)\]/i;
const LEDGER_REFERRER_BATCH_SIZE = 10;
const LEDGER_REFERRER_QUERY_LIMIT = 100;
const WINGMAN_READ_CACHE_TTL_MS = 60_000;
const MAX_WINGMAN_ORDERS_CACHE_ENTRIES = 4;
const MAX_WINGMAN_REFERRER_CACHE_ENTRIES = 128;

interface WingmanPayoutIndex {
  issuedOrderIds: Set<string>;
  annualKeysByRefLower: Map<string, Set<string>>;
  disabledGiftCardIds: Set<string>;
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
  return orders;
}

export function createWingmanPayoutIndex(): WingmanPayoutIndex {
  return {
    issuedOrderIds: new Set<string>(),
    annualKeysByRefLower: new Map<string, Set<string>>(),
    disabledGiftCardIds: new Set<string>(),
  };
}

export function recordIssuedWingmanPayout(
  index: WingmanPayoutIndex,
  refKeyLower: string,
  orderId: string
): void {
  index.issuedOrderIds.add(orderId);
  addAnnualKey(index, refKeyLower, orderId);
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
  if (typeof value === 'string' && value.trim()) return Date.parse(value.trim());
  if (value && typeof value === 'object' && '$date' in value) {
    const raw = (value as { $date?: unknown }).$date;
    if (typeof raw === 'string' && raw.trim()) return Date.parse(raw.trim());
  }
  return NaN;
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
      if (id) index.disabledGiftCardIds.add(id);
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
    if (!refId) continue;
    const settledMs = [row.data.settledAt, row.data.claimedAt, row.data._createdDate]
      .map(extractIsoDateMs)
      .find((ms) => Number.isFinite(ms));
    if (settledMs !== undefined && new Date(settledMs).getUTCFullYear() === currentYear) {
      const payoutKey = orderId || payoutGiftCardId || row.id;
      if (payoutKey) addAnnualKey(index, refId.toLowerCase(), payoutKey);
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

  const ledgerPromise = queryPromoLedgerItems(
    {
      instrumentKind: { $eq: 'WINGMAN_REFERRAL' },
      status: { $eq: 'PAYOUT_SENT' },
      referrerContactId: { $eq: input.referrerContactId },
    },
    LEDGER_REFERRER_QUERY_LIMIT,
    { strict: input.strict }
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
  const cacheKey = `${input.referrerContactId.toLowerCase()}|${input.currentYear}`;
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
}): Promise<void> {
  if (input.emails.length === 0) return;
  const cardLists = await Promise.all(
    input.emails.map(async (email) => {
      const key = email.trim().toLowerCase();
      if (!key) return [] as WingmanGiftCardLike[];
      if (!input.emailCache.has(key)) {
        input.emailCache.set(key, await listWixGiftCardsByEmail(key, input.onError));
      }
      return input.emailCache.get(key) ?? [];
    })
  );
  for (const cards of cardLists) indexWingmanGiftCardEntities(input.index, cards, input.currentYear);
}

/** Batch-queries `PromoAndReferralLedger` for `WINGMAN_REFERRAL` / `PAYOUT_SENT` rows in chunks of 10 referrers. */
export async function loadBatchWingmanLedgerPayouts(input: {
  referrerContactIds: readonly string[];
  strict?: boolean;
}): Promise<WingmanLedgerRow[]> {
  const uniqueIds = [...new Set(input.referrerContactIds.map((id) => id.trim()).filter(Boolean))];
  if (uniqueIds.length === 0) return [];
  const rows: WingmanLedgerRow[] = [];
  for (let i = 0; i < uniqueIds.length; i += LEDGER_REFERRER_BATCH_SIZE) {
    const batch = uniqueIds.slice(i, i + LEDGER_REFERRER_BATCH_SIZE);
    const filter = {
      instrumentKind: { $eq: 'WINGMAN_REFERRAL' },
      status: { $eq: 'PAYOUT_SENT' },
      referrerContactId: batch.length === 1 ? { $eq: batch[0] } : { $in: batch },
    };
    const batchRows = await queryPromoLedgerItems(filter, LEDGER_REFERRER_QUERY_LIMIT, {
      strict: input.strict === true,
    });
    rows.push(...batchRows);
  }
  return rows;
}
