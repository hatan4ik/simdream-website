'use client';

import { useEffect, useState } from 'react';
import { useLanguage } from './language-context';
import type { Language } from './languages';
import type { CopyNamespace, NamespaceCopyMap } from './namespace-registry';

type NamespaceFallbackResolver = <K extends CopyNamespace>(
  namespace: K,
  language: Language
) => NamespaceCopyMap[K];

/** Client-side cache of already-seeded or fetched per-namespace JSON bundles. */
const namespaceCache = new Map<CopyNamespace, Map<Language, unknown>>();
const inflightNamespaces = new Map<string, Promise<unknown | null>>();

/** Test-only synchronous fallback registered by `tests/support/vitest.setup.ts`. */
let testNamespaceFallbackResolver: NamespaceFallbackResolver | null = null;

export function setNamespaceFallbackForTests(resolver: NamespaceFallbackResolver | null): void {
  testNamespaceFallbackResolver = resolver;
}

function readCachedNamespaceCopy<K extends CopyNamespace>(
  namespace: K,
  language: Language
): NamespaceCopyMap[K] | undefined {
  return namespaceCache.get(namespace)?.get(language) as NamespaceCopyMap[K] | undefined;
}

function writeCachedNamespaceCopy<K extends CopyNamespace>(
  namespace: K,
  language: Language,
  copy: NamespaceCopyMap[K]
): void {
  let map = namespaceCache.get(namespace);
  if (!map) {
    map = new Map<Language, unknown>();
    namespaceCache.set(namespace, map);
  }
  map.set(language, copy);
}

export async function fetchNamespaceCopy<K extends CopyNamespace>(
  namespace: K,
  language: Language
): Promise<NamespaceCopyMap[K] | null> {
  const cached = readCachedNamespaceCopy(namespace, language);
  if (cached !== undefined) return cached;

  if (testNamespaceFallbackResolver) {
    const resolved = testNamespaceFallbackResolver(namespace, language);
    writeCachedNamespaceCopy(namespace, language, resolved);
    return resolved;
  }

  const key = `${namespace}:${language}`;
  const pending = inflightNamespaces.get(key);
  if (pending) return pending as Promise<NamespaceCopyMap[K] | null>;

  const task = fetch(`/data/i18n/ns/${namespace}/${language}.json`)
    .then(async (res) => {
      if (!res.ok) return null;
      const parsed = (await res.json()) as NamespaceCopyMap[K];
      writeCachedNamespaceCopy(namespace, language, parsed);
      return parsed;
    })
    .catch(() => null)
    .finally(() => {
      inflightNamespaces.delete(key);
    });

  inflightNamespaces.set(key, task);
  return task;
}

function useNamespaceCopyState<K extends CopyNamespace>(
  namespace: K,
  language: Language,
  enabled: boolean,
  keepStaleWhileLoading: boolean,
  initialLanguage?: Language,
  initialCopy?: NamespaceCopyMap[K]
): NamespaceCopyMap[K] | null {
  const isPreResolved = initialCopy !== undefined && initialLanguage === undefined;

  const resolveSync = (targetLanguage: Language): NamespaceCopyMap[K] | null => {
    if (!enabled) return null;
    if (isPreResolved) return initialCopy;
    const cached = readCachedNamespaceCopy(namespace, targetLanguage);
    if (cached !== undefined) return cached;
    if (initialCopy !== undefined && initialLanguage === targetLanguage) return initialCopy;
    if (testNamespaceFallbackResolver) return testNamespaceFallbackResolver(namespace, targetLanguage);
    return null;
  };

  const [loaded, setLoaded] = useState<{ language: Language; copy: NamespaceCopyMap[K] } | null>(() => {
    const sync = resolveSync(language);
    if (sync !== null) return { language, copy: sync };
    if (enabled && keepStaleWhileLoading && initialCopy !== undefined) {
      return { language: initialLanguage ?? language, copy: initialCopy };
    }
    return null;
  });

  useEffect(() => {
    if (initialCopy !== undefined && initialLanguage !== undefined) {
      writeCachedNamespaceCopy(namespace, initialLanguage, initialCopy);
    }
    if (!enabled || isPreResolved) return;

    const cached = readCachedNamespaceCopy(namespace, language);
    if (cached !== undefined) {
      setLoaded((prev) => (prev?.language === language && prev.copy === cached ? prev : { language, copy: cached }));
      return;
    }
    if (initialCopy !== undefined && initialLanguage === language) {
      setLoaded((prev) => (prev?.language === language && prev.copy === initialCopy ? prev : { language, copy: initialCopy }));
      return;
    }
    if (testNamespaceFallbackResolver) {
      const resolved = testNamespaceFallbackResolver(namespace, language);
      writeCachedNamespaceCopy(namespace, language, resolved);
      setLoaded((prev) => (prev?.language === language && prev.copy === resolved ? prev : { language, copy: resolved }));
      return;
    }

    let cancelled = false;
    void fetchNamespaceCopy(namespace, language).then((fetched) => {
      if (!cancelled && fetched !== null) {
        setLoaded({ language, copy: fetched });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [enabled, initialCopy, initialLanguage, isPreResolved, language, namespace]);

  const current = resolveSync(language);
  if (current !== null) return current;
  if (!enabled) return null;
  if (keepStaleWhileLoading) return loaded?.copy ?? initialCopy ?? null;
  return loaded?.language === language ? loaded.copy : null;
}

/**
 * Resolves localized copy for an explicit `language` prop without requiring `LanguageProvider`.
 *
 * - Pass `(namespace, language, initialLanguage, initialCopy)` when receiving an SSR slice for `initialLanguage`.
 * - Pass `(namespace, language, undefined, resolvedCopy)` when a parent already resolved copy for `language`.
 * - Omit `initialCopy` only in unit tests where `setNamespaceFallbackForTests` is registered.
 */
export function useNamespaceCopyForLanguage<K extends CopyNamespace>(
  namespace: K,
  language: Language,
  initialLanguage?: Language,
  initialCopy?: NamespaceCopyMap[K]
): NamespaceCopyMap[K] {
  const resolved = useNamespaceCopyState(namespace, language, true, true, initialLanguage, initialCopy);
  if (resolved === null) {
    throw new Error(`useNamespaceCopy(${namespace}) requires initialCopy for ${language}.`);
  }
  return resolved;
}

/**
 * Resolves per-locale copy for a registered namespace using `useLanguage()`.
 * Seeds the in-memory cache with the SSR-provided `initialCopy` for `initialLanguage`,
 * and only fetches `/data/i18n/ns/<namespace>/<lang>.json` when the visitor switches languages.
 */
export function useNamespaceCopy<K extends CopyNamespace>(
  namespace: K,
  initialLanguage?: Language,
  initialCopy?: NamespaceCopyMap[K]
): NamespaceCopyMap[K] {
  const { language } = useLanguage();
  return useNamespaceCopyForLanguage(namespace, language, initialLanguage, initialCopy);
}

/**
 * Lazily loads a single-locale namespace bundle only when `enabled` is true, returning `null`
 * until the requested locale is available so non-Hebrew visitors never see a Hebrew flash.
 */
export function useOptionalNamespaceCopy<K extends CopyNamespace>(
  namespace: K,
  language: Language,
  enabled = true
): NamespaceCopyMap[K] | null {
  return useNamespaceCopyState(namespace, language, enabled, false);
}
