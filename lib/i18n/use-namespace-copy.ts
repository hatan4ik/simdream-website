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
/** Tracks non-Hebrew namespace loads that failed even after retry so callers can surface recovery UI. */
const failedNamespaces = new Set<string>();
const failureListeners = new Set<() => void>();
const retryListeners = new Set<(key: string) => void>();

function notifyFailureListeners(): void {
  for (const listener of failureListeners) listener();
}

function notifyRetryListeners(key: string): void {
  for (const listener of retryListeners) listener(key);
}

function subscribeNamespaceFailures(listener: () => void): () => void {
  failureListeners.add(listener);
  return () => {
    failureListeners.delete(listener);
  };
}

function getNamespaceLoadFailed(namespace: CopyNamespace, language: Language): boolean {
  return failedNamespaces.has(`${namespace}:${language}`);
}

export function retryNamespaceCopy<K extends CopyNamespace>(
  namespace: K,
  language: Language
): Promise<NamespaceCopyMap[K] | null> {
  const key = `${namespace}:${language}`;
  if (failedNamespaces.delete(key)) notifyFailureListeners();
  return fetchNamespaceCopy(namespace, language).then((res) => {
    if (res !== null) notifyRetryListeners(key);
    return res;
  });
}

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

  const fetchOnce = async (): Promise<NamespaceCopyMap[K] | null> => {
    try {
      const res = await fetch(`/data/i18n/ns/${namespace}/${language}.json`);
      if (!res.ok) return null;
      return (await res.json()) as NamespaceCopyMap[K];
    } catch {
      return null;
    }
  };

  const task = fetchOnce()
    .then(async (parsed) => parsed ?? (await fetchOnce()))
    .then((parsed) => {
      if (parsed !== null) {
        writeCachedNamespaceCopy(namespace, language, parsed);
        if (failedNamespaces.delete(key)) notifyFailureListeners();
        return parsed;
      }
      if (language !== 'he' && !failedNamespaces.has(key)) {
        failedNamespaces.add(key);
        notifyFailureListeners();
      }
      return null;
    })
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
    const key = `${namespace}:${language}`;
    const onRetry = (retriedKey: string) => {
      if (retriedKey !== key) return;
      const cached = readCachedNamespaceCopy(namespace, language);
      if (cached !== undefined) setLoaded({ language, copy: cached });
    };
    retryListeners.add(onRetry);
    return () => {
      retryListeners.delete(onRetry);
    };
  }, [language, namespace]);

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
    void fetchNamespaceCopy(namespace, language).then(async (fetched) => {
      if (cancelled) return;
      if (fetched !== null) {
        setLoaded({ language, copy: fetched });
        return;
      }
      if (keepStaleWhileLoading && language !== 'he' && language !== 'en') {
        const englishFallback = await fetchNamespaceCopy(namespace, 'en');
        if (!cancelled && englishFallback !== null) {
          setLoaded({ language: 'en', copy: englishFallback });
        }
      }
    });
    return () => {
      cancelled = true;
    };
  }, [enabled, initialCopy, initialLanguage, isPreResolved, language, namespace]);

  const current = resolveSync(language);
  if (current !== null) return current;
  if (!enabled) return null;
  if (keepStaleWhileLoading) {
    // Avoid silently presenting stale Hebrew copy as the final state when a non-Hebrew bundle failed.
    if (loaded?.language === language) return loaded.copy;
    if (language !== 'he' && getNamespaceLoadFailed(namespace, language)) {
      return loaded?.language === 'en' ? loaded.copy : loaded?.copy ?? initialCopy ?? null;
    }
    return loaded?.copy ?? initialCopy ?? null;
  }
  return loaded?.language === language ? loaded.copy : null;
}

/** Reactive failure indicator for a single namespace/locale bundle (true after retry is exhausted). */
export function useNamespaceLoadFailure(namespace: CopyNamespace, language: Language): boolean {
  const [failed, setFailed] = useState(() => getNamespaceLoadFailed(namespace, language));
  useEffect(() => {
    setFailed(getNamespaceLoadFailed(namespace, language));
    return subscribeNamespaceFailures(() => {
      setFailed(getNamespaceLoadFailed(namespace, language));
    });
  }, [namespace, language]);
  return failed;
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
