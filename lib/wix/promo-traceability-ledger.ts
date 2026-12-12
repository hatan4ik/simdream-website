import 'server-only';

import { z } from 'zod';
import { cancelResponseBody } from '@/lib/http/timeouts';
import { fetchManagedWixApi, getManagedWixAppAuthEpoch, getManagedWixAppCredentials } from './managed-app-auth';

export const PROMO_LEDGER_COLLECTION_ID = 'PromoAndReferralLedger';

export const PROMO_CONTACT_FIELD_NAMES = {
  referredBy: 'Referred By',
  wingmanCodeIssued: 'Wingman Code Issued',
  wingmanStatus: 'Wingman Status',
  lastPromoUsed: 'Last Promo / Voucher Used',
  lastGiftCardUsed: 'Last Gift Card Used',
} as const;

export type PromoInstrumentKind =
  | 'WINGMAN_REFERRAL' | 'LOYALTY_VOUCHER' | 'PROMO_COUPON' | 'GIFT_CARD' | 'LOYALTY_POINTS' | 'BIRTHDAY';

type PromoLedgerStatus = 'ISSUED' | 'REDEEMED' | 'PAYOUT_SENT' | 'REVERSED';

interface PromoLedgerItem { id: string; data: Record<string, unknown>; }

interface PromoLedgerEntryInput {
  code?: string; instrumentKind?: PromoInstrumentKind; status: PromoLedgerStatus;
  customerContactId?: string; customerEmail?: string; customerPhone?: string; customerName?: string;
  referrerContactId?: string; referrerEmail?: string; orderId?: string; orderNumber?: string; bookingId?: string;
  giftCardCode?: string; giftCardPaymentId?: string; discountIls?: number; giftCardPaidIls?: number;
  orderTotalIls?: number; payoutGiftCardId?: string; claimedAt?: string; redeemedAt?: string;
  settledAt?: string; reversedAt?: string; notes?: string; existingItem?: PromoLedgerItem;
}

export interface ContactPromoTraceabilityStamp {
  referredBy?: string; wingmanCodeIssued?: string; wingmanStatus?: string;
  lastPromoUsed?: string; lastGiftCardUsed?: string;
}

const WIX_EXTENDED_FIELDS_QUERY_URL = 'https://www.wixapis.com/contacts/v4/extended-fields/query';
const WIX_CONTACTS_BASE_URL = 'https://www.wixapis.com/contacts/v4/contacts';
const WIX_DATA_QUERY_URL = 'https://www.wixapis.com/wix-data/v2/items/query';
const WIX_DATA_SAVE_URL = 'https://www.wixapis.com/wix-data/v2/items/save';
const EXTENDED_FIELDS_CACHE_TTL_MS = 5 * 60_000;
const DATETIME_KEYS = new Set(['claimedAt', 'redeemedAt', 'settledAt', 'reversedAt']);

const extendedFieldItemSchema = z.object({ key: z.string().optional(), displayName: z.string().optional() }).loose();
const extendedFieldsQueryResponseSchema = z
  .object({ fields: z.array(extendedFieldItemSchema).optional(), extendedFields: z.array(extendedFieldItemSchema).optional() })
  .loose();
const contactGetResponseSchema = z
  .object({
    contact: z.object({ revision: z.union([z.number(), z.string()]).optional() }).loose().optional(),
    revision: z.union([z.number(), z.string()]).optional(),
  })
  .loose();
const dataItemsQueryResponseSchema = z
  .object({
    dataItems: z
      .array(z.object({ id: z.string().optional(), _id: z.string().optional(), data: z.record(z.string(), z.unknown()).optional() }).loose())
      .default([]),
  })
  .loose();

let cachedExtendedFieldKeys: { epoch: number; expiresAtMs: number; keysByDisplayName: Record<string, string> } | null = null;

/** Test seam: clears the per-isolate Contacts V4 extended-field key cache. */
export function resetPromoTraceabilityCachesForTests(): void { cachedExtendedFieldKeys = null; }

/** Masks any raw or partially formatted Gift Card code so full bearer codes are never persisted. */
export function maskGiftCardCode(rawCode?: string, suffix?: string): string {
  const trimmedCode = rawCode?.trim() ?? '';
  if (trimmedCode.includes('*')) return trimmedCode;
  const source = ((suffix?.trim() ?? '') || trimmedCode).replace(/[^A-Za-z0-9]/g, '');
  return source.length >= 4 ? `****-${source.slice(-4).toUpperCase()}` : '****';
}

function toWixDateValue(value: unknown): { $date: string } | undefined {
  if (typeof value === 'string' && value.trim()) return { $date: value.trim() };
  if (value && typeof value === 'object' && '$date' in value) {
    const inner = (value as { $date?: unknown }).$date;
    if (typeof inner === 'string' && inner.trim()) return { $date: inner.trim() };
  }
  return undefined;
}

async function resolveContactExtendedFieldKeys(): Promise<Record<string, string>> {
  const epoch = getManagedWixAppAuthEpoch();
  if (cachedExtendedFieldKeys && cachedExtendedFieldKeys.epoch === epoch && Date.now() < cachedExtendedFieldKeys.expiresAtMs) {
    return cachedExtendedFieldKeys.keysByDisplayName;
  }
  const res = await fetchManagedWixApi(WIX_EXTENDED_FIELDS_QUERY_URL, {
    method: 'POST', body: { query: { paging: { limit: 100 } } }, readOnly: true,
  });
  if (!res.ok) {
    await cancelResponseBody(res);
    throw new Error(`Wix Contacts extended-fields query returned HTTP ${res.status}.`);
  }
  const parsed = extendedFieldsQueryResponseSchema.parse(await res.json());
  const keysByDisplayName: Record<string, string> = {};
  for (const field of parsed.fields ?? parsed.extendedFields ?? []) {
    const key = field.key?.trim();
    const displayName = field.displayName?.trim();
    if (key && displayName) keysByDisplayName[displayName] = key;
  }
  if (getManagedWixAppAuthEpoch() === epoch) {
    cachedExtendedFieldKeys = { epoch, expiresAtMs: Date.now() + EXTENDED_FIELDS_CACHE_TTL_MS, keysByDisplayName };
  }
  return keysByDisplayName;
}

/**
 * Best-effort Contacts V4 extended-field stamper. Resolves custom field keys dynamically
 * by `displayName` using a `workerd`-safe TTL cache and patches via `?revision=`. Never throws.
 */
export async function stampContactPromoTraceability(
  contactId: string,
  stamp: ContactPromoTraceabilityStamp
): Promise<boolean> {
  const trimmedContactId = contactId.trim();
  if (!trimmedContactId || !getManagedWixAppCredentials()) return false;

  const requested: Array<[string, string]> = [];
  const entries: Array<[string, string | undefined]> = [
    [PROMO_CONTACT_FIELD_NAMES.referredBy, stamp.referredBy],
    [PROMO_CONTACT_FIELD_NAMES.wingmanCodeIssued, stamp.wingmanCodeIssued],
    [PROMO_CONTACT_FIELD_NAMES.wingmanStatus, stamp.wingmanStatus],
    [PROMO_CONTACT_FIELD_NAMES.lastPromoUsed, stamp.lastPromoUsed],
    [PROMO_CONTACT_FIELD_NAMES.lastGiftCardUsed, stamp.lastGiftCardUsed],
  ];
  for (const [name, val] of entries) if (val?.trim()) requested.push([name, val.trim()]);
  if (requested.length === 0) return false;

  try {
    const keysByDisplayName = await resolveContactExtendedFieldKeys();
    const items: Record<string, string> = {};
    for (const [displayName, value] of requested) {
      const key = keysByDisplayName[displayName];
      if (key) items[key] = value;
    }
    if (Object.keys(items).length === 0) return false;

    const getRes = await fetchManagedWixApi(`${WIX_CONTACTS_BASE_URL}/${encodeURIComponent(trimmedContactId)}`, {
      method: 'GET', readOnly: true,
    });
    if (!getRes.ok) {
      await cancelResponseBody(getRes);
      console.warn('Promo traceability contact revision lookup failed', { status: getRes.status });
      return false;
    }
    const parsedContact = contactGetResponseSchema.parse(await getRes.json());
    const rawRevision = parsedContact.contact?.revision ?? parsedContact.revision;
    const revision = rawRevision !== undefined ? String(rawRevision).trim() : '';
    if (!revision) return false;

    const patchRes = await fetchManagedWixApi(
      `${WIX_CONTACTS_BASE_URL}/${encodeURIComponent(trimmedContactId)}?revision=${encodeURIComponent(revision)}`,
      { method: 'PATCH', body: { info: { extendedFields: { items } } }, readOnly: false }
    );
    const ok = patchRes.ok;
    await cancelResponseBody(patchRes);
    if (!ok) console.warn('Promo traceability contact patch failed', { status: patchRes.status });
    return ok;
  } catch (error) {
    console.warn('Promo traceability contact stamp failed', error instanceof Error ? error.name : 'unknown');
    return false;
  }
}

/** Best-effort query against `PromoAndReferralLedger` via Wix Data V2. Never throws. */
export async function queryPromoLedgerItems(filter: Record<string, unknown>, limit = 10): Promise<PromoLedgerItem[]> {
  if (!getManagedWixAppCredentials()) return [];
  try {
    const res = await fetchManagedWixApi(WIX_DATA_QUERY_URL, {
      method: 'POST',
      body: { dataCollectionId: PROMO_LEDGER_COLLECTION_ID, query: { filter, paging: { limit } } },
      readOnly: true,
    });
    if (!res.ok) {
      await cancelResponseBody(res);
      console.warn('Promo ledger query failed', { status: res.status });
      return [];
    }
    const parsed = dataItemsQueryResponseSchema.parse(await res.json());
    const items: PromoLedgerItem[] = [];
    for (const raw of parsed.dataItems) {
      const id = (raw.id ?? raw._id ?? '').trim();
      if (id && raw.data) items.push({ id, data: raw.data });
    }
    return items;
  } catch (error) {
    console.warn('Promo ledger query error', error instanceof Error ? error.name : 'unknown');
    return [];
  }
}

function selectMatchingLedgerItem(candidates: readonly PromoLedgerItem[], entry: PromoLedgerEntryInput): PromoLedgerItem | undefined {
  const orderId = entry.orderId?.trim();
  const code = entry.code?.trim();
  const kind = entry.instrumentKind;
  const kindMatches = (item: PromoLedgerItem) => !kind || !item.data.instrumentKind || item.data.instrumentKind === kind;
  if (orderId) {
    const exact = candidates.find((item) => item.data.orderId === orderId && (!code || item.data.code === code) && kindMatches(item));
    if (exact) return exact;
    if (code) {
      const unattached = candidates.find((item) => item.data.code === code && !String(item.data.orderId ?? '').trim() && kindMatches(item));
      if (unattached) return unattached;
    }
    return !code ? candidates.find((item) => item.data.orderId === orderId) : undefined;
  }
  return code
    ? candidates.find((item) => item.data.code === code && !String(item.data.orderId ?? '').trim() && kindMatches(item))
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
  const effectiveKind = entry.instrumentKind ?? (typeof merged.instrumentKind === 'string' ? merged.instrumentKind : undefined);
  const safeGiftCardCode = entry.giftCardCode?.trim() ? maskGiftCardCode(entry.giftCardCode) : undefined;
  const safeCode = entry.code?.trim() ? (effectiveKind === 'GIFT_CARD' ? maskGiftCardCode(entry.code) : entry.code.trim()) : undefined;

  const textFields: Record<string, string | undefined> = {
    code: safeCode, instrumentKind: entry.instrumentKind, status: entry.status,
    customerContactId: entry.customerContactId, customerEmail: entry.customerEmail,
    customerPhone: entry.customerPhone, customerName: entry.customerName,
    referrerContactId: entry.referrerContactId, referrerEmail: entry.referrerEmail,
    orderId: entry.orderId, orderNumber: entry.orderNumber, bookingId: entry.bookingId,
    giftCardCode: safeGiftCardCode, giftCardPaymentId: entry.giftCardPaymentId,
    payoutGiftCardId: entry.payoutGiftCardId, notes: entry.notes,
  };
  for (const [k, v] of Object.entries(textFields)) if (v?.trim()) merged[k] = v.trim();

  const numFields: Record<string, number | undefined> = {
    discountIls: entry.discountIls, giftCardPaidIls: entry.giftCardPaidIls, orderTotalIls: entry.orderTotalIls,
  };
  for (const [k, v] of Object.entries(numFields)) if (typeof v === 'number' && Number.isFinite(v)) merged[k] = Math.round(v);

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
 * wraps all DATETIME fields as `{ $date: iso }`, and masks any gift card codes. Never throws.
 */
export async function upsertPromoLedgerEntry(entry: PromoLedgerEntryInput): Promise<boolean> {
  if (!getManagedWixAppCredentials()) return false;
  try {
    let existing = entry.existingItem;
    if (!existing) {
      const orderId = entry.orderId?.trim();
      const code = entry.code?.trim() ? (entry.instrumentKind === 'GIFT_CARD' ? maskGiftCardCode(entry.code) : entry.code.trim()) : undefined;
      const lookupEntry = code && code !== entry.code ? { ...entry, code } : entry;
      if (orderId) existing = selectMatchingLedgerItem(await queryPromoLedgerItems({ orderId: { $eq: orderId } }, 10), lookupEntry);
      if (!existing && code) existing = selectMatchingLedgerItem(await queryPromoLedgerItems({ code: { $eq: code } }, 10), lookupEntry);
    }
    const saveRes = await fetchManagedWixApi(WIX_DATA_SAVE_URL, {
      method: 'POST',
      body: {
        dataCollectionId: PROMO_LEDGER_COLLECTION_ID,
        dataItem: { ...(existing?.id ? { id: existing.id } : {}), data: buildMergedLedgerData(existing?.data, entry) },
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
