import { ABOUT_COPY, type AboutCopy } from '@/components/about/about-copy';
import { CONSENT_COPY, type ConsentCopy } from '@/components/consent/consent-copy';
import { FEAR_COPY, type FearCopy } from '@/components/fear-of-flying/fear-copy';
import { HERO_SPOTLIGHT_NAMESPACE_COPY } from '@/components/home/home-hero-spotlight-copy';
import type { HeroSpotlightNamespaceCopy } from '@/components/home/home-hero-spotlight-specs';
import { PRO_COPY, type ProCopy } from '@/components/pro/pro-copy';
import {
  EXPERIENCES_NAMESPACE_COPY,
} from '@/lib/data/experience-routes-namespace';
import type { ExperiencesNamespaceCopy } from '@/lib/data/experience-routes-meta';
import { SUBSCRIPTION_PAGE_COPY, type SubscriptionPageCopy } from '@/lib/data/subscription-page-copy';
import { SUBSCRIPTION_PASSES_NAMESPACE_COPY } from '@/lib/data/subscription-passes-namespace';
import type { SubscriptionPassesNamespaceCopy } from '@/lib/data/subscription-passes-meta';
import {
  DASHBOARD_VOUCHERS_COPY,
  type DashboardVouchersCopy,
} from '@/lib/loyalty/dashboard-vouchers-copy';
import { POINTS_GUIDE_COPY, type PointsGuideCopy } from '@/lib/loyalty/points-guide-copy';
import type { Language } from './languages';

/**
 * Pure JSON-serializable 7-locale copy dictionaries emitted into
 * `public/data/i18n/ns/<namespace>/<lang>.json` by `scripts/generate-i18n-bundles.ts`.
 *
 * Client components must NEVER import runtime values from this module — they import
 * `useNamespaceCopy` (which only uses `import type`) and receive their initial single-locale
 * slice from a Server Component via `getServerNamespaceCopy()`.
 */
export interface NamespaceCopyMap {
  consent: ConsentCopy;
  pro: ProCopy;
  subscriptions: SubscriptionPageCopy;
  'subscription-passes': SubscriptionPassesNamespaceCopy;
  about: AboutCopy;
  'fear-of-flying': FearCopy;
  'dashboard-vouchers': DashboardVouchersCopy;
  'points-guide': PointsGuideCopy;
  experiences: ExperiencesNamespaceCopy;
  'hero-spotlight': HeroSpotlightNamespaceCopy;
}

export type CopyNamespace = keyof NamespaceCopyMap;

const NAMESPACE_REGISTRY: {
  [K in CopyNamespace]: Readonly<Record<Language, NamespaceCopyMap[K]>>;
} = {
  consent: CONSENT_COPY,
  pro: PRO_COPY,
  subscriptions: SUBSCRIPTION_PAGE_COPY,
  'subscription-passes': SUBSCRIPTION_PASSES_NAMESPACE_COPY,
  about: ABOUT_COPY,
  'fear-of-flying': FEAR_COPY,
  'dashboard-vouchers': DASHBOARD_VOUCHERS_COPY,
  'points-guide': POINTS_GUIDE_COPY,
  experiences: EXPERIENCES_NAMESPACE_COPY,
  'hero-spotlight': HERO_SPOTLIGHT_NAMESPACE_COPY,
};

export const COPY_NAMESPACES = Object.keys(NAMESPACE_REGISTRY) as readonly CopyNamespace[];

export function resolveNamespaceCopy<K extends CopyNamespace>(
  namespace: K,
  language: Language
): NamespaceCopyMap[K] {
  const dict = NAMESPACE_REGISTRY[namespace];
  return dict[language] ?? dict.en;
}
