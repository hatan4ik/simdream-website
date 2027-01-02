import { asRecord, num, optNum, str, wixRequestJson, type WixFetcher } from './admin-customer-http';
import {
  getCouponProtectionReason,
  maskGiftCardCode,
  normalizeEmail,
  type AdminCouponSummary,
  type AdminGiftCardSummary,
  type SectionResult,
} from './admin-customer-rules';

const COUPONS_QUERY_URL = 'https://www.wixapis.com/stores/v2/coupons/query';
const LOYALTY_COUPONS_QUERY_URL = 'https://www.wixapis.com/loyalty-coupons/v1/coupons/query';
const GIFT_CARDS_BASE_URL = 'https://www.wixapis.com/gift-cards/v1/gift-cards';

export interface LoyaltyCouponRef {
  id: string;
  revision: string;
  code: string;
  rewardName?: string;
  createdDate?: string;
}

const MAX_CURSOR_PAGES = 5;

function nextCursorFrom(data: Record<string, unknown>): string | undefined {
  const meta = asRecord(data.pagingMetadata ?? data.metadata);
  if (meta.hasNext === false) return undefined;
  const cursor = str(asRecord(meta.cursors).next);
  return cursor || undefined;
}

function parseCouponCreatedIso(rawDate: unknown, loyaltyCreatedDate?: string): string | undefined {
  if (loyaltyCreatedDate) return loyaltyCreatedDate;
  const text = str(rawDate);
  if (!text) return undefined;
  const value = Number(text);
  if (/^\d{13,15}$/.test(text) && Number.isFinite(value)) return new Date(value).toISOString();
  if (/^\d{10,12}$/.test(text) && Number.isFinite(value)) return new Date(value * 1000).toISOString();
  return text;
}

export async function fetchLoyaltyCouponsByMemberId(
  fetcher: WixFetcher,
  memberId?: string
): Promise<{ byCode: Map<string, LoyaltyCouponRef>; error?: string; status?: number }> {
  const byCode = new Map<string, LoyaltyCouponRef>();
  const trimmed = memberId?.trim();
  if (!trimmed) return { byCode };
  // Wix live server rejects `accountId` with 400 INVALID_FILTER; filter strictly by `memberId`.
  let cursor: string | undefined;
  for (let page = 0; page < MAX_CURSOR_PAGES; page += 1) {
    const query = cursor
      ? { cursorPaging: { limit: 100, cursor } }
      : { filter: { memberId: { $eq: trimmed } }, cursorPaging: { limit: 100 } };
    const res = await wixRequestJson<{ loyaltyCoupons?: unknown[]; coupons?: unknown[]; metadata?: unknown; pagingMetadata?: unknown }>(
      fetcher,
      LOYALTY_COUPONS_QUERY_URL,
      { method: 'POST', body: { query }, fallbackError: 'Failed to query Loyalty Coupons', readOnly: true }
    );
    if (!res.ok) return { byCode, error: res.error, status: res.status };
    for (const raw of res.data?.loyaltyCoupons ?? res.data?.coupons ?? []) {
      const rec = asRecord(raw);
      const ref = asRecord(rec.couponReference);
      if (rec.refundable === true || ref.deleted === true) continue;
      const id = str(rec.id) || str(rec._id);
      const code = str(ref.code).toUpperCase();
      const revision = rec.revision !== undefined ? String(rec.revision).trim() : '';
      if (!id || !code) continue;
      const createdDate = str(rec.createdDate);
      byCode.set(code, {
        id,
        revision,
        code,
        ...(str(rec.rewardName) ? { rewardName: str(rec.rewardName) } : {}),
        ...(createdDate ? { createdDate } : {}),
      });
    }
    cursor = nextCursorFrom(asRecord(res.data));
    if (!cursor) break;
  }
  return { byCode };
}

export function normalizeCouponSummary(raw: Record<string, unknown>, loyaltyRef?: LoyaltyCouponRef): AdminCouponSummary | null {
  const id = str(raw.id) || str(raw._id);
  const spec = asRecord(raw.specification);
  const code = str(spec.code).toUpperCase();
  if (!id || !code) return null;
  const tags = Array.isArray(spec.tags) ? spec.tags.map((t) => str(t)).filter(Boolean) : [];
  const usageLimit = optNum(spec.usageLimit);
  const source: 'ledger' | 'loyalty' = loyaltyRef ? 'loyalty' : 'ledger';
  const createdDate = parseCouponCreatedIso(raw.dateCreated, loyaltyRef?.createdDate);
  const protectionReason = getCouponProtectionReason({ code, usageLimit, tags, source });
  return {
    id,
    code,
    ...(str(spec.name) || loyaltyRef?.rewardName ? { name: str(spec.name) || loyaltyRef?.rewardName } : {}),
    active: spec.active !== false,
    expired: raw.expired === true,
    numberOfUsages: num(raw.numberOfUsages),
    ...(usageLimit !== undefined ? { usageLimit } : {}),
    tags,
    protected: Boolean(protectionReason),
    ...(protectionReason ? { protectionReason } : {}),
    source,
    ...(createdDate ? { createdDate } : {}),
    ...(loyaltyRef ? { loyaltyCouponId: loyaltyRef.id, loyaltyCouponRevision: loyaltyRef.revision } : {}),
  };
}

export async function fetchCoupons(
  fetcher: WixFetcher,
  codes: readonly string[],
  loyaltyByCode?: ReadonlyMap<string, LoyaltyCouponRef>
): Promise<SectionResult<AdminCouponSummary[]>> {
  const allCodes = [...new Set([...codes.map((c) => c.toUpperCase()), ...(loyaltyByCode ? [...loyaltyByCode.keys()] : [])])];
  if (allCodes.length === 0) return { data: [] };
  const collected: AdminCouponSummary[] = [];
  const matchedCodes = new Set<string>();
  let lastError: string | undefined;
  let lastStatus: number | undefined;
  for (let i = 0; i < allCodes.length; i += 100) {
    const chunk = allCodes.slice(i, i + 100);
    const res = await wixRequestJson<{ coupons?: unknown[] }>(fetcher, COUPONS_QUERY_URL, {
      method: 'POST',
      body: { query: { filter: JSON.stringify({ 'specification.code': { $hasSome: chunk } }), paging: { limit: 100 } } },
      fallbackError: 'Failed to query Coupons V2',
      readOnly: true,
    });
    if (!res.ok) {
      lastError = res.error;
      lastStatus = res.status;
      continue;
    }
    for (const raw of res.data?.coupons ?? []) {
      const spec = asRecord(asRecord(raw).specification);
      const code = str(spec.code).toUpperCase();
      const normalized = normalizeCouponSummary(asRecord(raw), loyaltyByCode?.get(code));
      if (normalized) {
        matchedCodes.add(normalized.code);
        collected.push(normalized);
      }
    }
  }
  // Surface orphaned Loyalty V1 vouchers whose Stores V2 mirror is missing or deleted.
  if (loyaltyByCode) {
    for (const ref of loyaltyByCode.values()) {
      if (matchedCodes.has(ref.code)) continue;
      collected.push({
        id: `v1:${ref.id}`,
        code: ref.code,
        ...(ref.rewardName ? { name: ref.rewardName } : {}),
        active: true,
        expired: false,
        numberOfUsages: 0,
        usageLimit: 1,
        tags: [],
        protected: false,
        source: 'loyalty',
        ...(ref.createdDate ? { createdDate: ref.createdDate } : {}),
        loyaltyCouponId: ref.id,
        loyaltyCouponRevision: ref.revision,
      });
    }
  }
  return { data: collected, ...(lastError ? { error: lastError, status: lastStatus } : {}) };
}

function normalizeGiftCard(raw: Record<string, unknown>): AdminGiftCardSummary | null {
  const id = str(raw.id) || str(raw._id);
  if (!id) return null;
  const code = str(raw.code);
  const suffix = str(raw.codeSuffix) || code.slice(-4);
  const disabledDate = str(raw.disabledDate) || null;
  const recipient = asRecord(asRecord(raw.notificationInfo).recipient);
  const orderInfo = asRecord(asRecord(raw.sourceInfo).orderInfo);
  return {
    id,
    codeSuffix: suffix.toUpperCase(),
    maskedCode: maskGiftCardCode(code, suffix),
    initialValueIls: num(asRecord(raw.initialValue).amount),
    balanceIls: num(asRecord(raw.balance).amount),
    currency: str(raw.currency) || 'ILS',
    ...(str(raw.source) ? { source: str(raw.source) } : {}),
    ...(str(orderInfo.orderNumber) ? { orderNumber: str(orderInfo.orderNumber) } : {}),
    ...(str(raw.createdDate) || str(raw._createdDate) ? { createdDate: str(raw.createdDate) || str(raw._createdDate) } : {}),
    expirationDate: str(raw.expirationDate) || null,
    disabledDate,
    disabled: Boolean(disabledDate),
    ...(str(recipient.email) ? { recipientEmail: normalizeEmail(str(recipient.email)) } : {}),
  };
}

export async function fetchGiftCards(
  fetcher: WixFetcher,
  email: string,
  giftCardIds: readonly string[]
): Promise<SectionResult<AdminGiftCardSummary[]>> {
  const byId = new Map<string, AdminGiftCardSummary>();
  let firstError: string | undefined;
  let firstStatus: number | undefined;
  const recordErr = (err?: string, status?: number) => {
    if (!firstError && err) {
      firstError = err;
      firstStatus = status;
    }
  };

  if (email) {
    let cursor: string | undefined;
    for (let page = 0; page < MAX_CURSOR_PAGES; page += 1) {
      const suffix = cursor ? `&cursorPaging.cursor=${encodeURIComponent(cursor)}` : '';
      const res = await wixRequestJson<{ giftCards?: unknown[]; pagingMetadata?: unknown }>(
        fetcher,
        `${GIFT_CARDS_BASE_URL}?email=${encodeURIComponent(email)}${suffix}`,
        { method: 'GET', fallbackError: 'Failed to list Gift Cards by email', readOnly: true }
      );
      if (!res.ok) { recordErr(res.error, res.status); break; }
      for (const raw of res.data?.giftCards ?? []) {
        const card = normalizeGiftCard(asRecord(raw));
        if (card) byId.set(card.id, card);
      }
      cursor = nextCursorFrom(asRecord(res.data));
      if (!cursor) break;
    }
  }

  for (let i = 0; i < giftCardIds.length; i += 100) {
    const chunk = giftCardIds.slice(i, i + 100);
    let cursor: string | undefined;
    for (let page = 0; page < MAX_CURSOR_PAGES; page += 1) {
      const query = cursor ? { cursorPaging: { limit: 100, cursor } } : { filter: { id: { $in: chunk } }, cursorPaging: { limit: 100 } };
      const res = await wixRequestJson<{ giftCards?: unknown[]; pagingMetadata?: unknown }>(fetcher, `${GIFT_CARDS_BASE_URL}/query`, {
        method: 'POST',
        body: { query },
        fallbackError: 'Failed to query Gift Cards by ID',
        readOnly: true,
      });
      if (!res.ok) { recordErr(res.error, res.status); break; }
      for (const raw of res.data?.giftCards ?? []) {
        const card = normalizeGiftCard(asRecord(raw));
        if (card) byId.set(card.id, card);
      }
      cursor = nextCursorFrom(asRecord(res.data));
      if (!cursor) break;
    }
  }
  return { data: [...byId.values()], ...(firstError ? { error: firstError, status: firstStatus } : {}) };
}
