import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

const mockState = vi.hoisted(() => ({
  routedLocale: null as string | null,
  pathname: '/experiences',
}));

vi.mock('next/headers', () => ({
  headers: async () => new Headers(mockState.routedLocale ? { 'x-simdream-locale': mockState.routedLocale } : {}),
}));

vi.mock('next/navigation', () => ({
  usePathname: () => mockState.pathname,
  useSearchParams: () => new URLSearchParams(),
}));

import ExperiencesPage from '@/app/(public)/experiences/page';
import { EXPERIENCES_NAMESPACE_COPY } from '@/lib/data/experience-routes-namespace';
import { SUBSCRIPTION_SECTION_COPY } from '@/lib/data/subscription-passes';
import { LanguageProvider } from '@/lib/i18n/language-context';
import type { Language } from '@/lib/i18n/languages';
import { resolveNamespaceCopy } from '@/lib/i18n/namespace-registry';
import { getServerLocaleBundle } from '@/lib/i18n/server-locale';
import { translations } from '@/lib/i18n/translations';
import { setNamespaceFallbackForTests } from '@/lib/i18n/use-namespace-copy';

const HEBREW = /[\u0590-\u05FF]/;

function decodeHtmlEntities(html: string): string {
  return html
    .replaceAll('&#x27;', "'")
    .replaceAll('&quot;', '"')
    .replaceAll('&amp;', '&');
}

async function renderExperiencesSsr(locale: Language): Promise<string> {
  mockState.routedLocale = locale === 'he' ? null : locale;
  mockState.pathname = locale === 'he' ? '/experiences' : `/${locale}/experiences`;

  // Disable the unit-test namespace fallback so SSR must rely on the Server Component's
  // `getServerNamespaceCopy('experiences', initialLanguage)` slice, matching production.
  setNamespaceFallbackForTests(null);
  const pageElement = await ExperiencesPage();
  return decodeHtmlEntities(
    renderToStaticMarkup(
      React.createElement(LanguageProvider, {
        initialLanguage: locale,
        routedLanguage: locale === 'he' ? undefined : locale,
        initialBundle: getServerLocaleBundle(locale),
        children: pageElement,
      })
    )
  );
}

describe('/<lang>/experiences Server Component SSR', () => {
  afterEach(() => {
    setNamespaceFallbackForTests((namespace, language) => resolveNamespaceCopy(namespace, language));
  });

  it('renders /en/experiences directly in English on SSR with zero Hebrew flash', async () => {
    const html = await renderExperiencesSsr('en');
    const enExperiences = EXPERIENCES_NAMESPACE_COPY.en;

    expect(html).toContain(translations.en.experiences.title);
    expect(html).toContain(translations.en.experiences.subtitle);
    expect(html).toContain(translations.en.packages['pkg-captain-60'].title);
    expect(html).toContain(SUBSCRIPTION_SECTION_COPY.en.title);
    expect(html).toContain(enExperiences.section.title);
    expect(html).toContain(enExperiences.routes['route-extreme-airports'].title);
    expect(html).toContain(enExperiences.adventures['adventure-dead-sea-low-pass'].title);
    expect(html).not.toMatch(HEBREW);
  });

  it('renders /ru/experiences directly in Russian on SSR with zero Hebrew flash', async () => {
    const html = await renderExperiencesSsr('ru');
    const ruExperiences = EXPERIENCES_NAMESPACE_COPY.ru;

    expect(html).toContain(translations.ru.experiences.title);
    expect(html).toContain(translations.ru.experiences.subtitle);
    expect(html).toContain(translations.ru.packages['pkg-captain-60'].title);
    expect(html).toContain(SUBSCRIPTION_SECTION_COPY.ru.title);
    expect(html).toContain(ruExperiences.section.title);
    expect(html).toContain(ruExperiences.routes['route-extreme-airports'].title);
    expect(html).toContain(ruExperiences.adventures['adventure-dead-sea-low-pass'].title);
    expect(html).not.toMatch(HEBREW);
  });

  it('renders /ar/experiences in Arabic RTL with zero Hebrew flash and Bidi-isolated numbers', async () => {
    const html = await renderExperiencesSsr('ar');
    const arExperiences = EXPERIENCES_NAMESPACE_COPY.ar;

    expect(html).toContain(translations.ar.experiences.title);
    expect(html).toContain(translations.ar.experiences.subtitle);
    expect(html).toContain(translations.ar.packages['pkg-captain-60'].title);
    expect(html).toContain(SUBSCRIPTION_SECTION_COPY.ar.title);
    expect(html).toContain(arExperiences.section.title);
    expect(html).toContain(arExperiences.routes['route-extreme-airports'].title);
    expect(html).toContain(arExperiences.adventures['adventure-dead-sea-low-pass'].title);
    expect(html).toContain('<bdi dir="ltr" class="tabular-nums">10 × 60</bdi>');
    expect(html).toMatch(/<bdi dir="ltr">\$\d+ USD<\/bdi>/);
    expect(html).not.toMatch(HEBREW);
  });

  it('keeps default /experiences rendering in Hebrew on SSR', async () => {
    const html = await renderExperiencesSsr('he');

    expect(html).toContain(translations.he.experiences.title);
    expect(html).toContain(EXPERIENCES_NAMESPACE_COPY.he.section.title);
    expect(html).toContain(EXPERIENCES_NAMESPACE_COPY.he.routes['route-extreme-airports'].title);
  });
});
