import React from 'react';
import type { Language } from '@/lib/i18n/languages';
import type { SeoPageKey } from '@/lib/seo/locales';
import { buildPageGraphStructuredData } from '@/lib/seo/page-structured-data';
import { serializeJsonLd } from '@/lib/seo/structured-data';

const SERIALIZED_CACHE = new Map<string, string>();

function serializedPageGraphFor(pageKey: Exclude<SeoPageKey, 'home'>, language: Language): string {
  const cacheKey = `${language}:${pageKey}`;
  const cached = SERIALIZED_CACHE.get(cacheKey);
  if (cached) return cached;
  const json = serializeJsonLd(buildPageGraphStructuredData(pageKey, language));
  SERIALIZED_CACHE.set(cacheKey, json);
  return json;
}

/**
 * Route-level Schema.org `@graph` (localized `BreadcrumbList` plus domain entities such as
 * `Course` on `/ground-school`, `Service`/`OfferCatalog` on `/gifts`, `/subscriptions`,
 * `/fear-of-flying`, `/workshops`, and `AboutPage`/`ContactPage`).
 */
export function PageJsonLd({
  pageKey,
  language = 'he',
  nonce,
}: {
  pageKey: Exclude<SeoPageKey, 'home'>;
  language?: Language;
  nonce?: string;
}) {
  return (
    <script
      nonce={nonce}
      type="application/ld+json"
      data-page-jsonld={pageKey}
      dangerouslySetInnerHTML={{ __html: serializedPageGraphFor(pageKey, language) }}
    />
  );
}
