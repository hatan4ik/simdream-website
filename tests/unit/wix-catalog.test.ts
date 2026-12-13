import { afterEach, describe, expect, it, vi } from 'vitest';
import { FLIGHT_ADDONS, SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import {
  WIX_ADDON_PRODUCT_IDS,
  WIX_SERVICE_IDS,
  WIX_STORES_APP_ID,
  packageIdForWixService,
  unmappedPackageIds,
  wixAddonProductIdFor,
  wixServiceIdFor,
} from '@/lib/wix/catalog';
import {
  listWixServices,
  reconcileCatalog,
  resetWixServicesCacheForTests,
  sharedWixResourceTypeIds,
  type WixService,
} from '@/lib/wix/bookings';
import { isWixAvailabilityAdapterEnabled, isWixConfigured } from '@/lib/wix/config';
import * as wixClient from '@/lib/wix/client';
import { getWixClient, resetWixClientForTests, WixNotConfiguredError } from '@/lib/wix/client';
import { auditPlanBenefitPools, type PlanBenefitItem } from '@/lib/wix/plan-benefit-pools';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** A service shaped like the live Query Services response, built from a catalog package. */
function liveService(packageId: string, overrides: Partial<WixService> = {}): WixService {
  const pkg = SIMULATOR_PACKAGES.find((candidate) => candidate.id === packageId)!;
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

describe('Wix service map', () => {
  it('maps every catalog package to exactly one Wix service id', () => {
    expect(unmappedPackageIds()).toEqual([]);
    const ids = Object.values(WIX_SERVICE_IDS);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(UUID);
  });

  it('resolves ids in both directions and rejects unknown ones', () => {
    const serviceId = wixServiceIdFor('pkg-captain-60');
    expect(serviceId).toMatch(UUID);
    expect(packageIdForWixService(serviceId!)).toBe('pkg-captain-60');
    expect(wixServiceIdFor('pkg-does-not-exist')).toBeNull();
    expect(packageIdForWixService('00000000-0000-0000-0000-000000000000')).toBeNull();
  });

  it('maps every flight add-on to a unique Wix Stores product id', () => {
    expect(WIX_STORES_APP_ID).toMatch(UUID);
    const ids = Object.values(WIX_ADDON_PRODUCT_IDS);
    expect(ids).toHaveLength(FLIGHT_ADDONS.length);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(UUID);
    for (const addon of FLIGHT_ADDONS) {
      expect(wixAddonProductIdFor(addon.id)).toMatch(UUID);
    }
    expect(wixAddonProductIdFor('addon-does-not-exist')).toBeNull();
  });
});

describe('reconcileCatalog', () => {
  it('reports nothing when the live services match the catalog', () => {
    const services = Object.keys(WIX_SERVICE_IDS).map((packageId) => liveService(packageId));
    expect(reconcileCatalog(services)).toEqual([]);
  });

  it('accepts a varied price whose minimum equals the catalog price', () => {
    const services = Object.keys(WIX_SERVICE_IDS).map((packageId) =>
      packageId === 'pkg-ultimate-90'
        ? liveService(packageId, {
            payment: { rateType: 'VARIED', varied: { minPrice: { value: '850' }, maxPrice: { value: '950' } } },
          })
        : liveService(packageId)
    );
    expect(reconcileCatalog(services)).toEqual([]);
  });

  it('flags a missing service and a drifted name, duration, price or visibility', () => {
    const services = Object.keys(WIX_SERVICE_IDS)
      .filter((packageId) => packageId !== 'pkg-corporate-crm')
      .map((packageId) =>
        packageId === 'pkg-pro-60'
          ? liveService(packageId, {
              name: 'Airline Interview Prep 60',
              hidden: true,
              schedule: { availabilityConstraints: { sessionDurations: [75] } },
              payment: { rateType: 'FIXED', fixed: { price: { value: '990' } } },
            })
          : liveService(packageId)
      );

    const fields = reconcileCatalog(services).map((m) => `${m.packageId}:${m.field}`);
    expect(fields).toEqual(
      expect.arrayContaining([
        'pkg-pro-60:name',
        'pkg-pro-60:hidden',
        'pkg-pro-60:duration',
        'pkg-pro-60:price',
        'pkg-corporate-crm:missing',
      ])
    );
    expect(fields).toHaveLength(5);
  });

  it('compares decimal Wix prices numerically without false mismatch', () => {
    const services: WixService[] = Object.keys(WIX_SERVICE_IDS).map((packageId) => {
      const pkg = SIMULATOR_PACKAGES.find((candidate) => candidate.id === packageId)!;
      return liveService(packageId, {
        payment: { rateType: 'FIXED', fixed: { price: { value: `${pkg.priceIls}.00`, currency: 'ILS' } } },
      });
    });
    expect(reconcileCatalog(services).filter((m) => m.field === 'price')).toEqual([]);
  });

  it('does not cache empty transient listWixServices responses', async () => {
    resetWixServicesCacheForTests();
    const postSpy = vi
      .spyOn(wixClient, 'wixPost')
      .mockResolvedValueOnce({ services: [] })
      .mockResolvedValueOnce({ services: [{ id: 'svc-1', name: 'Captain 60', type: 'APPOINTMENT' }] });

    expect(await listWixServices()).toEqual([]);
    const second = await listWixServices();
    expect(second).toHaveLength(1);
    expect(await listWixServices()).toHaveLength(1);
    expect(postSpy).toHaveBeenCalledTimes(2);
    resetWixServicesCacheForTests();
    vi.restoreAllMocks();
  });
});

describe('Wix physical-capacity mapping', () => {
  it('requires every mapped duration to share the Boeing simulator resource type', () => {
    const services = Object.keys(WIX_SERVICE_IDS).map((packageId) => liveService(packageId));
    expect(sharedWixResourceTypeIds(services, Object.values(WIX_SERVICE_IDS))).toEqual(['boeing-737-resource-type']);
  });

  it('rejects a service without the shared physical simulator resource', () => {
    const services = Object.keys(WIX_SERVICE_IDS).map((packageId) =>
      packageId === 'pkg-promo-45' ? liveService(packageId, { serviceResources: [] }) : liveService(packageId)
    );
    expect(sharedWixResourceTypeIds(services, Object.values(WIX_SERVICE_IDS))).toEqual([]);
  });
});

describe('Wix client configuration', () => {
  const original = process.env.NEXT_PUBLIC_WIX_CLIENT_ID;
  const originalAvailabilityAdapter = process.env.WIX_AVAILABILITY_ADAPTER_ENABLED;
  afterEach(() => {
    if (original === undefined) delete process.env.NEXT_PUBLIC_WIX_CLIENT_ID;
    else process.env.NEXT_PUBLIC_WIX_CLIENT_ID = original;
    if (originalAvailabilityAdapter === undefined) delete process.env.WIX_AVAILABILITY_ADAPTER_ENABLED;
    else process.env.WIX_AVAILABILITY_ADAPTER_ENABLED = originalAvailabilityAdapter;
    resetWixClientForTests();
  });

  it('is off, and the client refuses to build, without a client id', () => {
    delete process.env.NEXT_PUBLIC_WIX_CLIENT_ID;
    expect(isWixConfigured()).toBe(false);
    expect(() => getWixClient()).toThrow(WixNotConfiguredError);
  });

  it('builds one reusable client once a client id is set', () => {
    process.env.NEXT_PUBLIC_WIX_CLIENT_ID = 'a7828197-5f0a-4580-9535-55fa889b5f9a';
    resetWixClientForTests();
    expect(isWixConfigured()).toBe(true);
    const client = getWixClient();
    expect(typeof client.fetchWithAuth).toBe('function');
    expect(getWixClient()).toBe(client);
  });

  it('requires an explicit opt-in before using Wix as an availability source', () => {
    process.env.NEXT_PUBLIC_WIX_CLIENT_ID = 'a7828197-5f0a-4580-9535-55fa889b5f9a';
    delete process.env.WIX_AVAILABILITY_ADAPTER_ENABLED;
    expect(isWixAvailabilityAdapterEnabled()).toBe(false);

    process.env.WIX_AVAILABILITY_ADAPTER_ENABLED = 'true';
    expect(isWixAvailabilityAdapterEnabled()).toBe(true);

    delete process.env.NEXT_PUBLIC_WIX_CLIENT_ID;
    expect(isWixAvailabilityAdapterEnabled()).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Pricing Plan benefit pools audit
// ---------------------------------------------------------------------------

describe('auditPlanBenefitPools', () => {
  it('reports clean report when each plan has at most one unique poolDefinitionId', () => {
    const items: PlanBenefitItem[] = [
      {
        planId: 'plan-foundations-5x60',
        planName: 'Flight Foundations 5x60',
        poolDefinitionId: 'pool-guid-1',
      },
      {
        planId: 'plan-advanced-5x90',
        planName: 'Advanced Captain 5x90',
        poolDefinitionId: 'pool-guid-2',
      },
      {
        planId: 'plan-airline-10x90',
        planName: 'Airline Readiness 10x90',
        poolDefinitionId: null,
      },
    ];

    const report = auditPlanBenefitPools(items);

    expect(report.isClean).toBe(true);
    expect(report.totalPlansAudited).toBe(3);
    expect(report.violations).toHaveLength(0);
    expect(report.summaries).toEqual([
      {
        planId: 'plan-foundations-5x60',
        planName: 'Flight Foundations 5x60',
        poolDefinitionIds: ['pool-guid-1'],
      },
      {
        planId: 'plan-advanced-5x90',
        planName: 'Advanced Captain 5x90',
        poolDefinitionIds: ['pool-guid-2'],
      },
      {
        planId: 'plan-airline-10x90',
        planName: 'Airline Readiness 10x90',
        poolDefinitionIds: [],
      },
    ]);
  });

  it('flags duplicate benefit pool violations when a plan is linked to multiple pools', () => {
    const items: PlanBenefitItem[] = [
      {
        planId: 'plan-foundations-5x60',
        planName: 'Flight Foundations 5x60',
        poolDefinitionId: 'pool-guid-1',
      },
      {
        planId: 'plan-foundations-5x60',
        planName: 'Flight Foundations 5x60',
        poolDefinitionId: 'pool-guid-1-duplicate',
      },
      {
        planId: 'plan-advanced-5x90',
        planName: 'Advanced Captain 5x90',
        poolDefinitionId: 'pool-guid-2',
      },
    ];

    const report = auditPlanBenefitPools(items);

    expect(report.isClean).toBe(false);
    expect(report.totalPlansAudited).toBe(2);
    expect(report.violations).toHaveLength(1);
    expect(report.violations[0]).toEqual({
      planId: 'plan-foundations-5x60',
      planName: 'Flight Foundations 5x60',
      duplicateCount: 2,
      poolDefinitionIds: ['pool-guid-1', 'pool-guid-1-duplicate'],
    });
  });

  it('deduplicates identical poolDefinitionId records without false positives', () => {
    const items: PlanBenefitItem[] = [
      {
        planId: 'plan-atpl-10x60',
        planName: 'ATPL 10x60',
        poolDefinitionId: 'pool-shared-abc',
      },
      {
        planId: 'plan-atpl-10x60',
        planName: 'ATPL 10x60',
        poolDefinitionId: 'pool-shared-abc',
      },
    ];

    const report = auditPlanBenefitPools(items);

    expect(report.isClean).toBe(true);
    expect(report.violations).toHaveLength(0);
    expect(report.summaries[0].poolDefinitionIds).toEqual(['pool-shared-abc']);
  });

  it('ignores empty items or whitespace-only poolDefinitionIds', () => {
    const items: PlanBenefitItem[] = [
      {
        planId: '   ',
        planName: 'Ignored',
        poolDefinitionId: 'pool-ignored',
      },
      {
        planId: 'plan-pro-3x90',
        planName: 'PRO 3x90',
        poolDefinitionId: '   ',
      },
    ];

    const report = auditPlanBenefitPools(items);

    expect(report.isClean).toBe(true);
    expect(report.totalPlansAudited).toBe(1);
    expect(report.summaries[0].poolDefinitionIds).toEqual([]);
  });
});
