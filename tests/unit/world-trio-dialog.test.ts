import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

const mockState = { language: 'en' as const, isRTL: false };

vi.mock('next/navigation', () => ({
  usePathname: () => '/en/book',
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock('@/lib/i18n/language-context', () => ({
  useLanguage: () => ({
    language: mockState.language,
    isRTL: mockState.isRTL,
  }),
}));

import { FLIGHT_ADDONS, SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { WORLD_ROUTES } from '@/lib/data/experience-routes';
import { resolveNamespaceCopy } from '@/lib/i18n/namespace-registry';
import { setNamespaceFallbackForTests } from '@/lib/i18n/use-namespace-copy';
import type { Language } from '@/lib/i18n/translations';
import { WorldTrioDialog } from '@/components/experiences/WorldTrioDialog';
import { WorldTrioDialogBody } from '@/components/experiences/WorldTrioDialogBody';
import { WorldTrioTrigger } from '@/components/experiences/WorldTrioTrigger';
import {
  WORLD_TRIO_ADDON_IDS,
  WORLD_TRIO_MODAL_COPY,
  isWorldTrioAddonId,
  packageHasWorldTrio,
} from '@/components/experiences/world-trio-modal-copy';

const LOCALES: Language[] = ['he', 'en', 'ru', 'fr', 'ar', 'es', 'de'];
const HEBREW = /[\u0590-\u05FF]/;
const ARABIC = /[\u0600-\u06FF]/;
const FORBIDDEN: Record<Language, RegExp[]> = {
  he: [ARABIC],
  ar: [HEBREW],
  en: [HEBREW, ARABIC],
  ru: [HEBREW, ARABIC],
  fr: [HEBREW, ARABIC],
  es: [HEBREW, ARABIC],
  de: [HEBREW, ARABIC],
};

describe('World Trio explainer modal and triggers', () => {
  it('stays in exact sync with bookable World Trio routes in catalog', () => {
    const routeAddonIds = WORLD_ROUTES.filter((r) => r.addonId).map((r) => r.addonId as string);
    const catalogTrioIds = FLIGHT_ADDONS.filter((a) => /\bTrio\b/.test(a.name)).map((a) => a.id);
    expect([...WORLD_TRIO_ADDON_IDS].sort()).toEqual([...routeAddonIds].sort());
    expect([...WORLD_TRIO_ADDON_IDS].sort()).toEqual([...catalogTrioIds].sort());
    expect(isWorldTrioAddonId('addon-extreme-airports')).toBe(true);
    expect(isWorldTrioAddonId('addon-cold-dark')).toBe(false);
  });

  it('matches only 60m+ recreational packages for packageHasWorldTrio', () => {
    for (const pkg of SIMULATOR_PACKAGES) {
      const expected = pkg.category === 'recreational' && pkg.durationMinutes >= 60;
      expect(packageHasWorldTrio(pkg), pkg.id).toBe(expected);
    }
  });

  it('provides clean, script-safe, debranded copy for all 7 locales', () => {
    for (const locale of LOCALES) {
      const copy = WORLD_TRIO_MODAL_COPY[locale];
      for (const [key, value] of Object.entries(copy)) {
        expect(value.trim().length, `${locale}.${key}`).toBeGreaterThan(0);
        expect(value.toLowerCase(), `${locale}.${key}`).not.toContain('wix');
        for (const forbidden of FORBIDDEN[locale]) {
          expect(forbidden.test(value), `${locale}.${key} leaked script`).toBe(false);
        }
      }
    }
  });

  it('renders nothing when WorldTrioDialog is closed', () => {
    const html = renderToStaticMarkup(
      React.createElement(WorldTrioDialog, { open: false, onClose: vi.fn() })
    );
    expect(html).toBe('');
  });

  it('renders focused Trio mode with 3 ICAO codes, captain note, and new-tab guide link', () => {
    const html = renderToStaticMarkup(
      React.createElement(WorldTrioDialogBody, {
        initialAddonId: 'addon-extreme-airports',
        openGuideInNewTab: true,
        onClose: vi.fn(),
      })
    );
    expect(html).toContain('data-world-trio-focused="route-extreme-airports"');
    expect(html).toContain('<bdi dir="ltr"');
    expect(html).toContain('VQPR');
    expect(html).toContain('VHHX');
    expect(html).toContain('LOWI');
    expect(html).toContain(WORLD_TRIO_MODAL_COPY.en.browseAllTrios);
    expect(html).toContain('/experiences#world-routes');
    expect(html).toContain('target="_blank"');
  });

  it('renders catalog mode with explainer pillars, region filters, and in-tab guide link', () => {
    const html = renderToStaticMarkup(
      React.createElement(WorldTrioDialogBody, {
        initialAddonId: null,
        openGuideInNewTab: false,
        onClose: vi.fn(),
      })
    );
    expect(html).toContain('data-world-trio-catalog');
    expect(html).toContain('VQPR');
    expect(html).toContain('/experiences#world-routes');
    expect(html).not.toContain('target="_blank"');
  });

  it('renders a loading skeleton without Hebrew flash when non-Hebrew experiences namespace is not yet loaded', () => {
    setNamespaceFallbackForTests(null);
    mockState.language = 'fr' as unknown as 'en';
    try {
      const html = renderToStaticMarkup(
        React.createElement(WorldTrioDialogBody, {
          initialAddonId: null,
          openGuideInNewTab: false,
          onClose: vi.fn(),
        })
      );
      expect(html).toContain('data-world-trio-loading');
      expect(html).not.toMatch(HEBREW);
    } finally {
      mockState.language = 'en';
      setNamespaceFallbackForTests((namespace, language) => resolveNamespaceCopy(namespace, language));
    }
  });

  it('renders context-specific trigger labels for general vs focused Trio triggers', () => {
    const generalHtml = renderToStaticMarkup(React.createElement(WorldTrioTrigger, {}));
    const focusedHtml = renderToStaticMarkup(
      React.createElement(WorldTrioTrigger, { addonId: 'addon-extreme-airports' })
    );
    expect(generalHtml).toContain('data-world-trio-trigger="general"');
    expect(generalHtml).toContain(WORLD_TRIO_MODAL_COPY.en.whatIsWorldTrio);
    expect(focusedHtml).toContain('data-world-trio-trigger="addon-extreme-airports"');
    expect(focusedHtml).toContain(WORLD_TRIO_MODAL_COPY.en.inspectTrioRoute.replace('&', '&amp;'));
  });
});
