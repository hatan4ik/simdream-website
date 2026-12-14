import 'server-only';

import { ABOUT_COPY } from '@/components/about/about-copy';
import { CONSENT_COPY } from '@/components/consent/consent-copy';
import { FEAR_COPY } from '@/components/fear-of-flying/fear-copy';
import { HERO_SPOTLIGHT_NAMESPACE_COPY } from '@/components/home/home-hero-spotlight-copy';
import { PRO_COPY } from '@/components/pro/pro-copy';
import { EXPERIENCES_NAMESPACE_COPY } from '@/lib/data/experience-routes-namespace';
import { SUBSCRIPTION_PAGE_COPY } from '@/lib/data/subscription-page-copy';
import { SUBSCRIPTION_PASSES_NAMESPACE_COPY } from '@/lib/data/subscription-passes-namespace';
import { DASHBOARD_VOUCHERS_COPY } from '@/lib/loyalty/dashboard-vouchers-copy';
import { POINTS_GUIDE_COPY } from '@/lib/loyalty/points-guide-copy';
import type { Language } from './languages';
import type { NamespaceCopyMap } from './namespace-registry';

/**
 * Subset of namespaces SSR-resolved on the server for multi-locale first paint.
 * Client-hydrated namespaces (`booking-scheduler`, `offers`, `crew-club`, `crew-club-member`,
 * `crew-club-phase2`, `refund`, `blog-cta`, `contact`, `home-readouts`) intentionally stay out
 * of this table so their 6 non-Hebrew locales never enter `.wix-worker/worker.js`.
 */
type ServerCopyNamespace =
  | 'consent'
  | 'pro'
  | 'subscriptions'
  | 'subscription-passes'
  | 'about'
  | 'fear-of-flying'
  | 'dashboard-vouchers'
  | 'points-guide'
  | 'experiences'
  | 'hero-spotlight';

const SERVER_NAMESPACE_REGISTRY: {
  [K in ServerCopyNamespace]: Readonly<Record<Language, NamespaceCopyMap[K]>>;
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

/**
 * Resolves a single language's copy dictionary for an SSR-registered namespace on the server
 * for SSR first paint, keeping the other 6 languages out of the browser bundle.
 */
export function getServerNamespaceCopy<K extends ServerCopyNamespace>(
  namespace: K,
  language: Language
): NamespaceCopyMap[K] {
  const dict = SERVER_NAMESPACE_REGISTRY[namespace];
  return dict[language] ?? dict.en;
}
