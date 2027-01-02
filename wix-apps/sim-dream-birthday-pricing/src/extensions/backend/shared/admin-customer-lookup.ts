import { asRecord, isoOrString, num, optNum, str, wixRequestJson, type WixFetcher } from './admin-customer-http';
import { fetchCoupons, fetchGiftCards, fetchLoyaltyCouponsByMemberId } from './admin-customer-instruments';
import {
  PROMO_CONTACT_FIELD_NAMES,
  PROMO_LEDGER_COLLECTION_ID,
  extractGiftCardIdsFromLedger,
  normalizeEmail,
  type AdminBookingSummary,
  type AdminLedgerRowSummary,
  type AdminLoyaltySummary,
  type CustomerContactSummary,
  type CustomerLookupResponse,
  type LookupTarget,
  type SectionResult,
} from './admin-customer-rules';

const CONTACTS_BASE_URL = 'https://www.wixapis.com/contacts/v4/contacts';
const CONTACTS_QUERY_URL = `${CONTACTS_BASE_URL}/query`;
const EXTENDED_FIELDS_QUERY_URL = 'https://www.wixapis.com/contacts/v4/extended-fields/query';
const LOYALTY_ACCOUNTS_QUERY_URL = 'https://www.wixapis.com/loyalty-accounts/v1/accounts/query';
const LOYALTY_TX_QUERY_URL = 'https://www.wixapis.com/loyalty-transactions/v1/loyalty-transactions/query';
const BOOKINGS_QUERY_URL = 'https://www.wixapis.com/_api/bookings-reader/v2/extended-bookings/query';
const WIX_DATA_QUERY_URL = 'https://www.wixapis.com/wix-data/v2/items/query';

const MAX_CURSOR_PAGES = 5;

function nextCursor(data: Record<string, unknown>): string | undefined {
  const meta = asRecord(data.pagingMetadata ?? data.metadata);
  if (meta.hasNext === false) return undefined;
  return str(asRecord(meta.cursors).next) || undefined;
}

export function contactPrimaryEmail(raw: Record<string, unknown>): string {
  const primary = str(asRecord(raw.primaryInfo).email) || str(asRecord(raw.primaryEmail).email);
  if (primary) return normalizeEmail(primary);
  const items = asRecord(asRecord(raw.info).emails).items;
  if (Array.isArray(items)) {
    for (const item of items) {
      const email = str(asRecord(item).email);
      if (email) return normalizeEmail(email);
    }
  }
  return '';
}

function contactPrimaryPhone(raw: Record<string, unknown>): string {
  const primary = str(asRecord(raw.primaryInfo).phone) || str(asRecord(raw.primaryPhone).e164Phone) || str(asRecord(raw.primaryPhone).phone);
  if (primary) return primary;
  const items = asRecord(asRecord(raw.info).phones).items;
  if (Array.isArray(items)) {
    for (const item of items) {
      const phone = str(asRecord(item).e164Phone) || str(asRecord(item).phone);
      if (phone) return phone;
    }
  }
  return '';
}

function contactFullName(raw: Record<string, unknown>): string {
  const name = asRecord(asRecord(raw.info).name);
  return [str(name.first), str(name.last)].filter(Boolean).join(' ') || contactPrimaryEmail(raw) || contactPrimaryPhone(raw) || 'Unnamed contact';
}

function normalizeContactSummary(raw: Record<string, unknown>, fieldKeysByName: Record<string, string>): CustomerContactSummary | null {
  const id = str(raw.id) || str(raw._id);
  if (!id) return null;
  const rawExt = asRecord(asRecord(asRecord(raw.info).extendedFields).items);
  const extendedFields: Record<string, string> = {};
  const extendedFieldKeysToClear: string[] = [];
  for (const displayName of PROMO_CONTACT_FIELD_NAMES) {
    const key = fieldKeysByName[displayName];
    if (!key) continue;
    const val = rawExt[key];
    if (typeof val === 'string' && val.trim()) {
      extendedFields[displayName] = val.trim();
      extendedFieldKeysToClear.push(key);
    }
  }
  const memberId = str(asRecord(raw.source).wixMemberId) || str(asRecord(raw.memberInfo).memberId) || undefined;
  return {
    id,
    revision: Math.max(0, Math.trunc(num(raw.revision))),
    fullName: contactFullName(raw),
    email: contactPrimaryEmail(raw),
    phone: contactPrimaryPhone(raw),
    ...(memberId ? { memberId } : {}),
    ...(str(raw.createdDate) ? { createdDate: str(raw.createdDate) } : {}),
    extendedFields,
    extendedFieldKeysToClear,
  };
}

export async function fetchPromoExtendedFieldKeys(fetcher: WixFetcher): Promise<Record<string, string>> {
  const res = await wixRequestJson<{ fields?: unknown[]; extendedFields?: unknown[] }>(fetcher, EXTENDED_FIELDS_QUERY_URL, {
    method: 'POST',
    body: { query: { paging: { limit: 100 } } },
    fallbackError: 'Failed to load contact custom fields',
    readOnly: true,
  });
  if (!res.ok || !res.data) return {};
  const out: Record<string, string> = {};
  for (const item of res.data.fields ?? res.data.extendedFields ?? []) {
    const rec = asRecord(item);
    const key = str(rec.key);
    const displayName = str(rec.displayName);
    if (key && displayName) out[displayName] = key;
  }
  return out;
}

async function queryContacts(fetcher: WixFetcher, target: LookupTarget): Promise<{ contacts: Record<string, unknown>[]; error?: string; status?: number }> {
  const filter =
    target.kind === 'email' && target.email
      ? { $or: [{ 'primaryInfo.email': { $eq: target.email } }, { 'info.emails.email': { $eq: target.email } }] }
      : {
          $or: [
            { 'primaryInfo.phone': { $in: target.phoneVariants } },
            { 'info.phones.phone': { $in: target.phoneVariants } },
            { 'info.phones.e164Phone': { $in: target.phoneVariants } },
          ],
        };
  const res = await wixRequestJson<{ contacts?: unknown[] }>(fetcher, CONTACTS_QUERY_URL, {
    method: 'POST',
    body: { query: { filter, paging: { limit: 20 } } },
    fallbackError: 'Failed to query Contacts',
    readOnly: true,
  });
  if (!res.ok) return { contacts: [], error: res.error, status: res.status };
  return { contacts: (res.data?.contacts ?? []).map(asRecord).filter((c) => Boolean(str(c.id) || str(c._id))) };
}

async function fetchContactById(fetcher: WixFetcher, contactId: string): Promise<{ contact: Record<string, unknown> | null; error?: string; status?: number }> {
  const res = await wixRequestJson<{ contact?: unknown }>(fetcher, `${CONTACTS_BASE_URL}/${encodeURIComponent(contactId)}`, {
    method: 'GET',
    fallbackError: 'Failed to load contact',
  });
  if (!res.ok) return { contact: null, ...(res.status !== 404 ? { error: res.error, status: res.status } : {}) };
  const wrapped = asRecord(res.data?.contact);
  return { contact: str(wrapped.id) || str(wrapped._id) ? wrapped : asRecord(res.data) };
}

async function fetchLoyalty(fetcher: WixFetcher, contactId: string): Promise<SectionResult<AdminLoyaltySummary | null>> {
  const res = await wixRequestJson<{ loyaltyAccounts?: unknown[]; accounts?: unknown[] }>(fetcher, LOYALTY_ACCOUNTS_QUERY_URL, {
    method: 'POST',
    body: { query: { filter: { contactId: { $eq: contactId } }, paging: { limit: 1 } } },
    fallbackError: 'Failed to load loyalty account',
    readOnly: true,
  });
  if (!res.ok) return { data: null, error: res.error, status: res.status };
  const acct = asRecord((res.data?.loyaltyAccounts ?? res.data?.accounts ?? [])[0]);
  const accountId = str(acct.id);
  if (!accountId) return { data: null };

  const txRes = await wixRequestJson<{ loyaltyTransactions?: unknown[]; transactions?: unknown[] }>(fetcher, LOYALTY_TX_QUERY_URL, {
    method: 'POST',
    body: {
      query: { filter: { accountId: { $eq: accountId } }, sort: [{ fieldName: 'createdDate', order: 'DESC' }], cursorPaging: { limit: 20 } },
    },
    fallbackError: 'Failed to load loyalty transactions',
    readOnly: true,
  });
  const recentTransactions = (txRes.data?.loyaltyTransactions ?? txRes.data?.transactions ?? []).map((raw) => {
    const t = asRecord(raw);
    return {
      id: str(t.id) || str(t._id),
      type: str(t.transactionType) || str(t.type) || 'ADJUST',
      amountIls: Math.round(num(t.amount)),
      description: str(t.description),
      createdDate: str(t.createdDate) || str(t._createdDate),
    };
  });
  const points = asRecord(acct.points);
  const tier = asRecord(acct.tier);
  return {
    data: {
      accountId,
      ...(str(acct.memberId) ? { memberId: str(acct.memberId) } : {}),
      balanceIls: Math.max(0, Math.round(num(points.balance))),
      totalEarnedIls: Math.max(0, Math.round(num(points.earned ?? points.totalEarned))),
      ...(str(tier.name) || str(acct.tierName) ? { tierName: str(tier.name) || str(acct.tierName) } : {}),
      ...(acct.revision !== undefined ? { revision: String(acct.revision) } : {}),
      recentTransactions,
    },
    ...(txRes.ok ? {} : { error: txRes.error, status: txRes.status }),
  };
}

export async function fetchLedger(
  fetcher: WixFetcher,
  contact: Pick<CustomerContactSummary, 'id' | 'email'>
): Promise<{ result: SectionResult<AdminLedgerRowSummary[]>; couponCodes: string[]; giftCardIds: string[] }> {
  const predicates: Record<string, unknown>[] = [{ customerContactId: { $eq: contact.id } }, { referrerContactId: { $eq: contact.id } }];
  if (contact.email) predicates.push({ customerEmail: { $eq: contact.email } }, { referrerEmail: { $eq: contact.email } });
  const couponCodes = new Set<string>();
  const rawGcRefs: Array<{ payoutGiftCardId?: string; notes?: string }> = [];
  const rows: AdminLedgerRowSummary[] = [];
  let cursor: string | undefined;
  let error: string | undefined;
  let status: number | undefined;
  for (let page = 0; page < MAX_CURSOR_PAGES; page += 1) {
    const query = cursor ? { cursorPaging: { limit: 100, cursor } } : { filter: { $or: predicates }, cursorPaging: { limit: 100 } };
    const res = await wixRequestJson<{ dataItems?: unknown[]; pagingMetadata?: unknown }>(fetcher, WIX_DATA_QUERY_URL, {
      method: 'POST',
      body: { dataCollectionId: PROMO_LEDGER_COLLECTION_ID, query, consistentRead: true },
      fallbackError: 'Failed to load Promo & Referral Ledger',
      readOnly: true,
    });
    if (!res.ok) { error = res.error; status = res.status; break; }
    for (const rawItem of res.data?.dataItems ?? []) {
      const rec = asRecord(rawItem);
      const id = str(rec.id) || str(rec._id);
      const data = asRecord(rec.data);
      if (!id) continue;
      const instrumentKind = str(data.instrumentKind);
      const code = str(data.code);
      const notes = str(data.notes);
      const payoutGiftCardId = str(data.payoutGiftCardId);
      if (instrumentKind !== 'ADMIN_AUDIT') {
        rawGcRefs.push({ payoutGiftCardId, notes });
        if (code && !code.startsWith('****') && instrumentKind !== 'GIFT_CARD' && instrumentKind !== 'LOYALTY_POINTS') {
          couponCodes.add(code.toUpperCase());
        }
      }
      rows.push({
        id, code, instrumentKind, status: str(data.status),
        ...(str(data.orderId) ? { orderId: str(data.orderId) } : {}),
        ...(str(data.orderNumber) ? { orderNumber: str(data.orderNumber) } : {}),
        ...(str(data.bookingId) ? { bookingId: str(data.bookingId) } : {}),
        ...(optNum(data.discountIls) !== undefined ? { discountIls: optNum(data.discountIls) } : {}),
        ...(optNum(data.giftCardPaidIls) !== undefined ? { giftCardPaidIls: optNum(data.giftCardPaidIls) } : {}),
        ...(optNum(data.orderTotalIls) !== undefined ? { orderTotalIls: optNum(data.orderTotalIls) } : {}),
        ...(notes ? { notes } : {}),
        ...(isoOrString(data.claimedAt) ? { claimedAt: isoOrString(data.claimedAt) } : {}),
        ...(isoOrString(data.reversedAt) ? { reversedAt: isoOrString(data.reversedAt) } : {}),
      });
    }
    cursor = nextCursor(asRecord(res.data));
    if (!cursor) break;
  }
  return {
    result: { data: rows, ...(error ? { error, status } : {}) },
    couponCodes: [...couponCodes],
    giftCardIds: extractGiftCardIdsFromLedger(rawGcRefs),
  };
}

export async function fetchBookings(
  fetcher: WixFetcher,
  contact: Pick<CustomerContactSummary, 'id' | 'email' | 'memberId'>
): Promise<SectionResult<AdminBookingSummary[]>> {
  const filters: Record<string, unknown>[] = [{ 'booking.contactDetails.contactId': { $eq: contact.id } }];
  if (contact.email) filters.push({ 'booking.contactDetails.email': { $eq: contact.email } });
  if (contact.memberId) filters.push({ 'booking.createdBy.id.memberId': { $eq: contact.memberId } });
  const bookings: AdminBookingSummary[] = [];
  let cursor: string | undefined;
  let error: string | undefined;
  let status: number | undefined;
  for (let page = 0; page < MAX_CURSOR_PAGES; page += 1) {
    const query = cursor ? { cursorPaging: { limit: 100, cursor } } : { filter: { $or: filters }, cursorPaging: { limit: 100 } };
    const res = await wixRequestJson<{ extendedBookings?: unknown[]; pagingMetadata?: unknown }>(fetcher, BOOKINGS_QUERY_URL, {
      method: 'POST',
      body: { query },
      fallbackError: 'Failed to query Bookings',
      readOnly: true,
    });
    if (!res.ok) { error = res.error; status = res.status; break; }
    for (const item of res.data?.extendedBookings ?? []) {
      const booking = asRecord(asRecord(item).booking);
      const id = str(booking.id);
      if (!id) continue;
      const bStatus = str(booking.status).toUpperCase() || 'UNKNOWN';
      const slot = asRecord(asRecord(booking.bookedEntity).slot);
      bookings.push({
        id,
        serviceTitle: str(asRecord(booking.bookedEntity).title) || 'SimDream Flight Session',
        status: bStatus,
        paymentStatus: str(booking.paymentStatus) || 'UNKNOWN',
        startDate: str(booking.startDate) || str(slot.startDate),
        endDate: str(booking.endDate) || str(slot.endDate),
        revision: booking.revision !== undefined ? String(booking.revision) : '',
        cancelable: bStatus !== 'CANCELED' && bStatus !== 'CANCELLED' && bStatus !== 'DECLINED',
      });
    }
    cursor = nextCursor(asRecord(res.data));
    if (!cursor) break;
  }
  bookings.sort((a, b) => b.startDate.localeCompare(a.startDate));
  return { data: bookings, ...(error ? { error, status } : {}) };
}

export async function lookupCustomerSnapshot(params: {
  fetcher: WixFetcher;
  environment: { siteId: string; isStaging: boolean; callerUserId: string };
  target?: LookupTarget;
  contactId?: string;
}): Promise<CustomerLookupResponse> {
  const emptySection = <T,>(data: T): SectionResult<T> => ({ data });
  const fieldKeysByName = await fetchPromoExtendedFieldKeys(params.fetcher);
  let rawContacts: Record<string, unknown>[] = [];
  if (params.contactId) {
    const single = await fetchContactById(params.fetcher, params.contactId);
    if (single.error) {
      return {
        environment: params.environment, matches: [], contact: null,
        loyalty: { data: null, error: single.error, status: single.status },
        coupons: emptySection([]), giftCards: emptySection([]), bookings: emptySection([]), ledger: emptySection([]),
      };
    }
    if (single.contact) rawContacts = [single.contact];
  } else if (params.target) {
    const q = await queryContacts(params.fetcher, params.target);
    if (q.error && q.contacts.length === 0) {
      return {
        environment: params.environment,
        matches: [],
        contact: null,
        loyalty: { data: null, error: q.error, status: q.status },
        coupons: emptySection([]),
        giftCards: emptySection([]),
        bookings: emptySection([]),
        ledger: emptySection([]),
      };
    }
    rawContacts = q.contacts;
  }

  const summaries = rawContacts.map((c) => normalizeContactSummary(c, fieldKeysByName)).filter((c): c is CustomerContactSummary => c !== null);
  const matches = summaries.map((c) => ({ id: c.id, fullName: c.fullName, email: c.email, phone: c.phone }));
  if (summaries.length === 0 || (summaries.length > 1 && !params.contactId)) {
    return {
      environment: params.environment,
      matches,
      contact: null,
      loyalty: emptySection(null),
      coupons: emptySection([]),
      giftCards: emptySection([]),
      bookings: emptySection([]),
      ledger: emptySection([]),
    };
  }

  const contact = summaries[0];
  const [loyalty, bookings, ledgerBundle] = await Promise.all([
    fetchLoyalty(params.fetcher, contact.id),
    fetchBookings(params.fetcher, contact),
    fetchLedger(params.fetcher, contact),
  ]);
  const resolvedMemberId = loyalty.data?.memberId ?? contact.memberId;
  const loyaltyCoupons = await fetchLoyaltyCouponsByMemberId(params.fetcher, resolvedMemberId);
  const [coupons, giftCards] = await Promise.all([
    fetchCoupons(params.fetcher, ledgerBundle.couponCodes, loyaltyCoupons.byCode),
    fetchGiftCards(params.fetcher, contact.email, ledgerBundle.giftCardIds),
  ]);
  const mergedCoupons = loyaltyCoupons.error && !coupons.error ? { ...coupons, error: loyaltyCoupons.error, status: loyaltyCoupons.status } : coupons;
  return { environment: params.environment, matches, contact, loyalty, coupons: mergedCoupons, giftCards, bookings, ledger: ledgerBundle.result };
}
