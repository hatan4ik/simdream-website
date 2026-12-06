import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  resolveWixBookingCheckout,
  wixBookingCheckoutSchema,
  WixBookingUnavailableError,
} from '@/lib/wix/booking-checkout';

describe('POST /api/wix/bookings/checkout validation and guards', () => {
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
