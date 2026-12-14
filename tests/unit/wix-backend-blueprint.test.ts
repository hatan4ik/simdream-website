import { describe, expect, it } from 'vitest';
import {
  CANONICAL_STAGING_WIX_SITE_ID,
  RETIRED_WIX_SITE_IDS,
  WIX_BACKEND_BLUEPRINT,
  buildWixGiftCardProductPayload,
  buildWixPricingPlanCreatePayload,
  buildWixServiceCreatePayload,
  evaluateWixProvisionSafetyGate,
  planWixBackendProvisioning,
} from '@/scripts/wix-backend-blueprint';
import type { WixService } from '@/lib/wix/bookings';
import { WIX_GIFT_CARD_VARIANT_IDS } from '@/lib/wix/catalog';
import { reconcileGiftCardProduct, type WixGiftCardProduct } from '@/lib/wix/gift-cards';
import type { WixPlan } from '@/lib/wix/plans';

function makeAlignedLiveState(): {
  services: WixService[];
  plans: WixPlan[];
  giftCardProducts: WixGiftCardProduct[];
} {
  const services: WixService[] = WIX_BACKEND_BLUEPRINT.bookingsServices.map((spec) => ({
    id: spec.expectedServiceId || `live-${spec.packageId}`,
    name: spec.title,
    type: 'APPOINTMENT',
    hidden: false,
    schedule: {
      availabilityConstraints: {
        sessionDurations: [spec.durationMinutes],
      },
    },
    payment: {
      rateType: 'FIXED',
      fixed: {
        price: {
          value: String(spec.priceIls),
          currency: 'ILS',
        },
      },
    },
    serviceResources: [
      {
        resourceType: { id: 'shared-boeing-737-resource-type' },
      },
    ],
  }));

  const plans: WixPlan[] = WIX_BACKEND_BLUEPRINT.pricingPlans.map((spec, index) => ({
    _id: spec.expectedPlanId ?? `live-plan-${index + 1}`,
    name: spec.name,
    visibility: 'PUBLIC',
    buyable: true,
    pricingVariants: [
      {
        pricingStrategies: [
          {
            flatRate: {
              amount: String(spec.priceIls),
            },
          },
        ],
      },
    ],
  }));

  const giftCardProducts: WixGiftCardProduct[] = [
    {
      id: WIX_BACKEND_BLUEPRINT.giftCardProduct.productId,
      revision: '7',
      name: WIX_BACKEND_BLUEPRINT.giftCardProduct.name,
      presetVariants: WIX_BACKEND_BLUEPRINT.giftCardProduct.allPresetVariants.map((variant) => ({
        id: variant.wixVariantId || `live-preset-${variant.amountIls}`,
        price: { amount: String(variant.amountIls) },
        value: { amount: String(variant.amountIls) },
        ...(variant.wixMediaId
          ? {
              image: {
                id: variant.wixMediaId,
                url: `https://static.wixstatic.com/media/${variant.wixMediaId}`,
              },
            }
          : {}),
      })),
    },
  ];

  return { services, plans, giftCardProducts };
}

describe('Wix-as-Code Backend Blueprint & Multi-Lock Provisioning Protection', () => {
  it('codifies all 10 Bookings services, 6 Pricing Plans, and 18 Gift Card preset variants (including 850 ILS)', () => {
    expect(WIX_BACKEND_BLUEPRINT.site.canonicalStagingSiteId).toBe(
      CANONICAL_STAGING_WIX_SITE_ID
    );
    expect(WIX_BACKEND_BLUEPRINT.bookingsServices).toHaveLength(10);
    expect(WIX_BACKEND_BLUEPRINT.pricingPlans).toHaveLength(6);
    expect(WIX_BACKEND_BLUEPRINT.giftCardProduct.signatureVariants).toHaveLength(7);
    expect(WIX_BACKEND_BLUEPRINT.giftCardProduct.allPresetVariants).toHaveLength(18);
    expect(WIX_BACKEND_BLUEPRINT.giftCardProduct.allPresetVariants).toContainEqual({
      amountIls: 850,
      wixVariantId: WIX_GIFT_CARD_VARIANT_IDS[850],
      designId: null,
      wixMediaId: null,
    });

    const pro60 = WIX_BACKEND_BLUEPRINT.bookingsServices.find(
      (s) => s.packageId === 'pkg-pro-60'
    );
    expect(pro60).toMatchObject({
      durationMinutes: 60,
      reservedMinutes: 75,
      turnaroundBufferMinutes: 15,
      priceIls: 950,
    });
    const grand120 = WIX_BACKEND_BLUEPRINT.bookingsServices.find(
      (s) => s.packageId === 'pkg-grand-120'
    );
    expect(grand120).toMatchObject({
      durationMinutes: 120,
      reservedMinutes: 150,
      turnaroundBufferMinutes: 30,
      priceIls: 1200,
    });
  });

  it('detects 100% alignment when live Wix state matches the blueprint', () => {
    const liveState = makeAlignedLiveState();
    const plan = planWixBackendProvisioning(liveState);

    expect(plan.alreadyFullyProvisioned).toBe(true);
    expect(plan.sharedCapacityResourceAligned).toBe(true);
    expect(plan.summary).toEqual({
      inSyncCount: 27,
      createCount: 0,
      updateCount: 0,
    });
    expect(reconcileGiftCardProduct(liveState.giftCardProducts)).toEqual([]);
  });

  it('plans a create action when the 850 ILS 90-minute gift certificate preset variant is missing', () => {
    const liveState = makeAlignedLiveState();
    liveState.giftCardProducts[0]!.presetVariants = liveState.giftCardProducts[0]!.presetVariants.filter(
      (variant) => Number(variant.price.amount) !== 850
    );
    const plan = planWixBackendProvisioning(liveState);

    expect(plan.alreadyFullyProvisioned).toBe(false);
    expect(plan.summary.createCount).toBe(1);
    expect(plan.giftCardVariants).toContainEqual(
      expect.objectContaining({
        localId: 'gift-card-pkg-ultimate-90-850',
        action: 'create',
        driftFields: ['variant_missing'],
      })
    );
  });

  it('plans create actions on an empty disaster-recovery Wix site', () => {
    const plan = planWixBackendProvisioning({
      services: [],
      plans: [],
      giftCardProducts: [],
    });

    expect(plan.alreadyFullyProvisioned).toBe(false);
    expect(plan.sharedCapacityResourceAligned).toBe(false);
    expect(plan.summary).toEqual({
      inSyncCount: 0,
      createCount: 27,
      updateCount: 0,
    });
  });

  it('hard-blocks --apply when the target Wix backend is already provisioned (circuit breaker)', () => {
    const alignedPlan = planWixBackendProvisioning(makeAlignedLiveState());

    const decision = evaluateWixProvisionSafetyGate({
      apply: true,
      targetSiteId: CANONICAL_STAGING_WIX_SITE_ID,
      confirmSiteId: CANONICAL_STAGING_WIX_SITE_ID,
      envAllowApply: 'true',
      adminApiKey: 'IST.test-admin-key',
      plan: alignedPlan,
    });

    expect(decision.allowedToMutate).toBe(false);
    expect(decision.blockerCode).toBe('already-provisioned');
    expect(decision.reason).toContain('already 100% provisioned');
  });

  it('enforces all 5 safety locks (dry-run default, forbidden site denylist, site confirmation, env interlock, admin key)', () => {
    const emptyPlan = planWixBackendProvisioning({
      services: [],
      plans: [],
      giftCardProducts: [],
    });

    // Lock 1: dry-run default
    expect(
      evaluateWixProvisionSafetyGate({
        apply: false,
        targetSiteId: CANONICAL_STAGING_WIX_SITE_ID,
        plan: emptyPlan,
      })
    ).toMatchObject({
      allowedToMutate: false,
      blockerCode: 'dry-run-only',
    });

    // Lock 2: retired/forbidden site ID denylist
    expect(
      evaluateWixProvisionSafetyGate({
        apply: true,
        targetSiteId: RETIRED_WIX_SITE_IDS[0],
        confirmSiteId: RETIRED_WIX_SITE_IDS[0],
        envAllowApply: 'true',
        adminApiKey: 'IST.key',
        plan: emptyPlan,
      })
    ).toMatchObject({
      allowedToMutate: false,
      blockerCode: 'forbidden-site-id',
    });

    // Lock 3: missing --confirm-site-id
    expect(
      evaluateWixProvisionSafetyGate({
        apply: true,
        targetSiteId: CANONICAL_STAGING_WIX_SITE_ID,
        confirmSiteId: 'wrong-site-id',
        envAllowApply: 'true',
        adminApiKey: 'IST.key',
        plan: emptyPlan,
      })
    ).toMatchObject({
      allowedToMutate: false,
      blockerCode: 'missing-site-confirmation',
    });

    // Lock 4: missing WIX_PROVISION_ALLOW_APPLY=true
    expect(
      evaluateWixProvisionSafetyGate({
        apply: true,
        targetSiteId: CANONICAL_STAGING_WIX_SITE_ID,
        confirmSiteId: CANONICAL_STAGING_WIX_SITE_ID,
        envAllowApply: 'false',
        adminApiKey: 'IST.key',
        plan: emptyPlan,
      })
    ).toMatchObject({
      allowedToMutate: false,
      blockerCode: 'missing-apply-interlock',
    });

    // Lock 5: missing WIX_ADMIN_API_KEY
    expect(
      evaluateWixProvisionSafetyGate({
        apply: true,
        targetSiteId: CANONICAL_STAGING_WIX_SITE_ID,
        confirmSiteId: CANONICAL_STAGING_WIX_SITE_ID,
        envAllowApply: 'true',
        adminApiKey: '',
        plan: emptyPlan,
      })
    ).toMatchObject({
      allowedToMutate: false,
      blockerCode: 'missing-admin-api-key',
    });

    // All 5 locks satisfied on an unprovisioned recovery site
    expect(
      evaluateWixProvisionSafetyGate({
        apply: true,
        targetSiteId: CANONICAL_STAGING_WIX_SITE_ID,
        confirmSiteId: CANONICAL_STAGING_WIX_SITE_ID,
        envAllowApply: 'true',
        adminApiKey: 'IST.valid-recovery-key',
        plan: emptyPlan,
      })
    ).toMatchObject({
      allowedToMutate: true,
      blockerCode: null,
    });
  });

  it('builds valid Wix REST API payloads for Bookings V2, Pricing Plans V3, and Gift Cards V1', () => {
    const servicePayload = buildWixServiceCreatePayload(
      WIX_BACKEND_BLUEPRINT.bookingsServices[0]!,
      'shared-resource-type-1'
    );
    expect(servicePayload).toMatchObject({
      service: {
        name: WIX_BACKEND_BLUEPRINT.bookingsServices[0]!.title,
        type: 'APPOINTMENT',
        schedule: {
          availabilityConstraints: {
            sessionDurations: [30],
            timeBetweenSessions: 15,
          },
        },
        serviceResources: [{ resourceType: { id: 'shared-resource-type-1' } }],
      },
    });

    const planPayload = buildWixPricingPlanCreatePayload(
      WIX_BACKEND_BLUEPRINT.pricingPlans[0]!
    );
    expect(planPayload).toMatchObject({
      plan: {
        name: WIX_BACKEND_BLUEPRINT.pricingPlans[0]!.name,
        visibility: 'PUBLIC',
        buyable: true,
      },
    });
    // Wix Pricing Plans v3 rejects a create without GUIDs on every variant and perk (HTTP 400).
    const guid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
    const plan = (planPayload as { plan: { pricingVariants: { id: string }[]; perks: { id: string }[] } }).plan;
    expect(plan.pricingVariants[0]!.id).toMatch(guid);
    expect(plan.perks.length).toBeGreaterThan(0);
    for (const perk of plan.perks) expect(perk.id).toMatch(guid);

    const giftCardPayload = buildWixGiftCardProductPayload();
    expect(giftCardPayload).toMatchObject({
      giftCardProduct: {
        id: WIX_BACKEND_BLUEPRINT.giftCardProduct.productId,
        customVariant: {
          minValue: { amount: '50' },
          maxValue: { amount: '5000' },
        },
      },
    });
  });

  it('exposes partial shared capacity resource pool as unaligned when not all services are present', async () => {
    const { SIMULATOR_PACKAGES } = await import('@/lib/catalog/flight-catalog');
    const { WIX_SERVICE_IDS } = await import('@/lib/wix/catalog');
    const services = SIMULATOR_PACKAGES.slice(0, 9).map((pkg) => ({
      id: WIX_SERVICE_IDS[pkg.id]!,
      name: pkg.title,
      type: 'APPOINTMENT',
      hidden: false,
      schedule: { availabilityConstraints: { sessionDurations: [pkg.durationMinutes] } },
      payment: { fixed: { price: { value: `${pkg.priceIls}.00`, currency: 'ILS' } } },
      serviceResources: [{ resourceTypeId: 'sim-resource-type-1' }],
    }));

    const plan = planWixBackendProvisioning({ services, plans: [], giftCardProducts: [] });
    expect(plan.sharedCapacityResourceTypeIds).toEqual(['sim-resource-type-1']);
    expect(plan.sharedCapacityResourceAligned).toBe(false);
  });

  it('Audit #8: flips alreadyFullyProvisioned to false when promo traceability schema is missing and allows --promo-schema-only under all site/key locks', () => {
    const liveState = makeAlignedLiveState();

    // Missing CMS collection + 4 of 5 Contact extended fields -> flips alreadyFullyProvisioned to false
    const missingTraceabilityPlan = planWixBackendProvisioning({
      ...liveState,
      promoTraceability: {
        ledgerCollectionExists: false,
        existingContactFieldDisplayNames: ['Referred By'],
      },
    });
    expect(missingTraceabilityPlan.alreadyFullyProvisioned).toBe(false);
    expect(missingTraceabilityPlan.promoTraceabilityItems).toHaveLength(6);
    expect(missingTraceabilityPlan.summary).toEqual({
      inSyncCount: 28,
      createCount: 5,
      updateCount: 0,
    });
    expect(
      evaluateWixProvisionSafetyGate({
        apply: true,
        targetSiteId: CANONICAL_STAGING_WIX_SITE_ID,
        confirmSiteId: CANONICAL_STAGING_WIX_SITE_ID,
        envAllowApply: 'true',
        adminApiKey: 'IST.valid-key',
        plan: missingTraceabilityPlan,
      })
    ).toMatchObject({ allowedToMutate: true, blockerCode: null });

    // All 6 traceability items present -> back to 100% aligned
    const fullTraceabilityPlan = planWixBackendProvisioning({
      ...liveState,
      promoTraceability: {
        ledgerCollectionExists: true,
        existingContactFieldDisplayNames: [
          'Referred By',
          'Wingman Code Issued',
          'Wingman Status',
          'Last Promo / Voucher Used',
          'Last Gift Card Used',
        ],
      },
    });
    expect(fullTraceabilityPlan.alreadyFullyProvisioned).toBe(true);
    expect(fullTraceabilityPlan.summary).toEqual({ inSyncCount: 33, createCount: 0, updateCount: 0 });

    // --promo-schema-only bypasses already-provisioned circuit breaker on staging, but STILL enforces site/key locks
    const alignedCatalogPlan = planWixBackendProvisioning(liveState);
    expect(
      evaluateWixProvisionSafetyGate({
        apply: true,
        promoSchemaOnly: true,
        targetSiteId: CANONICAL_STAGING_WIX_SITE_ID,
        confirmSiteId: CANONICAL_STAGING_WIX_SITE_ID,
        envAllowApply: 'true',
        adminApiKey: 'IST.valid-key',
        plan: alignedCatalogPlan,
      })
    ).toMatchObject({ allowedToMutate: true, blockerCode: null });

    expect(
      evaluateWixProvisionSafetyGate({
        apply: true,
        promoSchemaOnly: true,
        targetSiteId: RETIRED_WIX_SITE_IDS[0],
        confirmSiteId: RETIRED_WIX_SITE_IDS[0],
        envAllowApply: 'true',
        adminApiKey: 'IST.valid-key',
        plan: alignedCatalogPlan,
      })
    ).toMatchObject({ allowedToMutate: false, blockerCode: 'forbidden-site-id' });

    expect(
      evaluateWixProvisionSafetyGate({
        apply: true,
        promoSchemaOnly: true,
        targetSiteId: CANONICAL_STAGING_WIX_SITE_ID,
        confirmSiteId: CANONICAL_STAGING_WIX_SITE_ID,
        envAllowApply: 'true',
        adminApiKey: '',
        plan: alignedCatalogPlan,
      })
    ).toMatchObject({ allowedToMutate: false, blockerCode: 'missing-admin-api-key' });
  });
});

