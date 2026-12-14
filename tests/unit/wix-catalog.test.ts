import { afterEach, describe, expect, it, vi } from 'vitest';
import { FLIGHT_ADDONS, SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import {
  listWixServices,
  reconcileCatalog,
  resetWixServicesCacheForTests,
  sharedWixResourceTypeIds,
  type WixService,
} from '@/lib/wix/bookings';
import {
  packageIdForWixService,
  unmappedPackageIds,
  WIX_ADDON_PRODUCT_IDS,
  WIX_SERVICE_IDS,
  WIX_STORES_APP_ID,
  wixAddonProductIdFor,
  wixServiceIdFor,
} from '@/lib/wix/catalog';
import * as wixClient from '@/lib/wix/client';
import { getWixClient, resetWixClientForTests, WixNotConfiguredError } from '@/lib/wix/client';
import { isWixAvailabilityAdapterEnabled, isWixConfigured } from '@/lib/wix/config';
import { auditPlanBenefitPools, type PlanBenefitItem } from '@/lib/wix/plan-benefit-pools';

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

describe('Wix service & add-on map', () => {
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
