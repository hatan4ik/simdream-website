import { asRecord, num, str, wixRequestJson, type WixFetcher } from './admin-customer-http';
import { fetchGiftCards, fetchLoyaltyCouponsByMemberId, normalizeCouponSummary, type LoyaltyCouponRef } from './admin-customer-instruments';
import { fetchBookings, fetchLedger, fetchPromoExtendedFieldKeys } from './admin-customer-lookup';
import {
  PROMO_CONTACT_FIELD_NAMES,
  PROMO_LEDGER_COLLECTION_ID,
  dedupeStrings,
  getCouponProtectionReason,
  type WipeActionResult,
  type WipeRequest,
  type WipeResponse,
} from './admin-customer-rules';

const CONTACTS_BASE_URL = 'https://www.wixapis.com/contacts/v4/contacts';
const COUPONS_BASE_URL = 'https://www.wixapis.com/stores/v2/coupons';
const GIFT_CARDS_BASE_URL = 'https://www.wixapis.com/gift-cards/v1/gift-cards';
const BOOKINGS_QUERY_URL = 'https://www.wixapis.com/_api/bookings-reader/v2/extended-bookings/query';
const BOOKINGS_WRITER_URL = 'https://www.wixapis.com/_api/bookings-service/v2/bookings';
const LOYALTY_ACCOUNTS_QUERY_URL = 'https://www.wixapis.com/loyalty-accounts/v1/accounts/query';
const LOYALTY_ACCOUNTS_BASE_URL = 'https://www.wixapis.com/loyalty-accounts/v1/accounts';
const LOYALTY_COUPONS_BASE_URL = 'https://www.wixapis.com/loyalty-coupons/v1/coupons';
const WIX_DATA_ITEMS_URL = 'https://www.wixapis.com/wix-data/v2/items';
const WIX_DATA_BULK_REMOVE_URL = 'https://www.wixapis.com/wix-data/v2/bulk/items/remove';

async function loadFreshCoupon(fetcher: WixFetcher, couponId: string, loyaltyByCode?: ReadonlyMap<string, LoyaltyCouponRef>) {
  const res = await wixRequestJson<{ coupon?: unknown }>(fetcher, `${COUPONS_BASE_URL}/${encodeURIComponent(couponId)}`, {
    method: 'GET',
    fallbackError: 'Failed to inspect coupon',
  });
  if (!res.ok) return { error: res.error, status: res.status };
  const rec = asRecord(res.data?.coupon ?? res.data);
  const code = str(asRecord(rec.specification).code).toUpperCase();
  const normalized = normalizeCouponSummary(rec, loyaltyByCode?.get(code));
  if (!normalized) return { error: 'Coupon response missing specification or ID.', status: 502 };
  return { coupon: normalized };
}

async function processCoupon(
  fetcher: WixFetcher,
  couponId: string,
  mode: 'deactivate' | 'delete',
  allowedCodes: ReadonlySet<string>,
  loyaltyByCode?: ReadonlyMap<string, LoyaltyCouponRef>
): Promise<WipeActionResult> {
  const kind = mode === 'delete' ? 'coupon-delete' : 'coupon-deactivate';
  const fresh = await loadFreshCoupon(fetcher, couponId, loyaltyByCode);
  if (!fresh.coupon) {
    return { kind, targetId: couponId, label: couponId, outcome: 'failed', status: fresh.status, message: fresh.error ?? 'Lookup failed.' };
  }
  const c = fresh.coupon;
  if (!allowedCodes.has(c.code)) {
    return { kind, targetId: c.id, label: c.code, outcome: 'skipped', message: 'Coupon does not belong to target customer.' };
  }
  const protection = getCouponProtectionReason({ code: c.code, usageLimit: c.usageLimit, tags: c.tags, source: c.source });
  if (protection) {
    return { kind, targetId: c.id, label: c.code, outcome: 'skipped', message: `Protected: ${protection}` };
  }
  if (mode === 'deactivate' && !c.active) {
    return { kind, targetId: c.id, label: c.code, outcome: 'skipped', message: 'Coupon is already inactive.' };
  }
  const res =
    mode === 'delete'
      ? await wixRequestJson(fetcher, `${COUPONS_BASE_URL}/${encodeURIComponent(c.id)}`, {
          method: 'DELETE',
          fallbackError: 'Coupon delete failed',
        })
      : await wixRequestJson(fetcher, `${COUPONS_BASE_URL}/${encodeURIComponent(c.id)}`, {
          method: 'PATCH',
          body: { fieldMask: { paths: ['active'] }, specification: { active: false } },
          fallbackError: 'Coupon deactivation failed',
        });
  if (!res.ok) {
    return { kind, targetId: c.id, label: c.code, outcome: 'failed', status: res.status, message: res.error ?? 'Failed.' };
  }
  return {
    kind, targetId: c.id, label: c.code, outcome: 'succeeded', status: res.status,
    message: mode === 'delete' ? 'Coupon deleted.' : 'Coupon deactivated.',
  };
}

async function disableGiftCard(fetcher: WixFetcher, giftCardId: string): Promise<WipeActionResult> {
  const fresh = await wixRequestJson<{ giftCard?: unknown }>(fetcher, `${GIFT_CARDS_BASE_URL}/${encodeURIComponent(giftCardId)}`, {
    method: 'GET',
    fallbackError: 'Failed to inspect gift card',
  });
  if (!fresh.ok) {
    return { kind: 'gift-card-disable', targetId: giftCardId, label: giftCardId, outcome: 'failed', status: fresh.status, message: fresh.error ?? 'Lookup failed.' };
  }
  const card = asRecord(fresh.data?.giftCard ?? fresh.data);
  const label = str(card.codeSuffix) ? `****-${str(card.codeSuffix).toUpperCase()}` : giftCardId;
  if (str(card.disabledDate)) {
    return { kind: 'gift-card-disable', targetId: giftCardId, label, outcome: 'skipped', message: 'Gift card is already disabled.' };
  }
  const res = await wixRequestJson(fetcher, `${GIFT_CARDS_BASE_URL}/${encodeURIComponent(giftCardId)}/disable`, {
    method: 'POST',
    body: {},
    fallbackError: 'Gift card disable failed',
  });
  if (!res.ok) {
    return { kind: 'gift-card-disable', targetId: giftCardId, label, outcome: 'failed', status: res.status, message: res.error ?? 'Failed.' };
  }
  return { kind: 'gift-card-disable', targetId: giftCardId, label, outcome: 'succeeded', status: res.status, message: 'Gift card permanently disabled.' };
}

async function cancelBooking(
  fetcher: WixFetcher,
  bookingId: string,
  options: { notifyParticipants: boolean; waiveCancellationFee: boolean }
): Promise<WipeActionResult> {
  const q = await wixRequestJson<{ extendedBookings?: unknown[] }>(fetcher, BOOKINGS_QUERY_URL, {
    method: 'POST',
    body: { query: { filter: { 'booking.id': { $eq: bookingId } }, cursorPaging: { limit: 1 } } },
    fallbackError: 'Failed to inspect booking',
  });
  if (!q.ok) {
    return { kind: 'booking-cancel', targetId: bookingId, label: bookingId, outcome: 'failed', status: q.status, message: q.error ?? 'Lookup failed.' };
  }
  const booking = asRecord(asRecord((q.data?.extendedBookings ?? [])[0]).booking);
  if (!str(booking.id)) {
    return { kind: 'booking-cancel', targetId: bookingId, label: bookingId, outcome: 'skipped', message: 'Booking not found.' };
  }
  const label = str(asRecord(booking.bookedEntity).title) || bookingId;
  const status = str(booking.status).toUpperCase();
  if (status === 'CANCELED' || status === 'CANCELLED' || status === 'DECLINED') {
    return { kind: 'booking-cancel', targetId: bookingId, label, outcome: 'skipped', message: `Booking already ${status}.` };
  }
  const revision = booking.revision !== undefined ? String(booking.revision) : undefined;
  const res = await wixRequestJson(fetcher, `${BOOKINGS_WRITER_URL}/${encodeURIComponent(bookingId)}/cancel`, {
    method: 'POST',
    body: {
      bookingId,
      ...(revision ? { revision } : {}),
      participantNotification: { notifyParticipants: options.notifyParticipants },
      flowControlSettings: { ignoreCancellationPolicy: true, waiveCancellationFee: options.waiveCancellationFee },
    },
    fallbackError: 'Booking cancel failed',
  });
  if (!res.ok) {
    return { kind: 'booking-cancel', targetId: bookingId, label, outcome: 'failed', status: res.status, message: res.error ?? 'Failed.' };
  }
  return { kind: 'booking-cancel', targetId: bookingId, label, outcome: 'succeeded', status: res.status, message: 'Booking canceled.' };
}

async function reverseLedgerItem(fetcher: WixFetcher, itemId: string, nowIso: string, actorUserId: string): Promise<WipeActionResult> {
  const existingRes = await wixRequestJson<{ dataItem?: { data?: Record<string, unknown> } }>(
    fetcher,
    `${WIX_DATA_ITEMS_URL}/${encodeURIComponent(itemId)}?dataCollectionId=${encodeURIComponent(PROMO_LEDGER_COLLECTION_ID)}`,
    { method: 'GET', fallbackError: 'Failed to read ledger row' }
  );
  if (!existingRes.ok) return { kind: 'ledger-reverse', targetId: itemId, label: itemId, outcome: existingRes.status === 404 ? 'skipped' : 'failed', status: existingRes.status, message: existingRes.error ?? 'Failed to read ledger row before reversing.' };
  const existingData = asRecord(existingRes.data?.dataItem?.data);
  if (str(existingData.instrumentKind) === 'ADMIN_AUDIT') return { kind: 'ledger-reverse', targetId: itemId, label: itemId, outcome: 'skipped', message: 'Audit rows cannot be reversed.' };
  if (str(existingData.status) === 'REVERSED') return { kind: 'ledger-reverse', targetId: itemId, label: itemId, outcome: 'skipped', message: 'Ledger row is already REVERSED.' };
  const existingNotes = str(existingData.notes);
  const auditToken = `admin-reset:${nowIso};by:${actorUserId}`;
  const nextNotes = existingNotes ? `${existingNotes} | ${auditToken}` : auditToken;
  const res = await wixRequestJson(fetcher, `${WIX_DATA_ITEMS_URL}/${encodeURIComponent(itemId)}`, {
    method: 'PATCH',
    body: {
      dataCollectionId: PROMO_LEDGER_COLLECTION_ID,
      patch: {
        dataItemId: itemId,
        fieldModifications: [
          { fieldPath: 'status', action: 'SET_FIELD', setFieldOptions: { value: 'REVERSED' } },
          { fieldPath: 'reversedAt', action: 'SET_FIELD', setFieldOptions: { value: { $date: nowIso } } },
          { fieldPath: 'notes', action: 'SET_FIELD', setFieldOptions: { value: nextNotes } },
        ],
      },
      condition: { filter: { instrumentKind: { $ne: 'ADMIN_AUDIT' }, status: { $ne: 'REVERSED' } } },
    },
    fallbackError: 'Ledger reverse failed',
  });
  if (!res.ok) return { kind: 'ledger-reverse', targetId: itemId, label: itemId, outcome: res.status === 404 || res.status === 409 ? 'skipped' : 'failed', status: res.status, message: res.error ?? 'Failed.' };
  return { kind: 'ledger-reverse', targetId: itemId, label: itemId, outcome: 'succeeded', status: res.status, message: 'Ledger row marked REVERSED.' };
}

async function bulkDeleteLedgerItems(fetcher: WixFetcher, itemIds: readonly string[]): Promise<WipeActionResult[]> {
  if (itemIds.length === 0) return [];
  const res = await wixRequestJson<{ results?: Array<{ itemMetadata?: { id?: string; success?: boolean; error?: { description?: string } } }> }>(
    fetcher,
    WIX_DATA_BULK_REMOVE_URL,
    { method: 'POST', body: { dataCollectionId: PROMO_LEDGER_COLLECTION_ID, dataItemIds: [...itemIds], condition: { filter: { instrumentKind: { $ne: 'ADMIN_AUDIT' } } } }, fallbackError: 'Ledger bulk delete failed' }
  );
  if (!res.ok) return itemIds.map((id) => ({ kind: 'ledger-delete', targetId: id, label: id, outcome: 'failed', status: res.status, message: res.error ?? 'Failed.' }));
  const byId = new Map<string, { success: boolean; desc?: string }>();
  for (const r of res.data?.results ?? []) {
    const id = str(r.itemMetadata?.id);
    if (id) byId.set(id, { success: r.itemMetadata?.success === true, desc: r.itemMetadata?.error?.description });
  }
  return itemIds.map((id) => {
    const entry = byId.get(id);
    if (entry?.success === true) {
      return { kind: 'ledger-delete', targetId: id, label: id, outcome: 'succeeded', status: res.status, message: 'Ledger row deleted.' };
    }
    if (entry) {
      return { kind: 'ledger-delete', targetId: id, label: id, outcome: 'skipped', message: entry.desc ?? 'Not deleted (protected or already removed).' };
    }
    return { kind: 'ledger-delete', targetId: id, label: id, outcome: 'failed', status: res.status, message: 'Unconfirmed by Wix bulk remove response.' };
  });
}

async function clearContactFields(fetcher: WixFetcher, contactId: string): Promise<WipeActionResult> {
  const keysByName = await fetchPromoExtendedFieldKeys(fetcher);
  const contactRes = await wixRequestJson<{ contact?: unknown }>(fetcher, `${CONTACTS_BASE_URL}/${encodeURIComponent(contactId)}`, {
    method: 'GET',
    fallbackError: 'Failed to load contact for field clear',
  });
  if (!contactRes.ok) {
    return { kind: 'contact-fields-clear', targetId: contactId, label: 'Contact promo fields', outcome: 'failed', status: contactRes.status, message: contactRes.error ?? 'Failed.' };
  }
  const contact = asRecord(contactRes.data?.contact ?? contactRes.data);
  const existing = asRecord(asRecord(asRecord(contact.info).extendedFields).items);
  const itemsToClear: Record<string, string> = {};
  for (const displayName of PROMO_CONTACT_FIELD_NAMES) {
    const key = keysByName[displayName];
    if (key && typeof existing[key] === 'string' && existing[key].trim()) {
      itemsToClear[key] = '';
    }
  }
  if (Object.keys(itemsToClear).length === 0) {
    return { kind: 'contact-fields-clear', targetId: contactId, label: 'Contact promo fields', outcome: 'skipped', message: 'No promo fields set on contact.' };
  }
  const patchRes = await wixRequestJson(fetcher, `${CONTACTS_BASE_URL}/${encodeURIComponent(contactId)}`, {
    method: 'PATCH',
    body: { revision: Math.max(0, Math.trunc(num(contact.revision))), info: { extendedFields: { items: itemsToClear } } },
    fallbackError: 'Failed to clear contact promo fields',
  });
  if (!patchRes.ok) {
    return { kind: 'contact-fields-clear', targetId: contactId, label: 'Contact promo fields', outcome: 'failed', status: patchRes.status, message: patchRes.error ?? 'Failed.' };
  }
  return {
    kind: 'contact-fields-clear', targetId: contactId, label: 'Contact promo fields', outcome: 'succeeded',
    status: patchRes.status, message: `Cleared ${Object.keys(itemsToClear).length} contact field(s).`,
  };
}

async function zeroLoyaltyPoints(fetcher: WixFetcher, contactId: string, reason: string, actorUserId: string): Promise<WipeActionResult> {
  const q = await wixRequestJson<{ loyaltyAccounts?: unknown[]; accounts?: unknown[] }>(fetcher, LOYALTY_ACCOUNTS_QUERY_URL, {
    method: 'POST',
    body: { query: { filter: { contactId: { $eq: contactId } }, paging: { limit: 1 } } },
    fallbackError: 'Failed to load loyalty account',
  });
  if (!q.ok) {
    return { kind: 'loyalty-zero', targetId: contactId, label: 'Loyalty points', outcome: 'failed', status: q.status, message: q.error ?? 'Failed.' };
  }
  const acct = asRecord((q.data?.loyaltyAccounts ?? q.data?.accounts ?? [])[0]);
  const accountId = str(acct.id);
  if (!accountId) {
    return { kind: 'loyalty-zero', targetId: contactId, label: 'Loyalty points', outcome: 'skipped', message: 'Customer has no loyalty account.' };
  }
  const balance = Math.max(0, Math.round(num(asRecord(acct.points).balance)));
  if (balance === 0) {
    return { kind: 'loyalty-zero', targetId: accountId, label: 'Loyalty points', outcome: 'skipped', message: 'Balance is already 0.' };
  }
  const revision = Math.trunc(num(acct.revision));
  const description = `Admin reset (${actorUserId.slice(0, 8)}): ${reason}`.slice(0, 100);
  const adj = await wixRequestJson(fetcher, `${LOYALTY_ACCOUNTS_BASE_URL}/${encodeURIComponent(accountId)}/adjust-points`, {
    method: 'POST',
    body: { balance: 0, description, ...(revision >= 1 ? { revision } : {}) },
    fallbackError: 'Loyalty adjustment failed',
  });
  if (!adj.ok) {
    return { kind: 'loyalty-zero', targetId: accountId, label: 'Loyalty points', outcome: 'failed', status: adj.status, message: adj.error ?? 'Failed.' };
  }
  return { kind: 'loyalty-zero', targetId: accountId, label: 'Loyalty points', outcome: 'succeeded', status: adj.status, message: `Balance reset from ${balance} to 0.` };
}

async function deleteLoyaltyCouponRecord(
  fetcher: WixFetcher,
  reqItem: { id: string; revision: string; code?: string },
  verifiedById: ReadonlyMap<string, LoyaltyCouponRef>
): Promise<WipeActionResult> {
  const id = reqItem.id.trim();
  const verified = verifiedById.get(id);
  const label = verified?.code || reqItem.code || id;
  if (!verified) {
    return { kind: 'loyalty-coupon-delete', targetId: id, label, outcome: 'skipped', message: 'Not found on this customer Loyalty account.' };
  }
  const rev = verified.revision || reqItem.revision.trim();
  const query = rev ? `?revision=${encodeURIComponent(rev)}` : '';
  const res = await wixRequestJson(fetcher, `${LOYALTY_COUPONS_BASE_URL}/${encodeURIComponent(id)}${query}`, {
    method: 'DELETE',
    fallbackError: 'Loyalty coupon delete failed',
  });
  if (res.status === 404) return { kind: 'loyalty-coupon-delete', targetId: id, label, outcome: 'skipped', status: 404, message: res.error ?? 'Not found.' };
  if (!res.ok) return { kind: 'loyalty-coupon-delete', targetId: id, label, outcome: 'failed', status: res.status, message: res.error ?? 'Failed.' };
  return { kind: 'loyalty-coupon-delete', targetId: id, label, outcome: 'succeeded', status: res.status, message: 'Removed from customer /dashboard vouchers.' };
}

export async function executeCustomerWipe(params: {
  fetcher: WixFetcher;
  environment: { siteId: string; isStaging: boolean; callerUserId: string };
  contactEmail: string;
  contactMemberId?: string;
  request: WipeRequest;
  validatedReason: string;
  nowIso?: string;
}): Promise<WipeResponse> {
  const { fetcher, environment, request, validatedReason } = params;
  const nowIso = params.nowIso ?? new Date().toISOString();
  const actions = request.actions;
  const results: WipeActionResult[] = [];
  const couponDeact = dedupeStrings(actions.couponIdsToDeactivate);
  const couponDel = dedupeStrings(actions.couponIdsToDelete);
  const loyaltyDel = (actions.loyaltyCouponsToDelete ?? []).slice(0, 100);
  const gcIds = dedupeStrings(actions.giftCardIdsToDisable);
  const bkIds = dedupeStrings(actions.bookingIdsToCancel);
  const lgRevIds = dedupeStrings(actions.ledgerIdsToReverse);
  const lgDelIds = dedupeStrings(actions.ledgerIdsToDelete);

  const needLedger = couponDeact.length > 0 || couponDel.length > 0 || gcIds.length > 0 || lgRevIds.length > 0 || lgDelIds.length > 0;
  const needLoyalty = couponDeact.length > 0 || couponDel.length > 0 || loyaltyDel.length > 0;
  const contactKey = { id: request.contactId, email: params.contactEmail, memberId: params.contactMemberId };

  const [ledgerBundle, bookingsRes, loyaltyAcctRes] = await Promise.all([
    needLedger ? fetchLedger(fetcher, contactKey) : Promise.resolve({ result: { data: [] }, couponCodes: [] as string[], giftCardIds: [] as string[] }),
    bkIds.length > 0 ? fetchBookings(fetcher, contactKey) : Promise.resolve({ data: [] }),
    needLoyalty ? wixRequestJson<{ loyaltyAccounts?: unknown[]; accounts?: unknown[] }>(fetcher, LOYALTY_ACCOUNTS_QUERY_URL, {
      method: 'POST', body: { query: { filter: { contactId: { $eq: request.contactId } }, paging: { limit: 1 } } }, fallbackError: 'Failed to load loyalty account', readOnly: true,
    }) : Promise.resolve(null),
  ]);
  const memberId = str(asRecord((loyaltyAcctRes?.data?.loyaltyAccounts ?? loyaltyAcctRes?.data?.accounts ?? [])[0]).memberId) || params.contactMemberId || '';
  const loyaltyRes = needLoyalty && memberId ? await fetchLoyaltyCouponsByMemberId(fetcher, memberId) : { byCode: new Map<string, LoyaltyCouponRef>() };
  const loyaltyByCode = loyaltyRes.byCode;
  const loyaltyById = new Map<string, LoyaltyCouponRef>();
  for (const ref of loyaltyByCode.values()) loyaltyById.set(ref.id, ref);

  const allowedCouponCodes = new Set([...ledgerBundle.couponCodes.map((c) => c.toUpperCase()), ...loyaltyByCode.keys()]);
  const allowedGcIds = new Set(gcIds.length > 0 ? (await fetchGiftCards(fetcher, params.contactEmail, ledgerBundle.giftCardIds)).data.map((g) => g.id) : []);
  const allowedBkIds = new Set(bookingsRes.data.map((b) => b.id));
  const allowedLedgerIds = new Set(ledgerBundle.result.data.map((r) => r.id));

  // Delete Loyalty V1 BEFORE Stores V2 so transient V1 failures never strand orphaned Active cards.
  if (loyaltyDel.length > 0 && loyaltyRes.error) {
    for (const lc of loyaltyDel) results.push({ kind: 'loyalty-coupon-delete', targetId: lc.id, label: lc.code || lc.id, outcome: 'failed', status: loyaltyRes.status, message: loyaltyRes.error });
  } else {
    for (const lc of loyaltyDel) results.push(await deleteLoyaltyCouponRecord(fetcher, lc, loyaltyById));
  }
  for (const id of couponDeact) results.push(await processCoupon(fetcher, id, 'deactivate', allowedCouponCodes, loyaltyByCode));
  for (const id of couponDel) results.push(await processCoupon(fetcher, id, 'delete', allowedCouponCodes, loyaltyByCode));
  const skipMismatch = (kind: WipeActionResult['kind'], id: string, entity: string): WipeActionResult =>
    ({ kind, targetId: id, label: id, outcome: 'skipped', message: `${entity} does not belong to target customer.` });
  for (const id of gcIds) results.push(allowedGcIds.has(id) ? await disableGiftCard(fetcher, id) : skipMismatch('gift-card-disable', id, 'Gift card'));
  for (const id of bkIds) {
    results.push(allowedBkIds.has(id)
      ? await cancelBooking(fetcher, id, { notifyParticipants: actions.cancelNotifyParticipants === true, waiveCancellationFee: actions.waiveCancellationFee !== false })
      : skipMismatch('booking-cancel', id, 'Booking'));
  }
  for (const id of lgRevIds) results.push(allowedLedgerIds.has(id) ? await reverseLedgerItem(fetcher, id, nowIso, environment.callerUserId) : skipMismatch('ledger-reverse', id, 'Ledger row'));
  const ownedDelLedgerIds = lgDelIds.filter((id) => {
    if (allowedLedgerIds.has(id)) return true;
    results.push(skipMismatch('ledger-delete', id, 'Ledger row'));
    return false;
  });
  results.push(...(await bulkDeleteLedgerItems(fetcher, ownedDelLedgerIds)));
  if (actions.clearContactFields) results.push(await clearContactFields(fetcher, request.contactId));
  if (actions.zeroLoyalty) results.push(await zeroLoyaltyPoints(fetcher, request.contactId, validatedReason, environment.callerUserId));

  const counts = { succeeded: 0, skipped: 0, failed: 0 };
  for (const r of results) counts[r.outcome] += 1;

  const auditRes = await wixRequestJson(fetcher, WIX_DATA_ITEMS_URL, {
    method: 'POST',
    body: { dataCollectionId: PROMO_LEDGER_COLLECTION_ID, dataItem: { data: { code: `AUDIT-${nowIso.slice(0, 10)}`, instrumentKind: 'ADMIN_AUDIT', status: 'REVERSED', customerContactId: request.contactId, ...(params.contactEmail ? { customerEmail: params.contactEmail } : {}), reversedAt: { $date: nowIso }, notes: `actor:${environment.callerUserId};site:${environment.siteId};ok:${counts.succeeded};skip:${counts.skipped};fail:${counts.failed};reason:${validatedReason}`.slice(0, 500) } } },
    fallbackError: 'Audit log write failed',
  });

  return {
    environment,
    contactId: request.contactId,
    auditLogged: auditRes.ok,
    ...(auditRes.ok ? {} : { auditError: auditRes.error ?? 'Audit entry could not be persisted.' }),
    counts,
    results,
  };
}
