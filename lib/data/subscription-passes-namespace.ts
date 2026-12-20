import { TRACK_CHECKOUT_UI_COPY } from '@/components/subscriptions/track-checkout-copy';
import { LANGUAGES, type Language } from '@/lib/i18n/languages';
import { SUBSCRIPTION_PASSES, SUBSCRIPTION_SECTION_COPY } from './subscription-passes';
import type {
  SubscriptionPassCopy,
  SubscriptionPassesNamespaceCopy,
  SubscriptionPassId,
} from './subscription-passes-meta';

function buildLocaleSubscriptionPassesCopy(language: Language): SubscriptionPassesNamespaceCopy {
  const passes = {} as Record<SubscriptionPassId, SubscriptionPassCopy>;
  for (const pass of SUBSCRIPTION_PASSES) {
    passes[pass.id] = pass.copy[language] ?? pass.copy.en;
  }
  return {
    section: SUBSCRIPTION_SECTION_COPY[language] ?? SUBSCRIPTION_SECTION_COPY.en,
    passes,
    checkout: TRACK_CHECKOUT_UI_COPY[language] ?? TRACK_CHECKOUT_UI_COPY.en,
  };
}

/**
 * Full 7-locale `subscription-passes` namespace dictionary consumed by `lib/i18n/namespace-registry.ts`
 * and emitted to `public/data/i18n/ns/subscription-passes/<lang>.json` by `scripts/generate-i18n-bundles.ts`.
 * Client components must NEVER import this module directly.
 */
export const SUBSCRIPTION_PASSES_NAMESPACE_COPY: Readonly<Record<Language, SubscriptionPassesNamespaceCopy>> =
  Object.fromEntries(
    LANGUAGES.map(({ code }) => [code, buildLocaleSubscriptionPassesCopy(code)])
  ) as Record<Language, SubscriptionPassesNamespaceCopy>;
