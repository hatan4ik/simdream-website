import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createWixBirthdayPricingClaim,
  issuePromotionClaim,
  verifyPromotionClaim,
  verifyWixBirthdayPricingClaim,
  type IssuePromotionClaimInput,
} from '@/lib/wix/birthday-pricing-claim';
import {
  calculateWixBirthdayBookingPrice,
  calculateWixBookingPrice,
  type WixBirthdayPricingProviderConfig,
} from '@/lib/wix/birthday-pricing-server';
import { wixServiceIdFor } from '@/lib/wix/catalog';

async function providerAvailability({ serviceId, fromLocalDate }: { serviceId: string; fromLocalDate: string }) {
  const date = fromLocalDate.slice(0, 10);
  if (serviceId === wixServiceIdFor('pkg-promo-45')) {
    return {
      timeZone: 'Asia/Jerusalem',
      timeSlots: [{ localStartDate: `${date}T10:00:00`, localEndDate: `${date}T10:45:00`, bookable: true }],
    };
  }
  return {
    timeZone: 'Asia/Jerusalem',
    timeSlots: [
      { localStartDate: `${date}T09:00:00`, localEndDate: `${date}T10:00:00`, bookable: true },
      { localStartDate: `${date}T10:15:00`, localEndDate: `${date}T11:15:00`, bookable: true },
    ],
  };
}

// Wix is replaced by a day with nothing booked; the clock is pinned before the sample dates.
const wix = vi.hoisted(() => ({ listWixAvailability: vi.fn(), listConfirmedWixBookingIntervals: vi.fn() }));
vi.mock('@/lib/wix/bookings', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/wix/bookings')>()),
  listWixAvailability: wix.listWixAvailability,
}));
vi.mock('@/lib/wix/bookings-reader', () => ({
  listConfirmedWixBookingIntervals: wix.listConfirmedWixBookingIntervals,
}));
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-01T06:00:00Z'));
  wix.listWixAvailability.mockImplementation(providerAvailability);
  wix.listConfirmedWixBookingIntervals.mockResolvedValue([]);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const SECRET = 'loyalty-pricing-secret-that-is-longer-than-thirty-two-bytes';
const CONFIG: WixBirthdayPricingProviderConfig = {
  claimFieldId: 'a4722fd-b7a0-4df0-b01d-b9b81f01bd11',
  claimSecret: SECRET,
  providerAppId: 'b4722fd-b7a0-4df0-b01d-b9b81f01bd11',
  providerPublicKey: '-----BEGIN PUBLIC KEY-----\nnot-used-in-unit-tests\n-----END PUBLIC KEY-----',
};
const NOW = new Date('2026-11-01T12:00:00.000Z');
const CAPTAIN_60_SERVICE = wixServiceIdFor('pkg-captain-60')!;
const PROMO_45_SERVICE = wixServiceIdFor('pkg-promo-45')!;
const PRO_60_SERVICE = wixServiceIdFor('pkg-pro-60')!;

async function hmacHex(secret: string, value: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(value)));
  return Array.from(sig, (b) => b.toString(16).padStart(2, '0')).join('');
}

describe('unified promotion claim contract', () => {
  it('preserves 100% backwards compatibility for birthday claims', async () => {
    const legacyToken = await createWixBirthdayPricingClaim({
      packageId: 'pkg-captain-60',
      serviceId: CAPTAIN_60_SERVICE,
      flightDate: '2026-11-13',
      birthdayMonth: 11,
      birthdayDay: 25,
      identityKeys: ['pilot-identity-key'],
      secret: SECRET,
      now: NOW,
    });

    await expect(verifyWixBirthdayPricingClaim(legacyToken, SECRET, NOW)).resolves.toMatchObject({
      v: 1,
      p: 'pkg-captain-60',
      b: '11-25',
      f: '2026-11-13',
    });
    await expect(verifyPromotionClaim(legacyToken, SECRET, NOW)).resolves.toMatchObject({
      promoKind: 'birthday',
      discountPercent: 10,
      packageId: 'pkg-captain-60',
      birthdayMonthDay: '11-25',
    });
  });

  it('issues and verifies identity-bound fixed-shekel loyalty claims and rejects retired prepaid/percent-loyalty kinds', async () => {
    const emailDigest = await hmacHex(SECRET, 'email:captain@example.com');
    const token = await issuePromotionClaim({
      packageId: 'pkg-captain-60',
      serviceId: CAPTAIN_60_SERVICE,
      flightDate: '2026-11-13',
      promoKind: 'loyalty',
      discountIls: 150,
      holdId: 'hold-contract-1',
      identityKeys: [emailDigest],
      secret: SECRET,
      now: NOW,
    });

    await expect(verifyPromotionClaim(token, SECRET, NOW)).resolves.toMatchObject({
      promoKind: 'loyalty',
      discountPercent: 0,
      discountIls: 150,
      holdId: 'hold-contract-1',
      packageId: 'pkg-captain-60',
      serviceId: CAPTAIN_60_SERVICE,
      flightDate: '2026-11-13',
      identityKeys: [emailDigest],
    });

    await expect(verifyPromotionClaim(`${token}x`, SECRET, NOW)).resolves.toBeNull();
    await expect(verifyPromotionClaim(token, SECRET, new Date('2026-11-01T12:11:00.000Z'))).resolves.toBeNull();

    // Retired prepaid and percent-based loyalty claims are rejected at issuance
    await expect(
      issuePromotionClaim({
        packageId: 'pkg-captain-60',
        serviceId: CAPTAIN_60_SERVICE,
        flightDate: '2026-11-13',
        promoKind: 'prepaid',
        identityKeys: [emailDigest],
        secret: SECRET,
        now: NOW,
      } as unknown as IssuePromotionClaimInput)
    ).rejects.toThrow(RangeError);
    await expect(
      issuePromotionClaim({
        packageId: 'pkg-captain-60',
        serviceId: CAPTAIN_60_SERVICE,
        flightDate: '2026-11-13',
        promoKind: 'loyalty',
        discountPercent: 10,
        identityKeys: [emailDigest],
        secret: SECRET,
        now: NOW,
      } as unknown as IssuePromotionClaimInput)
    ).rejects.toThrow(RangeError);
  });
});

describe('unified pricing provider evaluation', () => {
  it('enforces package eligibility for fixed-shekel loyalty claims (blocks pkg-promo-45, allows pkg-pro-60)', async () => {
    const emailDigest = await hmacHex(SECRET, 'email:captain@example.com');
    const promoToken = await issuePromotionClaim({
      packageId: 'pkg-promo-45',
      serviceId: PROMO_45_SERVICE,
      flightDate: '2026-11-10',
      promoKind: 'loyalty',
      discountIls: 100,
      identityKeys: [emailDigest],
      secret: SECRET,
      now: NOW,
    });
    const proToken = await issuePromotionClaim({
      packageId: 'pkg-pro-60',
      serviceId: PRO_60_SERVICE,
      flightDate: '2026-11-10',
      promoKind: 'loyalty',
      discountIls: 150,
      identityKeys: [emailDigest],
      secret: SECRET,
      now: NOW,
    });

    await expect(
      calculateWixBookingPrice(
        {
          bookedEntity: {
            slot: {
              serviceId: PROMO_45_SERVICE,
              startDate: '2026-11-10T08:00:00.000Z',
              timezone: 'Asia/Jerusalem',
            },
          },
          additionalFields: [{ id: CONFIG.claimFieldId, value: promoToken }],
          contactDetails: { email: 'captain@example.com' },
        },
        { config: CONFIG, now: NOW }
      )
    ).resolves.toMatchObject({ ok: true, calculatedPrice: 490, discountApplied: false, discountPercent: 0 });

    await expect(
      calculateWixBookingPrice(
        {
          bookedEntity: {
            slot: {
              serviceId: PRO_60_SERVICE,
              startDate: '2026-11-10T08:15:00.000Z',
              timezone: 'Asia/Jerusalem',
            },
          },
          additionalFields: [{ id: CONFIG.claimFieldId, value: proToken }],
          contactDetails: { email: 'captain@example.com' },
        },
        { config: CONFIG, now: NOW }
      )
    ).resolves.toMatchObject({ ok: true, calculatedPrice: 800, discountApplied: true, discountIls: 150, discountPercent: 0 });
  });

  it('always enforces identityKeys against contactDetails and falls back to standard price on mismatch', async () => {
    const emailDigest = await hmacHex(SECRET, 'email:captain@example.com');
    const token = await issuePromotionClaim({
      packageId: 'pkg-captain-60',
      serviceId: CAPTAIN_60_SERVICE,
      flightDate: '2026-11-13',
      promoKind: 'loyalty',
      discountIls: 150,
      identityKeys: [emailDigest],
      secret: SECRET,
      now: NOW,
    });

    const baseSlot = {
      serviceId: CAPTAIN_60_SERVICE,
      startDate: '2026-11-13T08:15:00.000Z',
      timezone: 'Asia/Jerusalem',
    };

    // Matching email applies fixed ₪150 (690 -> 540)
    const matchingBooking = {
      bookedEntity: { slot: baseSlot },
      additionalFields: [{ id: CONFIG.claimFieldId, value: token }],
      contactDetails: { email: '  CAPTAIN@Example.com ' },
    };
    await expect(calculateWixBookingPrice(matchingBooking, { config: CONFIG, now: NOW })).resolves.toMatchObject({
      ok: true,
      calculatedPrice: 540,
      discountApplied: true,
      discountIls: 150,
      discountPercent: 0,
    });
    await expect(calculateWixBirthdayBookingPrice(matchingBooking, { config: CONFIG, now: NOW })).resolves.toEqual({
      ok: true,
      calculatedPrice: 540,
      birthdayApplied: false,
    });

    // Mismatching email falls back to standard 690
    await expect(
      calculateWixBookingPrice(
        {
          bookedEntity: { slot: baseSlot },
          additionalFields: [{ id: CONFIG.claimFieldId, value: token }],
          contactDetails: { email: 'other@example.com' },
        },
        { config: CONFIG, now: NOW }
      )
    ).resolves.toMatchObject({ ok: true, calculatedPrice: 690, discountApplied: false, discountPercent: 0 });

    // Custom verifyIdentity seam overrides default matching
    const verifyIdentity = vi.fn().mockReturnValue(false);
    await expect(
      calculateWixBookingPrice(
        {
          bookedEntity: { slot: baseSlot },
          additionalFields: [{ id: CONFIG.claimFieldId, value: token }],
          contactDetails: { email: 'captain@example.com' },
        },
        { config: CONFIG, now: NOW, verifyIdentity }
      )
    ).resolves.toMatchObject({ ok: true, calculatedPrice: 690, discountApplied: false });
    expect(verifyIdentity).toHaveBeenCalledWith({ email: 'captain@example.com' }, [emailDigest]);
  });
});

describe('POST /api/wix/loyalty/claim rollback 409 resilience (Audit #8)', () => {
  it('retries compensating rollback once without stale revision when a concurrent 409 occurs', async () => {
    vi.useRealTimers();
    vi.resetModules();

    const adjustCalls: Array<Record<string, unknown>> = [];
    vi.doMock('@/lib/security/same-origin', () => ({ rejectCrossOrigin: () => null }));
    vi.doMock('@/lib/wix/checkout-start-throttle', () => ({
      throttleWixCheckoutStart: vi.fn().mockResolvedValue({ allowed: true }),
    }));
    vi.doMock('@/lib/auth/request-auth', async (importOriginal) => {
      const actual = await importOriginal<typeof import('@/lib/auth/request-auth')>();
      const requireAuthenticatedUser = vi.fn().mockResolvedValue({
        id: 'mem-rb-409',
        email: 'captain@example.com',
        emailVerified: true,
        contactId: 'contact-rb-409',
        provider: 'wix' as const,
      });
      return {
        ...actual,
        requireAuthenticatedUser,
        requireVerifiedMember: (
          request: Request,
          messages: Parameters<typeof actual.requireVerifiedMember>[1]
        ) => actual.requireVerifiedMember(request, messages, requireAuthenticatedUser),
      };
    });
    vi.doMock('@/lib/wix/loyalty-config', () => ({ isWixLoyaltyFlagEnabled: () => true }));
    vi.doMock('@/lib/wix/birthday-pricing-server', () => ({
      getWixBirthdayPricingProviderConfig: () => CONFIG,
      issueWixLoyaltyPricingClaimToken: vi.fn().mockRejectedValue(new Error('mint failed')),
    }));

    class MockUpstreamError extends Error {
      constructor(message: string, readonly status?: number) {
        super(message);
      }
    }
    const adjustMock = vi.fn(async (input: Record<string, unknown>) => {
      adjustCalls.push(input);
      if (adjustCalls.length === 1) return { newBalanceIls: 1500, revision: '5' }; // initial hold succeeds
      if (adjustCalls.length === 2) throw new MockUpstreamError('stale revision conflict', 409); // first rollback hits 409
      return { newBalanceIls: 3000, revision: '7' }; // retry without revision succeeds
    });
    vi.doMock('@/lib/wix/loyalty', () => ({
      WixLoyaltyUpstreamError: MockUpstreamError,
      formatTaggedLoyaltyDescription: (prefix: string, tags: string) => `${prefix} ${tags}`,
      getWixLoyaltyAccountByContactId: vi.fn().mockResolvedValue({
        accountId: 'acc-rb-409',
        contactId: 'contact-rb-409',
        balanceIls: 3000,
        totalEarnedIls: 3000,
        revision: '4',
        lastActivityAt: null,
        transactions: [],
      }),
      adjustWixLoyaltyPoints: adjustMock,
    }));
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    const { POST } = await import('@/app/api/wix/loyalty/claim/route');
    const res = await POST(
      new Request('https://simdream.co.il/api/wix/loyalty/claim', {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: 'https://simdream.co.il' },
        body: JSON.stringify({
          packageId: 'pkg-captain-60',
          flightDate: '2026-11-15',
          startTime: '11:00',
          email: 'captain@example.com',
          redeemIls: 150,
        }),
      })
    );

    expect(res.status).toBe(503);
    expect(adjustCalls).toHaveLength(3);
    expect(adjustCalls[0]).toMatchObject({ amount: -1500, revision: '4', requireRevision: true });
    expect(adjustCalls[1]).toMatchObject({ amount: 1500, revision: '5' });
    expect(adjustCalls[2]).toMatchObject({ amount: 1500 });
    expect(adjustCalls[2]).not.toHaveProperty('revision');
  });
});
