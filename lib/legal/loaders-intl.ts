import type { LegalBody, LegalIntlLanguage, PrivacyBody } from './types';

/**
 * Loaders for the long legal text in English, Russian, French, Arabic, Spanish and German. CLIENT-ONLY:
 * the server renders Hebrew, so these bodies must stay out of the Wix worker. Only modules that
 * are themselves reached through `next/dynamic(() => import(...), { ssr: false })` may import this
 * file (`RulesBodyIntl`, `PrivacyBodyIntl`); the Hebrew server loaders are in `./loaders`.
 * `tests/unit/worker-bundle-rules.test.ts` fails when a server-reachable file imports it.
 *
 * Each document and language is its own module, reached only through a dynamic `import()`. Each
 * loader is memoised on the client so React's `use()` reads a stable thenable; a failed load is
 * forgotten so the next call retries.
 */

type ModuleLoader<T> = () => Promise<{ default: T }>;

const memo = new Map<string, Promise<unknown>>();

/** Runs `loader` once per key and shares the client promise; a rejected load is dropped so it can be retried. */
export function memoLoad<T>(key: string, loader: ModuleLoader<T>): Promise<T> {
  const cached = memo.get(key);
  if (cached) return cached as Promise<T>;
  const promise = loader().then(
    (module) => module.default,
    (error: unknown) => {
      memo.delete(key);
      throw error;
    }
  );
  memo.set(key, promise);
  return promise;
}

const RULES_CORE_LOADERS: Record<LegalIntlLanguage, ModuleLoader<LegalBody>> = {
  en: () => import('./content/rules-core.en.json') as Promise<{ default: LegalBody }>,
  ru: () => import('./content/rules-core.ru.json') as Promise<{ default: LegalBody }>,
  fr: () => import('./content/rules-core.fr.json') as Promise<{ default: LegalBody }>,
  ar: () => import('./content/rules-core.ar.json') as Promise<{ default: LegalBody }>,
  es: () => import('./content/rules-core.es.json') as Promise<{ default: LegalBody }>,
  de: () => import('./content/rules-core.de.json') as Promise<{ default: LegalBody }>,
};

const RULES_EXTRA_LOADERS: Record<LegalIntlLanguage, ModuleLoader<LegalBody>> = {
  en: () => import('./content/rules-extra.en'),
  ru: () => import('./content/rules-extra.ru'),
  fr: () => import('./content/rules-extra.fr'),
  ar: () => import('./content/rules-extra.ar'),
  es: () => import('./content/rules-extra.es'),
  de: () => import('./content/rules-extra.de'),
};

const PRIVACY_LOADERS: Record<LegalIntlLanguage, ModuleLoader<PrivacyBody>> = {
  en: () => import('./content/privacy.en'),
  ru: () => import('./content/privacy.ru'),
  fr: () => import('./content/privacy.fr'),
  ar: () => import('./content/privacy.ar'),
  es: () => import('./content/privacy.es'),
  de: () => import('./content/privacy.de'),
};

/** Rules chapters 1 to 23 (2026.12 Terms) in the page language. */
export function loadRulesCoreIntl(language: LegalIntlLanguage): Promise<LegalBody> {
  return memoLoad(`rules-core:${language}`, RULES_CORE_LOADERS[language]);
}

/** Rules chapter 24 (SimDream Crew Club & Wingman Referrals) in the page language. */
export function loadRulesExtraIntl(language: LegalIntlLanguage): Promise<LegalBody> {
  return memoLoad(`rules-extra:${language}`, RULES_EXTRA_LOADERS[language]);
}

export function loadPrivacyIntl(language: LegalIntlLanguage): Promise<PrivacyBody> {
  return memoLoad(`privacy:${language}`, PRIVACY_LOADERS[language]);
}
