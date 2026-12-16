import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { BookingViewSwitcher } from '@/components/booking/BookingViewSwitcher';
import { ConsentBlock } from '@/components/booking/ConsentBlock';
import type { BookingConsent } from '@/components/booking/hooks';
import { PackageInclusionsDialog } from '@/components/scheduler/PackageInclusionsDialog';
import { PackageSelectorStrip } from '@/components/scheduler/PackageSelectorStrip';
import {
  CHECKOUT_EXTRAS_COPY,
  WIX_CART_NOTE_MAX_LENGTH,
  birthdayDateBounds,
  birthdayStatusKind,
  buildWixConsentNote,
  evaluateBirthdayField,
  findBookingBlocker,
  resolveBirthdayDiscountBaseIls,
  resolveBirthdayPathMode,
  type BirthdayFieldInputs,
} from '@/lib/booking/client';
import { SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import {
  BIRTHDAY_MAX_PILOT_AGE_YEARS,
  BIRTHDAY_MIN_PILOT_AGE_YEARS,
  addDays,
  evaluateBirthdayDiscount,
  formatIsoDate,
  parseIsoDate,
} from '@/lib/discounts/birthday';
import { BOOKING_BLUEPRINT_COPY } from '@/lib/i18n/booking-blueprint-copy';
import { LANGUAGES, type Language } from '@/lib/i18n/translations';
import { CONSENT_VERSION, LEGAL_DOCUMENT_VERSION } from '@/lib/legal';
import { SCHEDULER_STEP1_COPY } from '@/lib/scheduler/package-selector-copy';
import { ALL_LANGUAGES, ARABIC_RE, HEBREW_RE, renderInLanguage } from './_support/i18n-helpers';

// ---------------------------------------------------------------------------
// Checkout extras: birthday preview, Wix consent note, copy & checkout blockers
// ---------------------------------------------------------------------------

const FLIGHT = '2026-11-13';
const TODAY = '2026-11-01';
const field = (overrides: Partial<BirthdayFieldInputs> = {}): BirthdayFieldInputs => ({
  value: '1990-11-25',
  packageId: 'pkg-captain-60',
  flightDate: FLIGHT,
  subtotalIls: 690,
  mode: 'local',
  today: TODAY,
  ...overrides,
});
const dayBefore = (iso: string) => formatIsoDate(addDays(parseIsoDate(iso)!, -1));
const dayAfter = (iso: string) => formatIsoDate(addDays(parseIsoDate(iso)!, 1));

describe('resolveBirthdayPathMode', () => {
  it.each([
    [{ wixAuthoritative: false, isWixSubscriptionRedemption: false }, 'local'],
    [{ wixAuthoritative: true, isWixSubscriptionRedemption: false }, 'wix'],
    [{ wixAuthoritative: true, wixBirthdayPricingProviderEnabled: true, isWixSubscriptionRedemption: false }, 'wix-pricing'],
    [{ wixAuthoritative: false, isWixSubscriptionRedemption: true }, 'subscription'],
    [{ wixAuthoritative: true, isWixSubscriptionRedemption: true }, 'subscription'],
  ] as const)('%j is the %s path', (inputs, mode) => {
    expect(resolveBirthdayPathMode(inputs)).toBe(mode);
  });
});

describe('resolveBirthdayDiscountBaseIls', () => {
  it('uses the full subtotal on local checkout and the flight tier price on native Wix checkout', () => {
    expect(
      resolveBirthdayDiscountBaseIls({ canUseWixNativeCheckout: false, subtotalIls: 940, basePriceIls: 490, effectiveTierPriceIls: 850 })
    ).toBe(940);
    expect(
      resolveBirthdayDiscountBaseIls({ canUseWixNativeCheckout: true, subtotalIls: 940, basePriceIls: 490, effectiveTierPriceIls: 850 })
    ).toBe(850);
    expect(
      resolveBirthdayDiscountBaseIls({ canUseWixNativeCheckout: true, subtotalIls: 780, basePriceIls: 690 })
    ).toBe(690);
    expect(
      resolveBirthdayDiscountBaseIls({ canUseWixNativeCheckout: true, subtotalIls: 1290, basePriceIls: 490, effectiveTierPriceIls: 1200 })
    ).toBe(1200);
  });
});

describe('birthdayDateBounds (the date control min and max)', () => {
  it('never blocks a date the engine accepts, and blocks only dates the engine refuses by more than a day', () => {
    const bounds = birthdayDateBounds(FLIGHT, TODAY)!;
    const verdict = (birthDate: string) => evaluateBirthdayDiscount({ birthDate, flightDate: FLIGHT, today: TODAY });
    expect(verdict(bounds.min).valid || verdict(dayAfter(bounds.min)).valid).toBe(true);
    expect(verdict(dayAfter(bounds.min)).valid).toBe(true);
    expect(verdict(dayBefore(bounds.min)).error).toBe('pilot_too_old');
    expect(bounds.max <= TODAY).toBe(true);
    expect(verdict(dayAfter(bounds.max)).valid).toBe(false);
  });

  it('is derived from the engine constants, not retyped', () => {
    const bounds = birthdayDateBounds('2030-06-10', '2026-11-01')!;
    expect(Number(bounds.min.slice(0, 4))).toBe(2030 - (BIRTHDAY_MAX_PILOT_AGE_YEARS + 1));
    expect(bounds.max).toBe(`${2030 - BIRTHDAY_MIN_PILOT_AGE_YEARS}-06-11`);
  });

  it('never lets the control pass today (only reachable for a flight more than ten years away)', () => {
    expect(birthdayDateBounds('2040-06-10', '2026-11-01')!.max).toBe('2026-11-01');
    expect(birthdayDateBounds(FLIGHT, '2026-11-13')!.max).toBe(`${2026 - BIRTHDAY_MIN_PILOT_AGE_YEARS}-11-14`);
  });

  it('returns nothing for an unusable flight date', () => {
    expect(birthdayDateBounds('soon', TODAY)).toBeNull();
  });
});

describe('evaluateBirthdayField', () => {
  it('is empty and required before a date is entered', () => {
    expect(evaluateBirthdayField(field({ value: '' }))).toMatchObject({ status: 'empty', error: 'required', applied: false, discountIls: 0, birthday: null });
  });

  it('previews the discount with the same engine as the server', () => {
    expect(evaluateBirthdayField(field())).toMatchObject({
      status: 'valid',
      applied: true,
      discountIls: 69,
      reason: 'same_month',
      birthday: { month: 11, day: 25 },
    });
  });

  it('reports the engine error for a bad date', () => {
    expect(evaluateBirthdayField(field({ value: '2020-01-01' }))).toMatchObject({ status: 'invalid', error: 'pilot_too_young', discountIls: 0 });
  });

  it('applies nothing on the Wix-hosted checkout or a subscription redemption, whatever the date', () => {
    expect(evaluateBirthdayField(field({ mode: 'wix' }))).toMatchObject({ status: 'valid', applied: false, discountIls: 0, blockedBy: 'checkout_path' });
    expect(evaluateBirthdayField(field({ mode: 'wix-pricing' }))).toMatchObject({ status: 'valid', applied: true, discountIls: 69 });
    expect(evaluateBirthdayField(field({ mode: 'subscription' }))).toMatchObject({ applied: false, discountIls: 0, blockedBy: 'subscription_redemption' });
  });

  it('follows the flight date: the same birthday earns nothing on another month', () => {
    expect(evaluateBirthdayField(field({ flightDate: '2027-02-10' }))).toMatchObject({ applied: false, reason: 'none' });
  });

  it('applies nothing to the Discounted Promotion or PRO training', () => {
    expect(evaluateBirthdayField(field({ packageId: 'pkg-promo-45', subtotalIls: 490 }))).toMatchObject({ applied: false, blockedBy: 'discounted_promotion' });
    expect(evaluateBirthdayField(field({ packageId: 'pkg-pro-90', subtotalIls: 1285 }))).toMatchObject({ applied: false, blockedBy: 'category_excluded' });
  });

  it('prices both wix-pricing and local birthday preview on subtotalIls (including add-ons)', () => {
    expect(evaluateBirthdayField(field({ mode: 'wix-pricing', subtotalIls: 890 }))).toMatchObject({
      applied: true,
      discountIls: 89,
    });
    expect(evaluateBirthdayField(field({ mode: 'local', subtotalIls: 890 }))).toMatchObject({
      applied: true,
      discountIls: 89,
    });
  });
});

describe('birthdayStatusKind', () => {
  it('shows the banner only where the discount applies', () => {
    expect(birthdayStatusKind(evaluateBirthdayField(field()))).toBe('banner');
  });
  it('explains a date that earns nothing and a package that cannot carry the offer', () => {
    expect(birthdayStatusKind(evaluateBirthdayField(field({ value: '1990-06-15' })))).toBe('not_eligible');
    expect(birthdayStatusKind(evaluateBirthdayField(field({ packageId: 'pkg-pro-90', subtotalIls: 1285 })))).toBe('not_applicable');
  });
  it('highlights the bare Discounted Promotion whatever the date, mode or birth date entered', () => {
    expect(birthdayStatusKind(evaluateBirthdayField(field({ packageId: 'pkg-promo-45', subtotalIls: 490 })))).toBe('promo_picked');
    expect(birthdayStatusKind(evaluateBirthdayField(field({ packageId: 'pkg-promo-45', value: '' })))).toBe('promo_picked');
    expect(birthdayStatusKind(evaluateBirthdayField(field({ packageId: 'pkg-promo-45', mode: 'wix' })))).toBe('promo_picked');
  });
  it('treats a promo upgraded by add-ons as the tier it became: 90 and 120 earn the birthday discount', () => {
    expect(evaluateBirthdayField(field({ packageId: 'pkg-ultimate-90', subtotalIls: 850 }))).toMatchObject({ applied: true, promoPicked: false });
    expect(evaluateBirthdayField(field({ packageId: 'pkg-grand-120', subtotalIls: 1200 }))).toMatchObject({ applied: true, discountIls: 180, promoPicked: false });
  });
  it('always carries the honest notice on the Wix-hosted checkout, with or without a date', () => {
    expect(birthdayStatusKind(evaluateBirthdayField(field({ mode: 'wix' })))).toBe('wix_notice');
    expect(birthdayStatusKind(evaluateBirthdayField(field({ mode: 'wix', value: '' })))).toBe('wix_notice');
  });
  it('uses the normal congratulations banner when the configured Wix provider can enforce the offer', () => {
    expect(birthdayStatusKind(evaluateBirthdayField(field({ mode: 'wix-pricing' })))).toBe('banner');
  });
  it('shows nothing before a valid date, and nothing for a subscription (the hint says it)', () => {
    expect(birthdayStatusKind(evaluateBirthdayField(field({ value: '' })))).toBe('none');
    expect(birthdayStatusKind(evaluateBirthdayField(field({ value: '2020-01-01' })))).toBe('none');
    expect(birthdayStatusKind(evaluateBirthdayField(field({ mode: 'subscription' })))).toBe('none');
  });
});

describe('buildWixConsentNote (the Wix cart note)', () => {
  const at = '2026-11-11T10:00:00.000Z';

  it('carries the stamp, the unified confirmation, the versions, the language and the browser time', () => {
    const note = buildWixConsentNote({ language: 'he', confirmedAtIso: at, birthday: null });
    expect(note).toContain(CONSENT_VERSION);
    expect(note).toContain(LEGAL_DOCUMENT_VERSION);
    expect(note).toContain('page language he');
    expect(note).toContain(at);
    expect(note).toContain('terms, cancellation & refund policy and privacy policy = accepted');
    expect(note).not.toContain('media release');
    expect(note).not.toContain('birthday');
  });

  it('passes on the birthday day and month only, and says no discount was applied automatically', () => {
    const note = buildWixConsentNote({ language: 'en', confirmedAtIso: at, birthday: { month: 11, day: 5 } });
    expect(note).toContain('05/11');
    expect(note).toContain('No birthday discount was applied automatically');
    expect(note).not.toMatch(/19\d\d|20\d\d-\d\d-\d\d birth/);
  });

  it('fits the 1000 characters Cart V2 allows for a note', () => {
    const note = buildWixConsentNote({ language: 'en', confirmedAtIso: at, birthday: { month: 12, day: 31 } });
    expect(note.length).toBeLessThanOrEqual(WIX_CART_NOTE_MAX_LENGTH);
    expect(note.length).toBeGreaterThan(100);
  });
});

describe('CHECKOUT_EXTRAS_COPY', () => {
  const codes = LANGUAGES.map((language) => language.code);

  it('has every key in all languages, none empty', () => {
    expect(Object.keys(CHECKOUT_EXTRAS_COPY).sort()).toEqual([...codes].sort());
    const keys = Object.keys(CHECKOUT_EXTRAS_COPY.en);
    for (const code of codes) {
      const copy = CHECKOUT_EXTRAS_COPY[code];
      expect(Object.keys(copy).sort()).toEqual([...keys].sort());
      for (const value of Object.values(copy)) expect(value.trim().length).toBeGreaterThan(5);
    }
  });

  it('keeps scripts apart: no Hebrew in Arabic, no Arabic in Hebrew, no Hebrew or Arabic in the Latin and Cyrillic languages', () => {
    for (const code of codes) {
      const text = Object.values(CHECKOUT_EXTRAS_COPY[code]).join(' ');
      if (code !== 'he') expect(HEBREW_RE.test(text), `${code} has Hebrew`).toBe(false);
      if (code !== 'ar') expect(ARABIC_RE.test(text), `${code} has Arabic`).toBe(false);
    }
  });

  it('never promises a price reduction in the Wix-hosted notice', () => {
    expect(CHECKOUT_EXTRAS_COPY.en.birthdayWixNotice).toMatch(/cannot be applied automatically/);
  });
});

describe('the extras block every checkout path before anything is launched', () => {
  const ready = { hasAvailableSlot: true, pilotName: 'A B', pilotEmail: 'a@b.co', pilotPhone: '+972501234567', requiresUnsupportedLocalCheckout: false };
  const unmet = () => 'Please accept the rules.';

  it.each([
    ['the local Stripe checkout', { isWixSubscriptionRedemption: false }],
    ['the Wix-hosted checkout', { isWixSubscriptionRedemption: false }],
    ['a Wix subscription redemption (no pilot contact fields)', { isWixSubscriptionRedemption: true, pilotName: '', pilotEmail: '', pilotPhone: '' }],
  ])('stops %s while a confirmation or the birth date is missing', (_label, overrides) => {
    expect(findBookingBlocker({ ...ready, ...overrides, extraValidation: unmet })).toEqual({ kind: 'extra', message: unmet() });
    expect(findBookingBlocker({ ...ready, ...overrides, extraValidation: () => null })).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// Mobile booking UX & unified checkout consent markup
// ---------------------------------------------------------------------------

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

    const nestedButtons = html.match(/<button\b[^>]*>(?:(?!<\/button>)[\s\S])*<button\b/g);
    expect(nestedButtons).toBeNull();

    for (const pkg of packages) {
      expect(html).toContain(`data-package-id="${pkg.id}"`);
      expect(html).toContain(`data-package-info="${pkg.id}"`);
    }

    expect(html).toContain(`class="px-3 pb-3 pt-1 sm:hidden"><button type="button" data-package-included-cta="${selectedPackage.id}"`);
    for (const pkg of packages) {
      if (pkg.id !== selectedPackage.id) {
        expect(html).not.toContain(`data-package-included-cta="${pkg.id}"`);
      }
    }

    expect(html).toContain('class="hidden sm:inline-flex min-h-11');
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
    'renders exactly one unchecked checkbox with rules, refunds and privacy links in order without media-release bundling (%s)',
    (language) => {
      const html = renderInLanguage(
        language,
        React.createElement(ConsentBlock, { consent: uncheckedConsent })
      );

      expect(html.match(/type="checkbox"/g)).toHaveLength(1);
      expect(html).toContain('data-consent-agreement="rules"');
      expect(html).not.toContain('data-consent-agreement="media"');
      expect(html).not.toContain('checked=""');

      const linkKeys = [...html.matchAll(/data-consent-link="([^"]+)"/g)].map((match) => match[1]);
      expect(linkKeys).toEqual(['rules', 'refunds', 'privacy']);

      expect(html).toContain('href="/rules#changes"');
      expect(html).not.toContain('href="/rules#media-release"');
    }
  );
});
