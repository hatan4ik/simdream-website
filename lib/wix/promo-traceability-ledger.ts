import 'server-only';

import { z } from 'zod';
import { AVAILABILITY_TOTAL_TIMEOUT_MS, cancelResponseBody, UPSTREAM_READ_TIMEOUT_MS } from '@/lib/http/timeouts';
import {
  fetchManagedWixApi,
  fetchManagedWixJson,
  getManagedWixAppCredentials,
} from './managed-app-auth';
import { paginateWixCursor } from './pagination';
import { PROMO_CONTACT_FIELD_NAMES, PROMO_LEDGER_COLLECTION_ID } from './promo-traceability-schema';
import { cursorMetaSchema } from './schemas';

export { PROMO_CONTACT_FIELD_NAMES, PROMO_LEDGER_COLLECTION_ID };

export type PromoInstrumentKind =
  | 'WINGMAN_REFERRAL' | 'LOYALTY_VOUCHER' | 'GIFT_CERTIFICATE' | 'PROMO_COUPON' | 'GIFT_CARD' | 'LOYALTY_POINTS' | 'BIRTHDAY';

type PromoLedgerStatus = 'ISSUED' | 'REDEEMED' | 'PAYOUT_SENT' | 'REVERSED';

interface PromoLedgerItem { id: string; data: Record<string, unknown>; }

interface PromoLedgerEntryInput {
  code?: string; instrumentKind?: PromoInstrumentKind; status: PromoLedgerStatus;
  customerContactId?: string; customerEmail?: string; customerPhone?: string; customerName?: string;
  referrerContactId?: string; referrerEmail?: string; orderId?: string; orderNumber?: string; bookingId?: string;
  giftCardCode?: string; giftCardId?: string; giftCardPaymentId?: string; discountIls?: number; giftCardPaidIls?: number;
  orderTotalIls?: number; payoutGiftCardId?: string; claimedAt?: string; redeemedAt?: string;
  settledAt?: string; reversedAt?: string; notes?: string; existingItem?: PromoLedgerItem;
  preloadedOrderItems?: readonly PromoLedgerItem[];
  deterministicId?: string;
}

const WIX_DATA_QUERY_URL = 'https://www.wixapis.com/wix-data/v2/items/query';
const WIX_DATA_INSERT_URL = 'https://www.wixapis.com/wix-data/v2/items';
const WIX_DATA_SAVE_URL = 'https://www.wixapis.com/wix-data/v2/items/save';
const ORDER_LEDGER_LOOKUP_LIMIT = 100;
const DUPLICATE_DATA_ITEM_RE = /WDE0074|already\s*exists|duplicate/i;
const DATETIME_KEYS = new Set(['claimedAt', 'redeemedAt', 'settledAt', 'reversedAt']);
const PROMO_SPECIFIC_KINDS = new Set<string>(['LOYALTY_VOUCHER', 'WINGMAN_REFERRAL', 'GIFT_CERTIFICATE']);
const GIFT_CARD_ID_NOTE_RE = /(?:^|[;|]\s*)giftCardId:([^\s;|]+)/i;
const MAX_LEDGER_ITEM_ID_LENGTH = 128;

const dataItemsQueryResponseSchema = z
  .object({
    dataItems: z
      .array(z.object({ id: z.string().optional(), _id: z.string().optional(), data: z.record(z.string(), z.unknown()).optional() }).loose())
      .default([]),
    pagingMetadata: cursorMetaSchema.optional(),
  })
  .loose();

/** Masks any raw or already-masked Gift Card code to canonical `****-XXXX` (or `****`). */
export function maskGiftCardCode(rawCode?: string, suffix?: string): string {
  const cleanSuffix = (suffix?.trim() ?? '').replace(/[^A-Za-z0-9]/g, '');
  const cleanCode = (rawCode?.trim() ?? '').replace(/[^A-Za-z0-9]/g, '');
  const source = cleanSuffix.length >= 4 ? cleanSuffix : cleanCode;
  return source.length >= 4 ? `****-${source.slice(-4).toUpperCase()}` : '****';
}

function sanitizeLedgerItemId(raw: string | undefined): string | undefined {
  const trimmed = raw?.trim();
  if (!trimmed) return undefined;
  const cleaned = trimmed.replace(/[^A-Za-z0-9_-]/g, '_').slice(0, MAX_LEDGER_ITEM_ID_LENGTH);
  return cleaned || undefined;
}

function toWixDateValue(value: unknown): { $date: string } | undefined {
  if (typeof value === 'string' && value.trim()) return { $date: value.trim() };
  if (value && typeof value === 'object' && '$date' in value) {
    const inner = (value as { $date?: unknown }).$date;
    if (typeof inner === 'string' && inner.trim()) return { $date: inner.trim() };
  }
  return undefined;
}

/**
 * Strongly consistent query against `PromoAndReferralLedger` via Wix Data V2.
 * Best-effort (`[]` on error) by default; pass `{ strict: true }` to rethrow upstream failures.
 */
export async function queryPromoLedgerItems(
  filter: Record<string, unknown>,
  limit = 10,
  options?: { strict?: boolean }
): Promise<PromoLedgerItem[]> {
  if (!getManagedWixAppCredentials()) return [];
  try {
    const parsed = await fetchManagedWixJson(WIX_DATA_QUERY_URL, {
      method: 'POST',
      body: {
        dataCollectionId: PROMO_LEDGER_COLLECTION_ID,
        query: { filter, paging: { limit } },
        consistentRead: true,
      },
      readOnly: true,
      operation: 'Promo ledger query',
      parse: dataItemsQueryResponseSchema,
    });
    const items: PromoLedgerItem[] = [];
    for (const raw of parsed.dataItems) {
      const id = (raw.id ?? raw._id ?? '').trim();
      if (id && raw.data) items.push({ id, data: raw.data });
    }
    return items;
  } catch (error) {
    if (options?.strict) throw error;
    console.warn('Promo ledger query error', error instanceof Error ? error.name : 'unknown');
    return [];
  }
}

/** Cursor-paginated, strongly consistent query against `PromoAndReferralLedger` with shared deadline support. */
export async function queryPromoLedgerItemsPaginated(
  filter: Record<string, unknown>,
  options: { limit?: number; maxPages?: number; strict?: boolean; deadlineAtMs?: number } = {}
): Promise<PromoLedgerItem[]> {
  if (!getManagedWixAppCredentials()) return [];
  const limit = options.limit ?? 100;
  const maxPages = options.maxPages ?? 10;
  const strict = options.strict === true;
  try {
    const { items } = await paginateWixCursor<PromoLedgerItem>({
      maxPages,
      deadlineAtMs: options.deadlineAtMs,
      timeoutMs: options.deadlineAtMs === undefined ? AVAILABILITY_TOTAL_TIMEOUT_MS : undefined,
      strict,
      operation: 'Promo ledger query',
      fetchPage: async ({ cursor, remainingMs }) => {
        const parsed = await fetchManagedWixJson(WIX_DATA_QUERY_URL, {
          method: 'POST',
          body: {
            dataCollectionId: PROMO_LEDGER_COLLECTION_ID,
            query: cursor ? { cursorPaging: { limit, cursor } } : { filter, cursorPaging: { limit } },
            consistentRead: true,
          },
          readOnly: true,
          timeoutMs: Math.min(UPSTREAM_READ_TIMEOUT_MS, remainingMs),
          operation: 'Promo ledger query',
          parse: dataItemsQueryResponseSchema,
        });
        const pageItems: PromoLedgerItem[] = [];
        for (const raw of parsed.dataItems) {
          const id = (raw.id ?? raw._id ?? '').trim();
          if (id && raw.data) pageItems.push({ id, data: raw.data });
        }
        const paging = parsed.pagingMetadata;
        return {
          items: pageItems,
          hasNext: Boolean(paging?.hasNext && paging.cursors?.next),
          nextCursor: paging?.cursors?.next,
        };
      },
    });
    return items;
  } catch (error) {
    if (strict) throw error;
    console.warn('Promo ledger paginated query error', error instanceof Error ? error.name : 'unknown');
    return [];
  }
}

function extractGiftCardId(explicitId: string | undefined, notes: unknown): string | undefined {
  const direct = explicitId?.trim();
  if (direct) return direct;
  if (typeof notes !== 'string') return undefined;
  return GIFT_CARD_ID_NOTE_RE.exec(notes)?.[1]?.trim() || undefined;
}

const REPLACEABLE_NOTE_KEYS = new Set(['emailClaimedAt', 'emailFailedAt', 'buyerReceiptFailedAt', 'minting', 'mintFailedAt']);
const CLEAR_KEYS_ON_TOKEN: Record<string, readonly string[]> = {
  'emailSent:1': ['emailFailedAt'],
  'wixEmailSent:1': ['emailFailedAt'],
  'buyerReceiptSent:1': ['buyerReceiptFailedAt'],
  'minting:0': ['mintFailedAt'],
};

function stripNoteKey(segments: string[], key: string): { segments: string[]; removed: boolean } {
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const tokenRe = new RegExp(`(?:^|;)\\s*${escaped}:[^;|]*`, 'gi');
  let removed = false;
  const next = segments.flatMap((seg) => {
    if (!tokenRe.test(seg)) return [seg];
    tokenRe.lastIndex = 0;
    const cleaned = seg.split(';').map((t) => t.trim()).filter((t) => t && !t.toLowerCase().startsWith(`${key.toLowerCase()}:`));
    removed = true;
    return cleaned.length > 0 ? [cleaned.join(';')] : [];
  });
  return { segments: next, removed };
}

function mergeLedgerNotes(existingRaw: unknown, incomingRaw: string | undefined): string | undefined {
  const existing = typeof existingRaw === 'string' ? existingRaw.trim() : '', incoming = incomingRaw?.trim() ?? '';
  if (!existing) return incoming || undefined;
  if (!incoming) return existing;
  let segments = existing.split(' | ').map((s) => s.trim()).filter(Boolean);
  for (const part of incoming.split(' | ').map((s) => s.trim()).filter(Boolean)) {
    const clearKeys = CLEAR_KEYS_ON_TOKEN[part];
    if (clearKeys) for (const staleKey of clearKeys) segments = stripNoteKey(segments, staleKey).segments;
    const colonIdx = part.indexOf(':'), key = colonIdx > 0 ? part.slice(0, colonIdx).trim() : '';
    if (key && REPLACEABLE_NOTE_KEYS.has(key)) {
      const stripped = stripNoteKey(segments, key);
      segments = stripped.segments;
      if (stripped.removed || !segments.includes(part)) segments.push(part);
      continue;
    }
    if (!segments.some((seg) => seg === part || seg.split(';').map((t) => t.trim()).includes(part))) segments.push(part);
  }
  return segments.join(' | ');
}

function selectMatchingLedgerItem(candidates: readonly PromoLedgerItem[], entry: PromoLedgerEntryInput): PromoLedgerItem | undefined {
  const orderId = entry.orderId?.trim();
  const code = entry.code?.trim();
  const kind = entry.instrumentKind;
  const paymentId = entry.giftCardPaymentId?.trim();
  const entryGiftCardId = extractGiftCardId(entry.giftCardId, entry.notes);
  const kindMatches = (item: PromoLedgerItem) => {
    const existingKind = typeof item.data.instrumentKind === 'string' ? item.data.instrumentKind : undefined;
    if (!kind || !existingKind || existingKind === kind) return true;
    return kind === 'PROMO_COUPON' && PROMO_SPECIFIC_KINDS.has(existingKind);
  };
  const codeMatches = (item: PromoLedgerItem) => {
    if (!code) return false;
    const itemCode = typeof item.data.code === 'string' ? item.data.code.trim() : '';
    if (!itemCode) return false;
    return kind === 'GIFT_CARD' ? maskGiftCardCode(itemCode) === code : itemCode === code;
  };
  const giftCardIdMatches = (item: PromoLedgerItem) => {
    if (!entryGiftCardId) return true;
    const itemGiftCardId = extractGiftCardId(undefined, item.data.notes);
    return !itemGiftCardId || itemGiftCardId === entryGiftCardId;
  };
  const isUnattached = (item: PromoLedgerItem) => !String(item.data.orderId ?? '').trim();

  if (kind === 'GIFT_CARD' && orderId) {
    if (paymentId) {
      const byPayment = candidates.find(
        (item) => item.data.orderId === orderId && item.data.giftCardPaymentId === paymentId && kindMatches(item)
      );
      if (byPayment) return byPayment;
    } else if (code) {
      const byOrderCode = candidates.find(
        (item) => item.data.orderId === orderId && !String(item.data.giftCardPaymentId ?? '').trim() && codeMatches(item) && kindMatches(item)
      );
      if (byOrderCode) return byOrderCode;
    }
    if (code && code !== '****') {
      const unattached = candidates.filter((item) => isUnattached(item) && codeMatches(item) && kindMatches(item));
      if (entryGiftCardId) {
        const exactGiftCard = unattached.find((item) => extractGiftCardId(undefined, item.data.notes) === entryGiftCardId);
        if (exactGiftCard) return exactGiftCard;
      }
      return unattached.find((item) => giftCardIdMatches(item));
    }
    return undefined;
  }

  if (orderId) {
    const exact = candidates.find((item) => item.data.orderId === orderId && (!code || codeMatches(item)) && kindMatches(item));
    if (exact) return exact;
    if (code) {
      const unattached = candidates.find((item) => isUnattached(item) && codeMatches(item) && kindMatches(item));
      if (unattached) return unattached;
    }
    return !code ? candidates.find((item) => item.data.orderId === orderId && kindMatches(item)) : undefined;
  }
  return code
    ? candidates.find((item) => isUnattached(item) && codeMatches(item) && kindMatches(item) && (kind !== 'GIFT_CARD' || giftCardIdMatches(item)))
    : undefined;
}

function buildMergedLedgerData(existingData: Record<string, unknown> | undefined, entry: PromoLedgerEntryInput): Record<string, unknown> {
  const merged: Record<string, unknown> = {};
  if (existingData) {
    for (const [k, v] of Object.entries(existingData)) {
      if (k.startsWith('_') || v === undefined || v === null) continue;
      if (DATETIME_KEYS.has(k)) {
        const dt = toWixDateValue(v);
        if (dt) merged[k] = dt;
      } else {
        merged[k] = v;
      }
    }
  }
  const existingKind = typeof merged.instrumentKind === 'string' ? merged.instrumentKind : undefined;
  const resolvedInstrumentKind =
    entry.instrumentKind === 'PROMO_COUPON' && existingKind && PROMO_SPECIFIC_KINDS.has(existingKind)
      ? existingKind
      : (entry.instrumentKind ?? existingKind);
  const safeGiftCardCode = entry.giftCardCode?.trim() ? maskGiftCardCode(entry.giftCardCode) : undefined;
  const safeCode = entry.code?.trim() ? (resolvedInstrumentKind === 'GIFT_CARD' ? maskGiftCardCode(entry.code) : entry.code.trim()) : undefined;

  const textFields: Record<string, string | undefined> = {
    code: safeCode, instrumentKind: resolvedInstrumentKind, status: entry.status,
    customerContactId: entry.customerContactId, customerEmail: entry.customerEmail,
    customerPhone: entry.customerPhone, customerName: entry.customerName,
    referrerContactId: entry.referrerContactId, referrerEmail: entry.referrerEmail,
    orderId: entry.orderId, orderNumber: entry.orderNumber, bookingId: entry.bookingId,
    giftCardCode: safeGiftCardCode, giftCardPaymentId: entry.giftCardPaymentId,
    payoutGiftCardId: entry.payoutGiftCardId,
  };
  for (const [k, v] of Object.entries(textFields)) if (v?.trim()) merged[k] = v.trim();
  const mergedNotes = mergeLedgerNotes(merged.notes, entry.notes);
  if (mergedNotes) merged.notes = mergedNotes;

  const numFields: Record<string, number | undefined> = {
    discountIls: entry.discountIls, giftCardPaidIls: entry.giftCardPaidIls, orderTotalIls: entry.orderTotalIls,
  };
  for (const [k, v] of Object.entries(numFields)) if (typeof v === 'number' && Number.isFinite(v)) merged[k] = Math.round(v * 100) / 100;

  const dateFields: Record<string, string | undefined> = {
    claimedAt: entry.claimedAt, redeemedAt: entry.redeemedAt, settledAt: entry.settledAt, reversedAt: entry.reversedAt,
  };
  for (const [k, v] of Object.entries(dateFields)) {
    const dt = toWixDateValue(v);
    if (dt) merged[k] = dt;
  }
  return merged;
}

/**
 * Best-effort Wix Data V2 upsert into `PromoAndReferralLedger`.
 * Merges existing fields so `claimedAt` and identity fields survive lifecycle transitions,
 * wraps all DATETIME fields as `{ $date: iso }`, uses deterministic IDs when provided to
 * prevent concurrent webhook duplicates, and masks any gift card codes. Never throws.
 */
export async function upsertPromoLedgerEntry(entry: PromoLedgerEntryInput): Promise<boolean> {
  if (!getManagedWixAppCredentials()) return false;
  try {
    let existing = entry.existingItem;
    const itemId = existing?.id || sanitizeLedgerItemId(entry.deterministicId);
    if (!existing) {
      const orderId = entry.orderId?.trim();
      const code = entry.code?.trim() ? (entry.instrumentKind === 'GIFT_CARD' ? maskGiftCardCode(entry.code) : entry.code.trim()) : undefined;
      const lookupEntry = code && code !== entry.code ? { ...entry, code } : entry;
      if (orderId) {
        const orderCandidates = entry.preloadedOrderItems ?? await queryPromoLedgerItems({ orderId: { $eq: orderId } }, ORDER_LEDGER_LOOKUP_LIMIT);
        existing = (itemId ? orderCandidates.find((item) => item.id === itemId) : undefined) ?? selectMatchingLedgerItem(orderCandidates, lookupEntry);
      }
      if (!existing && code) existing = selectMatchingLedgerItem(await queryPromoLedgerItems({ code: { $eq: code } }, 10), lookupEntry);
    }
    const resolvedItemId = existing?.id || itemId;
    const saveRes = await fetchManagedWixApi(WIX_DATA_SAVE_URL, {
      method: 'POST',
      body: {
        dataCollectionId: PROMO_LEDGER_COLLECTION_ID,
        dataItem: { ...(resolvedItemId ? { id: resolvedItemId } : {}), data: buildMergedLedgerData(existing?.data, entry) },
      },
      readOnly: false,
    });
    const ok = saveRes.ok;
    await cancelResponseBody(saveRes);
    if (!ok) console.warn('Promo ledger save failed', { status: saveRes.status });
    return ok;
  } catch (error) {
    console.warn('Promo ledger upsert failed', error instanceof Error ? error.name : 'unknown');
    return false;
  }
}

/**
 * Atomic create-only Wix Data V2 insert into `PromoAndReferralLedger` (`POST /wix-data/v2/items`).
 * Returns `'created'` if this isolate inserted the deterministic ID, `'conflict'` on HTTP 409 /
 * `WDE0074` duplicate-ID conflict, or `'failed'` on unexpected upstream errors.
 */
export async function insertPromoLedgerEntry(
  entry: PromoLedgerEntryInput
): Promise<'created' | 'conflict' | 'failed'> {
  if (!getManagedWixAppCredentials()) return 'failed';
  try {
    const itemId = sanitizeLedgerItemId(entry.deterministicId);
    const res = await fetchManagedWixApi(WIX_DATA_INSERT_URL, {
      method: 'POST',
      body: {
        dataCollectionId: PROMO_LEDGER_COLLECTION_ID,
        dataItem: { ...(itemId ? { id: itemId } : {}), data: buildMergedLedgerData(undefined, entry) },
      },
      readOnly: false,
    });
    if (res.ok) {
      await cancelResponseBody(res);
      return 'created';
    }
    if (res.status === 409 || res.status === 400) {
      const errText = await res.text().catch(() => '');
      if (res.status === 409 || DUPLICATE_DATA_ITEM_RE.test(errText)) return 'conflict';
    } else {
      await cancelResponseBody(res);
    }
    console.warn('Promo ledger insert failed', { status: res.status });
    return 'failed';
  } catch (error) {
    console.warn('Promo ledger insert failed', error instanceof Error ? error.name : 'unknown');
    return 'failed';
  }
}
