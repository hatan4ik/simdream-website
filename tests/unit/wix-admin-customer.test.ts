import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  PROMO_CONTACT_EXTENDED_FIELD_NAME_LIST,
  PROMO_LEDGER_COLLECTION_ID as ROOT_LEDGER_COLLECTION_ID,
} from '@/lib/wix/promo-traceability-schema';
import {
  PROMO_CONTACT_FIELD_NAMES,
  PROMO_LEDGER_COLLECTION_ID,
  RETIRED_SITE_ID,
  STAGING_SITE_ID,
  classifyLookupInput,
  expectedConfirmationText,
  extractGiftCardIdsFromLedger,
  getCouponProtectionReason,
  hasAnyWipeAction,
  validateWipeConfirmation,
  verifyAdminCallerPolicy,
} from '../../wix-apps/sim-dream-birthday-pricing/src/extensions/backend/shared/admin-customer-rules';
import { lookupCustomerSnapshot, contactPrimaryEmail } from '../../wix-apps/sim-dream-birthday-pricing/src/extensions/backend/shared/admin-customer-lookup';
import { fetchCoupons, normalizeCouponSummary } from '../../wix-apps/sim-dream-birthday-pricing/src/extensions/backend/shared/admin-customer-instruments';
import { executeCustomerWipe } from '../../wix-apps/sim-dream-birthday-pricing/src/extensions/backend/shared/admin-customer-wipe';
import { wixRequestJson, type WixFetcher } from '../../wix-apps/sim-dream-birthday-pricing/src/extensions/backend/shared/admin-customer-http';
import { jsonResponse } from './_support/wix-mock-harness';
import { buildWipeRequestBody } from '../../wix-apps/sim-dream-birthday-pricing/src/extensions/dashboard/pages/customer-reset/useCustomerReset';

const ENV_STAGING = { siteId: STAGING_SITE_ID, isStaging: true, callerUserId: 'user-owner-1' };
const jsonRes = jsonResponse;

describe('Wix Admin Customer Reset — schema parity & lookup normalization', () => {
  it('stays in 1:1 parity with PromoAndReferralLedger and Contacts V4 field names', () => {
    expect(PROMO_LEDGER_COLLECTION_ID).toBe(ROOT_LEDGER_COLLECTION_ID);
    expect([...PROMO_CONTACT_FIELD_NAMES]).toEqual([...PROMO_CONTACT_EXTENDED_FIELD_NAME_LIST]);
  });

  it('classifies email addresses and expands Israeli phone formats', () => {
    expect(classifyLookupInput('  Pilot@SimDream.co.il ')).toEqual({
      kind: 'email',
      raw: 'Pilot@SimDream.co.il',
      email: 'pilot@simdream.co.il',
      phoneVariants: [],
    });

    const localIl = classifyLookupInput('050-123-4567');
    expect(localIl?.kind).toBe('phone');
    expect(localIl?.phoneVariants).toEqual(
      expect.arrayContaining(['0501234567', '+972501234567', '972501234567', '00972501234567'])
    );

    const intlIl = classifyLookupInput('+972-50-123-4567');
    expect(intlIl?.phoneVariants).toEqual(
      expect.arrayContaining(['0501234567', '+972501234567', '+9720501234567'])
    );

    expect(classifyLookupInput('')).toBeNull();
    expect(classifyLookupInput('bad@')).toBeNull();
    expect(classifyLookupInput('12345')).toBeNull();
  });

  it('extracts unique Gift Card IDs from both payoutGiftCardId and notes tokens', () => {
    expect(
      extractGiftCardIdsFromLedger([
        { payoutGiftCardId: 'gc-payout-1', notes: 'emailSent:1 | giftCardId:gc-note-1;foo:bar' },
        { notes: 'giftCardId:gc-note-1 | giftCardId:gc-note-2' },
        { notes: 'no gift card here' },
      ])
    ).toEqual(['gc-payout-1', 'gc-note-1', 'gc-note-2']);
  });
});

describe('Wix Admin Customer Reset — RBAC, confirmation & coupon protection', () => {
  it('allows only active Wix Dashboard USER tokens and enforces optional allowlist', () => {
    expect(verifyAdminCallerPolicy({ active: true, subjectType: 'USER', subjectId: 'u1', siteId: STAGING_SITE_ID })).toEqual({
      ok: true,
      userId: 'u1',
      siteId: STAGING_SITE_ID,
      isStaging: true,
    });
    expect(verifyAdminCallerPolicy({ active: true, subjectType: 'USER', subjectId: 'u1', siteId: 'live-site-id' })).toEqual({
      ok: true,
      userId: 'u1',
      siteId: 'live-site-id',
      isStaging: false,
    });

    for (const subjectType of ['MEMBER', 'VISITOR', 'APP', 'UNKNOWN', undefined]) {
      const res = verifyAdminCallerPolicy({ active: true, subjectType, subjectId: 'id-1', siteId: STAGING_SITE_ID });
      expect(res.ok).toBe(false);
      if (!res.ok) expect(res.status).toBe(403);
    }

    expect(verifyAdminCallerPolicy({ active: false, subjectType: 'USER', subjectId: 'u1', siteId: STAGING_SITE_ID })).toMatchObject({
      ok: false,
      status: 401,
    });
    expect(verifyAdminCallerPolicy({ active: true, subjectType: 'USER', subjectId: 'u1', siteId: RETIRED_SITE_ID })).toMatchObject({
      ok: false,
      status: 403,
    });
    expect(
      verifyAdminCallerPolicy(
        { active: true, subjectType: 'USER', subjectId: 'u-other', siteId: STAGING_SITE_ID },
        'u-owner-1,u-owner-2',
        { requireAllowlistMatch: true }
      )
    ).toMatchObject({ ok: false, status: 403 });
    expect(
      verifyAdminCallerPolicy(
        { active: true, subjectType: 'USER', subjectId: 'u-owner-2', siteId: STAGING_SITE_ID },
        'u-owner-1,u-owner-2',
        { requireAllowlistMatch: true }
      )
    ).toMatchObject({ ok: true });
    // Fail closed when ADMIN_WIPE_ALLOWED_USER_IDS is unset, empty, or whitespace/comma-only
    for (const emptyCsv of [undefined, '', ' , ']) {
      const denied = verifyAdminCallerPolicy(
        { active: true, subjectType: 'USER', subjectId: 'u-owner-1', siteId: STAGING_SITE_ID },
        emptyCsv,
        { requireAllowlistMatch: true }
      );
      expect(denied).toMatchObject({ ok: false, status: 403 });
      if (!denied.ok) expect(denied.error).toContain('u-owner-1');
    }
    // Mixed-case contactId confirmation works when contact has no email
    expect(validateWipeConfirmation({ isStaging: true, email: '', contactId: 'ContactABC', confirmText: 'ContactABC', reason: 'QA reset' })).toEqual({ ok: true, reason: 'QA reset' });
  });

  it('requires exact staging email or WIPE LIVE <email> on production plus non-empty reason', () => {
    expect(expectedConfirmationText({ isStaging: true, email: 'Pilot@Example.com', contactId: 'c1' })).toBe('pilot@example.com');
    expect(expectedConfirmationText({ isStaging: false, email: 'Pilot@Example.com', contactId: 'c1' })).toBe('WIPE LIVE pilot@example.com');
    expect(expectedConfirmationText({ isStaging: false, email: '', contactId: 'c-99' })).toBe('WIPE LIVE c-99');

    expect(
      validateWipeConfirmation({ isStaging: true, email: 'a@b.com', contactId: 'c1', confirmText: 'a@b.com', reason: 'QA cleanup' })
    ).toEqual({ ok: true, reason: 'QA cleanup' });
    expect(
      validateWipeConfirmation({ isStaging: false, email: 'a@b.com', contactId: 'c1', confirmText: 'a@b.com', reason: 'GDPR wipe' }).ok
    ).toBe(false);
    expect(
      validateWipeConfirmation({ isStaging: false, email: 'a@b.com', contactId: 'c1', confirmText: 'WIPE LIVE a@b.com', reason: 'ok' }).ok
    ).toBe(false);
    expect(hasAnyWipeAction({})).toBe(false);
    expect(hasAnyWipeAction({ zeroLoyalty: true })).toBe(true);
  });

  it('blocks shared/global promo coupons and allows only single-use account-issued codes', () => {
    expect(getCouponProtectionReason({ code: 'BRAVO15', usageLimit: 500, tags: [] })).toBeTruthy();
    expect(getCouponProtectionReason({ code: 'SUMMER', usageLimit: undefined, tags: ['promo'] })).toBeTruthy();
    expect(getCouponProtectionReason({ code: 'RANDOM1', usageLimit: 1, tags: [] })).toBeTruthy();
    expect(getCouponProtectionReason({ code: 'SDGC-30-ABC1234', usageLimit: 1, tags: [] })).toBeUndefined();
    expect(getCouponProtectionReason({ code: 'WM-TEST-99', usageLimit: 1, tags: ['wingman'] })).toBeUndefined();
    expect(getCouponProtectionReason({ code: 'LYL-1234', usageLimit: 1, tags: ['loyalty'] })).toBeUndefined();
  });
});

describe('Wix Admin Customer Reset — lookup & wipe orchestration', () => {
  it('merges email + ledger gift cards, flags protected coupons, excludes ADMIN_AUDIT, and surfaces 403 sections', async () => {
    const fetcher: WixFetcher = async (url, init) => {
      if (url.includes('/extended-fields/query')) {
        return jsonRes({ fields: [{ key: 'custom.wingmanCode', displayName: 'Wingman Code Issued' }] });
      }
      if (url.includes('/contacts/v4/contacts/query')) {
        return jsonRes({
          contacts: [
            {
              id: 'c-1',
              revision: 4,
              primaryInfo: { email: 'pilot@example.com', phone: '+972501234567' },
              info: { name: { first: 'Dan', last: 'Cohen' }, extendedFields: { items: { 'custom.wingmanCode': 'WM-DAN' } } },
            },
          ],
        });
      }
      if (url.includes('/loyalty-accounts/v1/accounts/query')) {
        return jsonRes({ loyaltyAccounts: [{ id: 'ly-1', revision: 7, points: { balance: 250, earned: 500 }, tier: { name: 'First Officer' } }] });
      }
      if (url.includes('/loyalty-transactions/query')) {
        return jsonRes({ loyaltyTransactions: [{ id: 'tx-1', transactionType: 'EARN', amount: 250, description: 'Flight', createdDate: '2026-12-01T10:00:00Z' }] });
      }
      if (url.includes('/extended-bookings/query')) {
        return jsonRes({ error: 'forbidden' }, 403);
      }
      if (url.includes('/wix-data/v2/items/query')) {
        return jsonRes({
          dataItems: [
            { id: 'l-1', data: { code: 'BRAVO15', instrumentKind: 'PROMO_COUPON', status: 'REDEEMED' } },
            { id: 'l-2', data: { code: 'SDGC-30-XYZ9999', instrumentKind: 'GIFT_CERTIFICATE', status: 'ISSUED', notes: 'giftCardId:gc-ledger-2' } },
            { id: 'l-3', data: { code: 'AUDIT-2026-12-31', instrumentKind: 'ADMIN_AUDIT', status: 'REVERSED' } },
          ],
        });
      }
      if (url.includes('/stores/v2/coupons/query')) {
        const body = JSON.parse(String(init?.body ?? '{}'));
        expect(body.query.filter).not.toContain('AUDIT-');
        return jsonRes({
          coupons: [
            { id: 'cpn-shared', specification: { code: 'BRAVO15', usageLimit: 100, active: true, tags: [] }, numberOfUsages: 12 },
            { id: 'cpn-cert', specification: { code: 'SDGC-30-XYZ9999', usageLimit: 1, active: true, tags: ['gift-certificate'] }, numberOfUsages: 0 },
          ],
        });
      }
      if (url.includes('/gift-cards/v1/gift-cards?email=')) {
        return jsonRes({ giftCards: [{ id: 'gc-email-1', codeSuffix: '1111', initialValue: { amount: 200 }, balance: { amount: 200 }, currency: 'ILS' }] });
      }
      if (url.includes('/gift-cards/v1/gift-cards/query')) {
        expect(JSON.parse(String(init?.body ?? '{}'))).toMatchObject({ query: { filter: { id: { $in: ['gc-ledger-2'] } } } });
        return jsonRes({ giftCards: [{ _id: 'gc-ledger-2', codeSuffix: '2222', initialValue: { amount: 100 }, balance: { amount: 50 }, currency: 'ILS' }] });
      }
      return jsonRes({}, 404);
    };

    const res = await lookupCustomerSnapshot({
      fetcher,
      environment: ENV_STAGING,
      target: classifyLookupInput('pilot@example.com')!,
    });

    expect(res.contact?.fullName).toBe('Dan Cohen');
    expect(res.contact?.extendedFieldKeysToClear).toEqual(['custom.wingmanCode']);
    expect(res.loyalty.data?.balanceIls).toBe(250);
    expect(res.bookings.status).toBe(403);
    expect(res.bookings.error).toContain('role lacks permission');
    expect(res.giftCards.data.map((g) => g.id).sort()).toEqual(['gc-email-1', 'gc-ledger-2']);
    expect(res.coupons.data.find((c) => c.code === 'BRAVO15')?.protected).toBe(true);
    expect(res.coupons.data.find((c) => c.code === 'SDGC-30-XYZ9999')?.protected).toBe(false);
  });

  it('re-checks protection server-side, skips already-disabled/canceled items, writes audit row, and reports partial 403', async () => {
    const calls: Array<{ method: string; url: string; body?: unknown }> = [];
    const fetcher: WixFetcher = async (url, init) => {
      const method = init?.method ?? 'GET';
      const body = init?.body ? JSON.parse(String(init.body)) : undefined;
      calls.push({ method, url, body });

      if (url.endsWith('/coupons/cpn-shared') && method === 'GET') {
        return jsonRes({ coupon: { id: 'cpn-shared', specification: { code: 'BRAVO15', usageLimit: 500, active: true, tags: [] } } });
      }
      if (url.endsWith('/coupons/cpn-cert') && method === 'GET') {
        return jsonRes({ coupon: { id: 'cpn-cert', specification: { code: 'SDGC-30-XYZ9999', usageLimit: 1, active: true, tags: ['gift-certificate'] } } });
      }
      if (url.endsWith('/coupons/cpn-cert') && method === 'DELETE') return jsonRes({});
      if (url.endsWith('/gift-cards/gc-disabled') && method === 'GET') {
        return jsonRes({ giftCard: { id: 'gc-disabled', codeSuffix: '1111', disabledDate: '2026-12-01T00:00:00Z' } });
      }
      if (url.endsWith('/gift-cards/gc-active') && method === 'GET') {
        return jsonRes({ giftCard: { id: 'gc-active', codeSuffix: '2222' } });
      }
      if (url.endsWith('/gift-cards/gc-active/disable')) return jsonRes({}, 403);
      if (url.endsWith('/extended-bookings/query')) {
        return jsonRes({ extendedBookings: [{ booking: { id: 'bk-1', status: 'CONFIRMED', revision: '5', bookedEntity: { title: 'Captain 60m' } } }] });
      }
      if (url.endsWith('/wix-data/v2/items/query')) {
        return jsonRes({ dataItems: [
          { id: 'l-1', data: { code: 'SDGC-30-XYZ9999', instrumentKind: 'GIFT_CERTIFICATE', status: 'ISSUED', notes: 'giftCardId:gc-disabled | giftCardId:gc-active' } },
          { id: 'l-shared', data: { code: 'BRAVO15', instrumentKind: 'PROMO_COUPON', status: 'REDEEMED' } },
        ] });
      }
      if (url.includes('/gift-cards/v1/gift-cards?email=')) return jsonRes({ giftCards: [] });
      if (url.includes('/gift-cards/v1/gift-cards/query')) return jsonRes({ giftCards: [{ id: 'gc-disabled' }, { id: 'gc-active' }] });
      if (url.endsWith('/bookings/bk-1/cancel')) return jsonRes({});
      if (url.includes('/wix-data/v2/items/l-1') && method === 'GET') {
        return jsonRes({ dataItem: { id: 'l-1', data: { notes: 'giftCardId:gc-keep' } } });
      }
      if (url.includes('/wix-data/v2/items/l-1') && method === 'PATCH') return jsonRes({});
      if (url.includes('/extended-fields/query')) return jsonRes({ fields: [{ key: 'custom.wingmanCode', displayName: 'Wingman Code Issued' }] });
      if (url.endsWith('/contacts/v4/contacts/c-1') && method === 'GET') {
        return jsonRes({ contact: { id: 'c-1', revision: 9, info: { extendedFields: { items: { 'custom.wingmanCode': 'WM-DAN' } } } } });
      }
      if (url.endsWith('/contacts/v4/contacts/c-1') && method === 'PATCH') return jsonRes({});
      if (url.includes('/loyalty-accounts/v1/accounts/query')) {
        return jsonRes({ loyaltyAccounts: [{ id: 'ly-1', revision: 3, points: { balance: 150 } }] });
      }
      if (url.endsWith('/loyalty-accounts/v1/accounts/ly-1/adjust-points')) return jsonRes({});
      if (url.endsWith('/wix-data/v2/items') && method === 'POST') return jsonRes({ dataItem: { id: 'audit-1' } });
      return jsonRes({}, 404);
    };

    const res = await executeCustomerWipe({
      fetcher,
      environment: ENV_STAGING,
      contactEmail: 'pilot@example.com',
      validatedReason: 'QA account reset',
      nowIso: '2027-01-01T15:00:00.000Z',
      request: {
        contactId: 'c-1',
        confirmText: 'pilot@example.com',
        reason: 'QA account reset',
        actions: {
          couponIdsToDelete: ['cpn-shared', 'cpn-cert'],
          giftCardIdsToDisable: ['gc-disabled', 'gc-active'],
          bookingIdsToCancel: ['bk-1'],
          cancelNotifyParticipants: false,
          waiveCancellationFee: true,
          ledgerIdsToReverse: ['l-1'],
          clearContactFields: true,
          zeroLoyalty: true,
        },
      },
    });

    expect(res.auditLogged).toBe(true);
    expect(res.counts).toEqual({ succeeded: 5, skipped: 2, failed: 1 });
    expect(calls.some((c) => c.method === 'DELETE' && c.url.endsWith('/coupons/cpn-shared'))).toBe(false);
    expect(calls.some((c) => c.method === 'DELETE' && c.url.endsWith('/coupons/cpn-cert'))).toBe(true);
    expect(calls.find((c) => c.url.endsWith('/bookings/bk-1/cancel'))?.body).toMatchObject({
      bookingId: 'bk-1',
      revision: '5',
      participantNotification: { notifyParticipants: false },
      flowControlSettings: { ignoreCancellationPolicy: true, waiveCancellationFee: true },
    });
    expect(calls.find((c) => c.url.endsWith('/adjust-points'))?.body).toMatchObject({ balance: 0, revision: 3 });
    expect(calls.find((c) => c.method === 'PATCH' && c.url.includes('/wix-data/v2/items/l-1'))?.body).toMatchObject({
      patch: {
        fieldModifications: expect.arrayContaining([
          { fieldPath: 'notes', action: 'SET_FIELD', setFieldOptions: { value: 'giftCardId:gc-keep | admin-reset:2027-01-01T15:00:00.000Z;by:user-owner-1' } },
        ]),
      },
    });
    expect(calls.find((c) => c.method === 'POST' && c.url.endsWith('/wix-data/v2/items'))?.body).toMatchObject({
      dataCollectionId: PROMO_LEDGER_COLLECTION_ID,
      dataItem: { data: { instrumentKind: 'ADMIN_AUDIT', status: 'REVERSED', customerContactId: 'c-1' } },
    });
  });

  it('mounts WipeConfirmModal outside WDS <Page> (which silently drops non-compound children) and wires primaryButtonOnClick', () => {
    const pageDir = resolve(process.cwd(), 'wix-apps/sim-dream-birthday-pricing/src/extensions/dashboard/pages/customer-reset');
    const pageSource = readFileSync(resolve(pageDir, 'customer-reset.tsx'), 'utf8');
    const modalSource = readFileSync(resolve(pageDir, 'WipeConfirmModal.tsx'), 'utf8');

    const closePageIdx = pageSource.indexOf('</Page>');
    const modalMountIdx = pageSource.indexOf('<WipeConfirmModal');
    expect(closePageIdx).toBeGreaterThan(-1);
    expect(modalMountIdx).toBeGreaterThan(closePageIdx);
    expect(modalSource).toContain('primaryButtonOnClick={result ? onClose : onSubmit}');
    expect(modalSource).toContain('secondaryButtonOnClick={onClose}');
    expect(modalSource).toContain('onRequestClose={submitting ? undefined : onClose}');
  });

  it('hardens IDOR ownership, bulk-delete unconfirmed results, orphan Loyalty V1 ordering, 10-digit epochs, and email items', async () => {
    // 1. 10-digit Unix seconds converts to real year, not 1970; 13-digit ms unchanged
    expect(normalizeCouponSummary({ id: 'c-sec', dateCreated: '1798405260', specification: { code: 'SDGC-30-SEC1', usageLimit: 1, active: true } })?.createdDate).toBe(new Date(1798405260 * 1000).toISOString());
    // 2. contactPrimaryEmail reads info.emails.items fallback
    expect(contactPrimaryEmail({ info: { emails: { items: [{ email: 'ItemsOnly@Example.com' }] } } })).toBe('itemsonly@example.com');
    // 3. wixRequestJson rejects non-empty invalid JSON on non-DELETE
    const badJson = await wixRequestJson(async () => new Response('<html>oops</html>', { status: 200 }), 'https://example.test/q', { method: 'POST', fallbackError: 'Query failed' });
    expect(badJson).toMatchObject({ ok: false, status: 502 });

    // 4. Orphaned Loyalty V1 voucher with missing Stores V2 mirror surfaces as v1:<id> & buildWipeRequestBody excludes it from Stores V2
    const orphans = await fetchCoupons(
      async () => jsonRes({ coupons: [] }),
      [],
      new Map([['ORPHAN-1', { id: 'lc-orph', revision: '4', code: 'ORPHAN-1', rewardName: 'Orphan ₪200' }]])
    );
    expect(orphans.data[0]).toMatchObject({ id: 'v1:lc-orph', code: 'ORPHAN-1', source: 'loyalty', loyaltyCouponId: 'lc-orph', loyaltyCouponRevision: '4' });
    const reqBody = buildWipeRequestBody({
      snapshot: { environment: ENV_STAGING, matches: [], contact: { id: 'c-1', revision: 1, fullName: 'A', email: 'a@b.com', phone: '', extendedFields: {}, extendedFieldKeysToClear: [] }, loyalty: { data: null }, coupons: orphans, giftCards: { data: [] }, bookings: { data: [] }, ledger: { data: [] } },
      selectedCoupons: new Set(['v1:lc-orph']), couponDeleteMode: true, selectedGiftCards: new Set(), selectedBookings: new Set(),
      notifyParticipants: false, waiveCancellationFee: true, selectedLedger: new Set(), ledgerDeleteMode: false,
      clearContactFields: false, zeroLoyalty: false, confirmText: 'a@b.com', reason: 'Clean orphan',
    });
    expect(reqBody.actions.couponIdsToDelete).toBeUndefined();
    expect(reqBody.actions.loyaltyCouponsToDelete).toEqual([{ id: 'lc-orph', revision: '4', code: 'ORPHAN-1' }]);

    // 5. IDOR mismatch skips foreign resources + unconfirmed bulkDeleteLedgerItems returns failed + failed audit surfaces auditLogged=false
    const calls: string[] = [];
    const res = await executeCustomerWipe({
      environment: ENV_STAGING, contactEmail: 'a@b.com', validatedReason: 'IDOR test',
      fetcher: async (url, init) => {
        const m = init?.method ?? 'GET';
        calls.push(`${m} ${url}`);
        if (url.endsWith('/wix-data/v2/items/query')) return jsonRes({ dataItems: [{ id: 'lg-mine', data: { instrumentKind: 'GIFT_CARD', status: 'ISSUED' } }] });
        if (url.endsWith('/extended-bookings/query')) return jsonRes({ extendedBookings: [] });
        if (url.includes('/gift-cards/v1/gift-cards?email=')) return jsonRes({ giftCards: [] });
        if (url.endsWith('/bulk/items/remove')) return jsonRes({ results: [] }); // omits lg-mine -> must be failed!
        if (url.endsWith('/wix-data/v2/items') && m === 'POST') return jsonRes({ error: 'audit down' }, 500);
        return jsonRes({}, 404);
      },
      request: {
        contactId: 'c-1', confirmText: 'a@b.com', reason: 'IDOR test',
        actions: {
          giftCardIdsToDisable: ['gc-foreign'],
          bookingIdsToCancel: ['bk-foreign'],
          ledgerIdsToReverse: ['lg-foreign'],
          ledgerIdsToDelete: ['lg-foreign', 'lg-mine'],
        },
      },
    });
    expect(res.auditLogged).toBe(false);
    expect(res.auditError).toBeTruthy();
    expect(res.counts).toEqual({ succeeded: 0, skipped: 4, failed: 1 });
    expect(calls.some((c) => c.includes('gc-foreign/disable') || c.includes('bk-foreign/cancel') || c.includes('PATCH '))).toBe(false);
  });

  it('discovers untagged Loyalty Coupons V1 via memberId, wipes both Stores V2 + Loyalty V1, and blocks spoofed IDs', async () => {
    const calls: Array<{ method: string; url: string; body?: unknown }> = [];
    const fetcher: WixFetcher = async (url, init) => {
      const method = init?.method ?? 'GET';
      const body = init?.body ? JSON.parse(String(init.body)) : undefined;
      calls.push({ method, url, body });

      if (url.includes('/extended-fields/query')) return jsonRes({ fields: [] });
      if (url.includes('/contacts/v4/contacts/c-1') && method === 'GET') {
        return jsonRes({ contact: { id: 'c-1', revision: 1, primaryInfo: { email: 'pilot@example.com' } } });
      }
      if (url.includes('/loyalty-accounts/v1/accounts/query')) {
        return jsonRes({ loyaltyAccounts: [{ id: 'ly-1', memberId: 'mem-1', revision: 2, points: { balance: 0, earned: 1800 } }] });
      }
      if (url.includes('/loyalty-transactions/query')) return jsonRes({ loyaltyTransactions: [] });
      if (url.includes('/extended-bookings/query')) return jsonRes({ extendedBookings: [] });
      if (url.includes('/wix-data/v2/items/query')) return jsonRes({ dataItems: [] });
      if (url.includes('/loyalty-coupons/v1/coupons/query')) {
        expect(body).toMatchObject({ query: { filter: { memberId: { $eq: 'mem-1' } } } });
        return jsonRes({
          loyaltyCoupons: [
            { id: 'lc-1', revision: '2', status: 'ACTIVE', rewardName: 'SimDream Flight Voucher', createdDate: '2026-12-27T21:01:00.261Z', couponReference: { code: '72CWW4XLB3P3' } },
            { id: 'lc-del', revision: '3', status: 'ACTIVE', couponReference: { code: 'ALREADY-GONE', deleted: true } },
          ],
        });
      }
      if (url.includes('/stores/v2/coupons/query')) {
        return jsonRes({ coupons: [{ id: 'cpn-lc-1', dateCreated: '1798405260169', specification: { code: '72CWW4XLB3P3', usageLimit: 1, active: true }, numberOfUsages: 0 }] });
      }
      if (url.endsWith('/stores/v2/coupons/cpn-lc-1') && method === 'GET') {
        return jsonRes({ coupon: { id: 'cpn-lc-1', specification: { code: '72CWW4XLB3P3', usageLimit: 1, active: true } } });
      }
      if (url.endsWith('/stores/v2/coupons/cpn-lc-1') && method === 'DELETE') return jsonRes({});
      if (url.includes('/loyalty-coupons/v1/coupons/lc-1?revision=2') && method === 'DELETE') return jsonRes({});
      if (url.includes('/gift-cards/v1/gift-cards?email=')) return jsonRes({ giftCards: [] });
      if (url.endsWith('/wix-data/v2/items') && method === 'POST') return jsonRes({ dataItem: { id: 'audit-2' } });
      return jsonRes({}, 404);
    };

    const snap = await lookupCustomerSnapshot({ fetcher, environment: ENV_STAGING, contactId: 'c-1' });
    expect(snap.coupons.data).toHaveLength(1);
    expect(snap.coupons.data[0]).toMatchObject({
      id: 'cpn-lc-1',
      code: '72CWW4XLB3P3',
      source: 'loyalty',
      protected: false,
      createdDate: '2026-12-27T21:01:00.261Z',
      loyaltyCouponId: 'lc-1',
      loyaltyCouponRevision: '2',
    });
    expect(normalizeCouponSummary({ id: 'cpn-epoch', dateCreated: '1798405260169', specification: { code: 'SDGC-30-TEST', usageLimit: 1, active: true } })?.createdDate).toBe(new Date(1798405260169).toISOString());

    const wipeRes = await executeCustomerWipe({
      fetcher,
      environment: ENV_STAGING,
      contactEmail: 'pilot@example.com',
      validatedReason: 'Remove converted voucher',
      request: {
        contactId: 'c-1',
        confirmText: 'pilot@example.com',
        reason: 'Remove converted voucher',
        actions: {
          couponIdsToDelete: ['cpn-lc-1'],
          loyaltyCouponsToDelete: [
            { id: 'lc-1', revision: '2', code: '72CWW4XLB3P3' },
            { id: 'lc-other-customer', revision: '1', code: 'SPOOF' },
          ],
        },
      },
    });
    expect(wipeRes.counts).toEqual({ succeeded: 2, skipped: 1, failed: 0 });
    const lcDelIdx = calls.findIndex((c) => c.method === 'DELETE' && c.url.endsWith('/loyalty-coupons/v1/coupons/lc-1?revision=2'));
    const stDelIdx = calls.findIndex((c) => c.method === 'DELETE' && c.url.endsWith('/stores/v2/coupons/cpn-lc-1'));
    expect(lcDelIdx).toBeGreaterThan(-1);
    expect(stDelIdx).toBeGreaterThan(lcDelIdx);
    expect(calls.some((c) => c.method === 'DELETE' && c.url.includes('lc-other-customer'))).toBe(false);
  });
});
