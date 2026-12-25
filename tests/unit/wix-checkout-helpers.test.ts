import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { stubFetchRoutes } from './_support/fetch-stub';
import { buildWixConsentNote, recordNoteOnWixDraft } from '@/lib/booking/client';
import { prepareWixCheckoutDraft, WixDraftPrepareError } from '@/lib/booking/client/wix-checkout-cart';
import { FLIGHT_ADDONS, SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { resetInMemoryRateLimitsForTests } from '@/lib/security/rate-limit';
import * as checkoutClient from '@/lib/wix/booking-checkout-client';
import { WixBookingCheckoutClientError } from '@/lib/wix/booking-checkout-client';
import { setWixCartNote } from '@/lib/wix/cart-v2-client';
import { WIX_SERVICE_IDS } from '@/lib/wix/catalog';
import * as memberClient from '@/lib/wix/member-client';
import {
  CBT_THERAPIST_ADDON_ID,
} from '@/lib/scheduler/mission-calculator';
import {
  WIX_NATIVE_ADDON_ENTRIES,
  wixAvailabilityAddOnIds,
  wixBookedAddOnsFor,
  wixCartAddonIds,
  wixNativeAddonIdsFor,
} from '@/lib/wix/native-addons';

const throttleMocks = vi.hoisted(() => ({
  mockBookingResolve: false,
  resolveWixBookingCheckout: vi.fn(),
  resolveWixPlanId: vi.fn(),
  createPlanCheckoutUrl: vi.fn(),
}));

vi.mock('@/lib/wix/booking-checkout', async (original) => {
  const actual = await original<typeof import('@/lib/wix/booking-checkout')>();
  return {
    ...actual,
    resolveWixBookingCheckout: (...args: Parameters<typeof actual.resolveWixBookingCheckout>) =>
      throttleMocks.mockBookingResolve ? throttleMocks.resolveWixBookingCheckout(...args) : actual.resolveWixBookingCheckout(...args),
  };
});

vi.mock('@/lib/wix/plans', async (original) => ({
  ...(await original<typeof import('@/lib/wix/plans')>()),
  resolveWixPlanId: throttleMocks.resolveWixPlanId,
  createPlanCheckoutUrl: throttleMocks.createPlanCheckoutUrl,
}));

import { CONSENT_VERSION, LEGAL_DOCUMENT_VERSION } from '@/lib/legal/versions';
import { GET as subscriptionCheckoutGet, POST as subscriptionCheckoutPost } from '@/app/api/subscriptions/checkout/route';
import { POST as bookingCheckoutPost } from '@/app/api/wix/bookings/checkout/route';
import { checkRateLimitScope } from '@/lib/security/throttle';
import { resolveWixBookingCheckout, wixBookingCheckoutSchema, WixBookingUnavailableError } from '@/lib/wix/booking-checkout';

const DRAFT_INPUT = {
  inputKey: 'draft-key-1', packageId: 'captains-command-60', bookingDate: '2026-11-17', startTime: '10:00',
  pilotName: 'Nat Nat', pilotEmail: 'hatan4ik@gmail.com', pilotPhone: '0547773074', notes: '',
  paymentStartFailed: 'Payment could not be started.',
};
const SLOT_PAYLOAD = {
  slotAvailability: { serviceId: 'svc-1', scheduleId: 'sched-1', localStartDate: '2026-11-17T10:00:00', localEndDate: '2026-11-17T11:00:00', bookable: true },
  timeZone: 'Asia/Jerusalem',
  location: { id: 'loc-1', locationType: 'BUSINESS' as const },
  paymentOptions: { online: true, inPerson: false },
};
const CART_ID = '3f9b2c71-6d4e-4a8b-9e52-7c1d0a8f4b63';
const DRAFT_CART = { inputKey: 'k', cartId: CART_ID, totalIls: 690 };

describe('prepareWixCheckoutDraft', () => {
  beforeEach(() => {
    stubFetchRoutes([], () => Response.json(SLOT_PAYLOAD));
    vi.spyOn(memberClient, 'getWixMemberClient').mockReturnValue({} as ReturnType<typeof memberClient.getWixMemberClient>);
  });
  afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

  it.each([401, 403])('clears a stale Wix session and retries once when checkout returns %i', async (status) => {
    const clearSpy = vi.spyOn(memberClient, 'clearWixMemberSession').mockImplementation(() => {});
    const notifySpy = vi.spyOn(memberClient, 'notifyWixMemberSessionChanged').mockImplementation(() => {});
    const prepareSpy = vi
      .spyOn(checkoutClient, 'prepareWixBookingCheckout')
      .mockRejectedValueOnce(new WixBookingCheckoutClientError(`We could not open checkout (${status}). Please try again.`, status))
      .mockResolvedValueOnce({ cartId: 'cart-recovered', price: { discountIls: 0, totalIls: 586 } });

    await expect(prepareWixCheckoutDraft(DRAFT_INPUT)).resolves.toEqual({ inputKey: 'draft-key-1', cartId: 'cart-recovered', totalIls: 586 });
    expect([clearSpy.mock.calls.length, notifySpy.mock.calls.length, prepareSpy.mock.calls.length]).toEqual([1, 1, 2]);
  });

  it.each([
    {
      name: 'non-auth 400 error without clearing session',
      errors: [new WixBookingCheckoutClientError('We could not open checkout (400): bad email', 400)],
      expectedStatus: 400, expectedMsg: 'We could not open checkout (400): bad email', clears: 0,
    },
    {
      name: '401 followed by 409 retry failure',
      errors: [new WixBookingCheckoutClientError('Token expired', 401), new WixBookingCheckoutClientError('Slot taken', 409)],
      expectedStatus: 409, expectedMsg: 'Slot taken', clears: 1,
    },
  ])('throws WixDraftPrepareError on $name', async ({ errors, expectedStatus, expectedMsg, clears }) => {
    const clearSpy = vi.spyOn(memberClient, 'clearWixMemberSession').mockImplementation(() => {});
    const notifySpy = vi.spyOn(memberClient, 'notifyWixMemberSessionChanged').mockImplementation(() => {});
    const spy = vi.spyOn(checkoutClient, 'prepareWixBookingCheckout');
    for (const e of errors) spy.mockRejectedValueOnce(e);

    const caught = await prepareWixCheckoutDraft(DRAFT_INPUT).catch((e: unknown) => e);
    expect(caught).toBeInstanceOf(WixDraftPrepareError);
    expect((caught as WixDraftPrepareError).status).toBe(expectedStatus);
    expect((caught as WixDraftPrepareError).message).toBe(expectedMsg);
    expect([clearSpy.mock.calls.length, notifySpy.mock.calls.length]).toEqual([clears, clears]);
  });

  it('rethrows non-WixBookingCheckoutClientError (e.g. network TypeError) unchanged', async () => {
    vi.spyOn(checkoutClient, 'prepareWixBookingCheckout').mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await expect(prepareWixCheckoutDraft(DRAFT_INPUT)).rejects.toBeInstanceOf(TypeError);
  });
});

describe('Cart V2 note, draft key, consent note & mission summary', () => {
  afterEach(() => vi.restoreAllMocks());

  it('setWixCartNote and recordNoteOnWixDraft PATCH the cart note and propagate failures', async () => {
    const fetchWithAuth = vi.fn(async () => new Response('{}', { status: 200 }));
    await setWixCartNote({ fetchWithAuth }, CART_ID, 'consent stamp', 'failed');
    expect(fetchWithAuth).toHaveBeenCalledTimes(1);
    const [url, init] = fetchWithAuth.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(`https://www.wixapis.com/ecom/v2/carts/${CART_ID}`);
    expect(init.method).toBe('PATCH');
    expect(JSON.parse(String(init.body))).toEqual({ cart: { id: CART_ID, note: 'consent stamp' } });

    fetchWithAuth.mockResolvedValueOnce(new Response('{}', { status: 403 }));
    await expect(setWixCartNote({ fetchWithAuth }, CART_ID, 'x', 'Payment could not start.')).rejects.toThrow('Payment could not start.');

    vi.spyOn(memberClient, 'getWixMemberClient').mockReturnValue({ fetchWithAuth } as never);
    fetchWithAuth.mockClear();
    fetchWithAuth.mockResolvedValueOnce(new Response('{}', { status: 200 })).mockResolvedValueOnce(new Response('{}', { status: 500 }));
    await recordNoteOnWixDraft(DRAFT_CART, 'stamp', 'failed');
    const [draftUrl, draftInit] = fetchWithAuth.mock.calls[0] as unknown as [string, RequestInit];
    expect(draftUrl).toContain(CART_ID);
    expect(JSON.parse(String(draftInit.body)).cart.note).toBe('stamp');
    await expect(recordNoteOnWixDraft(DRAFT_CART, 'stamp', 'Could not start.')).rejects.toThrow('Could not start.');
  });

  it('formats birthday consent notes for applied vs non-applied birthday discount claims', () => {
    const consentBase = { language: 'en' as const, confirmedAtIso: '2026-12-03T10:00:00.000Z', birthday: { month: 12, day: 20 } };
    const applied = buildWixConsentNote({ ...consentBase, birthdayDiscountApplied: true });
    expect(applied).toContain('Birthday discount pricing claim requested for this checkout.');
    expect(applied).not.toContain('No birthday discount was applied');
    expect(buildWixConsentNote({ ...consentBase, birthdayDiscountApplied: false })).toContain(
      'No birthday discount was applied automatically in this checkout.'
    );
  });
});

describe('native Wix Bookings add-ons', () => {
  it('maps every flight add-on (consumer + CBT Therapist clinical) with accurate durationBased flag and strict group isolation', () => {
    expect(Object.keys(WIX_NATIVE_ADDON_ENTRIES).sort()).toEqual(FLIGHT_ADDONS.map((a) => a.id).sort());
    expect(WIX_NATIVE_ADDON_ENTRIES[CBT_THERAPIST_ADDON_ID]).toEqual({
      id: '7f8391cd-bc98-400d-8862-032ec13f9fdb',
      group: 'clinical',
      durationBased: false,
    });
    for (const addon of FLIGHT_ADDONS) {
      expect(WIX_NATIVE_ADDON_ENTRIES[addon.id].durationBased, addon.id).toBe((addon.durationMinutes ?? 0) > 0);
    }
    expect(wixBookedAddOnsFor('pkg-fear-of-flying-90', [CBT_THERAPIST_ADDON_ID])).toEqual([
      { id: '7f8391cd-bc98-400d-8862-032ec13f9fdb', groupId: '9d2c8058-cdd2-46b0-8f77-556e33a92eed', quantity: 1 },
    ]);
    expect(wixAvailabilityAddOnIds('pkg-fear-of-flying-90', [CBT_THERAPIST_ADDON_ID])).toEqual([]);
    expect(wixNativeAddonIdsFor('pkg-fear-of-flying-90', [CBT_THERAPIST_ADDON_ID])).toEqual([CBT_THERAPIST_ADDON_ID]);
    expect(wixCartAddonIds([CBT_THERAPIST_ADDON_ID], { nativeAddonIds: [CBT_THERAPIST_ADDON_ID] })).toEqual([]);
    // Cross-category group isolation: consumer packages never resolve clinical; Fear of Flying never resolves mission/trios/guests.
    expect(wixBookedAddOnsFor('pkg-captain-60', [CBT_THERAPIST_ADDON_ID])).toEqual([]);
    expect(wixBookedAddOnsFor('pkg-fear-of-flying-90', ['addon-cold-dark', 'addon-extra-seat'])).toEqual([]);
    const covered = SIMULATOR_PACKAGES.filter((p) => wixNativeAddonIdsFor(p.id, ['addon-cold-dark']).length > 0);
    expect(covered.length).toBeGreaterThan(0);
    for (const pkg of covered) expect(WIX_SERVICE_IDS[pkg.id], pkg.id).toBeTruthy();
  });

  it('builds bookedAddOns with service-specific groups, availability IDs, and native ID filters', () => {
    expect(wixBookedAddOnsFor('pkg-captain-60', ['addon-cold-dark', 'addon-extra-seat'])).toEqual([
      { id: '3f25e6d1-1c6b-4f6a-825e-10daf5603a02', groupId: 'eda87110-b97d-4381-95af-0f703a463a3f' },
      { id: 'fc135398-ed27-49e0-9505-3b7efa7f2502', groupId: '98af09e5-e535-4f3d-b67e-9480627e43c7', quantity: 1 },
    ]);
    const [cold30] = wixBookedAddOnsFor('pkg-discovery-30', ['addon-cold-dark']);
    const [cold90] = wixBookedAddOnsFor('pkg-ultimate-90', ['addon-cold-dark']);
    expect(cold30.id).toBe(cold90.id);
    expect([cold30.groupId, cold90.groupId]).toEqual(['8b1f7a06-b0bf-4bdc-992a-4bc42dacdb0c', 'c13692ba-a2cd-41bb-8a86-03894d3d65f1']);
    expect(wixBookedAddOnsFor('pkg-promo-45', ['addon-classical-eu'])).toEqual([
      { id: '8791f47e-1c3d-47fa-9e11-b365a3f5ff8d', groupId: '797ca687-478f-4343-aa3f-41d98475a1d1' },
    ]);
    expect(wixBookedAddOnsFor('pkg-captain-60', ['addon-cold-dark', 'addon-cold-dark', 'addon-nope'])).toHaveLength(1);
    expect(wixBookedAddOnsFor('pkg-pro-60', ['addon-cold-dark'])).toEqual([]);
    expect(wixBookedAddOnsFor('pkg-captain-60', undefined)).toEqual([]);

    expect(wixAvailabilityAddOnIds('pkg-captain-60', ['addon-cold-dark', 'addon-extra-seat', 'addon-classical-eu'])).toEqual([
      '3f25e6d1-1c6b-4f6a-825e-10daf5603a02', '8791f47e-1c3d-47fa-9e11-b365a3f5ff8d',
    ]);
    expect(wixAvailabilityAddOnIds('pkg-captain-60', ['addon-extra-seat'])).toEqual([]);
    expect(wixNativeAddonIdsFor('pkg-captain-60', ['addon-cold-dark', 'addon-extra-seat', 'addon-nope'])).toEqual(['addon-cold-dark', 'addon-extra-seat']);
    expect(wixNativeAddonIdsFor('pkg-pro-90', ['addon-cold-dark'])).toEqual([]);
  });

  it('maps Wave 2 native trios (addon-isafjordur-aurora & addon-ifr-easter-eggs) into guests across all 5 consumer services and rejects them on PRO/FoF', () => {
    const wave2Ids = ['addon-isafjordur-aurora', 'addon-ifr-easter-eggs'] as const;
    for (const id of wave2Ids) {
      expect(WIX_NATIVE_ADDON_ENTRIES[id]).toMatchObject({ group: 'guests', durationBased: true });
    }
    const consumerServices: Array<[string, string]> = [
      ['pkg-discovery-30', '9670a518-bc11-494d-9d9e-b1d5ff1e2881'],
      ['pkg-promo-45', 'deaa6ac1-e014-4f08-a2f4-bcd2a575d644'],
      ['pkg-captain-60', '98af09e5-e535-4f3d-b67e-9480627e43c7'],
      ['pkg-ultimate-90', '7f64dd49-af54-4af1-93fc-ff9099f0f67b'],
      ['pkg-grand-120', '08c84946-5cd7-4090-8b33-13e839f68081'],
    ];
    for (const [pkgId, expectedGuestsGroupId] of consumerServices) {
      expect(wixBookedAddOnsFor(pkgId, wave2Ids), pkgId).toEqual([
        { id: 'a988756f-ad41-4f9e-ba4b-2ec48104560b', groupId: expectedGuestsGroupId },
        { id: '47364577-94d5-4901-8a17-be996c0f5347', groupId: expectedGuestsGroupId },
      ]);
      expect(wixAvailabilityAddOnIds(pkgId, wave2Ids), pkgId).toEqual([
        'a988756f-ad41-4f9e-ba4b-2ec48104560b',
        '47364577-94d5-4901-8a17-be996c0f5347',
      ]);
      const nativeIds = wixNativeAddonIdsFor(pkgId, wave2Ids);
      expect(nativeIds, pkgId).toEqual([...wave2Ids]);
      expect(wixCartAddonIds(wave2Ids, { nativeAddonIds: nativeIds }), pkgId).toEqual([]);
    }
    expect(wixBookedAddOnsFor('pkg-pro-60', wave2Ids)).toEqual([]);
    expect(wixBookedAddOnsFor('pkg-fear-of-flying-90', wave2Ids)).toEqual([]);
  });
});

const THROTTLE_ORIGIN = 'https://simdream.co.il';
const ADDRESS_A = { 'x-forwarded-for': '203.0.113.7' };
const ADDRESS_B = { 'x-forwarded-for': '198.51.100.20' };

const bookingRequest = (
  headers: Record<string, string> = {},
  body: unknown = { packageId: 'pkg-captain-60', bookingDate: '2027-01-10', startTime: '10:00' }
) =>
  new Request(`${THROTTLE_ORIGIN}/api/wix/bookings/checkout`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });

const subscriptionJson = (headers: Record<string, string> = {}, planId = 'flight-foundations-5x60') =>
  new NextRequest(`${THROTTLE_ORIGIN}/api/subscriptions/checkout`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify({ planId, consentAccepted: true, legalDocumentVersion: LEGAL_DOCUMENT_VERSION, consentVersion: CONSENT_VERSION }),
  });

const subscriptionPage = (headers: Record<string, string> = {}) =>
  new NextRequest(`${THROTTLE_ORIGIN}/api/subscriptions/checkout?planId=flight-foundations-5x60`, {
    method: 'GET',
    headers: { accept: 'text/html', ...headers },
  });

async function repeatStatus(count: number, fn: (i: number) => Promise<Response>, expected: number) {
  for (let i = 0; i < count; i += 1) expect((await fn(i)).status).toBe(expected);
}

describe('POST /api/wix/bookings/checkout validation and guards', () => {
  beforeEach(() => { throttleMocks.mockBookingResolve = false; resetInMemoryRateLimitsForTests(); });
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

  it.each<[string, Record<string, string>, unknown, number]>([
    ['cross-origin CSRF', { Origin: 'https://evil.example', 'Content-Type': 'application/json' }, { packageId: 'pkg-captain-60', bookingDate: '2026-12-27', startTime: '10:00' }, 403],
    ['text/plain CSRF', { 'Content-Type': 'text/plain' }, { packageId: 'pkg-captain-60', bookingDate: '2026-12-27', startTime: '10:00' }, 415],
    ['corporate package', { Origin: THROTTLE_ORIGIN }, { packageId: 'pkg-corporate-crm', bookingDate: '2027-01-10', startTime: '10:00' }, 400],
    ['far-future horizon', { Origin: THROTTLE_ORIGIN }, { packageId: 'pkg-captain-60', bookingDate: '2035-01-10', startTime: '10:00' }, 400],
    ['past date', { Origin: THROTTLE_ORIGIN }, { packageId: 'pkg-captain-60', bookingDate: '1999-01-01', startTime: '10:00' }, 400],
    ['unknown add-on', { Origin: THROTTLE_ORIGIN }, { packageId: 'pkg-captain-60', bookingDate: '2027-01-10', startTime: '10:00', addonIds: ['addon-bogus'] }, 400],
    ['PRO add-on', { Origin: THROTTLE_ORIGIN }, { packageId: 'pkg-pro-60', bookingDate: '2027-01-10', startTime: '10:00', addonIds: ['addon-cold-dark'] }, 400],
    ['PRO CBT add-on', { Origin: THROTTLE_ORIGIN }, { packageId: 'pkg-pro-60', bookingDate: '2027-01-10', startTime: '10:00', addonIds: [CBT_THERAPIST_ADDON_ID] }, 400],
    ['recreational CBT add-on', { Origin: THROTTLE_ORIGIN }, { packageId: 'pkg-captain-60', bookingDate: '2027-01-10', startTime: '10:00', addonIds: [CBT_THERAPIST_ADDON_ID] }, 400],
    ['Fear of Flying recreational add-on', { Origin: THROTTLE_ORIGIN }, { packageId: 'pkg-fear-of-flying-90', bookingDate: '2027-01-10', startTime: '10:00', addonIds: ['addon-cold-dark'] }, 400],
    ['Fear of Flying Extra Seat add-on', { Origin: THROTTLE_ORIGIN }, { packageId: 'pkg-fear-of-flying-90', bookingDate: '2027-01-10', startTime: '10:00', addonIds: ['addon-extra-seat'] }, 400],
  ])('rejects %s with HTTP %i', async (_label, headers, body, status) => {
    const req = new Request(`${THROTTLE_ORIGIN}/api/wix/bookings/checkout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
    });
    const res = await bookingCheckoutPost(req);
    expect(res.status).toBe(status);
    if (status === 400) expect(res.headers.get('cache-control')).toBe('private, no-store');
  });

  it('enforces the 2-mission-addon cap and rejects pkg-promo-45 on Wed–Sat before any Wix fetch', async () => {
    expect(
      wixBookingCheckoutSchema.safeParse({
        packageId: 'pkg-fear-of-flying-90', bookingDate: '2027-01-18', startTime: '10:00',
        addonIds: [CBT_THERAPIST_ADDON_ID],
      }).success
    ).toBe(true);
    expect(
      wixBookingCheckoutSchema.safeParse({
        packageId: 'pkg-captain-60', bookingDate: '2027-01-18', startTime: '10:00',
        addonIds: ['addon-cold-dark', 'addon-xwind-ifr', 'addon-extra-seat'],
      }).success
    ).toBe(true);
    expect(
      wixBookingCheckoutSchema.safeParse({
        packageId: 'pkg-captain-60', bookingDate: '2027-01-18', startTime: '10:00',
        addonIds: ['addon-isafjordur-aurora', 'addon-ifr-easter-eggs', 'addon-extra-seat'],
      }).success
    ).toBe(true);
    expect(
      wixBookingCheckoutSchema.safeParse({
        packageId: 'pkg-captain-60', bookingDate: '2027-01-18', startTime: '10:00',
        addonIds: ['addon-isafjordur-aurora', 'addon-ifr-easter-eggs', 'addon-cold-dark'],
      }).success
    ).toBe(false);
    expect(
      wixBookingCheckoutSchema.safeParse({
        packageId: 'pkg-pro-60', bookingDate: '2027-01-18', startTime: '10:00',
        addonIds: ['addon-isafjordur-aurora'],
      }).success
    ).toBe(false);
    expect(
      wixBookingCheckoutSchema.safeParse({
        packageId: 'pkg-fear-of-flying-90', bookingDate: '2027-01-18', startTime: '10:00',
        addonIds: ['addon-ifr-easter-eggs'],
      }).success
    ).toBe(false);

    const parsed = wixBookingCheckoutSchema.safeParse({
      packageId: 'pkg-captain-60', bookingDate: '2027-01-18', startTime: '10:00',
      addonIds: ['addon-cold-dark', 'addon-xwind-ifr', 'addon-extreme-airports'],
    });
    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      expect(parsed.error.issues).toEqual(
        expect.arrayContaining([expect.objectContaining({ path: ['addonIds'], message: expect.stringMatching(/at most 2 mission upgrades/i) })])
      );
    }

    vi.stubEnv('NEXT_PUBLIC_WIX_CLIENT_ID', 'cid-test');
    const fetchSpy = stubFetchRoutes([]).spy;
    await expect(
      resolveWixBookingCheckout({ packageId: 'pkg-promo-45', bookingDate: '2026-12-30', startTime: '10:00' })
    ).rejects.toBeInstanceOf(WixBookingUnavailableError);
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

describe('Wix checkout start throttling', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-11-01T10:00:00Z') });
    throttleMocks.mockBookingResolve = true;
    throttleMocks.resolveWixBookingCheckout.mockReset().mockResolvedValue({ ok: true });
    throttleMocks.resolveWixPlanId.mockReset().mockResolvedValue('wix-plan-guid');
    throttleMocks.createPlanCheckoutUrl.mockReset().mockResolvedValue('https://checkout.wix.com/plan');
    resetInMemoryRateLimitsForTests();
  });

  afterEach(() => { throttleMocks.mockBookingResolve = false; vi.useRealTimers(); vi.unstubAllEnvs(); vi.restoreAllMocks(); });

  it('throttles POST /api/wix/bookings/checkout per-IP (30/10m), sets private, no-store, sanitizes 503 error logs, ignores schema 400s, and caps unknown clients at 240', async () => {
    const firstOk = await bookingCheckoutPost(bookingRequest(ADDRESS_A));
    expect(firstOk.status).toBe(200);
    expect(firstOk.headers.get('cache-control')).toBe('private, no-store');
    await repeatStatus(29, () => bookingCheckoutPost(bookingRequest(ADDRESS_A)), 200);
    const refused = await bookingCheckoutPost(bookingRequest(ADDRESS_A));
    expect(refused.status).toBe(429);
    expect(Number(refused.headers.get('retry-after'))).toBeGreaterThan(0);
    expect(await refused.json()).toEqual({ error: 'Too many checkout attempts. Please wait and try again.' });
    expect(throttleMocks.resolveWixBookingCheckout).toHaveBeenCalledTimes(30);
    expect((await bookingCheckoutPost(bookingRequest(ADDRESS_B))).status).toBe(200);

    // 409 unavailable and 503 unexpected error both emit private, no-store and log only error.name
    throttleMocks.resolveWixBookingCheckout.mockRejectedValueOnce(new WixBookingUnavailableError('slot taken'));
    const res409 = await bookingCheckoutPost(bookingRequest(ADDRESS_B));
    expect(res409.status).toBe(409);
    expect(res409.headers.get('cache-control')).toBe('private, no-store');

    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    throttleMocks.resolveWixBookingCheckout
      .mockRejectedValueOnce(new RangeError('raw-upstream-secret-token'))
      .mockRejectedValueOnce('raw-string-error');
    const res503 = await bookingCheckoutPost(bookingRequest(ADDRESS_B));
    expect(res503.status).toBe(503);
    expect(res503.headers.get('cache-control')).toBe('private, no-store');
    expect(errSpy).toHaveBeenCalledWith('Wix booking checkout lookup failed', 'RangeError');
    expect((await bookingCheckoutPost(bookingRequest(ADDRESS_B))).status).toBe(503);
    expect(errSpy).toHaveBeenCalledWith('Wix booking checkout lookup failed', 'unknown');
    expect(JSON.stringify(errSpy.mock.calls)).not.toContain('raw-upstream-secret-token');

    vi.setSystemTime(new Date('2026-11-01T10:10:00Z'));
    await repeatStatus(40, () => bookingCheckoutPost(bookingRequest(ADDRESS_A, { packageId: '' })), 400);
    expect((await bookingCheckoutPost(bookingRequest(ADDRESS_A))).status).toBe(200);

    resetInMemoryRateLimitsForTests();
    await repeatStatus(240, () => bookingCheckoutPost(bookingRequest()), 200);
    expect((await bookingCheckoutPost(bookingRequest())).status).toBe(429);
  });

  it('throttles /api/subscriptions/checkout (10/10m), redirects page/form posts, rejects JSON/member with 429, and ignores unknown plans', async () => {
    await repeatStatus(10, () => subscriptionCheckoutPost(subscriptionJson(ADDRESS_A)), 200);
    const refused = await subscriptionCheckoutPost(subscriptionJson(ADDRESS_A));
    expect(refused.status).toBe(429);
    expect(Number(refused.headers.get('retry-after'))).toBeGreaterThan(0);
    expect([throttleMocks.resolveWixPlanId.mock.calls.length, throttleMocks.createPlanCheckoutUrl.mock.calls.length]).toEqual([10, 10]);
    expect((await subscriptionCheckoutPost(subscriptionJson(ADDRESS_B))).status).toBe(200);

    const formPost = new NextRequest(`${THROTTLE_ORIGIN}/api/subscriptions/checkout`, {
      method: 'POST', headers: { accept: 'text/html', 'content-type': 'application/x-www-form-urlencoded', ...ADDRESS_A },
      body: new URLSearchParams({ planId: 'flight-foundations-5x60', consentAccepted: 'true', legalDocumentVersion: LEGAL_DOCUMENT_VERSION, consentVersion: CONSENT_VERSION }).toString(),
    });
    const memberCall = new NextRequest(`${THROTTLE_ORIGIN}/api/subscriptions/checkout`, {
      method: 'POST', headers: { 'content-type': 'application/json', ...ADDRESS_A },
      body: JSON.stringify({ planId: 'flight-foundations-5x60', wixMemberCheckout: true, consentAccepted: true, legalDocumentVersion: LEGAL_DOCUMENT_VERSION, consentVersion: CONSENT_VERSION }),
    });
    const pageRes = await subscriptionCheckoutPost(formPost);
    expect(pageRes.status).toBe(303);
    expect(pageRes.headers.get('location')).toContain('/contact?subject=subscription&plan=flight-foundations-5x60');
    expect((await subscriptionCheckoutPost(memberCall)).status).toBe(429);

    resetInMemoryRateLimitsForTests();
    throttleMocks.createPlanCheckoutUrl.mockClear();
    const getRes = await subscriptionCheckoutGet(subscriptionPage(ADDRESS_A));
    expect(getRes.status).toBe(303);
    expect(getRes.headers.get('location')).toBe(`${THROTTLE_ORIGIN}/subscriptions`);
    expect(throttleMocks.createPlanCheckoutUrl).not.toHaveBeenCalled();

    resetInMemoryRateLimitsForTests();
    await repeatStatus(20, () => subscriptionCheckoutPost(subscriptionJson(ADDRESS_A, 'no-such-plan')), 400);
    expect((await subscriptionCheckoutPost(subscriptionJson(ADDRESS_A))).status).toBe(200);
  });

  it('collapses spoofed x-forwarded-for in production without IP header, isolates scopes, and enforces 25/60s wix-slots-read-ip burst cap', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('RATE_LIMIT_CLIENT_IP_HEADER', '');
    vi.stubEnv('VERCEL', '');

    for (let i = 0; i < 240; i += 1) {
      expect((await checkRateLimitScope(bookingRequest({ 'x-forwarded-for': `198.51.100.${i % 250}` }), 'wix-booking-checkout-ip')).allowed).toBe(true);
    }
    const refused = await checkRateLimitScope(bookingRequest({ 'x-forwarded-for': '203.0.113.99' }), 'wix-booking-checkout-ip');
    expect(refused.allowed).toBe(false);
    expect(refused.retryAfterSeconds).toBeGreaterThan(0);

    resetInMemoryRateLimitsForTests();
    expect((await bookingCheckoutPost(bookingRequest(ADDRESS_A))).status).toBe(200);
    await repeatStatus(60, () => subscriptionCheckoutPost(subscriptionJson(ADDRESS_A)), 200);
    expect((await subscriptionCheckoutPost(subscriptionJson(ADDRESS_A))).status).toBe(429);

    vi.unstubAllEnvs();
    resetInMemoryRateLimitsForTests();
    const slotsReq = () =>
      new Request(`${THROTTLE_ORIGIN}/api/slots?date=2027-01-18&packageId=pkg-captain-60`, {
        headers: { 'x-forwarded-for': '198.51.100.77' },
      });
    for (let i = 0; i < 25; i += 1) expect((await checkRateLimitScope(slotsReq(), 'wix-slots-read-ip')).allowed).toBe(true);
    expect((await checkRateLimitScope(slotsReq(), 'wix-slots-read-ip')).allowed).toBe(false);
  });

  it('maps WixBookingUnavailableError to HTTP 409 and sanitizes unexpected errors to HTTP 503', async () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    throttleMocks.resolveWixBookingCheckout.mockRejectedValueOnce(new WixBookingUnavailableError('slot taken'));
    const conflict = await bookingCheckoutPost(bookingRequest(ADDRESS_A));
    expect(conflict.status).toBe(409);
    expect(await conflict.json()).toEqual({ error: 'That departure is no longer available. Please choose another time.' });

    throttleMocks.resolveWixBookingCheckout.mockRejectedValueOnce(new Error('secret upstream detail'));
    const failed = await bookingCheckoutPost(bookingRequest(ADDRESS_A));
    expect(failed.status).toBe(503);
    const failedBody = await failed.json();
    expect(failedBody).toEqual({ error: 'Online booking is temporarily unavailable.' });
    expect(JSON.stringify(failedBody)).not.toContain('secret upstream detail');
    expect(errSpy).toHaveBeenCalledTimes(1);
  });
});
