import { SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import {
  SUBSCRIPTION_PASSES,
  type SubscriptionPassId,
} from '@/lib/data/subscription-passes';
import {
  GIFT_CARD_DESIGNS,
  MIN_GIFT_VOUCHER_AMOUNT_ILS,
  type GiftCardDesignId,
} from '@/lib/catalog/gift-card-designs';
import {
  GIFT_CERTIFICATE_PACKAGE_IDS,
  giftCertificateAmount,
  giftCertificatePackageById,
} from '@/lib/catalog/gift-voucher-packages';
import { getReservedMinutesForFlight } from '@/lib/scheduler/kantorovich-engine';
import {
  WIX_GIFT_CARDS_APP_ID,
  WIX_GIFT_CARD_PRODUCT_ID,
  WIX_GIFT_CARD_VARIANT_IDS,
  WIX_SERVICE_IDS,
  wixGiftCardVariantIdFor,
  wixPlanIdFor,
  wixServiceIdFor,
} from '@/lib/wix/catalog';
import { WIX_TIME_ZONE } from '@/lib/wix/config';
import {
  reconcileCatalog,
  sharedWixResourceTypeIds,
  type WixService,
} from '@/lib/wix/bookings';
import {
  reconcileGiftCardProduct,
  type WixGiftCardProduct,
} from '@/lib/wix/gift-cards';
import { matchLiveWixPlan, type WixPlan } from '@/lib/wix/plans';
import {
  PROMO_CONTACT_EXTENDED_FIELD_NAME_LIST,
  PROMO_LEDGER_COLLECTION_ID,
} from '@/lib/wix/promo-traceability-schema';

/**
 * Canonical writable Wix Headless staging/recovery target (`AGENTS.md` §6.7).
 */
export const CANONICAL_STAGING_WIX_SITE_ID = '317b0c6d-6608-499a-bb3c-b1c37650e460';

/**
 * Retired or forbidden Wix metasite IDs that must NEVER be written to from this repository (`AGENTS.md` §6.7).
 */
export const RETIRED_WIX_SITE_IDS = [
  '4c5e1c7a-163c-48ce-8278-cdc42e4deed4',
] as const;

export interface WixServiceBlueprintSpec {
  packageId: string;
  expectedServiceId: string;
  title: string;
  description: string;
  category: string;
  durationMinutes: number;
  reservedMinutes: number;
  turnaroundBufferMinutes: number;
  priceIls: number;
  primeTimePriceIls: number;
  type: 'APPOINTMENT';
  daytimePromoWindow: {
    days: readonly ('SUN' | 'MON' | 'TUE')[];
    firstDepartureLocalTime: '10:00';
    lastDepartureLocalTime: '18:00';
  } | null;
}

export interface WixPricingPlanBlueprintSpec {
  passId: SubscriptionPassId;
  expectedPlanId: string | null;
  name: string;
  summary: string;
  priceIls: number;
  sessions: 3 | 5 | 10;
  sessionMinutes: 60 | 90;
  validityMonths: 12;
  eligiblePackageId: string;
  eligibleServiceId: string;
}

export interface WixGiftCardSignatureVariantSpec {
  designId: GiftCardDesignId;
  amountIls: number;
  wixVariantId: string;
  wixMediaId: string;
}

export interface WixGiftCardPresetVariantSpec {
  amountIls: number;
  wixVariantId: string;
  designId: GiftCardDesignId | null;
  wixMediaId: string | null;
}

export interface WixBackendBlueprint {
  site: {
    canonicalStagingSiteId: string;
    retiredSiteIds: readonly string[];
    timeZone: string;
    currency: 'ILS';
    operatingWindow: {
      days: readonly ('SUN' | 'MON' | 'TUE' | 'WED' | 'THU' | 'FRI' | 'SAT')[];
      openTime: '09:00';
      closeTime: '24:00';
      totalMinutesPerDay: 900;
    };
  };
  sharedResourcePool: {
    name: string;
    capacity: 1;
    locationAddress: string;
  };
  bookingsServices: readonly WixServiceBlueprintSpec[];
  pricingPlans: readonly WixPricingPlanBlueprintSpec[];
  giftCardProduct: {
    appId: string;
    productId: string;
    name: string;
    description: string;
    minCustomAmountIls: number;
    maxCustomAmountIls: number;
    signatureVariants: readonly WixGiftCardSignatureVariantSpec[];
    allPresetVariants: readonly WixGiftCardPresetVariantSpec[];
  };
}

const SERVICE_BLUEPRINTS: readonly WixServiceBlueprintSpec[] = SIMULATOR_PACKAGES.map((pkg) => {
  const reservedMinutes = getReservedMinutesForFlight(pkg.durationMinutes);
  const turnaroundBufferMinutes = Math.max(0, reservedMinutes - pkg.durationMinutes);
  const expectedServiceId = wixServiceIdFor(pkg.id) ?? '';

  return {
    packageId: pkg.id,
    expectedServiceId,
    title: pkg.title,
    description: pkg.description,
    category: pkg.category,
    durationMinutes: pkg.durationMinutes,
    reservedMinutes,
    turnaroundBufferMinutes,
    priceIls: pkg.priceIls,
    primeTimePriceIls: pkg.primeTimePriceIls ?? pkg.priceIls,
    type: 'APPOINTMENT',
    daytimePromoWindow:
      pkg.id === 'pkg-promo-45'
        ? { days: ['SUN', 'MON', 'TUE'] as const, firstDepartureLocalTime: '10:00' as const, lastDepartureLocalTime: '18:00' as const }
        : null,
  };
});

const PRICING_PLAN_BLUEPRINTS: readonly WixPricingPlanBlueprintSpec[] = SUBSCRIPTION_PASSES.map((pass) => ({
    passId: pass.id,
    expectedPlanId: wixPlanIdFor(pass.id),
    name: pass.copy.en.title,
    summary: pass.copy.en.summary,
    priceIls: pass.priceIls,
    sessions: pass.sessions,
    sessionMinutes: pass.sessionMinutes,
    validityMonths: pass.validityMonths,
    eligiblePackageId: pass.packageId,
    eligibleServiceId: WIX_SERVICE_IDS[pass.packageId] ?? '',
  })
);

const SIGNATURE_GIFT_CARD_VARIANTS: readonly WixGiftCardSignatureVariantSpec[] =
  GIFT_CARD_DESIGNS.map((design) => ({
    designId: design.id,
    amountIls: design.amountIls,
    wixVariantId: design.wixVariantId,
    wixMediaId: design.wixMediaId,
  }));

const GIFT_CERTIFICATE_PRESET_SPECS = GIFT_CERTIFICATE_PACKAGE_IDS.flatMap((packageId) => {
  const pkg = giftCertificatePackageById(packageId);
  const amountIls = pkg ? giftCertificateAmount(pkg) : null;
  return amountIls === null ? [] : [{ packageId, amountIls, wixVariantId: wixGiftCardVariantIdFor(amountIls) ?? '' }];
});

const ALL_PRESET_GIFT_CARD_VARIANTS: readonly WixGiftCardPresetVariantSpec[] = [
  ...new Set([...Object.keys(WIX_GIFT_CARD_VARIANT_IDS).map(Number), ...GIFT_CERTIFICATE_PRESET_SPECS.map((s) => s.amountIls)]),
]
  .map((amountIls) => {
    const matchingDesign = GIFT_CARD_DESIGNS.find((design) => design.amountIls === amountIls);
    return { amountIls, wixVariantId: wixGiftCardVariantIdFor(amountIls) ?? '', designId: matchingDesign?.id ?? null, wixMediaId: matchingDesign?.wixMediaId ?? null };
  })
  .sort((a, b) => a.amountIls - b.amountIls);

/**
 * Declarative Wix-as-Code Backend Blueprint.
 * Captures every Wix Bookings service, shared simulator capacity pool,
 * Pricing Plan subscription, and Gift Card product/variant configuration
 * required to audit or reconstruct the SimDream Wix Headless backend.
 */
export const WIX_BACKEND_BLUEPRINT: WixBackendBlueprint = {
  site: {
    canonicalStagingSiteId: CANONICAL_STAGING_WIX_SITE_ID,
    retiredSiteIds: RETIRED_WIX_SITE_IDS,
    timeZone: WIX_TIME_ZONE,
    currency: 'ILS',
    operatingWindow: {
      days: ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'],
      openTime: '09:00',
      closeTime: '24:00',
      totalMinutesPerDay: 900,
    },
  },
  sharedResourcePool: {
    name: 'Boeing 737-800 NG & MAX Flight Deck Simulator',
    capacity: 1,
    locationAddress: 'Gershon Shatz St 36, Tel Aviv-Yafo, Israel',
  },
  bookingsServices: SERVICE_BLUEPRINTS,
  pricingPlans: PRICING_PLAN_BLUEPRINTS,
  giftCardProduct: {
    appId: WIX_GIFT_CARDS_APP_ID,
    productId: WIX_GIFT_CARD_PRODUCT_ID,
    name: 'SimDream Boeing 737 Flight Simulator Gift Card',
    description:
      'Digital gift card and flight voucher for the SimDream Boeing 737 Flight Simulator in Tel Aviv.',
    minCustomAmountIls: MIN_GIFT_VOUCHER_AMOUNT_ILS,
    maxCustomAmountIls: 5000,
    signatureVariants: SIGNATURE_GIFT_CARD_VARIANTS,
    allPresetVariants: ALL_PRESET_GIFT_CARD_VARIANTS,
  },
};

export type WixProvisionActionKind = 'in_sync' | 'create' | 'update';

export interface WixProvisionPlanItem {
  domain: 'bookings_service' | 'pricing_plan' | 'gift_card_variant' | 'promo_traceability';
  localId: string;
  title: string;
  expectedWixId: string | null;
  matchedWixId: string | null;
  action: WixProvisionActionKind;
  driftFields: string[];
  reason: string;
}

export interface WixPromoTraceabilityLiveState {
  ledgerCollectionExists: boolean;
  existingContactFieldDisplayNames: readonly string[];
}

export interface WixBackendLiveState {
  services: readonly WixService[];
  plans: readonly WixPlan[];
  giftCardProducts: readonly WixGiftCardProduct[];
  promoTraceability?: WixPromoTraceabilityLiveState;
}

export interface WixBackendProvisionPlan {
  services: WixProvisionPlanItem[];
  pricingPlans: WixProvisionPlanItem[];
  giftCardVariants: WixProvisionPlanItem[];
  promoTraceabilityItems: WixProvisionPlanItem[];
  sharedCapacityResourceTypeIds: string[];
  sharedCapacityResourceAligned: boolean;
  giftCardProductPresent: boolean;
  alreadyFullyProvisioned: boolean;
  summary: {
    inSyncCount: number;
    createCount: number;
    updateCount: number;
  };
}

function matchLivePlan(
  spec: WixPricingPlanBlueprintSpec,
  livePlans: readonly WixPlan[]
): WixPlan | undefined {
  const pass = SUBSCRIPTION_PASSES.find((entry) => entry.id === spec.passId);
  return matchLiveWixPlan(
    {
      priceIls: spec.priceIls,
      sessions: spec.sessions,
      sessionMinutes: spec.sessionMinutes,
      audience: pass?.audience ?? 'consumer',
    },
    livePlans,
    spec.expectedPlanId
  );
}

/**
 * Pure, read-only reconciliation planner that compares the live Wix backend
 * state against `WIX_BACKEND_BLUEPRINT`.
 *
 * It never performs a network write. When all services, plans, gift card
 * variants, and the shared simulator resource pool are aligned, it sets
 * `alreadyFullyProvisioned: true` so the safety gate refuses accidental
 * re-provisioning.
 */
export function planWixBackendProvisioning(
  liveState: WixBackendLiveState
): WixBackendProvisionPlan {
  const catalogMismatches = reconcileCatalog([...liveState.services]);
  const mismatchesByPackage = new Map<string, string[]>();
  for (const mismatch of catalogMismatches) {
    const list = mismatchesByPackage.get(mismatch.packageId) ?? [];
    list.push(`${mismatch.field} (expected ${mismatch.expected}, got ${mismatch.actual})`);
    mismatchesByPackage.set(mismatch.packageId, list);
  }

  const servicesById = new Map(liveState.services.map((svc) => [svc.id, svc]));
  const servicesByName = new Map(liveState.services.map((svc) => [svc.name, svc]));

  const serviceItems: WixProvisionPlanItem[] = WIX_BACKEND_BLUEPRINT.bookingsServices.map(
    (spec) => {
      const byId = servicesById.get(spec.expectedServiceId);
      const byName = servicesByName.get(spec.title);
      const matched = byId ?? byName;

      if (!matched) {
        return {
          domain: 'bookings_service',
          localId: spec.packageId,
          title: spec.title,
          expectedWixId: spec.expectedServiceId,
          matchedWixId: null,
          action: 'create',
          driftFields: ['missing'],
          reason: `No Wix Bookings service found for ${spec.packageId} (${spec.title}).`,
        };
      }

      const packageDrifts = mismatchesByPackage.get(spec.packageId) ?? [];
      const nonMissingDrifts = packageDrifts.filter((entry) => !entry.startsWith('missing'));
      if (spec.expectedServiceId && matched.id !== spec.expectedServiceId) {
        nonMissingDrifts.push(`serviceId (expected ${spec.expectedServiceId}, got ${matched.id})`);
      }

      if (nonMissingDrifts.length > 0) {
        return {
          domain: 'bookings_service',
          localId: spec.packageId,
          title: spec.title,
          expectedWixId: spec.expectedServiceId,
          matchedWixId: matched.id,
          action: 'update',
          driftFields: nonMissingDrifts,
          reason: `Service ${matched.id} drifted: ${nonMissingDrifts.join('; ')}.`,
        };
      }

      return {
        domain: 'bookings_service',
        localId: spec.packageId,
        title: spec.title,
        expectedWixId: spec.expectedServiceId,
        matchedWixId: matched.id,
        action: 'in_sync',
        driftFields: [],
        reason: `Aligned with Wix service ${matched.id} (${spec.durationMinutes}m / ₪${spec.priceIls}).`,
      };
    }
  );

  const planItems: WixProvisionPlanItem[] = WIX_BACKEND_BLUEPRINT.pricingPlans.map((spec) => {
    const matched = matchLivePlan(spec, liveState.plans);
    const matchedId = matched?._id ?? matched?.id ?? null;

    if (!matched || !matchedId) {
      return {
        domain: 'pricing_plan',
        localId: spec.passId,
        title: spec.name,
        expectedWixId: spec.expectedPlanId,
        matchedWixId: null,
        action: 'create',
        driftFields: ['missing'],
        reason: `No published Wix Pricing Plan found for ${spec.passId} (₪${spec.priceIls}).`,
      };
    }

    const driftFields: string[] = [];
    const liveAmount =
      matched.pricingVariants?.[0]?.pricingStrategies?.[0]?.flatRate?.amount;
    const liveNumeric = liveAmount ? Number(liveAmount) : NaN;
    if (liveAmount && (!Number.isFinite(liveNumeric) || liveNumeric !== spec.priceIls)) {
      driftFields.push(`price (expected ${spec.priceIls}, got ${liveAmount})`);
    }
    if (spec.expectedPlanId && matchedId !== spec.expectedPlanId) {
      driftFields.push(`planId (expected ${spec.expectedPlanId}, got ${matchedId})`);
    }

    if (driftFields.length > 0) {
      return {
        domain: 'pricing_plan',
        localId: spec.passId,
        title: spec.name,
        expectedWixId: spec.expectedPlanId,
        matchedWixId: matchedId,
        action: 'update',
        driftFields,
        reason: `Plan ${matchedId} drifted: ${driftFields.join('; ')}.`,
      };
    }

    return {
      domain: 'pricing_plan',
      localId: spec.passId,
      title: spec.name,
      expectedWixId: spec.expectedPlanId,
      matchedWixId: matchedId,
      action: 'in_sync',
      driftFields: [],
      reason: `Aligned with Wix Pricing Plan ${matchedId} (₪${spec.priceIls}).`,
    };
  });

  const giftCardMismatches = reconcileGiftCardProduct(liveState.giftCardProducts);
  const giftCardProduct =
    liveState.giftCardProducts.find((prod) => prod.id === WIX_GIFT_CARD_PRODUCT_ID) ??
    liveState.giftCardProducts[0];
  const giftCardProductPresent = Boolean(giftCardProduct);

  const requiredGiftCardVariants: Array<{
    key: string;
    localId: string;
    title: string;
    amountIls: number;
    expectedWixId: string | null;
  }> = [
    ...WIX_BACKEND_BLUEPRINT.giftCardProduct.signatureVariants.map((spec) => ({
      key: spec.designId,
      localId: `gift-card-${spec.designId}-${spec.amountIls}`,
      title: `Gift Card ${spec.designId} (₪${spec.amountIls})`,
      amountIls: spec.amountIls,
      expectedWixId: spec.wixVariantId,
    })),
    ...GIFT_CERTIFICATE_PRESET_SPECS.map((spec) => ({
      key: spec.packageId,
      localId: `gift-card-${spec.packageId}-${spec.amountIls}`,
      title: `Gift Certificate ${spec.packageId} (₪${spec.amountIls})`,
      amountIls: spec.amountIls,
      expectedWixId: spec.wixVariantId || null,
    })),
  ];

  const giftCardItems: WixProvisionPlanItem[] = requiredGiftCardVariants.map((spec) => {
    const mismatches = giftCardMismatches.filter(
      (m) => m.designId === spec.key || m.field === 'product_missing'
    );
    const liveVariant =
      (spec.expectedWixId
        ? giftCardProduct?.presetVariants.find((v) => v.id === spec.expectedWixId)
        : undefined) ??
      giftCardProduct?.presetVariants.find(
        (v) => Number(v.price.amount) === spec.amountIls
      );

    if (!giftCardProduct || !liveVariant) {
      return {
        domain: 'gift_card_variant',
        localId: spec.localId,
        title: spec.title,
        expectedWixId: spec.expectedWixId,
        matchedWixId: null,
        action: 'create',
        driftFields: mismatches.map((m) => m.field),
        reason: `Missing preset variant for ${spec.key} (₪${spec.amountIls}).`,
      };
    }

    if (mismatches.length > 0) {
      return {
        domain: 'gift_card_variant',
        localId: spec.localId,
        title: spec.title,
        expectedWixId: spec.expectedWixId,
        matchedWixId: liveVariant.id,
        action: 'update',
        driftFields: mismatches.map(
          (m) => `${m.field} (expected ${m.expected}, got ${m.actual})`
        ),
        reason: `Variant ${liveVariant.id} drifted for ${spec.key} (₪${spec.amountIls}).`,
      };
    }

    return {
      domain: 'gift_card_variant',
      localId: spec.localId,
      title: spec.title,
      expectedWixId: spec.expectedWixId,
      matchedWixId: liveVariant.id,
      action: 'in_sync',
      driftFields: [],
      reason: `Aligned with Wix Gift Card variant ${liveVariant.id} (₪${spec.amountIls}).`,
    };
  });

  const matchedServiceIds = serviceItems.map((item) => item.matchedWixId).filter((id): id is string => Boolean(id));
  const sharedCapacityResourceTypeIds =
    matchedServiceIds.length > 0
      ? sharedWixResourceTypeIds(liveState.services, matchedServiceIds)
      : [];
  const sharedCapacityResourceAligned =
    matchedServiceIds.length === WIX_BACKEND_BLUEPRINT.bookingsServices.length &&
    sharedCapacityResourceTypeIds.length > 0;

  const promoTraceabilityItems: WixProvisionPlanItem[] = liveState.promoTraceability
    ? (() => {
        const existingNames = new Set(
          liveState.promoTraceability.existingContactFieldDisplayNames.map((n) => n.trim()).filter(Boolean)
        );
        const ledgerExists = liveState.promoTraceability.ledgerCollectionExists;
        return [
          {
            domain: 'promo_traceability',
            localId: PROMO_LEDGER_COLLECTION_ID,
            title: `CMS Collection ${PROMO_LEDGER_COLLECTION_ID}`,
            expectedWixId: PROMO_LEDGER_COLLECTION_ID,
            matchedWixId: ledgerExists ? PROMO_LEDGER_COLLECTION_ID : null,
            action: ledgerExists ? 'in_sync' : 'create',
            driftFields: ledgerExists ? [] : ['missing'],
            reason: ledgerExists
              ? `Admin-only CMS collection ${PROMO_LEDGER_COLLECTION_ID} exists.`
              : `Missing admin-only CMS collection ${PROMO_LEDGER_COLLECTION_ID}.`,
          },
          ...PROMO_CONTACT_EXTENDED_FIELD_NAME_LIST.map((displayName): WixProvisionPlanItem => {
            const exists = existingNames.has(displayName);
            return {
              domain: 'promo_traceability',
              localId: displayName,
              title: `Contact Field "${displayName}"`,
              expectedWixId: displayName,
              matchedWixId: exists ? displayName : null,
              action: exists ? 'in_sync' : 'create',
              driftFields: exists ? [] : ['missing'],
              reason: exists
                ? `Contact extended field "${displayName}" exists.`
                : `Missing Contact extended field "${displayName}".`,
            };
          }),
        ];
      })()
    : [];

  const allItems = [...serviceItems, ...planItems, ...giftCardItems, ...promoTraceabilityItems];
  const inSyncCount = allItems.filter((item) => item.action === 'in_sync').length;
  const createCount = allItems.filter((item) => item.action === 'create').length;
  const updateCount = allItems.filter((item) => item.action === 'update').length;

  const alreadyFullyProvisioned =
    createCount === 0 &&
    updateCount === 0 &&
    sharedCapacityResourceAligned &&
    giftCardProductPresent;

  return {
    services: serviceItems,
    pricingPlans: planItems,
    giftCardVariants: giftCardItems,
    promoTraceabilityItems,
    sharedCapacityResourceTypeIds,
    sharedCapacityResourceAligned,
    giftCardProductPresent,
    alreadyFullyProvisioned,
    summary: {
      inSyncCount,
      createCount,
      updateCount,
    },
  };
}

export type WixProvisionSafetyBlockerCode =
  | 'dry-run-only'
  | 'forbidden-site-id'
  | 'already-provisioned'
  | 'missing-site-confirmation'
  | 'missing-apply-interlock'
  | 'missing-admin-api-key';

export interface WixProvisionSafetyGateInput {
  apply: boolean;
  promoSchemaOnly?: boolean;
  targetSiteId: string | null | undefined;
  confirmSiteId?: string | null | undefined;
  envAllowApply?: string | null | undefined;
  adminApiKey?: string | null | undefined;
  plan: Pick<WixBackendProvisionPlan, 'alreadyFullyProvisioned' | 'summary'>;
  additionalForbiddenSiteIds?: readonly string[];
}

export interface WixProvisionSafetyGateDecision {
  allowedToMutate: boolean;
  blockerCode: WixProvisionSafetyBlockerCode | null;
  reason: string;
}

/**
 * Multi-Lock Safety Gate protecting the live Wix backend from accidental
 * recreation, duplicate service/plan creation, or targeting a forbidden site.
 *
 * Even if `--apply` is passed, this gate refuses to run against an
 * `alreadyFullyProvisioned` site (`blockerCode: 'already-provisioned'`).
 */
export function evaluateWixProvisionSafetyGate(
  input: WixProvisionSafetyGateInput
): WixProvisionSafetyGateDecision {
  const siteId = (input.targetSiteId ?? '').trim();
  const forbiddenIds = new Set<string>([
    ...RETIRED_WIX_SITE_IDS,
    ...(input.additionalForbiddenSiteIds ?? []),
  ]);

  if (siteId && forbiddenIds.has(siteId)) {
    return {
      allowedToMutate: false,
      blockerCode: 'forbidden-site-id',
      reason: `Site ID "${siteId}" is on the forbidden/retired Wix site denylist (AGENTS.md §6.7).`,
    };
  }

  if (!input.apply) {
    return {
      allowedToMutate: false,
      blockerCode: 'dry-run-only',
      reason:
        'Running in read-only --dry-run mode (default). Zero writes will be sent to Wix.',
    };
  }

  if (!siteId) {
    return {
      allowedToMutate: false,
      blockerCode: 'forbidden-site-id',
      reason: 'WIX_SITE_ID is missing; refusing to run --apply against an unidentified Wix site.',
    };
  }

  // Circuit breaker: NEVER recreate or mutate a site that is already 100% aligned
  // (unless explicitly running idempotent `--promo-schema-only` traceability setup).
  if (input.plan.alreadyFullyProvisioned && !input.promoSchemaOnly) {
    return {
      allowedToMutate: false,
      blockerCode: 'already-provisioned',
      reason: 'Target Wix site is already 100% provisioned and aligned. Refusing to recreate or mutate live backend entities.',
    };
  }

  const confirmedSiteId = (input.confirmSiteId ?? '').trim();
  if (!confirmedSiteId || confirmedSiteId !== siteId) {
    return {
      allowedToMutate: false,
      blockerCode: 'missing-site-confirmation',
      reason: `Missing or mismatched --confirm-site-id. Must explicitly pass --confirm-site-id=${siteId}.`,
    };
  }

  if (input.envAllowApply !== 'true') {
    return {
      allowedToMutate: false,
      blockerCode: 'missing-apply-interlock',
      reason:
        'Environment interlock WIX_PROVISION_ALLOW_APPLY=true is not set; refusing to mutate Wix backend.',
    };
  }

  if (!(input.adminApiKey ?? '').trim()) {
    return {
      allowedToMutate: false,
      blockerCode: 'missing-admin-api-key',
      reason:
        'Privileged WIX_ADMIN_API_KEY is missing from environment; visitor OAuth tokens cannot mutate Wix catalog definitions.',
    };
  }

  return {
    allowedToMutate: true,
    blockerCode: null,
    reason: `All 5 safety locks cleared for recovery site ${siteId} (${input.plan.summary.createCount} create, ${input.plan.summary.updateCount} update).`,
  };
}

/**
 * Builds the canonical Wix Bookings V2 service creation payload (`POST /_api/bookings/v2/services`)
 * for disaster-recovery provisioning on a clean Headless site.
 */
export function buildWixServiceCreatePayload(
  spec: WixServiceBlueprintSpec,
  sharedResourceTypeId: string
): Record<string, unknown> {
  return {
    service: {
      name: spec.title,
      description: spec.description,
      type: spec.type,
      hidden: false,
      schedule: {
        availabilityConstraints: {
          sessionDurations: [spec.durationMinutes],
          timeBetweenSessions: spec.turnaroundBufferMinutes,
        },
      },
      payment: {
        rateType: 'FIXED',
        fixed: {
          price: {
            value: String(spec.priceIls),
            currency: WIX_BACKEND_BLUEPRINT.site.currency,
          },
        },
        options: {
          online: true,
          inPerson: false,
        },
      },
      serviceResources: [
        {
          resourceType: { id: sharedResourceTypeId },
        },
      ],
    },
  };
}


/**
 * Builds the canonical Wix Gift Cards V1 product update payload
 * preserving existing variant UUIDs while ensuring all 18 preset denominations
 * (including every gift-certificate package amount) and the 7 signature design media bindings exist.
 */
export function buildWixGiftCardProductPayload(
  existingProduct?: WixGiftCardProduct
): Record<string, unknown> {
  const existingByAmount = new Map(
    (existingProduct?.presetVariants ?? []).map((v) => [Number(v.price.amount), v])
  );

  const presetVariants = WIX_BACKEND_BLUEPRINT.giftCardProduct.allPresetVariants.map(
    (spec) => {
      const existing = existingByAmount.get(spec.amountIls);
      const amountStr = String(spec.amountIls);
      const variantId = existing?.id || spec.wixVariantId;
      return {
        ...(variantId ? { id: variantId } : {}),
        price: { amount: amountStr },
        value: { amount: amountStr },
        ...(spec.wixMediaId
          ? {
              image: {
                id: spec.wixMediaId,
                url: `https://static.wixstatic.com/media/${spec.wixMediaId}`,
              },
            }
          : existing?.image
            ? { image: existing.image }
            : {}),
      };
    }
  );

  return {
    giftCardProduct: {
      id: existingProduct?.id ?? WIX_BACKEND_BLUEPRINT.giftCardProduct.productId,
      ...(existingProduct?.revision ? { revision: existingProduct.revision } : {}),
      name: existingProduct?.name ?? WIX_BACKEND_BLUEPRINT.giftCardProduct.name,
      description:
        existingProduct?.description ?? WIX_BACKEND_BLUEPRINT.giftCardProduct.description,
      presetVariants,
      customVariant: {
        minValue: { amount: String(WIX_BACKEND_BLUEPRINT.giftCardProduct.minCustomAmountIls) },
        maxValue: { amount: String(WIX_BACKEND_BLUEPRINT.giftCardProduct.maxCustomAmountIls) },
      },
    },
  };
}

/**
 * Builds the canonical Wix Pricing Plans V3 creation payload (`POST /pricing-plans/v3/plans`)
 * for a 12-month single-payment flight subscription pass.
 */
export function buildWixPricingPlanCreatePayload(
  spec: WixPricingPlanBlueprintSpec
): Record<string, unknown> {
  return {
    plan: {
      name: spec.name,
      description: spec.summary,
      visibility: 'PUBLIC',
      buyable: true,
      currency: 'ILS',
      perks: [
        { id: crypto.randomUUID(), description: `${spec.sessions} captain-led Boeing 737 sessions of ${spec.sessionMinutes} minutes.` },
        { id: crypto.randomUUID(), description: `Valid for ${spec.validityMonths} months from purchase.` },
      ],
      pricingVariants: [
        {
          // Wix Pricing Plans v3 rejects a create whose variants or perks carry no GUID.
          id: crypto.randomUUID(),
          name: `${spec.sessions} × ${spec.sessionMinutes} min · 12 months`,
          pricingStrategies: [
            {
              flatRate: {
                amount: String(spec.priceIls),
              },
            },
          ],
          duration: {
            unit: 'MONTH',
            count: spec.validityMonths,
          },
        },
      ],
    },
  };
}
