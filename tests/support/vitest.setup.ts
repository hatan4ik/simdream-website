import fc from 'fast-check';
import { afterEach, vi } from 'vitest';
import { setLocaleBundleFallbackForTests } from '@/lib/i18n/language-context';
import { resolveNamespaceCopy } from '@/lib/i18n/namespace-registry';
import { setNamespaceFallbackForTests } from '@/lib/i18n/use-namespace-copy';
import { MISSION_ADDONS_TRANSLATIONS, PROMO_45_TRANSLATIONS, translations } from '@/lib/i18n/translations';

// Unit tests that mount LanguageProvider without app/layout.tsx still get synchronous locale bundles.
setLocaleBundleFallbackForTests((language) => ({
  t: translations[language] || translations.en,
  promo45: PROMO_45_TRANSLATIONS[language] || PROMO_45_TRANSLATIONS.en,
  missionAddons: MISSION_ADDONS_TRANSLATIONS[language] || MISSION_ADDONS_TRANSLATIONS.en,
}));
setNamespaceFallbackForTests((namespace, language) => resolveNamespaceCopy(namespace, language));

// FC_SEED=<n> replays a property-test failure exactly (fast-check prints the seed on failure).
if (process.env.FC_SEED) fc.configureGlobal({ seed: Number(process.env.FC_SEED) });

afterEach(() => {
  vi.useRealTimers();
  vi.doUnmock('@/lib/auth/request-auth');
  // Mail mocks must never leak between files.
  vi.doUnmock('@/lib/sendgrid');
  vi.doUnmock('@/lib/sendgrid-transport');
});
