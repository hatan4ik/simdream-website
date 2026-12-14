import type { WixGiftCardProduct } from '@/lib/wix/gift-cards';
import {
  RETIRED_WIX_SITE_IDS,
  WIX_BACKEND_BLUEPRINT,
  type WixPricingPlanBlueprintSpec,
  type WixServiceBlueprintSpec,
} from './wix-backend-blueprint-spec';
import type { WixBackendProvisionPlan } from './wix-backend-blueprint';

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
      reason: `Site ID "${siteId}" is on the forbidden/retired Wix site denylist (AGENTS.md §2).`,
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
