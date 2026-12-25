import { SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import type { TrackCheckoutUiCopy } from '@/components/subscriptions/track-checkout-copy';

/**
 * Slim structural & numeric registry for SimDream flight tracks.
 *
 * Client components (`/experiences`, `/subscriptions`, `/pro`) import from this module
 * and receive single-locale copy via the `subscription-passes` i18n namespace
 * (`public/data/i18n/ns/subscription-passes/<lang>.json`), keeping the 52 KB
 * 7-language copy table (`lib/data/subscription-passes.ts`) out of client bundles.
 *
 * Parity with `SUBSCRIPTION_PASSES` is enforced by `tests/unit/subscription-passes.test.ts`.
 */
export type SubscriptionPassId =
  | 'flight-foundations-5x60'
  | 'advanced-captain-5x90'
  | 'atpl-concepts-10x60'
  | 'airline-readiness-10x90'
  | 'world-tour-80-10x60'
  | 'world-tour-80-10x90'
  | 'pro-interview-3x90'
  | 'pro-interview-5x60';

type SubscriptionPassAudience = 'consumer' | 'pro';
type SubscriptionPassTheme = 'standard' | 'world_tour';

export interface SubscriptionPassCopy {
  title: string;
  summary: string;
  curriculum: string[];
}

export interface SubscriptionSectionCopy {
  badge: string;
  title: string;
  subtitle: string;
  sessionLabel: string;
  totalFlightTimeLabel: string;
  /** Pace and payment reassurance shown on each card; never a validity deadline. */
  flexibilityLabel: string;
  standardValueLabel: string;
  savingsLabel: string;
  curriculumLabel: string;
  trainingModulesLabel: string;
  trainingModulesDescription: string;
  requestEnrollment: string;
  redirectingToPayment: string;
  educationalDisclosure: string;
  consultDispatch: string;
}

export interface SubscriptionPassMeta {
  id: SubscriptionPassId;
  audience: SubscriptionPassAudience;
  trackTheme?: SubscriptionPassTheme;
  packageId: string;
  sessions: 3 | 5 | 10;
  sessionMinutes: 60 | 90;
  priceIls: number;
  validityMonths: 12;
  trainingAddonIds: readonly string[];
}

/** Per-locale JSON payload emitted into `public/data/i18n/ns/subscription-passes/<lang>.json`. */
export interface SubscriptionPassesNamespaceCopy {
  section: SubscriptionSectionCopy;
  passes: Record<SubscriptionPassId, SubscriptionPassCopy>;
  checkout: TrackCheckoutUiCopy;
}

export const SUBSCRIPTION_PASSES_META: readonly SubscriptionPassMeta[] = [
  {
    id: 'flight-foundations-5x60',
    audience: 'consumer',
    packageId: 'pkg-captain-60',
    sessions: 5,
    sessionMinutes: 60,
    priceIls: 2750,
    validityMonths: 12,
    trainingAddonIds: ['addon-xwind-ifr', 'addon-cold-dark'],
  },
  {
    id: 'advanced-captain-5x90',
    audience: 'consumer',
    packageId: 'pkg-ultimate-90',
    sessions: 5,
    sessionMinutes: 90,
    priceIls: 3390,
    validityMonths: 12,
    trainingAddonIds: ['addon-cold-dark', 'addon-xwind-ifr', 'addon-extreme-airports'],
  },
  {
    id: 'atpl-concepts-10x60',
    audience: 'consumer',
    packageId: 'pkg-captain-60',
    sessions: 10,
    sessionMinutes: 60,
    priceIls: 4850,
    validityMonths: 12,
    trainingAddonIds: ['addon-xwind-ifr', 'addon-cold-dark'],
  },
  {
    id: 'airline-readiness-10x90',
    audience: 'consumer',
    packageId: 'pkg-ultimate-90',
    sessions: 10,
    sessionMinutes: 90,
    priceIls: 5950,
    validityMonths: 12,
    trainingAddonIds: ['addon-cold-dark', 'addon-xwind-ifr', 'addon-extreme-airports'],
  },
  {
    id: 'world-tour-80-10x60',
    audience: 'consumer',
    trackTheme: 'world_tour',
    packageId: 'pkg-captain-60',
    sessions: 10,
    sessionMinutes: 60,
    priceIls: 4850,
    validityMonths: 12,
    trainingAddonIds: ['addon-xwind-ifr', 'addon-cold-dark'],
  },
  {
    id: 'world-tour-80-10x90',
    audience: 'consumer',
    trackTheme: 'world_tour',
    packageId: 'pkg-ultimate-90',
    sessions: 10,
    sessionMinutes: 90,
    priceIls: 5950,
    validityMonths: 12,
    trainingAddonIds: ['addon-cold-dark', 'addon-xwind-ifr', 'addon-extreme-airports'],
  },
  {
    id: 'pro-interview-3x90',
    audience: 'pro',
    packageId: 'pkg-pro-90',
    sessions: 3,
    sessionMinutes: 90,
    priceIls: 3635,
    validityMonths: 12,
    trainingAddonIds: [],
  },
  {
    id: 'pro-interview-5x60',
    audience: 'pro',
    packageId: 'pkg-pro-60',
    sessions: 5,
    sessionMinutes: 60,
    priceIls: 4040,
    validityMonths: 12,
    trainingAddonIds: [],
  },
];

/** All consumer flight tracks (4 core tracks + 2 dedicated Around the World in 80 Days tracks). */
export const CONSUMER_SUBSCRIPTION_PASSES_META: readonly SubscriptionPassMeta[] =
  SUBSCRIPTION_PASSES_META.filter((pass) => pass.audience === 'consumer');

/** Core 4 consumer flight tracks rendered in the main grid on `/subscriptions` and `/experiences`. */
export const STANDARD_CONSUMER_SUBSCRIPTION_PASSES_META: readonly SubscriptionPassMeta[] =
  CONSUMER_SUBSCRIPTION_PASSES_META.filter((pass) => pass.trackTheme !== 'world_tour');

/** Dedicated "Around the World in 80 Days" 10-leg tracks rendered in the World Tour showcase. */
export const WORLD_TOUR_SUBSCRIPTION_PASSES_META: readonly SubscriptionPassMeta[] =
  CONSUMER_SUBSCRIPTION_PASSES_META.filter((pass) => pass.trackTheme === 'world_tour');

/** Multi-session Airline Interview Prep tracks, sold only on `/pro`. */
export const PRO_SUBSCRIPTION_PASSES_META: readonly SubscriptionPassMeta[] =
  SUBSCRIPTION_PASSES_META.filter((pass) => pass.audience === 'pro');

export function findSubscriptionPassMeta(id: string | null | undefined): SubscriptionPassMeta | undefined {
  return SUBSCRIPTION_PASSES_META.find((pass) => pass.id === id);
}

/** Where a purchase returns to after the Wix-hosted checkout: the route that sells the track. */
export function subscriptionPassMetaReturnPath(pass: Pick<SubscriptionPassMeta, 'id' | 'audience'>): string {
  return pass.audience === 'pro' ? `/pro#pro-tracks` : `/subscriptions#${pass.id}`;
}

export function getSubscriptionPassMetaFinancials(
  pass: Pick<SubscriptionPassMeta, 'id' | 'packageId' | 'sessions' | 'priceIls'>
): {
  standardValueIls: number;
  savingsIls: number;
  savingsPercent: number;
} {
  const packagePrice = SIMULATOR_PACKAGES.find((entry) => entry.id === pass.packageId)?.priceIls;
  if (!packagePrice) throw new Error(`Subscription pass ${pass.id} references an unknown package ${pass.packageId}.`);
  const standardValueIls = packagePrice * pass.sessions;
  const savingsIls = standardValueIls - pass.priceIls;
  return {
    standardValueIls,
    savingsIls,
    savingsPercent: Math.round((savingsIls / standardValueIls) * 100),
  };
}
