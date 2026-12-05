import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { SUBSCRIPTION_PASSES } from '@/lib/data/subscription-passes';
import {
  WIX_PLAN_IDS,
  wixPlanIdFor,
  subscriptionPassIdForWixPlan,
  unmappedSubscriptionPassIds,
} from '@/lib/wix/catalog';
import {
  listWixPlans,
  matchLiveWixPlan,
  resetWixPlansCacheForTests,
  resolveWixPlanId,
  createPlanCheckoutUrl,
  wixPlanSchema,
  type WixPlan,
} from '@/lib/wix/plans';
import * as clientModule from '@/lib/wix/client';

describe('Wix Pricing Plans catalog mapping', () => {
  it('covers all 6 flight tracks (4 consumer + 2 PRO) in the type-safe dictionary', () => {
    const keys = Object.keys(WIX_PLAN_IDS);
    expect(keys).toHaveLength(6);
    for (const pass of SUBSCRIPTION_PASSES) {
      expect(keys).toContain(pass.id);
    }
  });

  it('resolves static IDs lazily from runtime env or returns null when unset', () => {
    expect(wixPlanIdFor('flight-foundations-5x60')).toBeNull();
    expect(subscriptionPassIdForWixPlan('non-existent-guid')).toBeNull();
    expect(unmappedSubscriptionPassIds()).toHaveLength(6);

    vi.stubEnv('WIX_PLAN_ID_FOUNDATIONS_5X60', 'runtime-plan-id-5x60');
    expect(wixPlanIdFor('flight-foundations-5x60')).toBe('runtime-plan-id-5x60');
    vi.unstubAllEnvs();
  });
});

describe('Wix Pricing Plans schema & resolution', () => {
  const originalClientId = process.env.NEXT_PUBLIC_WIX_CLIENT_ID;

  beforeEach(() => {
    resetWixPlansCacheForTests();
    process.env.NEXT_PUBLIC_WIX_CLIENT_ID = 'test-client-id';
  });

  afterEach(() => {
    if (originalClientId !== undefined) {
      process.env.NEXT_PUBLIC_WIX_CLIENT_ID = originalClientId;
    } else {
      delete process.env.NEXT_PUBLIC_WIX_CLIENT_ID;
    }
    vi.restoreAllMocks();
  });
  it('parses valid Wix plan structures', () => {
    const parsed = wixPlanSchema.safeParse({
      _id: '12345678-1234-1234-1234-123456789012',
      name: 'Flight Foundations (5x60)',
      status: 'ACTIVE',
      visibility: 'PUBLIC',
      buyable: true,
      pricingVariants: [
        {
          id: 'v-1',
          name: 'Single',
          pricingStrategies: [
            {
              flatRate: {
                amount: '2750',
              },
            },
          ],
        },
      ],
    });
    expect(parsed.success).toBe(true);
    expect(parsed.data?.name).toBe('Flight Foundations (5x60)');
  });

  it('dynamically matches a plan by price when static ID is unmapped', async () => {
    vi.spyOn(clientModule, 'wixPost').mockResolvedValueOnce({
      plans: [
        {
          _id: 'plan-foundations-uuid',
          name: 'Custom 5 Sessions Pass',
          pricingVariants: [
            {
              pricingStrategies: [{ flatRate: { amount: '2750' } }],
            },
          ],
        },
      ],
    });

    const resolved = await resolveWixPlanId('flight-foundations-5x60');
    expect(resolved).toBe('plan-foundations-uuid');
  });

  it('dynamically matches a plan by session key pattern if price is omitted', async () => {
    vi.spyOn(clientModule, 'wixPost').mockResolvedValueOnce({
      plans: [
        {
          _id: 'plan-airline-10x90-uuid',
          name: 'Sim Dream Airline Readiness 10x90',
        },
      ],
    });

    const resolved = await resolveWixPlanId('airline-readiness-10x90');
    expect(resolved).toBe('plan-airline-10x90-uuid');
  });

  it('generates a checkout redirect URL via Wix redirects', async () => {
    const mockCreateRedirectSession = vi.fn().mockResolvedValue({
      redirectSession: {
        fullUrl: 'https://checkout.wix.com/hosted-paid-plans-session',
      },
    });

    vi.spyOn(clientModule, 'createWixClient').mockReturnValue({
      redirects: {
        createRedirectSession: mockCreateRedirectSession,
      },
    } as unknown as ReturnType<typeof clientModule.createWixClient>);

    const url = await createPlanCheckoutUrl({
      planId: 'test-plan-id',
      baseUrl: 'https://simdream.co.il',
      passId: 'flight-foundations-5x60',
      language: 'fr',
    });

    expect(url).toBe('https://checkout.wix.com/hosted-paid-plans-session');
    expect(mockCreateRedirectSession).toHaveBeenCalledWith({
      paidPlansCheckout: {
        planId: 'test-plan-id',
      },
      callbacks: {
        postFlowUrl: 'https://simdream.co.il/fr/subscriptions#flight-foundations-5x60',
        thankYouPageUrl: 'https://simdream.co.il/fr/subscriptions/thank-you',
      },
      preferences: {
        additionalQueryParameters: { lang: 'fr' },
      },
    });
  });

  it('rejects non-HTTPS redirect URLs from Wix', async () => {
    vi.spyOn(clientModule, 'createWixClient').mockReturnValue({
      redirects: {
        createRedirectSession: vi.fn().mockResolvedValue({
          redirectSession: { fullUrl: 'javascript:alert(1)' },
        }),
      },
    } as unknown as ReturnType<typeof clientModule.createWixClient>);

    await expect(
      createPlanCheckoutUrl({ planId: 'plan-1', baseUrl: 'https://simdream.co.il', passId: 'flight-foundations-5x60' })
    ).rejects.toThrow('secure checkout URL');
  });

  it('matches decimal Wix amounts, skips archived/non-buyable plans, isolates consumer vs PRO lanes, and normalizes ×', async () => {
    vi.stubEnv('WIX_PLAN_ID_PRO_5X60', '');
    vi.stubEnv('WIX_PLAN_ID_FOUNDATIONS_5X60', '');
    vi.spyOn(clientModule, 'wixPost').mockResolvedValueOnce({
      plans: [
        {
          _id: 'archived-pro-5x60',
          name: 'Airline Interview Prep PRO 5x60',
          status: 'ARCHIVED',
          buyable: true,
          pricingVariants: [{ pricingStrategies: [{ flatRate: { amount: '4165.00' } }] }],
        },
        {
          _id: 'consumer-5x60-id',
          name: 'Flight Foundations 5x60',
          status: 'ACTIVE',
          buyable: true,
          pricingVariants: [{ pricingStrategies: [{ flatRate: { amount: '2750.00' } }] }],
        },
        {
          _id: 'pro-5x60-id',
          name: 'Airline Interview Prep PRO 5x60',
          status: 'ACTIVE',
          buyable: true,
          pricingVariants: [{ pricingStrategies: [{ flatRate: { amount: '4165.00' } }] }],
        },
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

    const unicodeMatched = matchLiveWixPlan(
      { priceIls: 9999, sessions: 5, sessionMinutes: 60, audience: 'pro' },
      [{ id: 'plan-pro-5x60', name: 'PRO Interview Track 5 × 60 min', status: 'ACTIVE', buyable: true }]
    );
    expect(unicodeMatched?.id).toBe('plan-pro-5x60');
    vi.unstubAllEnvs();
  });

  it('keys listWixPlans cache by getWixClientId() rather than raw process.env', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('ALLOW_IN_MEMORY_STORE', 'false');
    vi.stubEnv('NEXT_DIST_DIR', '.next');
    vi.stubEnv('NEXT_PUBLIC_WIX_CLIENT_ID', '');
    const postSpy = vi
      .spyOn(clientModule, 'wixPost')
      .mockResolvedValueOnce({ plans: [{ id: 'p1', name: '5x60' }] })
      .mockResolvedValueOnce({ plans: [{ id: 'p2', name: '3x60' }] });

    const plans = await listWixPlans();
    expect(plans).toHaveLength(1);
    expect(plans[0]?.id).toBe('p1');
    expect((await listWixPlans())[0]?.id).toBe('p1');
    expect(postSpy).toHaveBeenCalledTimes(1);

    vi.stubEnv('NEXT_PUBLIC_WIX_CLIENT_ID', 'other-client-id');
    const plans2 = await listWixPlans();
    expect(plans2[0]?.id).toBe('p2');
    expect(postSpy).toHaveBeenCalledTimes(2);
    vi.unstubAllEnvs();
  });
});
