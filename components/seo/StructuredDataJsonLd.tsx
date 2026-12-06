import React from 'react';
import type { Language } from '@/lib/i18n/languages';
import { buildSiteStructuredData, serializeJsonLd } from '@/lib/seo/structured-data';

/**
 * Site-wide Schema.org JSON-LD knowledge graph (LocalBusiness, offer catalogues, WebSite)
 * for Google Local Pack, rich results and AI search engines. Rendered once in the root
 * layout, localized to the active request language. Every value comes from the registries
 * through `lib/seo/structured-data.ts` (AGENTS.md §8); route-specific markup such as
 * FAQPage lives beside its visible content.
 */
const SERIALIZED_BY_LANGUAGE = new Map<Language, string>();

function serializedGraphFor(language: Language): string {
  const cached = SERIALIZED_BY_LANGUAGE.get(language);
  if (cached) return cached;
  const json = serializeJsonLd(buildSiteStructuredData(undefined, language));
  SERIALIZED_BY_LANGUAGE.set(language, json);
  return json;
}

export function StructuredDataJsonLd({
  nonce,
  language = 'en',
}: {
  nonce?: string;
  language?: Language;
}) {
  return (
    <script
      nonce={nonce}
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serializedGraphFor(language) }}
    />
  );
}
