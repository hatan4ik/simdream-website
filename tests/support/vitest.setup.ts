import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, vi } from 'vitest';
import { setLocaleBundleFallbackForTests } from '@/lib/i18n/language-context';
import type { Language } from '@/lib/i18n/languages';
import type { LocaleBundle } from '@/lib/i18n/locale-bundle';
import type { CopyNamespace, NamespaceCopyMap } from '@/lib/i18n/namespace-registry';
import { setNamespaceFallbackForTests } from '@/lib/i18n/use-namespace-copy';

const I18N_DIR = resolve(process.cwd(), 'public', 'data', 'i18n');
const localeCache = new Map<string, LocaleBundle>();
const namespaceCache = new Map<string, unknown>();

function readLocaleBundle(language: Language): LocaleBundle {
  const cached = localeCache.get(language);
  if (cached) return cached;
  try {
    const parsed = JSON.parse(readFileSync(resolve(I18N_DIR, `${language}.json`), 'utf8')) as LocaleBundle;
    localeCache.set(language, parsed);
    return parsed;
  } catch {
    if (language !== 'en') return readLocaleBundle('en');
    throw new Error(`Missing locale bundle JSON in ${I18N_DIR}/en.json — run \`npm run i18n:generate\`.`);
  }
}

function readNamespaceCopy<K extends CopyNamespace>(namespace: K, language: Language): NamespaceCopyMap[K] {
  const key = `${namespace}:${language}`;
  const cached = namespaceCache.get(key);
  if (cached !== undefined) return cached as NamespaceCopyMap[K];
  try {
    const parsed = JSON.parse(
      readFileSync(resolve(I18N_DIR, 'ns', namespace, `${language}.json`), 'utf8')
    ) as NamespaceCopyMap[K];
    namespaceCache.set(key, parsed);
    return parsed;
  } catch {
    if (language !== 'en') return readNamespaceCopy(namespace, 'en');
    throw new Error(`Missing namespace bundle JSON in ${I18N_DIR}/ns/${namespace}/en.json — run \`npm run i18n:generate\`.`);
  }
}

// Unit tests that mount LanguageProvider without app/layout.tsx still get synchronous locale bundles,
// loaded lazily from the generated single-locale JSON files so non-UI tests never parse 410+ KiB of TS dictionaries.
setLocaleBundleFallbackForTests((language) => readLocaleBundle(language));
setNamespaceFallbackForTests((namespace, language) => readNamespaceCopy(namespace, language));

// FC_SEED=<n> replays a property-test failure exactly (fast-check prints the seed on failure).
if (process.env.FC_SEED) {
  const { default: fc } = await import('fast-check');
  fc.configureGlobal({ seed: Number(process.env.FC_SEED) });
}

afterEach(() => {
  vi.useRealTimers();
  vi.doUnmock('@/lib/auth/request-auth');
  // Mail mocks must never leak between files.
  vi.doUnmock('@/lib/sendgrid');
  vi.doUnmock('@/lib/sendgrid-transport');
});
