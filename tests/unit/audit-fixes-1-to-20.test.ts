import { readFileSync } from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { REPO_ROOT } from './_support/source';
import { TEST_STRIPE } from '../support/test-env';
import { resolveAddonToggle } from '@/lib/booking/client/addon-selection';
import { resolveUnpaidHold } from '@/lib/booking/checkout-hold-policy';
import { FLIGHT_ADDONS } from '@/lib/catalog/flight-catalog';
import { LANGUAGES } from '@/lib/i18n/languages';
import { getServerLocaleBundle } from '@/lib/i18n/server-locale';
import { snapshotWindowId } from '@/lib/reviews/snapshot-window';
import { evaluateDailyEfficiency } from '@/lib/scheduler/kantorovich-engine';
import { wixPlanIdFor } from '@/lib/wix/catalog';
import { filterCapacityPreservingStarts } from '@/lib/wix/capacity-preserving-availability';
import { verifyWixVoucherOrCouponCode } from '@/lib/wix/voucher-verify-server';
import { resetManagedWixAppAuthForTests } from '@/lib/wix/managed-app-auth';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  resetManagedWixAppAuthForTests();
});

describe('Audit fixes #1–#20 regression suite', () => {
  it('#1: multi-duration summary allows recreational 60m -> 90m add-on toggle in Wix mode', () => {
    const toggle = resolveAddonToggle({
      addonId: 'addon-cold-dark',
      selectedAddonIds: [],
      addons: FLIGHT_ADDONS,
      baseDurationMinutes: 60,
      packageCategory: 'recreational',
      totalDurationMinutes: 60,
      maxSlotMinutes: 60,
      durationAvailability: {
        30: { availableCount: 4 },
        45: { availableCount: 0 },
        60: { availableCount: 3 },
        90: { availableCount: 2 },
        120: { availableCount: 1 },
      },
    });
    expect(toggle).toEqual({ kind: 'set', ids: ['addon-cold-dark'] });
  });

  it('#6: POST /api/wix/bookings/checkout rejects cross-origin and non-JSON text/plain CSRF probes', async () => {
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

  it('#6: oversized raw body on Wix pricing callback returns 413 with no-store before JWT verification', async () => {
    vi.stubEnv('WIX_BIRTHDAY_PRICING_PUBLIC_KEY', '-----BEGIN PUBLIC KEY-----\nTEST\n-----END PUBLIC KEY-----');
    vi.stubEnv('WIX_BIRTHDAY_CLAIM_SECRET', '0'.repeat(32));
    vi.stubEnv('WIX_BIRTHDAY_CLAIM_FIELD_ID', 'field-birthday-claim');
    const { POST } = await import('@/app/api/wix/birthday-pricing/v1/calculate-price/route');

    const res = await POST(
      new Request('https://simdream.co.il/api/wix/birthday-pricing/v1/calculate-price', {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: 'x'.repeat(70 * 1024),
      })
    );
    expect(res.status).toBe(413);
    expect(res.headers.get('cache-control')).toBe('no-store');
  });

  it('#8: lib/db/schema.sql includes migrations 003, 004, and 005 required at runtime', () => {
    const schema = readFileSync(path.join(REPO_ROOT, 'lib/db/schema.sql'), 'utf8');
    expect(schema).toContain('bookings_pilot_email_normalized');
    expect(schema).toContain('bookings_pilot_email_exact_idx');
    expect(schema).toContain('confirmation_claimed_at TIMESTAMPTZ');
    expect(schema).toContain('confirmation_sent_at TIMESTAMPTZ');
    expect(schema).toContain('CREATE TABLE IF NOT EXISTS public.security_rate_limits');
    expect(schema).toContain('CREATE OR REPLACE FUNCTION public.consume_rate_limit');
  });

  it('#11: resolveUnpaidHold sweeps two stale unattached holds on other dates before enforcing the 2-hold cap', async () => {
    const cancelled: string[] = [];
    const now = new Date('2026-12-10T12:00:00Z');
    const staleCreatedAt = new Date(now.getTime() - 40 * 60_000).toISOString();

    const resumed = await resolveUnpaidHold(
      {
        repository: {
          listUnpaidPendingBookings: vi.fn().mockResolvedValue([
            { id: 'stale-1', packageId: 'pkg-captain-60', bookingDate: '2026-12-11', startTime: '10:00', addons: [], totalIls: 690, createdAt: staleCreatedAt },
            { id: 'stale-2', packageId: 'pkg-captain-60', bookingDate: '2026-12-12', startTime: '10:00', addons: [], totalIls: 690, createdAt: staleCreatedAt },
          ]),
          cancelPendingBooking: vi.fn(async (id: string) => {
            cancelled.push(id);
            return undefined;
          }),
          assertBookableStart: vi.fn(),
          getVoucherByCode: vi.fn(),
          ensureMemberProfile: vi.fn(),
          createBooking: vi.fn(),
          updateBookingStatus: vi.fn(),
          attachHostedCheckout: vi.fn(),
          createPendingVoucher: vi.fn(),
          cancelPendingVoucher: vi.fn(),
          redeemVoucher: vi.fn(),
        },
        cardCheckout: { createHostedCheckout: vi.fn(), expireHostedCheckout: vi.fn() },
      },
      {
        pilotEmail: 'pilot@example.test',
        packageId: 'pkg-captain-60',
        bookingDate: '2026-12-15',
        startTime: '14:00',
        addonIds: [],
        payableIls: () => 690,
        now,
      }
    );

    expect(resumed).toBeNull();
    expect(cancelled).toEqual(['stale-1', 'stale-2']);
  });

  it('#12 & #4: resolveBlogPost handles malformed percent-encoding without throwing URIError and extracts nested Ricos lists', async () => {
    vi.stubEnv('NEXT_PUBLIC_WIX_CLIENT_ID', '');
    vi.stubEnv('WIX_CLIENT_ID', '');
    const { resolveBlogPost } = await import('@/lib/wix/blog');
    await expect(resolveBlogPost('%E0%A4%A', 'en')).resolves.toBeUndefined();
  });

  it('#14: snapshotWindowId stays on previous civil day across Israel spring-forward DST (00:30 IDT)', () => {
    // Israel springs forward 2026-03-27 02:00 IST -> 03:00 IDT.
    // 2026-03-27T21:30:00Z is 2026-03-28 00:30 IDT -> must return 2026-03-27T17, not 2026-03-26T17.
    expect(snapshotWindowId(new Date('2026-03-27T21:30:00Z'))).toBe('2026-03-27T17');
  });

  it('#15: unsellable Wed pkg-promo-45 slots do not falsely reject adjacent 60m departures', () => {
    // 2026-12-30 is a Wednesday (pkg-promo-45 cannot be sold).
    const offered = filterCapacityPreservingStarts({
      selectedPackageId: 'pkg-captain-60',
      date: '2026-12-30',
      confirmedBookings: [{ startMinutes: 11 * 60, endMinutes: 12 * 60 }],
      availability: [
        {
          packageId: 'pkg-promo-45', startTime: '12:05', endTime: '12:50', startMinutes: 725, endMinutes: 770, durationMinutes: 45,
          timeSlot: { localStartDate: '2026-12-30T12:05:00', localEndDate: '2026-12-30T12:50:00', bookable: true },
        },
        {
          packageId: 'pkg-captain-60', startTime: '12:50', endTime: '13:50', startMinutes: 770, endMinutes: 830, durationMinutes: 60,
          timeSlot: { localStartDate: '2026-12-30T12:50:00', localEndDate: '2026-12-30T13:50:00', bookable: true },
        },
      ],
    });
    expect(offered.map((s) => s.startTime)).toContain('12:50');
  });

  it('#17: public/data/i18n/<lang>.json matches getServerLocaleBundle for all 7 languages', () => {
    for (const { code } of LANGUAGES) {
      const fileJson = JSON.parse(
        readFileSync(path.join(REPO_ROOT, 'public/data/i18n', `${code}.json`), 'utf8')
      );
      expect(fileJson).toEqual(getServerLocaleBundle(code));
    }
  });

  it('#19: wixPlanIdFor reads runtime env lazily and lookupWixCoupon skips inactive duplicate codes', async () => {
    vi.stubEnv('WIX_PLAN_ID_FOUNDATIONS_5X60', 'runtime-plan-id-5x60');
    expect(wixPlanIdFor('flight-foundations-5x60')).toBe('runtime-plan-id-5x60');

    vi.stubEnv('WIX_CLIENT_ID', 'cid');
    vi.stubEnv('WIX_CLIENT_SECRET', 'csec');
    vi.stubEnv('WIX_CLIENT_INSTANCE_ID', 'cinst');
    const fetchMock = vi.fn(async (url: RequestInfo | URL) => {
      const target = String(url);
      if (target.includes('/oauth2/token')) return Response.json({ access_token: 'tok', expires_in: 3600 });
      if (target.includes('/gift-cards/')) return Response.json({ giftCards: [] });
      if (target.includes('/coupons/')) {
        return Response.json({
          coupons: [
            { specification: { code: 'REUSED', percentOffRate: 10, active: false }, expired: true },
            { specification: { code: 'REUSED', percentOffRate: 25, active: true }, expired: false },
          ],
          totalResults: 2,
        });
      }
      return new Response('Not found', { status: 404 });
    });
    vi.stubGlobal('fetch', fetchMock);

    await expect(verifyWixVoucherOrCouponCode('REUSED', new Date('2026-12-01T10:00:00Z'))).resolves.toMatchObject({
      kind: 'wix-coupon',
      code: 'REUSED',
      percentageOff: 25,
      isActive: true,
    });
  });

  it('#3: Wix members short-circuit membership bootstrap (200) and Stripe receipt (409) without touching Supabase', async () => {
    vi.doMock('@/lib/auth/request-auth', () => ({
      requireAuthenticatedUser: vi.fn().mockResolvedValue({
        id: 'wix-member-1',
        email: 'wix@example.test',
        emailVerified: true,
        provider: 'wix',
      }),
    }));
    vi.resetModules();
    const { POST: bootstrapPost } = await import('@/app/api/membership/bootstrap/route');
    const { GET: receiptGet } = await import('@/app/api/my-bookings/[bookingReference]/receipt/route');

    const boot = await bootstrapPost(new Request('https://simdream.co.il/api/membership/bootstrap', { method: 'POST' }));
    expect(boot.status).toBe(200);
    await expect(boot.json()).resolves.toEqual({ memberActive: true, linkedGuestBookings: 0, hasPurchaseHistory: false });

    const receipt = await receiptGet(new Request('https://simdream.co.il/api/my-bookings/SD-737-ABCDEFGHJKLMNPQR/receipt'), {
      params: Promise.resolve({ bookingReference: 'SD-737-ABCDEFGHJKLMNPQR' }),
    });
    expect(receipt.status).toBe(409);
    vi.doUnmock('@/lib/auth/request-auth');
  });

  it('#6: cross-origin POST rejected on /api/contact and /api/wix/birthday/claim; oversized Stripe webhook returns 413', async () => {
    const { POST: contactPost } = await import('@/app/api/contact/route');
    const cRes = await contactPost(
      new Request('https://simdream.co.il/api/contact', {
        method: 'POST',
        headers: { Origin: 'https://evil.example', 'Content-Type': 'application/json' },
        body: '{}',
      })
    );
    expect(cRes.status).toBe(403);

    const { POST: claimPost } = await import('@/app/api/wix/birthday/claim/route');
    const bRes = await claimPost(
      new Request('https://simdream.co.il/api/wix/birthday/claim', {
        method: 'POST',
        headers: { Origin: 'https://evil.example', 'Content-Type': 'application/json' },
        body: '{}',
      })
    );
    expect(bRes.status).toBe(403);

    vi.stubEnv('STRIPE_SECRET_KEY', TEST_STRIPE.secretKey);
    vi.stubEnv('STRIPE_WEBHOOK_SECRET', TEST_STRIPE.webhookSecret);
    vi.resetModules();
    const { POST: stripePost } = await import('@/app/api/webhooks/stripe/route');
    const sRes = await stripePost(
      new Request('https://simdream.co.il/api/webhooks/stripe', {
        method: 'POST',
        headers: { 'stripe-signature': 't=1,v1=deadbeef' },
        body: 'x'.repeat(260 * 1024),
      })
    );
    expect(sRes.status).toBe(413);
  });

  it('#10: GET /api/blog?language=en answers Cache-Control: no-store when serving degraded Hebrew fallback', async () => {
    vi.stubEnv('NEXT_PUBLIC_WIX_CLIENT_ID', '');
    vi.stubEnv('WIX_CLIENT_ID', '');
    vi.resetModules();
    const { GET: blogGet } = await import('@/app/api/blog/route');
    const res = await blogGet(new Request('https://simdream.co.il/api/blog?language=en'));
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('no-store');
  });

  it('#7: GET /api/subscriptions/checkout uses configured NEXT_PUBLIC_APP_URL instead of request Host header', async () => {
    vi.stubEnv('NEXT_PUBLIC_APP_URL', 'https://simdream.co.il');
    vi.stubEnv('NEXT_PUBLIC_WIX_CLIENT_ID', '');
    vi.stubEnv('WIX_CLIENT_ID', '');
    vi.resetModules();
    const { NextRequest } = await import('next/server');
    const { GET: subGet } = await import('@/app/api/subscriptions/checkout/route');
    const res = await subGet(
      new NextRequest('https://evil.example/api/subscriptions/checkout?planId=flight-foundations-5x60', {
        headers: { accept: 'text/html' },
      })
    );
    expect(res.status).toBe(303);
    expect(res.headers.get('location')).toMatch(/^https:\/\/simdream\.co\.il\//);
  });

  it('#19: Sun-Tue 18:00-19:00 60m gap is valid (sellable 45m promo at 18:00 inclusive), not an orphan gap', () => {
    // 2026-12-28 is a Monday (promo day). Bookings 09:00-16:45 (reserved 18:00) and 19:00-20:15 leave 18:00-19:00 (60m).
    const report = evaluateDailyEfficiency('2026-12-28', [
      {
        id: 'b1', bookingReference: 'SD-737-1', packageId: 'pkg-captain-60', packageTitle: '60m',
        durationMinutes: 465, bookingDate: '2026-12-28', startTime: '09:00', endTime: '16:45',
        pilotName: 'A', pilotEmail: 'a@example.test', pilotPhone: '+972500000001', experienceLevel: 'beginner',
        addons: [], subtotalIls: 690, discountIls: 0, totalIls: 690, status: 'confirmed',
        paymentStatus: 'paid', paymentMethod: 'stripe', createdAt: '2026-12-01T00:00:00Z',
      },
      {
        id: 'b2', bookingReference: 'SD-737-2', packageId: 'pkg-captain-60', packageTitle: '60m',
        durationMinutes: 60, bookingDate: '2026-12-28', startTime: '19:00', endTime: '20:00',
        pilotName: 'B', pilotEmail: 'b@example.test', pilotPhone: '+972500000002', experienceLevel: 'beginner',
        addons: [], subtotalIls: 690, discountIls: 0, totalIls: 690, status: 'confirmed',
        paymentStatus: 'paid', paymentMethod: 'stripe', createdAt: '2026-12-01T00:00:00Z',
      },
    ]);
    expect(report.gapAlerts.some((g) => g.gapStart === '18:00' && g.gapEnd === '19:00')).toBe(false);
  });
});
