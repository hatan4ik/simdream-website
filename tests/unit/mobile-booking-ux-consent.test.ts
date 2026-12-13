import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { BookingViewSwitcher } from '@/components/booking/BookingViewSwitcher';
import { ConsentBlock } from '@/components/booking/ConsentBlock';
import type { BookingConsent } from '@/components/booking/hooks';
import { PackageInclusionsDialog } from '@/components/scheduler/PackageInclusionsDialog';
import { PackageSelectorStrip } from '@/components/scheduler/PackageSelectorStrip';
import { SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { BOOKING_BLUEPRINT_COPY } from '@/lib/i18n/booking-blueprint-copy';
import { LanguageProvider } from '@/lib/i18n/language-context';
import { translations, type Language } from '@/lib/i18n/translations';
import { CONSENT_COPY, CONSENT_LINKS, splitConsentLabel } from '@/lib/legal';
import { SCHEDULER_STEP1_COPY } from '@/lib/scheduler/package-selector-copy';

const ALL_LANGUAGES: readonly Language[] = ['he', 'en', 'ru', 'fr', 'ar', 'es', 'de'];

function renderInLanguage(language: Language, element: React.ReactElement): string {
  return renderToStaticMarkup(
    React.createElement(LanguageProvider, { initialLanguage: language, children: element })
  );
}

describe('BookingViewSwitcher mobile visibility', () => {
  it('hides the mode-switcher pill container on mobile (< sm) while preserving both desktop buttons', () => {
    const html = renderInLanguage(
      'en',
      React.createElement(BookingViewSwitcher, { mode: 'wizard', onChange: vi.fn() })
    );

    expect(html).toContain('class="hidden sm:inline-flex');
    expect(html).toContain('data-testid="booking-mode-express"');
    expect(html).toContain('data-testid="booking-mode-guided"');
    expect(html).toContain('data-booking-view="storefront"');
    expect(html).toContain('data-booking-view="wizard"');
    // Stale mobile subtitle advertising Express Shop must not render.
    expect(html).not.toContain(translations.en.booking.storefrontSubtitle);
  });
});

describe('PackageSelectorStrip per-card (i) button and selected-card pill', () => {
  const packages = SIMULATOR_PACKAGES.filter((pkg) => pkg.category === 'recreational').slice(0, 3);
  const selectedPackage = packages[1]!;

  function renderStrip(language: Language, isRTL = false): string {
    return renderInLanguage(
      language,
      React.createElement(PackageSelectorStrip, {
        options: packages.map((pkg) => ({
          pkg,
          isSelected: pkg.id === selectedPackage.id,
          isSoldOut: false,
          fromPriceIls: pkg.priceIls,
        })),
        selectedPackage,
        onSelectPackage: vi.fn(),
        onOpenBlueprint: vi.fn(),
        language,
        isRTL,
        copy: SCHEDULER_STEP1_COPY[language],
        whatIncludedBtn: "See what's included",
      })
    );
  }

  it('renders a non-nested sibling (i) button on every card and an inline pill only on the selected card', () => {
    const html = renderStrip('en');

    // Never nest a <button> inside another <button> (WCAG / axe-core invariant).
    const nestedButtons = html.match(/<button\b[^>]*>(?:(?!<\/button>)[\s\S])*<button\b/g);
    expect(nestedButtons).toBeNull();

    // Every card has both its primary selection button and its sibling (i) info button.
    for (const pkg of packages) {
      expect(html).toContain(`data-package-id="${pkg.id}"`);
      expect(html).toContain(`data-package-info="${pkg.id}"`);
    }

    // Only the selected card renders the inline "What's included" pill CTA, hidden on desktop (sm:hidden).
    expect(html).toContain(`class="px-3 pb-3 pt-1 sm:hidden"><button type="button" data-package-included-cta="${selectedPackage.id}"`);
    for (const pkg of packages) {
      if (pkg.id !== selectedPackage.id) {
        expect(html).not.toContain(`data-package-included-cta="${pkg.id}"`);
      }
    }

    // Distant top-right header CTA is hidden on mobile (< sm) and kept on desktop (sm+).
    expect(html).toContain('class="hidden sm:inline-flex min-h-11');
    // Card content reserves end padding so the top-end (i) icon never overlaps card text in LTR or RTL.
    expect(html).toContain('pe-11');
  });

  it('mirrors the selected-card chevron in RTL', () => {
    const rtlHtml = renderStrip('he', true);
    expect(rtlHtml).toContain('rotate-180');
    expect(rtlHtml).toContain(`data-package-included-cta="${selectedPackage.id}"`);
  });
});

describe('PackageInclusionsDialog valid HTML nesting', () => {
  it('never nests a <div> inside a <span> when rendering World Trio packages', () => {
    const pkgWithTrio = SIMULATOR_PACKAGES.find((pkg) => pkg.id === 'pkg-ultimate-90')!;
    const html = renderInLanguage(
      'en',
      React.createElement(PackageInclusionsDialog, {
        pkg: pkgWithTrio,
        copy: BOOKING_BLUEPRINT_COPY.en,
        isRTL: false,
        onClose: vi.fn(),
        onSelect: vi.fn(),
        overlayClassName: '',
        panelClassName: '',
      })
    );

    expect(html).toContain('data-world-trio-trigger');
    expect(html).toContain('<span class="mt-1 block">');
    // Match any <span> opening that hits a <div before closing </span>.
    const divInsideSpan = html.match(/<span\b[^>]*>(?:(?!<\/span>)[\s\S])*<div\b/g);
    expect(divInsideSpan).toBeNull();
  });
});

describe('ConsentBlock unified checkout consent', () => {
  const uncheckedConsent: BookingConsent = {
    id: 'test-consent-rules',
    checked: false,
    error: '',
    setRules: vi.fn(),
    validate: vi.fn(() => null),
  };

  it.each(ALL_LANGUAGES)(
    'renders exactly one unchecked checkbox with rules, refunds, privacy and media links in order (%s)',
    (language) => {
      const html = renderInLanguage(
        language,
        React.createElement(ConsentBlock, { consent: uncheckedConsent })
      );

      // Exactly one checkbox and zero media-release secondary checkbox blocks.
      expect(html.match(/type="checkbox"/g)).toHaveLength(1);
      expect(html).toContain('data-consent-agreement="rules"');
      expect(html).not.toContain('data-consent-agreement="media"');
      expect(html).not.toContain('checked=""');

      // All 4 links appear in order: rules -> refunds -> privacy -> media (/rules#media-release).
      const linkKeys = [...html.matchAll(/data-consent-link="([^"]+)"/g)].map((match) => match[1]);
      expect(linkKeys).toEqual(['rules', 'refunds', 'privacy', 'media']);

      expect(html).toContain('href="/rules#media-release"');
    }
  );

  it('maps CONSENT_LINKS.media to /rules#media-release and splits all four tokens in every locale', () => {
    expect(CONSENT_LINKS.media).toBe('/rules#media-release');
    for (const language of ALL_LANGUAGES) {
      const parts = splitConsentLabel(CONSENT_COPY[language].rules);
      const keys = parts
        .filter((part): part is { type: 'link'; key: 'rules' | 'refunds' | 'privacy' | 'media'; text: string } => part.type === 'link')
        .map((part) => part.key);
      expect(keys, language).toEqual(['rules', 'refunds', 'privacy', 'media']);
    }
  });
});
