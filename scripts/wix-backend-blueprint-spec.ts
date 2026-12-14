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

/**
 * Canonical writable Wix Headless staging/recovery target (`AGENTS.md` §2).
 */
export const CANONICAL_STAGING_WIX_SITE_ID = '317b0c6d-6608-499a-bb3c-b1c37650e460';

/**
 * Retired or forbidden Wix metasite IDs that must NEVER be written to from this repository (`AGENTS.md` §2).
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
}));

const SIGNATURE_GIFT_CARD_VARIANTS: readonly WixGiftCardSignatureVariantSpec[] =
  GIFT_CARD_DESIGNS.map((design) => ({
    designId: design.id,
    amountIls: design.amountIls,
    wixVariantId: design.wixVariantId,
    wixMediaId: design.wixMediaId,
  }));

export const GIFT_CERTIFICATE_PRESET_SPECS = GIFT_CERTIFICATE_PACKAGE_IDS.flatMap((packageId) => {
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
