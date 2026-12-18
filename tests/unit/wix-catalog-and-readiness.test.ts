import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FLIGHT_ADDONS, SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { SUBSCRIPTION_PASSES } from '@/lib/data/subscription-passes';
import {
  listWixServices,
  reconcileCatalog,
  resetWixServicesCacheForTests,
  sharedWixResourceTypeIds,
  type WixService,
} from '@/lib/wix/bookings';
import {
  packageIdForWixService,
  subscriptionPassIdForWixPlan,
  unmappedPackageIds,
  unmappedSubscriptionPassIds,
  WIX_ADDON_PRODUCT_IDS,
  WIX_PLAN_IDS,
  WIX_SERVICE_IDS,
  WIX_STORES_APP_ID,
  wixAddonProductIdFor,
  wixPlanIdFor,
  wixServiceIdFor,
} from '@/lib/wix/catalog';
import * as wixClient from '@/lib/wix/client';
import { getWixClient, resetWixClientForTests, WixNotConfiguredError } from '@/lib/wix/client';
import { isWixAvailabilityAdapterEnabled, isWixConfigured } from '@/lib/wix/config';
import { WIX_REDIRECT_SESSION_URL } from '@/lib/wix/member-rest';
import { auditPlanBenefitPools, type PlanBenefitItem } from '@/lib/wix/plan-benefit-pools';
import {
  createPlanCheckoutUrl,
  listWixPlans,
  matchLiveWixPlan,
  resetWixPlansCacheForTests,
  resolveWixPlanId,
  wixPlanSchema,
  type WixPlan,
} from '@/lib/wix/plans';
import { assessWixReadiness } from '@/lib/wix/readiness';
import { isWixSubscriptionBookingPackageId, wixSubscriptionBookingPackageForPlan } from '@/lib/wix/subscription-redemption';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

function liveService(packageId: string, overrides: Partial<WixService> = {}): WixService {
  const pkg = SIMULATOR_PACKAGES.find((c) => c.id === packageId)!;
  return {
    id: WIX_SERVICE_IDS[packageId],
    name: pkg.title,
    type: 'APPOINTMENT',
    hidden: false,
    schedule: { availabilityConstraints: { sessionDurations: [pkg.durationMinutes] } },
    payment: { rateType: 'FIXED', fixed: { price: { value: String(pkg.priceIls), currency: 'ILS' } } },
    serviceResources: [{ resourceType: { id: 'boeing-737-resource-type' } }],
    ...overrides,
  };
}

describe('Wix service, add-on & Pricing Plans catalog mapping', () => {
  afterEach(() => { vi.unstubAllEnvs(); });

  it('maps every catalog package and flight add-on bijectively to unique UUIDs and rejects unknown IDs', () => {
    expect(unmappedPackageIds()).toEqual([]);
    const svcIds = Object.values(WIX_SERVICE_IDS);
    expect(new Set(svcIds).size).toBe(svcIds.length);
    for (const id of svcIds) expect(id).toMatch(UUID);

    const captainId = wixServiceIdFor('pkg-captain-60');
    expect(captainId).toMatch(UUID);
    expect(packageIdForWixService(captainId!)).toBe('pkg-captain-60');
    expect(wixServiceIdFor('pkg-does-not-exist')).toBeNull();
    expect(packageIdForWixService('00000000-0000-0000-0000-000000000000')).toBeNull();

    expect(WIX_STORES_APP_ID).toMatch(UUID);
    const addonIds = Object.values(WIX_ADDON_PRODUCT_IDS);
    expect(addonIds).toHaveLength(FLIGHT_ADDONS.length);
    expect(new Set(addonIds).size).toBe(addonIds.length);
    for (const id of addonIds) expect(id).toMatch(UUID);
    for (const addon of FLIGHT_ADDONS) expect(wixAddonProductIdFor(addon.id)).toMatch(UUID);
    expect(wixAddonProductIdFor('addon-does-not-exist')).toBeNull();
  });

  it('covers all 6 flight tracks and resolves static plan IDs lazily from runtime env', () => {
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

describe('reconcileCatalog & physical capacity', () => {
  const allLive = (mutate?: (pkgId: string) => Partial<WixService> | undefined) =>
    Object.keys(WIX_SERVICE_IDS).map((id) => liveService(id, mutate?.(id)));

  it('passes on exact, varied-min, and decimal prices; flags missing and drifted fields; verifies shared resource type', () => {
    expect(reconcileCatalog(allLive())).toEqual([]);
    expect(reconcileCatalog(allLive((id) => id === 'pkg-ultimate-90' ? { payment: { rateType: 'VARIED', varied: { minPrice: { value: '850' }, maxPrice: { value: '950' } } } } : undefined))).toEqual([]);
    expect(
      reconcileCatalog(allLive((id) => ({ payment: { rateType: 'FIXED', fixed: { price: { value: `${SIMULATOR_PACKAGES.find((p) => p.id === id)!.priceIls}.00`, currency: 'ILS' } } } })))
        .filter((m) => m.field === 'price')
    ).toEqual([]);

    const drifted = Object.keys(WIX_SERVICE_IDS)
      .filter((id) => id !== 'pkg-corporate-crm')
      .map((id) =>
        id === 'pkg-pro-60'
          ? liveService(id, { name: 'Airline Interview Prep 60', hidden: true, schedule: { availabilityConstraints: { sessionDurations: [75] } }, payment: { rateType: 'FIXED', fixed: { price: { value: '990' } } } })
          : liveService(id)
      );
    const fields = reconcileCatalog(drifted).map((m) => `${m.packageId}:${m.field}`);
    expect(fields).toEqual(expect.arrayContaining(['pkg-pro-60:name', 'pkg-pro-60:hidden', 'pkg-pro-60:duration', 'pkg-pro-60:price', 'pkg-corporate-crm:missing']));
    expect(fields).toHaveLength(5);

    expect(sharedWixResourceTypeIds(allLive(), Object.values(WIX_SERVICE_IDS))).toEqual(['boeing-737-resource-type']);
    expect(sharedWixResourceTypeIds(allLive((id) => (id === 'pkg-promo-45' ? { serviceResources: [] } : undefined)), Object.values(WIX_SERVICE_IDS))).toEqual([]);
  });

  it('does not cache empty transient listWixServices responses', async () => {
    resetWixServicesCacheForTests();
    const postSpy = vi
      .spyOn(wixClient, 'wixPost')
      .mockResolvedValueOnce({ services: [] })
      .mockResolvedValueOnce({ services: [{ id: 'svc-1', name: 'Captain 60', type: 'APPOINTMENT' }] });

    expect(await listWixServices()).toEqual([]);
    expect(await listWixServices()).toHaveLength(1);
    expect(await listWixServices()).toHaveLength(1);
    expect(postSpy).toHaveBeenCalledTimes(2);
    resetWixServicesCacheForTests();
    vi.restoreAllMocks();
  });
});

describe('Wix client configuration', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    resetWixClientForTests();
  });

  it('requires client id to build reusable client and explicit opt-in for availability adapter', () => {
    vi.stubEnv('NEXT_PUBLIC_WIX_CLIENT_ID', '');
    expect(isWixConfigured()).toBe(false);
    expect(() => getWixClient()).toThrow(WixNotConfiguredError);

    vi.stubEnv('NEXT_PUBLIC_WIX_CLIENT_ID', 'a7828197-5f0a-4580-9535-55fa889b5f9a');
    vi.stubEnv('WIX_AVAILABILITY_ADAPTER_ENABLED', '');
    resetWixClientForTests();
    expect(isWixConfigured()).toBe(true);
    const client = getWixClient();
    expect(typeof client.fetchWithAuth).toBe('function');
    expect(getWixClient()).toBe(client);
    expect(isWixAvailabilityAdapterEnabled()).toBe(false);

    vi.stubEnv('WIX_AVAILABILITY_ADAPTER_ENABLED', 'true');
    expect(isWixAvailabilityAdapterEnabled()).toBe(true);
    vi.stubEnv('NEXT_PUBLIC_WIX_CLIENT_ID', '');
    expect(isWixAvailabilityAdapterEnabled()).toBe(false);
  });
});

describe('auditPlanBenefitPools', () => {
  it.each<{ label: string; items: PlanBenefitItem[]; expected: Record<string, unknown> }>([
    {
      label: 'clean when each plan has at most one poolDefinitionId',
      items: [
        { planId: 'plan-foundations-5x60', planName: 'Flight Foundations 5x60', poolDefinitionId: 'pool-guid-1' },
        { planId: 'plan-advanced-5x90', planName: 'Advanced Captain 5x90', poolDefinitionId: 'pool-guid-2' },
        { planId: 'plan-airline-10x90', planName: 'Airline Readiness 10x90', poolDefinitionId: null },
      ],
      expected: {
        isClean: true,
        totalPlansAudited: 3,
        violations: [],
        summaries: [
          { planId: 'plan-foundations-5x60', planName: 'Flight Foundations 5x60', poolDefinitionIds: ['pool-guid-1'] },
          { planId: 'plan-advanced-5x90', planName: 'Advanced Captain 5x90', poolDefinitionIds: ['pool-guid-2'] },
          { planId: 'plan-airline-10x90', planName: 'Airline Readiness 10x90', poolDefinitionIds: [] },
        ],
      },
    },
    {
      label: 'flags duplicate poolDefinitionId violations',
      items: [
        { planId: 'plan-foundations-5x60', planName: 'Flight Foundations 5x60', poolDefinitionId: 'pool-guid-1' },
        { planId: 'plan-foundations-5x60', planName: 'Flight Foundations 5x60', poolDefinitionId: 'pool-guid-1-duplicate' },
        { planId: 'plan-advanced-5x90', planName: 'Advanced Captain 5x90', poolDefinitionId: 'pool-guid-2' },
      ],
      expected: {
        isClean: false,
        totalPlansAudited: 2,
        violations: [{ planId: 'plan-foundations-5x60', planName: 'Flight Foundations 5x60', duplicateCount: 2, poolDefinitionIds: ['pool-guid-1', 'pool-guid-1-duplicate'] }],
      },
    },
    {
      label: 'deduplicates identical poolDefinitionId records',
      items: [
        { planId: 'plan-atpl-10x60', planName: 'ATPL 10x60', poolDefinitionId: 'pool-shared-abc' },
        { planId: 'plan-atpl-10x60', planName: 'ATPL 10x60', poolDefinitionId: 'pool-shared-abc' },
      ],
      expected: { isClean: true, violations: [], summaries: [{ planId: 'plan-atpl-10x60', planName: 'ATPL 10x60', poolDefinitionIds: ['pool-shared-abc'] }] },
    },
    {
      label: 'ignores blank planIds and whitespace-only poolDefinitionIds',
      items: [
        { planId: '   ', planName: 'Ignored', poolDefinitionId: 'pool-ignored' },
        { planId: 'plan-pro-3x90', planName: 'PRO 3x90', poolDefinitionId: '   ' },
      ],
      expected: { isClean: true, totalPlansAudited: 1, summaries: [{ planId: 'plan-pro-3x90', planName: 'PRO 3x90', poolDefinitionIds: [] }] },
    },
  ])('$label', ({ items, expected }) => {
    expect(auditPlanBenefitPools(items)).toMatchObject(expected);
  });
});

describe('Wix Pricing Plans schema, resolution & redemption mapping', () => {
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

    const postSpy = vi.spyOn(wixClient, 'wixPost');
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
    const mockClient = { fetchWithAuth: vi.fn() } as unknown as ReturnType<typeof wixClient.createWixClient>;
    vi.spyOn(wixClient, 'createWixClient').mockReturnValue(mockClient);
    const wixPostSpy = vi.spyOn(wixClient, 'wixPost')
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
      { client: mockClient, timeoutMs: 15_000 }
    );

    await expect(createPlanCheckoutUrl({ planId: 'plan-1', baseUrl: 'https://simdream.co.il' })).rejects.toThrow('secure checkout URL');

    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('ALLOW_IN_MEMORY_STORE', 'false');
    vi.stubEnv('NEXT_DIST_DIR', '.next');
    vi.stubEnv('NEXT_PUBLIC_WIX_CLIENT_ID', '');
    wixPostSpy.mockReset()
      .mockResolvedValueOnce({ plans: [{ id: 'p1', name: '5x60' }] })
      .mockResolvedValueOnce({ plans: [{ id: 'p2', name: '3x60' }] })
      .mockRejectedValueOnce(new Error('timeout'));

    expect((await listWixPlans())[0]?.id).toBe('p1');
    expect((await listWixPlans())[0]?.id).toBe('p1');
    expect(wixPostSpy).toHaveBeenCalledTimes(1);
    vi.stubEnv('NEXT_PUBLIC_WIX_CLIENT_ID', 'other-client-id');
    expect((await listWixPlans())[0]?.id).toBe('p2');
    expect(wixPostSpy).toHaveBeenCalledTimes(2);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.stubEnv('NEXT_PUBLIC_WIX_CLIENT_ID', 'failing-client-id');
    expect(await listWixPlans()).toEqual([]);
  });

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

describe('Wix Headless cutover readiness', () => {
  const PASS_IDS = [
    'flight-foundations-5x60', 'advanced-captain-5x90', 'atpl-concepts-10x60',
    'airline-readiness-10x90', 'pro-interview-3x90', 'pro-interview-5x60',
  ] as const;
  const baseReadiness = {
    wixConfigured: true,
    unmappedPackageIds: [] as string[],
    catalogMismatches: [] as Parameters<typeof assessWixReadiness>[0]['catalogMismatches'],
    sharedCapacityResourceTypeIds: ['boeing-737-resource-type'],
    expectedSubscriptionPassIds: PASS_IDS,
    resolvedSubscriptionPassIds: PASS_IDS,
  };

  it.each<{
    name: string;
    overrides: Partial<Parameters<typeof assessWixReadiness>[0]>;
    blockerCodes: string[];
    flags: Record<string, unknown>;
  }>([
    {
      name: 'aligned catalog permits shadow reads, Bookings pilot, and subscription checkout',
      overrides: {},
      blockerCodes: [],
      flags: { catalogAligned: true, capacityPoolAligned: true, canRunShadowReads: true, canPilotWixBookings: true, canRouteSubscriptionCheckout: true },
    },
    {
      name: 'missing public configuration blocks all paths',
      overrides: { wixConfigured: false },
      blockerCodes: ['wix-not-configured'],
      flags: { canRunShadowReads: false, canPilotWixBookings: false, canRouteSubscriptionCheckout: false },
    },
    {
      name: 'separates catalog parity from Pricing Plans readiness',
      overrides: {
        unmappedPackageIds: ['pkg-discovery-30'],
        catalogMismatches: [{ packageId: 'pkg-discovery-30', serviceId: 'service-id', field: 'duration', expected: '30', actual: '20' }],
        resolvedSubscriptionPassIds: ['flight-foundations-5x60'],
      },
      blockerCodes: ['unmapped-packages', 'catalog-drift', 'unresolved-subscription-plans'],
      flags: {
        catalogAligned: false, canRunShadowReads: false, canPilotWixBookings: false, canRouteSubscriptionCheckout: false,
        unresolvedSubscriptionPassIds: ['advanced-captain-5x90', 'atpl-concepts-10x60', 'airline-readiness-10x90', 'pro-interview-3x90', 'pro-interview-5x60'],
      },
    },
    {
      name: 'missing shared capacity pool blocks Bookings pilot only',
      overrides: { sharedCapacityResourceTypeIds: [] },
      blockerCodes: ['no-shared-capacity-resource'],
      flags: { capacityPoolAligned: false, canRunShadowReads: false, canPilotWixBookings: false, canRouteSubscriptionCheckout: true, canRouteGiftCardCheckout: true },
    },
    {
      name: 'gift card preset drift blocks gift card checkout only',
      overrides: {
        giftCardMismatches: [{ designId: 'skyline', amountIls: 50, field: 'variant_missing', expected: '1110f759-2c10-48d0-8642-6440a873479a', actual: 'missing' }],
      },
      blockerCodes: ['gift-card-drift'],
      flags: { giftCardsAligned: false, canRouteGiftCardCheckout: false, canPilotWixBookings: true },
    },
  ])('$name', ({ overrides, blockerCodes, flags }) => {
    const report = assessWixReadiness({ ...baseReadiness, ...overrides });
    expect(report.blockers.map((b) => b.code)).toEqual(blockerCodes);
    expect(report).toMatchObject(flags);
  });
});
