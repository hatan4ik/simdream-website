import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SUBSCRIPTION_PASSES } from '@/lib/data/subscription-passes';
import { subscriptionPassIdForWixPlan, unmappedSubscriptionPassIds, WIX_PLAN_IDS, wixPlanIdFor } from '@/lib/wix/catalog';
import * as clientModule from '@/lib/wix/client';
import { WIX_REDIRECT_SESSION_URL } from '@/lib/wix/member-rest';
import {
  createPlanCheckoutUrl,
  listWixPlans,
  matchLiveWixPlan,
  resetWixPlansCacheForTests,
  resolveWixPlanId,
  wixPlanSchema,
  type WixPlan,
} from '@/lib/wix/plans';
import { isWixSubscriptionBookingPackageId, wixSubscriptionBookingPackageForPlan } from '@/lib/wix/subscription-redemption';

describe('Wix Pricing Plans catalog mapping', () => {
  afterEach(() => { vi.unstubAllEnvs(); });

  it('covers all 6 flight tracks and resolves static IDs lazily from runtime env', () => {
    const keys = Object.keys(WIX_PLAN_IDS);
    expect(keys).toHaveLength(6);
    for (const pass of SUBSCRIPTION_PASSES) expect(keys).toContain(pass.id);

    expect(wixPlanIdFor('flight-foundations-5x60')).toBeNull();
    expect(subscriptionPassIdForWixPlan('non-existent-guid')).toBeNull();
    expect(unmappedSubscriptionPassIds()).toHaveLength(6);

    vi.stubEnv('WIX_PLAN_ID_FOUNDATIONS_5X60', 'runtime-plan-id-5x60');
    expect(wixPlanIdFor('flight-foundations-5x60')).toBe('runtime-plan-id-5x60');
  });
});

describe('Wix Pricing Plans schema & resolution', () => {
  beforeEach(() => {
    resetWixPlansCacheForTests();
    vi.stubEnv('NEXT_PUBLIC_WIX_CLIENT_ID', 'test-client-id');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('parses valid Wix plan structures and matches by price, session key, decimal amount, lane isolation, and Unicode ×', async () => {
    const parsed = wixPlanSchema.safeParse({
      _id: '12345678-1234-1234-1234-123456789012', name: 'Flight Foundations (5x60)', status: 'ACTIVE', visibility: 'PUBLIC', buyable: true,
      pricingVariants: [{ id: 'v-1', name: 'Single', pricingStrategies: [{ flatRate: { amount: '2750' } }] }],
    });
    expect(parsed.success).toBe(true);
    expect(parsed.data?.name).toBe('Flight Foundations (5x60)');

    const postSpy = vi.spyOn(clientModule, 'wixPost');
    postSpy.mockResolvedValueOnce({ plans: [{ _id: 'plan-foundations-uuid', name: 'Custom 5 Sessions Pass', pricingVariants: [{ pricingStrategies: [{ flatRate: { amount: '2750' } }] }] }] });
    expect(await resolveWixPlanId('flight-foundations-5x60')).toBe('plan-foundations-uuid');

    resetWixPlansCacheForTests();
    postSpy.mockResolvedValueOnce({ plans: [{ _id: 'plan-airline-10x90-uuid', name: 'Sim Dream Airline Readiness 10x90' }] });
    expect(await resolveWixPlanId('airline-readiness-10x90')).toBe('plan-airline-10x90-uuid');

    resetWixPlansCacheForTests();
    vi.stubEnv('WIX_PLAN_ID_PRO_5X60', '');
    vi.stubEnv('WIX_PLAN_ID_FOUNDATIONS_5X60', '');
    postSpy.mockResolvedValueOnce({
      plans: [
        { _id: 'archived-pro-5x60', name: 'Airline Interview Prep PRO 5x60', status: 'ARCHIVED', buyable: true, pricingVariants: [{ pricingStrategies: [{ flatRate: { amount: '4165.00' } }] }] },
        { _id: 'consumer-5x60-id', name: 'Flight Foundations 5x60', status: 'ACTIVE', buyable: true, pricingVariants: [{ pricingStrategies: [{ flatRate: { amount: '2750.00' } }] }] },
        { _id: 'pro-5x60-id', name: 'Airline Interview Prep PRO 5x60', status: 'ACTIVE', buyable: true, pricingVariants: [{ pricingStrategies: [{ flatRate: { amount: '4165.00' } }] }] },
      ],
    });
    expect(await resolveWixPlanId('flight-foundations-5x60')).toBe('consumer-5x60-id');
    expect(await resolveWixPlanId('pro-interview-5x60')).toBe('pro-5x60-id');

    const plans: WixPlan[] = [
      { id: 'archived-pro', name: 'Airline Interview Prep 5x60 PRO', status: 'ARCHIVED', buyable: false },
      { id: 'consumer-5x60', name: 'Flight Foundations 5x60', status: 'ACTIVE', buyable: true },
      { id: 'pro-5x60', name: 'Airline Interview Prep 5x60 PRO', status: 'ACTIVE', buyable: true },
    ];
    expect(matchLiveWixPlan({ priceIls: 4165, sessions: 5, sessionMinutes: 60, audience: 'pro' }, plans)?.id).toBe('pro-5x60');
    expect(
      matchLiveWixPlan({ priceIls: 9999, sessions: 5, sessionMinutes: 60, audience: 'pro' }, [{ id: 'plan-pro-5x60', name: 'PRO Interview Track 5 × 60 min', status: 'ACTIVE', buyable: true }])?.id
    ).toBe('plan-pro-5x60');
  });

  it('generates HTTPS checkout redirect URLs, rejects non-HTTPS URLs, and keys listWixPlans cache by getWixClientId()', async () => {
    const mockClient = { fetchWithAuth: vi.fn() } as unknown as ReturnType<typeof clientModule.createWixClient>;
    vi.spyOn(clientModule, 'createWixClient').mockReturnValue(mockClient);
    const wixPostSpy = vi.spyOn(clientModule, 'wixPost')
      .mockResolvedValueOnce({ redirectSession: { fullUrl: 'https://checkout.wix.com/hosted-paid-plans-session' } })
      .mockResolvedValueOnce({ redirectSession: { fullUrl: 'javascript:alert(1)' } });

    const url = await createPlanCheckoutUrl({ planId: 'test-plan-id', baseUrl: 'https://simdream.co.il', passId: 'flight-foundations-5x60', language: 'fr' });
    expect(url).toBe('https://checkout.wix.com/hosted-paid-plans-session');
    expect(wixPostSpy).toHaveBeenCalledWith(
      WIX_REDIRECT_SESSION_URL,
      {
        paidPlansCheckout: { planId: 'test-plan-id' },
        callbacks: { postFlowUrl: 'https://simdream.co.il/fr/subscriptions#flight-foundations-5x60', thankYouPageUrl: 'https://simdream.co.il/fr/subscriptions/thank-you' },
        preferences: { additionalQueryParameters: { lang: 'fr' } },
      },
      { client: mockClient }
    );

    await expect(createPlanCheckoutUrl({ planId: 'plan-1', baseUrl: 'https://simdream.co.il', passId: 'flight-foundations-5x60' })).rejects.toThrow('secure checkout URL');

    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('ALLOW_IN_MEMORY_STORE', 'false');
    vi.stubEnv('NEXT_DIST_DIR', '.next');
    vi.stubEnv('NEXT_PUBLIC_WIX_CLIENT_ID', '');
    wixPostSpy.mockReset().mockResolvedValueOnce({ plans: [{ id: 'p1', name: '5x60' }] }).mockResolvedValueOnce({ plans: [{ id: 'p2', name: '3x60' }] });

    expect((await listWixPlans())[0]?.id).toBe('p1');
    expect((await listWixPlans())[0]?.id).toBe('p1');
    expect(wixPostSpy).toHaveBeenCalledTimes(1);
    vi.stubEnv('NEXT_PUBLIC_WIX_CLIENT_ID', 'other-client-id');
    expect((await listWixPlans())[0]?.id).toBe('p2');
    expect(wixPostSpy).toHaveBeenCalledTimes(2);
  });
});

describe('Wix subscription redemption mapping', () => {
  it.each([
    ['4aef54a4-c9bb-4355-9e39-087733a83fd2', undefined, 'pkg-captain-60'],
    ['57c42cf1-dbc6-4924-aa3d-a675aa3b7f05', undefined, 'pkg-captain-60'],
    ['d8580735-1450-4a92-a483-9c22b8453d27', undefined, 'pkg-ultimate-90'],
    ['b8046da1-4ee0-4859-a54d-a0d66ef92b70', undefined, 'pkg-ultimate-90'],
    ['ab72ed1e-afee-4c33-982a-e0a09aa9c98a', undefined, 'pkg-pro-90'],
    ['db5603ee-daa2-40be-8e7f-a80ada04d55b', undefined, 'pkg-pro-60'],
    ['not-a-wix-plan', undefined, null],
    ['unknown-id', 'Airline Interview Prep 3x90 PRO', 'pkg-pro-90'],
    ['unknown-id', 'Airline Interview Prep 5x60 PRO', 'pkg-pro-60'],
    ['unknown-id', 'Flight Foundations 5x60', 'pkg-captain-60'],
    ['unknown-id', 'Advanced Captain 5x90', 'pkg-ultimate-90'],
  ] as const)('maps plan (%s, %s) -> %s', (planId, planName, expected) => {
    expect(wixSubscriptionBookingPackageForPlan(planId, planName)).toBe(expected);
  });

  it('distinguishes redeemable subscription packages', () => {
    expect(isWixSubscriptionBookingPackageId('pkg-captain-60')).toBe(true);
    expect(isWixSubscriptionBookingPackageId('pkg-discovery-30')).toBe(false);
  });
});
