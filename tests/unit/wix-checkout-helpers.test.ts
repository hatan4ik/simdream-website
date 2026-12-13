import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  appendWixMissionSummaryToNote,
  buildWixCheckoutDraftKey,
  buildWixConsentNote,
  buildWixMissionNotes,
  recordNoteOnWixDraft,
} from '@/lib/booking/client';
import { prepareWixCheckoutDraft, WixDraftPrepareError } from '@/lib/booking/client/wix-checkout-cart';
import { FLIGHT_ADDONS, SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { resetInMemoryRateLimitsForTests } from '@/lib/security/rate-limit';
import * as checkoutClient from '@/lib/wix/booking-checkout-client';
import { WixBookingCheckoutClientError } from '@/lib/wix/booking-checkout-client';
import { setWixCartNote } from '@/lib/wix/cart-note';
import { WIX_SERVICE_IDS } from '@/lib/wix/catalog';
import * as memberClient from '@/lib/wix/member-client';
import {
  WIX_NATIVE_ADDON_ENTRIES,
  wixAvailabilityAddOnIds,
  wixBookedAddOnsFor,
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
      throttleMocks.mockBookingResolve
        ? throttleMocks.resolveWixBookingCheckout(...args)
        : actual.resolveWixBookingCheckout(...args),
  };
});

vi.mock('@/lib/wix', async (original) => ({
  ...(await original<typeof import('@/lib/wix')>()),
  resolveWixPlanId: throttleMocks.resolveWixPlanId,
  createPlanCheckoutUrl: throttleMocks.createPlanCheckoutUrl,
}));

import {
  resolveWixBookingCheckout,
  wixBookingCheckoutSchema,
  WixBookingUnavailableError,
} from '@/lib/wix/booking-checkout';

// ---------------------------------------------------------------------------
// prepareWixCheckoutDraft (stale session recovery & error wrapping)
// ---------------------------------------------------------------------------

const DRAFT_INPUT = {
  inputKey: 'draft-key-1',
  packageId: 'captains-command-60',
  bookingDate: '2026-11-17',
  startTime: '10:00',
  pilotName: 'Nat Nat',
  pilotEmail: 'hatan4ik@gmail.com',
  pilotPhone: '0547773074',
  notes: '',
  paymentStartFailed: 'Payment could not be started.',
};

const SLOT_PAYLOAD = {
  slotAvailability: {
    serviceId: 'svc-1',
    scheduleId: 'sched-1',
    localStartDate: '2026-11-17T10:00:00',
    localEndDate: '2026-11-17T11:00:00',
    bookable: true,
  },
  timeZone: 'Asia/Jerusalem',
  location: { id: 'loc-1', locationType: 'BUSINESS' as const },
  paymentOptions: { online: true, inPerson: false },
};

describe('prepareWixCheckoutDraft', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify(SLOT_PAYLOAD), { status: 200 }))
    );
    vi.spyOn(memberClient, 'getWixMemberClient').mockReturnValue({} as ReturnType<typeof memberClient.getWixMemberClient>);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it.each([401, 403])('clears a stale Wix session and retries once when checkout returns %i', async (status) => {
    const clearSpy = vi.spyOn(memberClient, 'clearWixMemberSession').mockImplementation(() => {});
    const notifySpy = vi.spyOn(memberClient, 'notifyWixMemberSessionChanged').mockImplementation(() => {});
    const prepareSpy = vi
      .spyOn(checkoutClient, 'prepareWixBookingCheckout')
      .mockRejectedValueOnce(new WixBookingCheckoutClientError(`We could not open checkout (${status}). Please try again.`, status))
      .mockResolvedValueOnce({ cartId: 'cart-recovered', price: { discountIls: 0, totalIls: 586 } });

    await expect(prepareWixCheckoutDraft(DRAFT_INPUT)).resolves.toEqual({
      inputKey: 'draft-key-1',
      cartId: 'cart-recovered',
      totalIls: 586,
    });

    expect(clearSpy).toHaveBeenCalledTimes(1);
    expect(notifySpy).toHaveBeenCalledTimes(1);
    expect(prepareSpy).toHaveBeenCalledTimes(2);
  });

  it('rethrows non-auth checkout errors as WixDraftPrepareError without clearing the Wix session', async () => {
    const clearSpy = vi.spyOn(memberClient, 'clearWixMemberSession').mockImplementation(() => {});
    const notifySpy = vi.spyOn(memberClient, 'notifyWixMemberSessionChanged').mockImplementation(() => {});
    vi.spyOn(checkoutClient, 'prepareWixBookingCheckout').mockRejectedValueOnce(
      new WixBookingCheckoutClientError('We could not open checkout (400): bad email', 400)
    );

    let caught: unknown;
    try {
      await prepareWixCheckoutDraft(DRAFT_INPUT);
    } catch (err) {
      caught = err;
    }
    expect(caught).toBeInstanceOf(WixDraftPrepareError);
    expect((caught as WixDraftPrepareError).message).toBe('We could not open checkout (400): bad email');
    expect((caught as WixDraftPrepareError).status).toBe(400);
    expect(clearSpy).not.toHaveBeenCalled();
    expect(notifySpy).not.toHaveBeenCalled();
  });

  it('retries once on 401/403 and throws WixDraftPrepareError if the retry still fails', async () => {
    const clearSpy = vi.spyOn(memberClient, 'clearWixMemberSession').mockImplementation(() => {});
    const notifySpy = vi.spyOn(memberClient, 'notifyWixMemberSessionChanged').mockImplementation(() => {});
    vi.spyOn(checkoutClient, 'prepareWixBookingCheckout')
      .mockRejectedValueOnce(new WixBookingCheckoutClientError('Token expired', 401))
      .mockRejectedValueOnce(new WixBookingCheckoutClientError('Slot taken', 409));

    let caught: unknown;
    try {
      await prepareWixCheckoutDraft(DRAFT_INPUT);
    } catch (err) {
      caught = err;
    }

    expect(clearSpy).toHaveBeenCalledTimes(1);
    expect(notifySpy).toHaveBeenCalledTimes(1);
    expect(caught).toBeInstanceOf(WixDraftPrepareError);
    expect((caught as WixDraftPrepareError).status).toBe(409);
    expect((caught as WixDraftPrepareError).message).toBe('Slot taken');
  });

  it('rethrows non-WixBookingCheckoutClientError (e.g. network TypeError) unchanged', async () => {
    vi.spyOn(checkoutClient, 'prepareWixBookingCheckout').mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await expect(prepareWixCheckoutDraft(DRAFT_INPUT)).rejects.toBeInstanceOf(TypeError);
  });
});

// ---------------------------------------------------------------------------
// Cart V2 note & draft key / consent note formatting
// ---------------------------------------------------------------------------

/**
 * Wix-hosted checkout: the consent stamp and the birthday day and month travel in the visitor-owned cart's
 * `note` (Cart V2 Update Cart: PATCH /ecom/v2/carts/{cart.id}, `note` at most 1000 characters). No server of ours
 * sees that booking, so this call is the only durable record, and a failure must stop the checkout.
 */
const CART_ID = '3f9b2c71-6d4e-4a8b-9e52-7c1d0a8f4b63';
const DRAFT_CART = { inputKey: 'k', cartId: CART_ID, totalIls: 690 };

describe('setWixCartNote', () => {
  it('PATCHes only the note of the cart, with the cart id in the URL and in the body', async () => {
    const fetchWithAuth = vi.fn(async () => new Response('{}', { status: 200 }));

    await setWixCartNote({ fetchWithAuth }, CART_ID, 'consent stamp', 'failed');

    expect(fetchWithAuth).toHaveBeenCalledTimes(1);
    const [url, init] = fetchWithAuth.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(`https://www.wixapis.com/ecom/v2/carts/${CART_ID}`);
    expect(init.method).toBe('PATCH');
    expect(JSON.parse(String(init.body))).toEqual({ cart: { id: CART_ID, note: 'consent stamp' } });
  });

  it('throws the caller-supplied localized message when Wix refuses, so nothing proceeds to payment', async () => {
    const fetchWithAuth = vi.fn(async () => new Response('{}', { status: 403 }));
    await expect(setWixCartNote({ fetchWithAuth }, CART_ID, 'x', 'Payment could not start.')).rejects.toThrow(
      'Payment could not start.'
    );
  });
});

describe('recordNoteOnWixDraft', () => {
  const fetchWithAuth = vi.fn();

  beforeEach(() => {
    fetchWithAuth.mockReset();
    vi.spyOn(memberClient, 'getWixMemberClient').mockReturnValue({
      fetchWithAuth,
    } as unknown as ReturnType<typeof memberClient.getWixMemberClient>);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('writes the note to the draft cart through the visitor session', async () => {
    fetchWithAuth.mockResolvedValueOnce(new Response('{}', { status: 200 }));
    await recordNoteOnWixDraft(DRAFT_CART, 'stamp', 'failed');
    const [url, init] = fetchWithAuth.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toContain(CART_ID);
    expect(JSON.parse(String(init.body)).cart.note).toBe('stamp');
  });

  it('propagates the failure', async () => {
    fetchWithAuth.mockResolvedValueOnce(new Response('{}', { status: 500 }));
    await expect(recordNoteOnWixDraft(DRAFT_CART, 'stamp', 'Could not start.')).rejects.toThrow('Could not start.');
  });
});

describe('Wix checkout draft key, consent note, and mission summary formatting', () => {
  const baseDraftKeyInput = {
    packageId: 'pkg-captain-60',
    selectedDate: '2026-12-10',
    slotId: 'slot-1000',
    pilotName: 'Avi',
    pilotEmail: 'avi@example.com',
    pilotPhone: '+972501234567',
    notes: '',
    birthdayValue: '',
  };

  it('flows adventure intent into Wix draft key, booking notes, and cart note', () => {
    expect(buildWixCheckoutDraftKey({ ...baseDraftKeyInput, selectedAdventureId: 'adv-dead-sea' })).not.toBe(
      buildWixCheckoutDraftKey(baseDraftKeyInput)
    );
    expect(
      buildWixMissionNotes('Window seat', [], undefined, [], undefined, {
        id: 'adv-dead-sea',
        title: 'Dead Sea Low Pass',
      })
    ).toBe('Window seat | Adventure: adv-dead-sea (Dead Sea Low Pass)');
    expect(
      appendWixMissionSummaryToNote('Consent ok', [], undefined, [], undefined, undefined, {
        id: 'adv-dead-sea',
        title: 'Dead Sea Low Pass',
      })
    ).toBe('Consent ok | Adventure: adv-dead-sea (Dead Sea Low Pass)');
  });

  it('invalidates unpaid cart key when birthdayDiscountApplied flips', () => {
    const withBirthday = { ...baseDraftKeyInput, birthdayValue: '1990-12-20' };
    expect(buildWixCheckoutDraftKey({ ...withBirthday, birthdayDiscountApplied: false })).not.toBe(
      buildWixCheckoutDraftKey({ ...withBirthday, birthdayDiscountApplied: true })
    );
  });

  it('reflects birthdayDiscountApplied accurately in buildWixConsentNote', () => {
    const applied = buildWixConsentNote({
      language: 'en',
      confirmedAtIso: '2026-12-03T10:00:00.000Z',
      birthday: { month: 12, day: 20 },
      birthdayDiscountApplied: true,
    });
    expect(applied).toContain('Birthday discount pricing claim requested for this checkout.');
    expect(applied).not.toContain('No birthday discount was applied');

    const notApplied = buildWixConsentNote({
      language: 'en',
      confirmedAtIso: '2026-12-03T10:00:00.000Z',
      birthday: { month: 12, day: 20 },
      birthdayDiscountApplied: false,
    });
    expect(notApplied).toContain('No birthday discount was applied automatically in this checkout.');
  });

  it('preserves mission add-ons and requested route ahead of long pilot notes within 1000 characters', () => {
    const longPilotNote = 'A'.repeat(900);
    const result = appendWixMissionSummaryToNote(
      'Consent ok',
      ['addon-classical-eu'],
      { id: 'route-israel-home-skies', airports: [{ icao: 'LLBG' }, { icao: 'LLHA' }] },
      [{ id: 'addon-classical-eu', name: 'Classical Europe Trio' }],
      90,
      longPilotNote
    );
    expect(result).toBeTruthy();
    expect(result!.length).toBeLessThanOrEqual(1000);
    expect(result).toContain('Requested route: route-israel-home-skies');
    expect(result).toContain('Promo Upgrade (90m) Add-ons: Classical Europe Trio');
    expect(result!.indexOf('Requested route:')).toBeLessThan(result!.indexOf('Pilot note:'));
  });
});

// ---------------------------------------------------------------------------
// Native Wix Bookings add-ons
// ---------------------------------------------------------------------------

describe('native Wix Bookings add-ons', () => {
  it('maps every flight add-on of the registry, and no other id', () => {
    expect(Object.keys(WIX_NATIVE_ADDON_ENTRIES).sort()).toEqual(FLIGHT_ADDONS.map((addon) => addon.id).sort());
  });

  it('flags an add-on as duration based exactly when the registry gives it minutes', () => {
    for (const addon of FLIGHT_ADDONS) {
      expect(WIX_NATIVE_ADDON_ENTRIES[addon.id].durationBased, addon.id).toBe((addon.durationMinutes ?? 0) > 0);
    }
  });

  it('only covers packages that exist as Wix services', () => {
    const covered = SIMULATOR_PACKAGES.filter((pkg) => wixNativeAddonIdsFor(pkg.id, ['addon-cold-dark']).length > 0);
    expect(covered.length).toBeGreaterThan(0);
    for (const pkg of covered) {
      expect(WIX_SERVICE_IDS[pkg.id], pkg.id).toBeTruthy();
    }
  });

  it('builds the bookedAddOns Wix expects: id and groupId, a quantity only for a quantity add-on', () => {
    expect(wixBookedAddOnsFor('pkg-captain-60', ['addon-cold-dark', 'addon-extra-seat'])).toEqual([
      { id: '3f25e6d1-1c6b-4f6a-825e-10daf5603a02', groupId: 'eda87110-b97d-4381-95af-0f703a463a3f' },
      { id: 'fc135398-ed27-49e0-9505-3b7efa7f2502', groupId: '98af09e5-e535-4f3d-b67e-9480627e43c7', quantity: 1 },
    ]);
  });

  it('uses the group of the booked service, not another service', () => {
    const [cold30] = wixBookedAddOnsFor('pkg-discovery-30', ['addon-cold-dark']);
    const [cold90] = wixBookedAddOnsFor('pkg-ultimate-90', ['addon-cold-dark']);
    expect(cold30.id).toBe(cold90.id);
    expect(cold30.groupId).toBe('8b1f7a06-b0bf-4bdc-992a-4bc42dacdb0c');
    expect(cold90.groupId).toBe('c13692ba-a2cd-41bb-8a86-03894d3d65f1');
  });

  it('puts a World Trio in the trios group', () => {
    const [trio] = wixBookedAddOnsFor('pkg-promo-45', ['addon-classical-eu']);
    expect(trio).toEqual({ id: '8791f47e-1c3d-47fa-9e11-b365a3f5ff8d', groupId: '797ca687-478f-4343-aa3f-41d98475a1d1' });
  });

  it('ignores duplicates, unknown ids and packages without native add-ons', () => {
    expect(wixBookedAddOnsFor('pkg-captain-60', ['addon-cold-dark', 'addon-cold-dark', 'addon-nope'])).toHaveLength(1);
    expect(wixBookedAddOnsFor('pkg-pro-60', ['addon-cold-dark'])).toEqual([]);
    expect(wixBookedAddOnsFor('pkg-captain-60', undefined)).toEqual([]);
  });

  it('asks the availability query only about duration add-ons, never the seat', () => {
    expect(wixAvailabilityAddOnIds('pkg-captain-60', ['addon-cold-dark', 'addon-extra-seat', 'addon-classical-eu'])).toEqual([
      '3f25e6d1-1c6b-4f6a-825e-10daf5603a02',
      '8791f47e-1c3d-47fa-9e11-b365a3f5ff8d',
    ]);
    expect(wixAvailabilityAddOnIds('pkg-captain-60', ['addon-extra-seat'])).toEqual([]);
  });

  it('lists the SimDream add-on ids that Wix now books natively, so the cart skips their Stores product', () => {
    expect(wixNativeAddonIdsFor('pkg-captain-60', ['addon-cold-dark', 'addon-extra-seat', 'addon-nope'])).toEqual([
      'addon-cold-dark',
      'addon-extra-seat',
    ]);
    expect(wixNativeAddonIdsFor('pkg-pro-90', ['addon-cold-dark'])).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// POST /api/wix/bookings/checkout validation and guards
// ---------------------------------------------------------------------------

describe('POST /api/wix/bookings/checkout validation and guards', () => {
  beforeEach(() => {
    throttleMocks.mockBookingResolve = false;
    resetInMemoryRateLimitsForTests();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('rejects cross-origin and non-JSON text/plain CSRF probes', async () => {
    const { POST } = await import('@/app/api/wix/bookings/checkout/route');

    const crossOrigin = await POST(
      new Request('https://simdream.co.il/api/wix/bookings/checkout', {
        method: 'POST',
        headers: { Origin: 'https://evil.example', 'Content-Type': 'application/json' },
        body: JSON.stringify({ packageId: 'pkg-captain-60', bookingDate: '2026-12-27', startTime: '10:00' }),
      })
    );
    expect(crossOrigin.status).toBe(403);

    const textPlain = await POST(
      new Request('https://simdream.co.il/api/wix/bookings/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: JSON.stringify({ packageId: 'pkg-captain-60', bookingDate: '2026-12-27', startTime: '10:00' }),
      })
    );
    expect(textPlain.status).toBe(415);
  });

  it('rejects corporate packages, far-future horizon dates, past dates, unknown add-ons, and PRO add-ons', async () => {
    const { POST } = await import('@/app/api/wix/bookings/checkout/route');
    const post = (body: unknown) =>
      POST(
        new Request('https://simdream.co.il/api/wix/bookings/checkout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Origin: 'https://simdream.co.il' },
          body: JSON.stringify(body),
        })
      );

    expect((await post({ packageId: 'pkg-corporate-crm', bookingDate: '2027-01-10', startTime: '10:00' })).status).toBe(400);
    expect((await post({ packageId: 'pkg-captain-60', bookingDate: '2035-01-10', startTime: '10:00' })).status).toBe(400);
    expect((await post({ packageId: 'pkg-captain-60', bookingDate: '1999-01-01', startTime: '10:00' })).status).toBe(400);
    expect(
      (await post({ packageId: 'pkg-captain-60', bookingDate: '2027-01-10', startTime: '10:00', addonIds: ['addon-bogus'] }))
        .status
    ).toBe(400);
    expect(
      (await post({ packageId: 'pkg-pro-60', bookingDate: '2027-01-10', startTime: '10:00', addonIds: ['addon-cold-dark'] }))
        .status
    ).toBe(400);
  });

  it('wixBookingCheckoutSchema rejects more than 2 mission add-ons with the 2-upgrade cap message', () => {
    const allowed = wixBookingCheckoutSchema.safeParse({
      packageId: 'pkg-captain-60',
      bookingDate: '2027-01-18',
      startTime: '10:00',
      addonIds: ['addon-cold-dark', 'addon-xwind-ifr', 'addon-extra-seat'],
    });
    expect(allowed.success).toBe(true);

    const parsed = wixBookingCheckoutSchema.safeParse({
      packageId: 'pkg-captain-60',
      bookingDate: '2027-01-18',
      startTime: '10:00',
      addonIds: ['addon-cold-dark', 'addon-xwind-ifr', 'addon-extreme-airports'],
    });
    expect(parsed.success).toBe(false);
    if (parsed.success) throw new Error('expected 3 mission add-ons to fail');
    expect(parsed.error.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          path: ['addonIds'],
          message: expect.stringMatching(/at most 2 mission upgrades/i),
        }),
      ])
    );
  });

  it('resolveWixBookingCheckout rejects pkg-promo-45 on Wed-Sat before making any Wix network call', async () => {
    vi.stubEnv('NEXT_PUBLIC_WIX_CLIENT_ID', 'cid-test');
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);

    // 2026-12-30 is Wednesday (non-promo day).
    await expect(
      resolveWixBookingCheckout({
        packageId: 'pkg-promo-45',
        bookingDate: '2026-12-30',
        startTime: '10:00',
      })
    ).rejects.toBeInstanceOf(WixBookingUnavailableError);
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------------------
// Wix checkout start throttling
// ---------------------------------------------------------------------------

// The two Wix checkout starts are unauthenticated and each one fans out to Wix (availability reads, a
// redirect session), so one client must not be able to drive them without bound. They also run on the
// Wix-hosted Worker, which has no durable limiter store, so they must never answer 503 for that reason.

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
    body: JSON.stringify({ planId }),
  });

const subscriptionPage = (headers: Record<string, string> = {}) =>
  new NextRequest(`${THROTTLE_ORIGIN}/api/subscriptions/checkout?planId=flight-foundations-5x60`, {
    method: 'GET',
    headers: { accept: 'text/html', ...headers },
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

  afterEach(() => {
    throttleMocks.mockBookingResolve = false;
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  describe('POST /api/wix/bookings/checkout', () => {
    it('refuses the 31st lookup from one address in ten minutes with 429 and makes no Wix call for it', async () => {
      const { POST } = await import('@/app/api/wix/bookings/checkout/route');
      for (let attempt = 0; attempt < 30; attempt += 1) expect((await POST(bookingRequest(ADDRESS_A))).status).toBe(200);

      const refused = await POST(bookingRequest(ADDRESS_A));

      expect(refused.status).toBe(429);
      expect(Number(refused.headers.get('retry-after'))).toBeGreaterThan(0);
      expect(await refused.json()).toEqual({ error: 'Too many checkout attempts. Please wait and try again.' });
      expect(throttleMocks.resolveWixBookingCheckout).toHaveBeenCalledTimes(30);
      expect((await POST(bookingRequest(ADDRESS_B))).status).toBe(200);

      vi.setSystemTime(new Date('2026-11-01T10:10:00Z'));
      expect((await POST(bookingRequest(ADDRESS_A))).status).toBe(200);
    });

    it('does not count a request the schema refuses', async () => {
      const { POST } = await import('@/app/api/wix/bookings/checkout/route');
      for (let attempt = 0; attempt < 40; attempt += 1) {
        expect((await POST(bookingRequest(ADDRESS_A, { packageId: '' }))).status).toBe(400);
      }

      expect((await POST(bookingRequest(ADDRESS_A))).status).toBe(200);
    });

    it('gives requests with no resolvable address a looser shared limit', async () => {
      const { POST } = await import('@/app/api/wix/bookings/checkout/route');
      for (let attempt = 0; attempt < 240; attempt += 1) expect((await POST(bookingRequest())).status).toBe(200);

      expect((await POST(bookingRequest())).status).toBe(429);
    });
  });

  describe('/api/subscriptions/checkout', () => {
    it('refuses the 11th JSON start from one address with 429 and creates no Wix redirect for it', async () => {
      const { POST } = await import('@/app/api/subscriptions/checkout/route');
      for (let attempt = 0; attempt < 10; attempt += 1) expect((await POST(subscriptionJson(ADDRESS_A))).status).toBe(200);

      const refused = await POST(subscriptionJson(ADDRESS_A));

      expect(refused.status).toBe(429);
      expect(Number(refused.headers.get('retry-after'))).toBeGreaterThan(0);
      expect(throttleMocks.resolveWixPlanId).toHaveBeenCalledTimes(10);
      expect(throttleMocks.createPlanCheckoutUrl).toHaveBeenCalledTimes(10);
      expect((await POST(subscriptionJson(ADDRESS_B))).status).toBe(200);
    });

    it('sends a throttled page navigation to the dispatch contact page instead of a JSON error, with no Wix call', async () => {
      const { GET } = await import('@/app/api/subscriptions/checkout/route');
      for (let attempt = 0; attempt < 10; attempt += 1) {
        expect((await GET(subscriptionPage(ADDRESS_A))).headers.get('location')).toBe('https://checkout.wix.com/plan');
      }

      const throttled = await GET(subscriptionPage(ADDRESS_A));

      expect(throttled.status).toBe(303);
      expect(throttled.headers.get('location')).toContain('/contact?subject=subscription&plan=flight-foundations-5x60');
      expect(throttleMocks.createPlanCheckoutUrl).toHaveBeenCalledTimes(10);
    });

    it('sends a throttled form post to the contact page, and refuses a throttled member checkout call with 429', async () => {
      const { POST } = await import('@/app/api/subscriptions/checkout/route');
      for (let attempt = 0; attempt < 10; attempt += 1) await POST(subscriptionJson(ADDRESS_A));
      const formPost = new NextRequest(`${THROTTLE_ORIGIN}/api/subscriptions/checkout`, {
        method: 'POST',
        headers: { accept: 'text/html', 'content-type': 'application/x-www-form-urlencoded', ...ADDRESS_A },
        body: 'planId=flight-foundations-5x60',
      });
      const memberCall = new NextRequest(`${THROTTLE_ORIGIN}/api/subscriptions/checkout`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...ADDRESS_A },
        body: JSON.stringify({ planId: 'flight-foundations-5x60', wixMemberCheckout: true }),
      });

      const page = await POST(formPost);
      const api = await POST(memberCall);

      expect(page.status).toBe(303);
      expect(page.headers.get('location')).toContain('/contact?subject=subscription&plan=flight-foundations-5x60');
      expect(api.status).toBe(429);
      expect(throttleMocks.resolveWixPlanId).toHaveBeenCalledTimes(10);
    });

    it('does not count an unknown plan', async () => {
      const { POST } = await import('@/app/api/subscriptions/checkout/route');
      for (let attempt = 0; attempt < 20; attempt += 1) {
        expect((await POST(subscriptionJson(ADDRESS_A, 'no-such-plan'))).status).toBe(400);
      }

      expect((await POST(subscriptionJson(ADDRESS_A))).status).toBe(200);
    });
  });

  describe('shared ceiling in production without a configured client-IP header', () => {
    it('collapses spoofed x-forwarded-for values into one shared unknown-client bucket at the shared ceiling', async () => {
      vi.stubEnv('NODE_ENV', 'production');
      vi.stubEnv('RATE_LIMIT_CLIENT_IP_HEADER', '');
      vi.stubEnv('VERCEL', '');
      const { throttleWixCheckoutStart } = await import('@/lib/wix/checkout-start-throttle');

      for (let attempt = 0; attempt < 240; attempt += 1) {
        expect(
          (await throttleWixCheckoutStart(bookingRequest({ 'x-forwarded-for': `198.51.100.${attempt % 250}` }), 'wix-booking-checkout-ip'))
            .allowed
        ).toBe(true);
      }
      const refused = await throttleWixCheckoutStart(
        bookingRequest({ 'x-forwarded-for': '203.0.113.99' }),
        'wix-booking-checkout-ip'
      );
      expect(refused.allowed).toBe(false);
      expect(refused.retryAfterSeconds).toBeGreaterThan(0);
      vi.unstubAllEnvs();
    });

    it('enforces independent shared limits per route scope', async () => {
      vi.stubEnv('NODE_ENV', 'production');
      vi.stubEnv('RATE_LIMIT_CLIENT_IP_HEADER', '');
      vi.stubEnv('VERCEL', '');
      const booking = await import('@/app/api/wix/bookings/checkout/route');
      const subscription = await import('@/app/api/subscriptions/checkout/route');

      expect((await booking.POST(bookingRequest(ADDRESS_A))).status).toBe(200);
      for (let attempt = 0; attempt < 60; attempt += 1) {
        expect((await subscription.POST(subscriptionJson(ADDRESS_A))).status).toBe(200);
      }
      expect((await subscription.POST(subscriptionJson(ADDRESS_A))).status).toBe(429);
      vi.unstubAllEnvs();
    });

    it('enforces a 60-second per-IP burst cap for wix-slots-read-ip', async () => {
      const { throttleWixCheckoutStart } = await import('@/lib/wix/checkout-start-throttle');
      const req = () =>
        new Request('https://simdream.co.il/api/slots?date=2027-01-18&packageId=pkg-captain-60', {
          headers: { 'x-forwarded-for': '198.51.100.77' },
        });
      for (let i = 0; i < 25; i += 1) {
        expect((await throttleWixCheckoutStart(req(), 'wix-slots-read-ip')).allowed).toBe(true);
      }
      expect((await throttleWixCheckoutStart(req(), 'wix-slots-read-ip')).allowed).toBe(false);
    });
  });
});
