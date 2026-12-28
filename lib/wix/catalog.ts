import { SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import type { SubscriptionPassId } from '@/lib/data/subscription-passes';
import { GROUND_SCHOOL_OFFERING_IDS } from '@/lib/ground-school/constants';
import type { GroundSchoolOfferingId } from '@/types';

/**
 * SimDream package id → Wix Bookings service id on the dedicated
 * "SimDream-Staging" Headless site (metasite 317b0c6d-6608-499a-bb3c-b1c37650e460).
 *
 * The services were created from this catalog, one APPOINTMENT per package (all 10 of 10
 * mapped on SimDream-Staging), so the pairing is one-to-one. `reconcileCatalog` in ./bookings checks that
 * the live service still carries the same name, duration and fixed price; the
 * server stays the pricing authority either way (AGENTS.md §6.3).
 */
export const WIX_SERVICE_IDS: Readonly<Record<string, string>> = {
  'pkg-discovery-30': '8a4722fd-b7a0-4df0-b01d-b9b81f01bd11',
  'pkg-promo-45': '9542239d-9f18-4b89-a892-e47494aae340',
  'pkg-captain-60': '4d52163a-1985-48cb-bf8c-92535e56e76a',
  'pkg-ultimate-90': '97b47c8c-c7a5-4c3c-9596-8e5cf77e9e77',
  'pkg-grand-120': 'e5ba4fbc-cf00-43be-9c82-76f2d66242a8',
  'pkg-pro-60': '3d282abe-e81b-4978-a84a-7d1df560879e',
  'pkg-pro-90': '93a46072-aad9-44a5-a58f-5bc207c2a85f',
  'pkg-assessment-prep-120': '23fa81db-b399-4d4a-b5e9-bd1d0a4ba7bd',
  'pkg-fear-of-flying-90': '10c00556-7a1e-4b34-b517-2f1f6f762bea',
  'pkg-corporate-crm': '33a37201-2866-4bb3-9268-882d3b22ff8c',
};

function envGrand120ServiceId(): string | null {
  const id = (process.env.WIX_SERVICE_ID_GRAND_120 ?? process.env.NEXT_PUBLIC_WIX_SERVICE_ID_GRAND_120 ?? '').trim();
  return id || null;
}

export function wixServiceIdFor(packageId: string): string | null {
  if (packageId === 'pkg-grand-120') return envGrand120ServiceId() ?? WIX_SERVICE_IDS['pkg-grand-120'] ?? null;
  return WIX_SERVICE_IDS[packageId] ?? null;
}

export function packageIdForWixService(serviceId: string): string | null {
  const grand120Override = envGrand120ServiceId();
  if (grand120Override && grand120Override === serviceId) return 'pkg-grand-120';
  const match = Object.entries(WIX_SERVICE_IDS).find(([, id]) => id === serviceId);
  return match ? match[0] : null;
}

/** Package ids in the catalog that have no Wix service mapped yet. */
export function unmappedPackageIds(): string[] {
  return SIMULATOR_PACKAGES.map((pkg) => pkg.id).filter((id) => !wixServiceIdFor(id));
}

const WIX_PLAN_ENV_BY_PASS: Readonly<Record<SubscriptionPassId, { server: string; public: string }>> = {
  'flight-foundations-5x60': { server: 'WIX_PLAN_ID_FOUNDATIONS_5X60', public: 'NEXT_PUBLIC_WIX_PLAN_ID_FOUNDATIONS_5X60' },
  'advanced-captain-5x90': { server: 'WIX_PLAN_ID_ADVANCED_5X90', public: 'NEXT_PUBLIC_WIX_PLAN_ID_ADVANCED_5X90' },
  'atpl-concepts-10x60': { server: 'WIX_PLAN_ID_ATPL_10X60', public: 'NEXT_PUBLIC_WIX_PLAN_ID_ATPL_10X60' },
  'airline-readiness-10x90': { server: 'WIX_PLAN_ID_AIRLINE_10X90', public: 'NEXT_PUBLIC_WIX_PLAN_ID_AIRLINE_10X90' },
  'world-tour-80-10x60': { server: 'WIX_PLAN_ID_WORLD_TOUR_10X60', public: 'NEXT_PUBLIC_WIX_PLAN_ID_WORLD_TOUR_10X60' },
  'world-tour-80-10x90': { server: 'WIX_PLAN_ID_WORLD_TOUR_10X90', public: 'NEXT_PUBLIC_WIX_PLAN_ID_WORLD_TOUR_10X90' },
  'pro-interview-3x90': { server: 'WIX_PLAN_ID_PRO_3X90', public: 'NEXT_PUBLIC_WIX_PLAN_ID_PRO_3X90' },
  'pro-interview-5x60': { server: 'WIX_PLAN_ID_PRO_5X60', public: 'NEXT_PUBLIC_WIX_PLAN_ID_PRO_5X60' },
};

/** Server-side env var names overriding Wix Pricing Plan IDs (reused by Wix CLI scripts). */
export const WIX_PLAN_ENV_KEYS: readonly string[] = Object.values(WIX_PLAN_ENV_BY_PASS).map((entry) => entry.server);

function readPublicPlanIdEnv(passId: SubscriptionPassId): string | null {
  // Static property reads so Next.js can inline NEXT_PUBLIC_* values into the browser bundle.
  const value = (() => {
    switch (passId) {
      case 'flight-foundations-5x60': return process.env.NEXT_PUBLIC_WIX_PLAN_ID_FOUNDATIONS_5X60;
      case 'advanced-captain-5x90': return process.env.NEXT_PUBLIC_WIX_PLAN_ID_ADVANCED_5X90;
      case 'atpl-concepts-10x60': return process.env.NEXT_PUBLIC_WIX_PLAN_ID_ATPL_10X60;
      case 'airline-readiness-10x90': return process.env.NEXT_PUBLIC_WIX_PLAN_ID_AIRLINE_10X90;
      case 'world-tour-80-10x60': return process.env.NEXT_PUBLIC_WIX_PLAN_ID_WORLD_TOUR_10X60;
      case 'world-tour-80-10x90': return process.env.NEXT_PUBLIC_WIX_PLAN_ID_WORLD_TOUR_10X90;
      case 'pro-interview-3x90': return process.env.NEXT_PUBLIC_WIX_PLAN_ID_PRO_3X90;
      case 'pro-interview-5x60': return process.env.NEXT_PUBLIC_WIX_PLAN_ID_PRO_5X60;
    }
  })()?.trim();
  return value ? value : null;
}

function readPlanIdEnv(passId: SubscriptionPassId): string | null {
  const serverValue = process.env[WIX_PLAN_ENV_BY_PASS[passId].server]?.trim();
  return serverValue || readPublicPlanIdEnv(passId);
}

/**
 * SimDream subscription pass id → Wix Pricing Plan id.
 * Supports environment variable overrides for custom or production plans.
 */
export const WIX_PLAN_IDS: Readonly<Record<SubscriptionPassId, string | null>> = {
  'flight-foundations-5x60': readPlanIdEnv('flight-foundations-5x60'),
  'advanced-captain-5x90': readPlanIdEnv('advanced-captain-5x90'),
  'atpl-concepts-10x60': readPlanIdEnv('atpl-concepts-10x60'),
  'airline-readiness-10x90': readPlanIdEnv('airline-readiness-10x90'),
  'world-tour-80-10x60': readPlanIdEnv('world-tour-80-10x60'),
  'world-tour-80-10x90': readPlanIdEnv('world-tour-80-10x90'),
  'pro-interview-3x90': readPlanIdEnv('pro-interview-3x90'),
  'pro-interview-5x60': readPlanIdEnv('pro-interview-5x60'),
};

export function wixPlanIdFor(passId: SubscriptionPassId): string | null {
  return readPlanIdEnv(passId) ?? WIX_PLAN_IDS[passId] ?? null;
}

const SUBSCRIPTION_PASS_IDS = Object.keys(WIX_PLAN_ENV_BY_PASS) as SubscriptionPassId[];

/**
 * Public identifiers for the dedicated SimDream-Staging plans. Environment
 * mappings remain the primary configuration path; this fallback lets refund
 * lookup, member UI, and webhook settlement recognize staging plan orders
 * when WIX_PLAN_ID_* env overrides are unset.
 */
const STAGING_PASS_ID_BY_WIX_PLAN_ID: Readonly<Record<string, SubscriptionPassId>> = {
  '4aef54a4-c9bb-4355-9e39-087733a83fd2': 'flight-foundations-5x60',
  'd8580735-1450-4a92-a483-9c22b8453d27': 'advanced-captain-5x90',
  '57c42cf1-dbc6-4924-aa3d-a675aa3b7f05': 'atpl-concepts-10x60',
  'b8046da1-4ee0-4859-a54d-a0d66ef92b70': 'airline-readiness-10x90',
  '45308166-e8f2-4c59-9ef5-30c8bb82ecb2': 'world-tour-80-10x60', // gitleaks:allow public Wix Pricing Plan UUID
  '73cbdabf-553e-4fed-8ae0-0a323ea09eea': 'world-tour-80-10x90', // gitleaks:allow public Wix Pricing Plan UUID
  'ab72ed1e-afee-4c33-982a-e0a09aa9c98a': 'pro-interview-3x90',
  'db5603ee-daa2-40be-8e7f-a80ada04d55b': 'pro-interview-5x60',
};

export function subscriptionPassIdForWixPlan(planId: string): SubscriptionPassId | null {
  for (const passId of SUBSCRIPTION_PASS_IDS) {
    if (wixPlanIdFor(passId) === planId) return passId;
  }
  return STAGING_PASS_ID_BY_WIX_PLAN_ID[planId] ?? null;
}

export function unmappedSubscriptionPassIds(): SubscriptionPassId[] {
  return SUBSCRIPTION_PASS_IDS.filter((id) => !wixPlanIdFor(id));
}

/**
 * Wix Gift Cards app & product identifiers on the dedicated "SimDream-Staging"
 * Headless site (metasite 317b0c6d-6608-499a-bb3c-b1c37650e460).
 */
export const WIX_GIFT_CARDS_APP_ID = 'd80111c5-a0f4-47a8-b63a-65b54d774a27';
export const WIX_GIFT_CARD_PRODUCT_ID = '07209324-1536-4ca3-aad2-d8782d04398a';

/**
 * Preset gift card amount (ILS) → Wix presetVariant id.
 * Covers the 7 signature design tiers (50, 100, 200, 300, 500, 700, 1000)
 * plus the flight-certificate and intermediate preset denominations.
 */
export const WIX_GIFT_CARD_VARIANT_IDS: Readonly<Record<number, string>> = {
  50: '1110f759-2c10-48d0-8642-6440a873479a',
  100: 'c34da1c8-715f-4d6f-be19-a21eb070339b',
  200: 'eace71a8-411f-4a85-91d2-27e123def4f7',
  250: 'd65ad0fe-6205-4c4c-b568-8acb887e0694',
  300: 'b7bc2dc9-133d-42ad-b729-f71e20ce560e',
  350: '7a51a6b0-f867-4d7b-9a5d-43ffe9ef4f80',
  450: '0aaa982a-4b0b-4fea-b18d-379ea2df3f61',
  500: 'f9a449f3-8a4e-4661-8d52-4cd61f896a66',
  650: '7243eb9d-4a6b-4ecd-b618-93c46f67fc5b',
  690: '39e0b4f2-27ce-46d4-aca0-04ad4bada1aa',
  700: 'f92531a5-dda1-46c6-82b6-8dcd739af8ff',
  750: '74d47287-0c5c-4ae8-ac12-405d74280c2f',
  800: 'bc36ccf2-c2c7-4a54-a507-7a769d5b5c9c',
  850: 'd2aff366-2134-465b-8eab-a3f9e509cc97',
  900: 'd3f4f8b2-1592-4bc3-b051-29108ccd1194',
  950: '25252775-7774-4ee3-9d6b-2f0ea0e0d2c1',
  1000: 'ee1dc594-f0a8-48bf-bb0b-80afef7f4736',
  1590: '90207832-6539-43e3-9cfa-f40777b63799',
};

export function wixGiftCardVariantIdFor(amountIls: number): string | null {
  return WIX_GIFT_CARD_VARIANT_IDS[amountIls] ?? null;
}

/**
 * SimDream flight add-on id → Wix Stores product id on the dedicated
 * "SimDream-Staging" Headless site (metasite 317b0c6d-6608-499a-bb3c-b1c37650e460).
 */
export const WIX_STORES_APP_ID = '215238eb-22a5-4c36-9e7b-e7c08025e04e';
export const WIX_ADDON_PRODUCT_IDS: Readonly<Record<string, string>> = {
  'addon-cold-dark': '4b6bfc32-5adc-4d0a-94e5-6fa177f42c90',
  'addon-xwind-ifr': '3de37a09-fb0d-4bc1-91a7-7b887fcd0a76',
  'addon-extreme-airports': '6d692f62-5670-4d74-bdaa-c84afa6b0452',
  'addon-classical-eu': 'e1ca1858-858f-4320-9cad-8f0236b100f4',
  'addon-med-islands': 'bce6ca82-9c79-463b-b81b-7d3afa9ecd63',
  'addon-us-megacities': '135d7b15-5c88-4e29-b0a3-dbab3f1016c9',
  'addon-night-neon': '4aa2a056-60de-4b2b-883b-e254bd2cee05',
  'addon-alpine-mountains': 'eb6d28e5-a5e4-41c6-8853-729b41af301f',
  'addon-tropical-ocean': '11d3359b-6a71-4eba-ba30-efa20ba57fc3',
  'addon-middle-east-legends': 'a78175d8-e134-402e-ae33-a7ed61b62eb9',
  'addon-lost-runways': '0469e24a-771a-4ed6-8f80-7e53e4dface8',
  'addon-italian-volcanoes': 'cd087f6b-8459-4813-ab06-e6735713fa22',
  'addon-patagonia-end': '2047705b-2eeb-47bb-9f64-f56151d92543',
  'addon-atlantic-stepping-stones': 'a5f4c9bb-b732-4ac6-8c8e-526841262e7a',
  'addon-ring-of-fire-sea': '10086d24-2b51-4695-9612-e5a741255533',
  'addon-east-asia-insiders': 'ef0a5f05-9014-4594-b9b6-eba080d27403',
  'addon-red-sea-rift': '0d637307-1e6e-4533-9d24-033aae6dcf29',
  'addon-aegean-meltemi': 'a0da3294-27e6-4059-922e-88510e35dedf',
  'addon-isafjordur-aurora': '87e4f4a7-8b3e-44dd-987d-f2bbe4dfc248', // gitleaks:allow public Wix Stores product UUID
  'addon-ifr-easter-eggs': '9d504293-7ad1-4c8f-96ff-60a45e0fb206', // gitleaks:allow public Wix Stores product UUID
  'addon-extra-seat': '5c873a27-0e54-4736-bccd-9ed7755a23fc',
  'addon-cbt-therapist': 'a73ebe15-f0dd-4384-bf9a-f68a88f19e0b', // gitleaks:allow public Wix Stores product UUID
};

export function wixAddonProductIdFor(addonId: string): string | null {
  return WIX_ADDON_PRODUCT_IDS[addonId] ?? null;
}

/**
 * Dedicated Wix Stores V1 digital Flight Gift Certificate products on SimDream-Staging
 * (`317b0c6d-6608-499a-bb3c-b1c37650e460`). Purchasing one triggers the `ORDER_PAID`
 * webhook to mint a single-use, 2-year, 100%-off package-scoped Wix Coupon V2 (`SDGC-<DUR>-<8-CHAR>`).
 */
export const WIX_GIFT_CERTIFICATE_PRODUCT_IDS: Readonly<Record<string, string>> = {
  'pkg-discovery-30': '43a9d7c7-3bf2-47bb-97d8-3ad543c54d4c', // gitleaks:allow public Wix Stores DIGITAL product UUID
  'pkg-captain-60': '2f9d8866-1a6a-4f61-874f-65213e72ffe6', // gitleaks:allow public Wix Stores DIGITAL product UUID
  'pkg-ultimate-90': '210f779f-08ad-4808-b5fe-49331cd73de1', // gitleaks:allow public Wix Stores DIGITAL product UUID
  'pkg-grand-120': '21924d56-c238-4dc7-adbb-ddf15cb467ac', // gitleaks:allow public Wix Stores DIGITAL product UUID
};

export function wixGiftCertificateProductIdFor(packageId: string): string | null {
  return WIX_GIFT_CERTIFICATE_PRODUCT_IDS[packageId] ?? null;
}

export function giftCertificatePackageIdForWixProduct(productId: string): string | null {
  const trimmed = productId.trim();
  if (!trimmed) return null;
  const match = Object.entries(WIX_GIFT_CERTIFICATE_PRODUCT_IDS).find(([, id]) => id === trimmed);
  return match ? match[0] : null;
}

/**
 * Ground School Wix Stores product & Wix Forms schema identifiers on the dedicated
 * "SimDream-Staging" Headless site (metasite 317b0c6d-6608-499a-bb3c-b1c37650e460).
 * Overridable via server environment variables for production cutover.
 */
export const WIX_GROUND_SCHOOL_PRODUCT_ID = 'a71327ea-74db-4e7d-951c-f8576768e80a'; // gitleaks:allow public Wix Stores product UUID
export const WIX_GROUND_SCHOOL_PRODUCT_IDS: Readonly<Record<GroundSchoolOfferingId, string>> = {
  ppl: WIX_GROUND_SCHOOL_PRODUCT_ID,
  ifr: '1177cfd8-74e1-4a69-9285-e1cb33de91df', // gitleaks:allow public Wix Stores product UUID
  cpl: '09f4d364-d59c-498b-b2e2-4257f4dfd7d3', // gitleaks:allow public Wix Stores product UUID
  'ppl-oral': 'e3aa3f63-9d15-449d-bce1-93528450f12f', // gitleaks:allow public Wix Stores product UUID
};
export const WIX_GROUND_SCHOOL_FORM_ID = 'c1b13c13-6b3f-4c55-81a2-7801c0d44b11';
export const WIX_GROUND_SCHOOL_CONTACT_LABEL = 'Ground School';

const GROUND_SCHOOL_PRODUCT_ENV_KEYS: Readonly<Record<GroundSchoolOfferingId, string>> = {
  ppl: 'WIX_GROUND_SCHOOL_PRODUCT_ID',
  ifr: 'WIX_GROUND_SCHOOL_IFR_PRODUCT_ID',
  cpl: 'WIX_GROUND_SCHOOL_CPL_PRODUCT_ID',
  'ppl-oral': 'WIX_GROUND_SCHOOL_PPL_ORAL_PRODUCT_ID',
};

export function wixGroundSchoolProductId(courseId: GroundSchoolOfferingId = 'ppl'): string {
  const envKey = GROUND_SCHOOL_PRODUCT_ENV_KEYS[courseId];
  return process.env[envKey]?.trim() || WIX_GROUND_SCHOOL_PRODUCT_IDS[courseId];
}

export function isWixGroundSchoolProductId(id: string | undefined | null): boolean {
  const trimmed = id?.trim();
  if (!trimmed) return false;
  return GROUND_SCHOOL_OFFERING_IDS.some((c) => wixGroundSchoolProductId(c) === trimmed);
}

export function wixGroundSchoolFormId(): string {
  return process.env.WIX_GROUND_SCHOOL_FORM_ID?.trim() || WIX_GROUND_SCHOOL_FORM_ID;
}
