import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { proxy } from '@/proxy';
import {
  consumeRateLimit,
  rateLimitClientAddress,
  resetInMemoryRateLimitsForTests,
} from '@/lib/security/rate-limit';
import { throttleWixCheckoutStart } from '@/lib/wix/checkout-start-throttle';
import {
  getManagedWixAppToken,
  invalidateManagedWixAppToken,
  resetManagedWixAppAuthForTests,
  WixManagedAppAuthError,
} from '@/lib/wix/managed-app-auth';
import {
  createWixBirthdayPricingClaim,
  issuePromotionClaim,
} from '@/lib/wix/birthday-pricing-claim';
import * as bookingGridPolicy from '@/lib/wix/booking-grid-policy';
import { calculateWixBookingPrice } from '@/lib/wix/birthday-pricing-server';
import {
  birthdayClaimIdentityKeys,
  contactMatchesIdentityKeys,
} from '@/lib/wix/birthday-claim-identity';
import { filterCapacityPreservingStarts, normalizeWixAvailability } from '@/lib/wix/capacity-preserving-availability';
import { computeWixMaxAvailableMinutes } from '@/lib/wix/availability-adapter';
import { wixBookingCheckoutSchema } from '@/lib/wix/booking-checkout';
import {
  formatFacilityStatusHeadline,
  formatFacilityStatusSubline,
  type LiveFacilityStatus,
} from '@/lib/config/facility-info';

const SECRET = 'round10-test-secret-with-more-than-thirty-two-bytes-length';
const CLAIM_FIELD_ID = 'a4722fd-b7a0-4df0-b01d-b9b81f01bd11';

describe('Ponytail audit Round-10 fixes (#1–#20)', () => {
  beforeEach(() => {
    resetInMemoryRateLimitsForTests();
    resetManagedWixAppAuthForTests();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('#1: managed-app-auth caches tokens, ignores stale writes after invalidation, and wraps malformed JSON', async () => {
    const creds = { clientId: 'cid', clientSecret: 'csec', instanceId: 'iid' };
    let resolveFirst!: (res: Response) => void;
    const firstPromise = new Promise<Response>((r) => {
      resolveFirst = r;
    });

    const fetchMock = vi.fn<typeof fetch>()
      .mockReturnValueOnce(firstPromise)
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ access_token: 'fresh-token', expires_in: 3600 }), { status: 200 })
      )
      .mockResolvedValueOnce(new Response('not-json', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    const p1 = getManagedWixAppToken(creds);
    // Invalidate while p1 is still in flight so p1 must not poison the cache when it finishes.
    invalidateManagedWixAppToken();
    const fresh = await getManagedWixAppToken(creds);
    expect(fresh).toBe('fresh-token');

    resolveFirst(new Response(JSON.stringify({ access_token: 'revoked-token', expires_in: 3600 }), { status: 200 }));
    await p1;

    // Cache must still hold the fresh token, not the revoked one.
    expect(await getManagedWixAppToken(creds)).toBe('fresh-token');
    expect(fetchMock).toHaveBeenCalledTimes(2);

    // Malformed 200 body wraps into WixManagedAppAuthError (502).
    invalidateManagedWixAppToken();
    await expect(getManagedWixAppToken(creds)).rejects.toBeInstanceOf(WixManagedAppAuthError);
  });

  it('#2: unconfigured production rateLimitClientAddress collapses spoofed x-forwarded-for to unknown-client', () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('RATE_LIMIT_CLIENT_IP_HEADER', '');
    vi.stubEnv('VERCEL', '');

    const reqA = new Request('https://simdream.co.il/api/contact', {
      headers: { 'x-forwarded-for': '203.0.113.1' },
    });
    const reqB = new Request('https://simdream.co.il/api/contact', {
      headers: { 'x-forwarded-for': '203.0.113.2' },
    });
    expect(rateLimitClientAddress(reqA)).toBe('unknown-client');
    expect(rateLimitClientAddress(reqB)).toBe('unknown-client');
  });

  it('#3: per-scope rate-limit maps prevent high-cardinality slot reads from evicting voucher limits', async () => {
    const voucherRule = { scope: 'wix-voucher-verify-code', subject: 'CODE123', limit: 1, windowSeconds: 600 };
    expect((await consumeRateLimit(voucherRule)).allowed).toBe(true);
    expect((await consumeRateLimit(voucherRule)).allowed).toBe(false);

    // Flood a different scope past its 2,000-bucket per-scope ceiling.
    for (let i = 0; i < 2_050; i += 1) {
      await consumeRateLimit({ scope: 'wix-slots-read-ip', subject: `198.51.100.${i}`, limit: 100, windowSeconds: 600 });
    }

    // Security-critical voucher bucket must still be enforced.
    expect((await consumeRateLimit(voucherRule)).allowed).toBe(false);
  });

  it('#4: birthday pricing server enforces package eligibility and caps 60m flights at 10% (₪621)', async () => {
    vi.spyOn(bookingGridPolicy, 'offeredWixDepartureFor').mockResolvedValue({
      flightDate: '2027-01-18',
      startTime: '10:00',
      isPrimeTime: false,
    });
    const identityKeys = await birthdayClaimIdentityKeys({ email: 'pilot@example.com' }, SECRET);
    // Default claim for 60m package must carry 10%, not 15%.
    const default60Claim = await createWixBirthdayPricingClaim({
      packageId: 'pkg-captain-60',
      serviceId: '4d52163a-1985-48cb-bf8c-92535e56e76a',
      flightDate: '2027-01-18',
      birthdayMonth: 1,
      birthdayDay: 5,
      identityKeys,
      secret: SECRET,
    });
    // Even if a birthday claim somehow carried 15% for a 60m package, server caps it at 10% (₪621).
    const overClaim60 = await issuePromotionClaim({
      packageId: 'pkg-captain-60',
      serviceId: '4d52163a-1985-48cb-bf8c-92535e56e76a',
      flightDate: '2027-01-18',
      birthdayMonth: 1,
      birthdayDay: 5,
      promoKind: 'birthday',
      discountPercent: 15,
      identityKeys,
      secret: SECRET,
    });
    const ineligible30Claim = await issuePromotionClaim({
      packageId: 'pkg-discovery-30',
      serviceId: '8a4722fd-b7a0-4df0-b01d-b9b81f01bd11',
      flightDate: '2027-01-18',
      birthdayMonth: 1,
      birthdayDay: 5,
      promoKind: 'birthday',
      discountPercent: 15,
      identityKeys,
      secret: SECRET,
    });

    const mkBooking = (serviceId: string, token: string) => ({
      bookedEntity: { slot: { serviceId, startDate: '2027-01-18T08:00:00Z', endDate: '2027-01-18T09:00:00Z' } },
      contactDetails: { email: 'pilot@example.com' },
      additionalFields: [{ id: CLAIM_FIELD_ID, value: token }],
    });

    const opts = {
      config: {
        claimFieldId: CLAIM_FIELD_ID,
        claimSecret: SECRET,
        providerAppId: 'b4722fd-b7a0-4df0-b01d-b9b81f01bd11',
        providerPublicKey: '-----BEGIN PUBLIC KEY-----\nkey\n-----END PUBLIC KEY-----',
      },
    };
    const rDefault = await calculateWixBookingPrice(mkBooking('4d52163a-1985-48cb-bf8c-92535e56e76a', default60Claim), opts);
    expect(rDefault.ok && rDefault.calculatedPrice).toBe(621);
    expect(rDefault.ok && rDefault.discountPercent).toBe(10);

    const rOver = await calculateWixBookingPrice(mkBooking('4d52163a-1985-48cb-bf8c-92535e56e76a', overClaim60), opts);
    expect(rOver.ok && rOver.calculatedPrice).toBe(621);
    expect(rOver.ok && rOver.discountPercent).toBe(10);

    const rIneligible = await calculateWixBookingPrice(mkBooking('8a4722fd-b7a0-4df0-b01d-b9b81f01bd11', ineligible30Claim), opts);
    expect(rIneligible.ok && rIneligible.calculatedPrice).toBe(450);
    expect(rIneligible.ok && rIneligible.birthdayApplied).toBe(false);
  });

  it('#6: pricing-provider add-on projection does not cross Wix non-booking blocks (10:15-10:45)', () => {
    const date = '2027-01-18';
    // Base 60m slots with a Wix Blocked Time at 10:15-10:45:
    // Morning window: 09:00-10:00, 09:05-10:05, 09:10-10:10, 09:15-10:15 (contiguous 09:00..10:15 = 75m)
    // Afternoon window: 10:45-11:45 .. 12:45-13:45 (contiguous 10:45..13:45 = 180m)
    const mk = (s: string, e: string) => ({
      localStartDate: `${date}T${s}:00`,
      localEndDate: `${date}T${e}:00`,
      bookable: true,
    });
    const baseRaw = [
      mk('09:00', '10:00'), mk('09:05', '10:05'), mk('09:10', '10:10'), mk('09:15', '10:15'),
      mk('10:45', '11:45'), mk('11:00', '12:00'), mk('11:30', '12:30'), mk('12:00', '13:00'), mk('12:45', '13:45'),
    ];
    const availability = normalizeWixAvailability('pkg-captain-60', baseRaw);
    const signed = normalizeWixAvailability('pkg-captain-60', [mk('10:45', '12:25')]); // 100m (60 + Classical EU)

    const accepted = filterCapacityPreservingStarts({
      selectedPackageId: 'pkg-captain-60',
      date,
      availability,
      selectedCandidates: signed,
      confirmedBookings: [],
    });
    expect(accepted).toHaveLength(1);
    expect(accepted[0].startTime).toBe('10:45');
  });

  it('#7: wixBookingCheckoutSchema rejects >2 mission add-ons as 400 validation error', () => {
    const parsed = wixBookingCheckoutSchema.safeParse({
      packageId: 'pkg-captain-60',
      bookingDate: '2027-01-18',
      startTime: '10:00',
      addonIds: ['addon-cold-dark', 'addon-ifr-metar', 'addon-extreme-airports'],
    });
    expect(parsed.success).toBe(false);
  });

  it('#9: wix-slots-read-ip enforces a 60-second burst cap per IP', async () => {
    const req = () => new Request('https://simdream.co.il/api/slots?date=2027-01-18&packageId=pkg-captain-60', {
      headers: { 'x-forwarded-for': '198.51.100.77' },
    });
    for (let i = 0; i < 25; i += 1) {
      expect((await throttleWixCheckoutStart(req(), 'wix-slots-read-ip')).allowed).toBe(true);
    }
    expect((await throttleWixCheckoutStart(req(), 'wix-slots-read-ip')).allowed).toBe(false);
  });

  it('#10: proxy.ts never rewrites /en/api/* onto /api/* and strips forged locale headers', async () => {
    const apiRes = await proxy(new NextRequest('https://simdream.co.il/en/api/my-bookings'));
    expect(apiRes.headers.get('x-middleware-rewrite')).toBeNull();
    expect(apiRes.headers.get('content-security-policy')).toBeNull();

    const forged = new NextRequest('https://simdream.co.il/book', {
      headers: { 'x-simdream-locale': 'ru', 'x-simdream-locale-mark': 'fake-mark' },
    });
    const pageRes = await proxy(forged);
    expect(pageRes.headers.get('content-security-policy')).toContain("script-src 'self'");
    expect(pageRes.headers.get('content-security-policy')).not.toContain("'unsafe-eval'");
  });

  it('#14: 9-digit Israeli landlines match +972 format, and computeWixMaxAvailableMinutes clamps to dayClose', async () => {
    const keys = await birthdayClaimIdentityKeys({ email: 'different@example.com', phone: '+972-3-555-1234' }, SECRET);
    expect(await contactMatchesIdentityKeys({ phone: '03-555-1234' }, keys, SECRET)).toBe(true);

    const maxMin = computeWixMaxAvailableMinutes(
      '2027-01-15',
      { startMinutes: 15 * 60, endMinutes: 16 * 60, durationMinutes: 60 },
      [],
      16 * 60 + 30
    );
    expect(maxMin).toBe(90);
  });

  it('#20: facility status headline and subline localize Spanish and German cleanly', () => {
    const sample: LiveFacilityStatus = {
      isOpen: true,
      israelTimeFormatted: '14:00',
      currentDayRange: '09:00 – 24:00',
      statusHeadlineEn: 'OPEN NOW',
      statusSublineEn: 'Tel Aviv Time: 14:00 IST',
      statusHeadlineHe: 'פתוח כעת',
      statusSublineHe: 'שעון תל אביב: 14:00',
    };
    expect(formatFacilityStatusHeadline(sample, 'es')).toContain('ABIERTO');
    expect(formatFacilityStatusHeadline(sample, 'de')).toContain('GEÖFFNET');
    expect(formatFacilityStatusSubline(sample, 'es')).toContain('Hora de Tel Aviv');
    expect(formatFacilityStatusSubline(sample, 'de')).toContain('Ortszeit Tel Aviv');
  });
});
