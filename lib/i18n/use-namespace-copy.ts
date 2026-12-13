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

function getNamespaceMap<K extends CopyNamespace>(namespace: K): Map<Language, NamespaceCopyMap[K]> {
  let map = namespaceCache.get(namespace);
  if (!map) {
    map = new Map<Language, unknown>();
    namespaceCache.set(namespace, map);
  }
  return map as Map<Language, NamespaceCopyMap[K]>;
}

async function fetchNamespaceCopy<K extends CopyNamespace>(
  namespace: K,
  language: Language
): Promise<NamespaceCopyMap[K] | null> {
  const cached = getNamespaceMap(namespace).get(language);
  if (cached !== undefined) return cached;

  const key = `${namespace}:${language}`;
  const pending = inflightNamespaces.get(key);
  if (pending) return pending as Promise<NamespaceCopyMap[K] | null>;

  const task = fetch(`/data/i18n/ns/${namespace}/${language}.json`)
    .then(async (res) => {
      if (!res.ok) return null;
      const parsed = (await res.json()) as NamespaceCopyMap[K];
      getNamespaceMap(namespace).set(language, parsed);
      return parsed;
    })
    .catch(() => null)
    .finally(() => {
      inflightNamespaces.delete(key);
    });

  inflightNamespaces.set(key, task);
  return task;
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
  if (initialCopy !== undefined && initialLanguage !== undefined) {
    getNamespaceMap(namespace).set(initialLanguage, initialCopy);
  }

  const isPreResolved = initialCopy !== undefined && initialLanguage === undefined;

  const [loaded, setLoaded] = useState<{ language: Language; copy: NamespaceCopyMap[K] } | null>(() => {
    if (isPreResolved) return { language, copy: initialCopy };
    const cached = getNamespaceMap(namespace).get(language);
    if (cached !== undefined) return { language, copy: cached };
    if (testNamespaceFallbackResolver) {
      const resolved = testNamespaceFallbackResolver(namespace, language);
      getNamespaceMap(namespace).set(language, resolved);
      return { language, copy: resolved };
    }
    if (initialCopy !== undefined) return { language: initialLanguage ?? language, copy: initialCopy };
    throw new Error(`useNamespaceCopy(${namespace}) requires initialCopy for ${language}.`);
  });

  useEffect(() => {
    if (isPreResolved) return;
    const cached = getNamespaceMap(namespace).get(language);
    if (cached !== undefined) {
      setLoaded((prev) => (prev?.language === language && prev.copy === cached ? prev : { language, copy: cached }));
      return;
    }
    if (testNamespaceFallbackResolver) {
      const resolved = testNamespaceFallbackResolver(namespace, language);
      getNamespaceMap(namespace).set(language, resolved);
      setLoaded({ language, copy: resolved });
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
  }, [isPreResolved, language, namespace]);

  if (isPreResolved) return initialCopy;

  const cached = getNamespaceMap(namespace).get(language);
  if (cached !== undefined) return cached;

  if (testNamespaceFallbackResolver) {
    const resolved = testNamespaceFallbackResolver(namespace, language);
    getNamespaceMap(namespace).set(language, resolved);
    return resolved;
  }

  if (loaded) return loaded.copy;
  if (initialCopy !== undefined) return initialCopy;
  throw new Error(`useNamespaceCopy(${namespace}) requires initialCopy for ${language}.`);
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
  const [loaded, setLoaded] = useState<{ language: Language; copy: NamespaceCopyMap[K] } | null>(() => {
    if (!enabled) return null;
    const cached = getNamespaceMap(namespace).get(language);
    if (cached !== undefined) return { language, copy: cached };
    if (testNamespaceFallbackResolver) {
      const resolved = testNamespaceFallbackResolver(namespace, language);
      getNamespaceMap(namespace).set(language, resolved);
      return { language, copy: resolved };
    }
    return null;
  });

  useEffect(() => {
    if (!enabled) return;
    const cached = getNamespaceMap(namespace).get(language);
    if (cached !== undefined) {
      setLoaded((prev) => (prev?.language === language && prev.copy === cached ? prev : { language, copy: cached }));
      return;
    }
    if (testNamespaceFallbackResolver) {
      const resolved = testNamespaceFallbackResolver(namespace, language);
      getNamespaceMap(namespace).set(language, resolved);
      setLoaded({ language, copy: resolved });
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
  }, [enabled, language, namespace]);

  if (!enabled) return null;
  const cached = getNamespaceMap(namespace).get(language);
  if (cached !== undefined) return cached;
  if (testNamespaceFallbackResolver) {
    const resolved = testNamespaceFallbackResolver(namespace, language);
    getNamespaceMap(namespace).set(language, resolved);
    return resolved;
  }
  return loaded?.language === language ? loaded.copy : null;
}
