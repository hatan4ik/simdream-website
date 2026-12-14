import { SUBSCRIPTION_PASSES } from '@/lib/data/subscription-passes';
import { WIX_GIFT_CARD_PRODUCT_ID } from '@/lib/wix/catalog';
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
import {
  GIFT_CERTIFICATE_PRESET_SPECS,
  WIX_BACKEND_BLUEPRINT,
  type WixPricingPlanBlueprintSpec,
} from './wix-backend-blueprint-spec';

export {
  CANONICAL_STAGING_WIX_SITE_ID,
  RETIRED_WIX_SITE_IDS,
  WIX_BACKEND_BLUEPRINT,
  type WixBackendBlueprint,
  type WixGiftCardPresetVariantSpec,
  type WixGiftCardSignatureVariantSpec,
  type WixPricingPlanBlueprintSpec,
  type WixServiceBlueprintSpec,
} from './wix-backend-blueprint-spec';

export {
  buildWixGiftCardProductPayload,
  buildWixPricingPlanCreatePayload,
  buildWixServiceCreatePayload,
  evaluateWixProvisionSafetyGate,
  type WixProvisionSafetyBlockerCode,
  type WixProvisionSafetyGateDecision,
  type WixProvisionSafetyGateInput,
} from './wix-backend-blueprint-payloads';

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
