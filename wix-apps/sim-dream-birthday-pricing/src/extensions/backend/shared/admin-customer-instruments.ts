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
const GIFT_CARDS_BASE_URL = 'https://www.wixapis.com/gift-cards/v1/gift-cards';

export function normalizeCouponSummary(raw: Record<string, unknown>): AdminCouponSummary | null {
  const id = str(raw.id) || str(raw._id);
  const spec = asRecord(raw.specification);
  const code = str(spec.code).toUpperCase();
  if (!id || !code) return null;
  const tags = Array.isArray(spec.tags) ? spec.tags.map((t) => str(t)).filter(Boolean) : [];
  const usageLimit = optNum(spec.usageLimit);
  const protectionReason = getCouponProtectionReason({ code, usageLimit, tags });
  return {
    id,
    code,
    ...(str(spec.name) ? { name: str(spec.name) } : {}),
    active: spec.active !== false,
    expired: raw.expired === true,
    numberOfUsages: num(raw.numberOfUsages),
    ...(usageLimit !== undefined ? { usageLimit } : {}),
    tags,
    protected: Boolean(protectionReason),
    ...(protectionReason ? { protectionReason } : {}),
  };
}

export async function fetchCoupons(fetcher: WixFetcher, codes: readonly string[]): Promise<SectionResult<AdminCouponSummary[]>> {
  if (codes.length === 0) return { data: [] };
  const collected: AdminCouponSummary[] = [];
  let lastError: string | undefined;
  let lastStatus: number | undefined;
  for (let i = 0; i < codes.length; i += 100) {
    const chunk = codes.slice(i, i + 100);
    const res = await wixRequestJson<{ coupons?: unknown[] }>(fetcher, COUPONS_QUERY_URL, {
      method: 'POST',
      body: { query: { filter: JSON.stringify({ 'specification.code': { $hasSome: chunk } }), paging: { limit: 100 } } },
      fallbackError: 'Failed to query Coupons V2',
    });
    if (!res.ok) {
      lastError = res.error;
      lastStatus = res.status;
      continue;
    }
    for (const raw of res.data?.coupons ?? []) {
      const normalized = normalizeCouponSummary(asRecord(raw));
      if (normalized) collected.push(normalized);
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
    const res = await wixRequestJson<{ giftCards?: unknown[] }>(
      fetcher,
      `${GIFT_CARDS_BASE_URL}?email=${encodeURIComponent(email)}`,
      { method: 'GET', fallbackError: 'Failed to list Gift Cards by email' }
    );
    if (!res.ok) recordErr(res.error, res.status);
    for (const raw of res.data?.giftCards ?? []) {
      const card = normalizeGiftCard(asRecord(raw));
      if (card) byId.set(card.id, card);
    }
  }

  for (let i = 0; i < giftCardIds.length; i += 100) {
    const chunk = giftCardIds.slice(i, i + 100);
    const res = await wixRequestJson<{ giftCards?: unknown[] }>(fetcher, `${GIFT_CARDS_BASE_URL}/query`, {
      method: 'POST',
      body: { query: { filter: { _id: { $in: chunk } }, cursorPaging: { limit: 100 } } },
      fallbackError: 'Failed to query Gift Cards by ID',
    });
    if (!res.ok) {
      recordErr(res.error, res.status);
      continue;
    }
    for (const raw of res.data?.giftCards ?? []) {
      const card = normalizeGiftCard(asRecord(raw));
      if (card) byId.set(card.id, card);
    }
  }
  return { data: [...byId.values()], ...(firstError ? { error: firstError, status: firstStatus } : {}) };
}
