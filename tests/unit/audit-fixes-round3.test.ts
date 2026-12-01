import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import type { Booking } from '@/types';

describe('Round-3 audit fixes (#1–#10)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('#1: POST /api/wix/bookings/checkout rejects corporate packages, far-future horizon dates, unknown add-ons, and PRO add-ons', async () => {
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
    expect(
      (await post({ packageId: 'pkg-captain-60', bookingDate: '2027-01-10', startTime: '10:00', addonIds: ['addon-bogus'] }))
        .status
    ).toBe(400);
    expect(
      (await post({ packageId: 'pkg-pro-60', bookingDate: '2027-01-10', startTime: '10:00', addonIds: ['addon-cold-dark'] }))
        .status
    ).toBe(400);
  });

  it('#2 & #3: /api/subscriptions/checkout handles JSON null safely, caps form bodies, preserves language on GET/form POST, and rejects non-HTTPS Wix redirect URLs', async () => {
    const wixModule = await import('@/lib/wix');
    vi.spyOn(wixModule, 'resolveWixPlanId').mockResolvedValue(null);
    const { POST, GET } = await import('@/app/api/subscriptions/checkout/route');

    // JSON null body returns 400 (not unhandled 500 TypeError)
    const nullRes = await POST(
      new NextRequest('https://simdream.co.il/api/subscriptions/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: 'https://simdream.co.il' },
        body: 'null',
      })
    );
    expect(nullRes.status).toBe(400);

    // Oversized form POST is rejected with 413
    const hugeForm = await POST(
      new NextRequest('https://simdream.co.il/api/subscriptions/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', Origin: 'https://simdream.co.il' },
        body: `planId=flight-foundations-5x60&pad=${'a'.repeat(20 * 1024)}`,
      })
    );
    expect(hugeForm.status).toBe(413);

    // GET & form POST preserve non-Hebrew language in Dispatch fallback URL
    const getEn = await GET(
      new NextRequest('https://simdream.co.il/api/subscriptions/checkout?planId=flight-foundations-5x60&language=en', {
        method: 'GET',
        headers: { Accept: 'application/json' },
      })
    );
    expect(getEn.status).toBe(200);
    expect((await getEn.json()).checkoutUrl).toContain('/en/contact?');

    const formRu = await POST(
      new NextRequest('https://simdream.co.il/api/subscriptions/checkout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Accept: 'application/json',
          Origin: 'https://simdream.co.il',
        },
        body: new URLSearchParams({ planId: 'flight-foundations-5x60', language: 'ru' }).toString(),
      })
    );
    expect(formRu.status).toBe(200);
    expect((await formRu.json()).checkoutUrl).toContain('/ru/contact?');
  });

  it('#3b: createPlanCheckoutUrl rejects non-HTTPS redirect URLs from Wix', async () => {
    const clientModule = await import('@/lib/wix/client');
    vi.spyOn(clientModule, 'createWixClient').mockReturnValue({
      redirects: {
        createRedirectSession: vi.fn().mockResolvedValue({
          redirectSession: { fullUrl: 'javascript:alert(1)' },
        }),
      },
    } as unknown as ReturnType<typeof clientModule.createWixClient>);

    const { createPlanCheckoutUrl } = await import('@/lib/wix/plans');
    await expect(
      createPlanCheckoutUrl({ planId: 'plan-1', baseUrl: 'https://simdream.co.il', passId: 'flight-foundations-5x60' })
    ).rejects.toThrow('secure checkout URL');
  });

  it('#4: verifyWixVoucherOrCouponCode honors numeric-string timestamps for expired and not-yet-active coupons', async () => {
    const prevId = process.env.WIX_CLIENT_ID;
    const prevSecret = process.env.WIX_CLIENT_SECRET;
    const prevInstance = process.env.WIX_CLIENT_INSTANCE_ID;
    process.env.WIX_CLIENT_ID = 'client-test';
    process.env.WIX_CLIENT_SECRET = 'secret-test';
    process.env.WIX_CLIENT_INSTANCE_ID = 'instance-test';

    const { resetManagedWixAppAuthForTests } = await import('@/lib/wix/managed-app-auth');
    resetManagedWixAppAuthForTests();

    const now = new Date('2026-12-01T12:00:00Z');
    const expiredMs = String(now.getTime() - 60_000);
    const futureSeconds = String(Math.floor((now.getTime() + 60_000) / 1000));

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('/oauth2/token')) {
        return new Response(JSON.stringify({ access_token: 'tok-test', expires_in: 3600 }), { status: 200 });
      }
      if (url.includes('/gift-cards/search')) {
        return new Response(JSON.stringify({ giftCards: [] }), { status: 200 });
      }
      return new Response(
        JSON.stringify({
          coupons: [
            { specification: { code: 'EXPIRED-STR', active: true, expirationTime: expiredMs, percentOffRate: 15 } },
            { specification: { code: 'FUTURE-SEC', active: true, startTime: futureSeconds, percentOffRate: 15 } },
          ],
          totalResults: 2,
        }),
        { status: 200 }
      );
    });

    try {
      const { verifyWixVoucherOrCouponCode } = await import('@/lib/wix/voucher-verify-server');
      await expect(verifyWixVoucherOrCouponCode('EXPIRED-STR', now)).resolves.toBeNull();
      await expect(verifyWixVoucherOrCouponCode('FUTURE-SEC', now)).resolves.toBeNull();
    } finally {
      resetManagedWixAppAuthForTests();
      if (prevId === undefined) delete process.env.WIX_CLIENT_ID;
      else process.env.WIX_CLIENT_ID = prevId;
      if (prevSecret === undefined) delete process.env.WIX_CLIENT_SECRET;
      else process.env.WIX_CLIENT_SECRET = prevSecret;
      if (prevInstance === undefined) delete process.env.WIX_CLIENT_INSTANCE_ID;
      else process.env.WIX_CLIENT_INSTANCE_ID = prevInstance;
    }
  });

  it('#5: createFixedWindowLimiter supports peek without incrementing and evicts expired buckets', async () => {
    let nowMs = 1_700_000_000_000;
    const { createFixedWindowLimiter } = await import('@/lib/security/fixed-window-limiter');
    const limiter = createFixedWindowLimiter({ maxBuckets: 2, now: () => nowMs });
    const rule = { scope: 'test-scope', subject: 'a', limit: 2, windowSeconds: 60 };

    expect((await limiter.peek(rule)).allowed).toBe(true);
    expect(limiter.size()).toBe(0);
    expect((await limiter.consume(rule)).allowed).toBe(true);
    expect((await limiter.consume(rule)).allowed).toBe(true);
    expect((await limiter.peek(rule)).allowed).toBe(false);

    // Advance past window and add new subjects to trigger expiry sweep
    nowMs += 120_000;
    await limiter.consume({ ...rule, subject: 'b' });
    await limiter.consume({ ...rule, subject: 'c' });
    expect(limiter.size()).toBe(2);
  });

  it('#6: evaluateDailyEfficiency counts only paid non-cancelled bookings in actualRevenueIls', async () => {
    const { evaluateDailyEfficiency } = await import('@/lib/scheduler/kantorovich-engine');
    const baseBooking: Booking = {
      id: 'b-1',
      bookingReference: 'SD-737-AAAAAAAAAAAAAAAA',
      packageId: 'pkg-captain-60',
      packageTitle: 'Captain 60',
      durationMinutes: 60,
      bookingDate: '2026-12-06',
      startTime: '09:00',
      endTime: '10:00',
      pilotName: 'Test Pilot',
      pilotEmail: 'pilot@example.com',
      pilotPhone: '+972547773074',
      experienceLevel: 'beginner',
      addons: [],
      subtotalIls: 690,
      discountIls: 0,
      totalIls: 690,
      status: 'confirmed',
      paymentStatus: 'paid',
      paymentMethod: 'stripe',
      createdAt: '2026-12-01T00:00:00Z',
    };
    const pendingHold: Booking = {
      ...baseBooking,
      id: 'b-2',
      bookingReference: 'SD-737-BBBBBBBBBBBBBBBB',
      startTime: '10:15',
      endTime: '11:15',
      totalIls: 850,
      status: 'pending',
      paymentStatus: 'pending',
    };

    const report = evaluateDailyEfficiency('2026-12-06', [baseBooking, pendingHold]);
    expect(report.actualRevenueIls).toBe(690);
    expect(report.bookedMinutes).toBe(150);
  });

  it('#8: checkout-service uses the injected clock for past-date and departed checks', async () => {
    const { createCheckoutService } = await import('@/lib/booking/checkout-service');
    const service = createCheckoutService({
      clock: { now: () => new Date('2026-12-05T06:00:00Z') }, // 08:00 Israel
      origin: { resolve: () => 'https://simdream.co.il' },
      identity: { getAuthenticatedMember: async () => null },
      repository: {} as never,
      cardCheckout: {} as never,
      confirmations: { sendBookingConfirmation: async () => {} },
    });

    await expect(
      service.startBookingCheckout(new Request('https://simdream.co.il/api/checkout'), {
        kind: 'booking',
        packageId: 'pkg-captain-60',
        bookingDate: '2026-12-04',
        startTime: '10:00',
        pilotName: 'Avi Pilot',
        pilotEmail: 'avi@example.com',
        pilotPhone: '+972547773074',
        experienceLevel: 'beginner',
        addons: [],
        pilotBirthDate: '1990-05-01',
        consent: { rulesRefundsAndPrivacy: true, mediaReleaseAndWaiver: true, language: 'en' },
      })
    ).rejects.toThrow('today or a future date');
  });

  it('#9: availability-adapter reuses preloadedBaseSelectedTimeSlots without re-fetching base service', async () => {
    const bookingsModule = await import('@/lib/wix/bookings');
    const readerModule = await import('@/lib/wix/bookings-reader');
    const { getWixCapacityPreservingSlots, resetWixAvailabilityCacheForTests } = await import(
      '@/lib/wix/availability-adapter'
    );
    resetWixAvailabilityCacheForTests();

    const captainServiceId = '4d52163a-1985-48cb-bf8c-92535e56e76a';
    const availSpy = vi.spyOn(bookingsModule, 'listWixAvailability').mockResolvedValue({
      timeZone: 'Asia/Jerusalem',
      timeSlots: [{ localStartDate: '2026-12-06T09:00:00', localEndDate: '2026-12-06T10:00:00', bookable: true }],
    });
    vi.spyOn(readerModule, 'listConfirmedWixBookingIntervals').mockResolvedValue([]);

    await getWixCapacityPreservingSlots('2026-12-06', 'pkg-captain-60', {
      selectedAvailabilityAddOnIds: ['3f25e6d1-1c6b-4f6a-825e-10daf5603a02'],
      preloadedBaseSelectedTimeSlots: [
        { localStartDate: '2026-12-06T09:00:00', localEndDate: '2026-12-06T10:00:00', bookable: true },
      ],
      preloadedSelectedTimeSlots: [
        { localStartDate: '2026-12-06T09:00:00', localEndDate: '2026-12-06T10:30:00', bookable: true },
      ],
    });

    const calledServiceIds = availSpy.mock.calls.map(([arg]) => arg.serviceId);
    expect(calledServiceIds).not.toContain(captainServiceId);
  });
});
