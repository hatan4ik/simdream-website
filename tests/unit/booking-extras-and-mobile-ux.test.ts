import { readFileSync } from 'node:fs';
import path from 'node:path';
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildFlightBookingIcs,
  CALENDAR_ACTION_COPY,
  downloadFlightBookingIcs,
  israelWallTimeToUtcDate,
  readPendingFlightCalendar,
  savePendingFlightCalendar,
} from '@/lib/booking/calendar-ics';
import { FACILITY_INFO } from '@/lib/config/facility-info';
import { whenConsented } from '@/lib/consent/store';
import { createConsentStore } from '@/lib/consent/store';
import { CONSENT_UI_LABELS } from '@/lib/legal/consent-ui-labels';
import { isWithinCbtTherapistWindow } from '@/lib/scheduler/cbt-therapist-window';
import { israelTimeZoneLabel } from '@/lib/scheduler/israel-clock';
import { getDayOperatingConfig } from '@/lib/scheduler/kantorovich-engine';
import { AddonCard } from '@/components/booking/AddonCard';
import { BookingViewSwitcher } from '@/components/booking/BookingViewSwitcher';
import { ConsentBlock } from '@/components/booking/ConsentBlock';
import type { BookingConsent } from '@/components/booking/hooks';
import { PackageInclusionsDialog } from '@/components/scheduler/PackageInclusionsDialog';
import { PackageSelectorStrip } from '@/components/scheduler/PackageSelectorStrip';
import { STOREFRONT_EXPRESS_COPY } from '@/components/scheduler/storefront-express-copy';
import { CertificateDesignControls } from '@/components/vouchers/CertificateDesignControls';
import { GiftCardDesignPicker } from '@/components/vouchers/GiftCardDesignPicker';
import { getGiftCardDesign } from '@/lib/catalog/gift-card-designs';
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
import { FLIGHT_ADDONS, SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { getWorldRouteByAddonId } from '@/lib/data/experience-routes-meta';
import { INCLUDED_TRIO_PICKER_COPY } from '@/lib/booking/client/included-trio-picker-copy';
import { getUpgradePromoCopy } from '@/lib/booking/client/upgrade-promo-copy';
import { previewAddonUpgrade } from '@/lib/scheduler/mission-upgrade-promo';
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
import { ALL_LANGUAGES, ARABIC_RE, findCopyHygieneViolations, HEBREW_RE, renderInLanguage } from './_support/i18n-helpers';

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
  it.each<[string, Partial<BirthdayFieldInputs>, Record<string, unknown>]>([
    ['empty date is required', { value: '' }, { status: 'empty', error: 'required', applied: false, discountIls: 0, birthday: null }],
    ['eligible local date previews server discount', {}, { status: 'valid', applied: true, discountIls: 69, reason: 'same_month', birthday: { month: 11, day: 25 } }],
    ['bad date reports engine error', { value: '2020-01-01' }, { status: 'invalid', error: 'pilot_too_young', discountIls: 0 }],
    ['Wix-hosted checkout blocks auto-discount', { mode: 'wix' }, { status: 'valid', applied: false, discountIls: 0, blockedBy: 'checkout_path' }],
    ['Wix pricing provider applies discount', { mode: 'wix-pricing' }, { status: 'valid', applied: true, discountIls: 69 }],
    ['subscription redemption blocks discount', { mode: 'subscription' }, { applied: false, discountIls: 0, blockedBy: 'subscription_redemption' }],
    ['another flight month earns nothing', { flightDate: '2027-02-10' }, { applied: false, reason: 'none' }],
    ['discounted promotion excludes birthday offer', { packageId: 'pkg-promo-45', subtotalIls: 490 }, { applied: false, blockedBy: 'discounted_promotion' }],
    ['PRO training excludes birthday offer', { packageId: 'pkg-pro-90', subtotalIls: 1285 }, { applied: false, blockedBy: 'category_excluded' }],
    ['wix-pricing prices on subtotalIls with add-ons', { mode: 'wix-pricing', subtotalIls: 890 }, { applied: true, discountIls: 89 }],
    ['local prices on subtotalIls with add-ons', { mode: 'local', subtotalIls: 890 }, { applied: true, discountIls: 89 }],
    ['upgraded 90m tier earns birthday discount', { packageId: 'pkg-ultimate-90', subtotalIls: 850 }, { applied: true, promoPicked: false }],
    ['upgraded 120m tier earns 15% birthday discount', { packageId: 'pkg-grand-120', subtotalIls: 1200 }, { applied: true, discountIls: 180, promoPicked: false }],
  ])('%s', (_label, overrides, expected) => {
    expect(evaluateBirthdayField(field(overrides))).toMatchObject(expected);
  });
});

describe('birthdayStatusKind', () => {
  it.each<[string, Partial<BirthdayFieldInputs>, ReturnType<typeof birthdayStatusKind>]>([
    ['eligible local date shows banner', {}, 'banner'],
    ['eligible wix-pricing date shows banner', { mode: 'wix-pricing' }, 'banner'],
    ['ineligible date shows not_eligible', { value: '1990-06-15' }, 'not_eligible'],
    ['PRO package shows not_applicable', { packageId: 'pkg-pro-90', subtotalIls: 1285 }, 'not_applicable'],
    ['promo with valid date shows promo_picked', { packageId: 'pkg-promo-45', subtotalIls: 490 }, 'promo_picked'],
    ['promo with empty date shows promo_picked', { packageId: 'pkg-promo-45', value: '' }, 'promo_picked'],
    ['promo in wix mode shows promo_picked', { packageId: 'pkg-promo-45', mode: 'wix' }, 'promo_picked'],
    ['wix checkout with date shows wix_notice', { mode: 'wix' }, 'wix_notice'],
    ['wix checkout without date shows wix_notice', { mode: 'wix', value: '' }, 'wix_notice'],
    ['empty date shows none', { value: '' }, 'none'],
    ['invalid date shows none', { value: '2020-01-01' }, 'none'],
    ['subscription redemption shows none', { mode: 'subscription' }, 'none'],
  ])('%s', (_label, overrides, expected) => {
    expect(birthdayStatusKind(evaluateBirthdayField(field(overrides)))).toBe(expected);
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

  it('records optional Chapter 15 promotional filming release status when supplied and fits 1000 chars', () => {
    const accepted = buildWixConsentNote({
      language: 'en',
      confirmedAtIso: at,
      birthday: { month: 12, day: 31 },
      mediaReleaseAccepted: true,
    });
    expect(accepted).toContain('optional promotional filming & media release (Ch. 15) = accepted;');
    expect(accepted.length).toBeLessThanOrEqual(WIX_CART_NOTE_MAX_LENGTH);

    const declined = buildWixConsentNote({
      language: 'he',
      confirmedAtIso: at,
      birthday: null,
      mediaReleaseAccepted: false,
    });
    expect(declined).toContain('optional promotional filming & media release (Ch. 15) = declined;');
    expect(declined.length).toBeLessThanOrEqual(WIX_CART_NOTE_MAX_LENGTH);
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
    mediaReleaseId: 'test-consent-media',
    mediaReleaseChecked: false,
    setMediaRelease: vi.fn(),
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
      expect(html).not.toContain('data-consent-optional="media-release"');
      expect(html).not.toContain('checked=""');

      const linkKeys = [...html.matchAll(/data-consent-link="([^"]+)"/g)].map((match) => match[1]);
      expect(linkKeys).toEqual(['rules', 'refunds', 'privacy']);

      expect(html).toContain('href="/rules#changes"');
      expect(html).not.toContain('href="/rules#media-release"');
    }
  );

  it.each(ALL_LANGUAGES)(
    'renders a separate, strictly optional unchecked media release on session checkout and never on gift checkout (%s)',
    (language) => {
      const bookingHtml = renderInLanguage(
        language,
        React.createElement(ConsentBlock, { consent: uncheckedConsent, showOptionalMediaRelease: true })
      );
      expect(bookingHtml.match(/type="checkbox"/g)).toHaveLength(2);
      expect(bookingHtml).toContain('data-consent-agreement="rules"');
      expect(bookingHtml).toContain('data-consent-optional="media-release"');
      expect(bookingHtml).toContain('data-consent-layout="slim"');
      expect(bookingHtml).toContain('aria-required="false"');
      expect(bookingHtml).toContain('id="test-consent-media-summary" class="text-xs leading-relaxed text-slate-400"');
      expect(bookingHtml).not.toMatch(/id="test-consent-media-summary"[^>]*sr-only/);
      expect(bookingHtml).toMatch(/id="test-consent-media-summary"[^>]*>.*<bdi dir="ltr">15\.3–15\.6<\/bdi>/);
      expect(bookingHtml).toMatch(/data-media-release-toggle="true"[^>]*class="[^"]*min-h-11/);
      expect(bookingHtml).not.toMatch(/<label\b[^>]*>(?:(?!<\/label>)[\s\S])*<button\b/);
      const checkboxTags = bookingHtml.match(/<input[^>]*type="checkbox"[^>]*>/g) ?? [];
      expect(checkboxTags).toHaveLength(2);
      for (const checkbox of checkboxTags) {
        expect(checkbox).toContain('focus-visible:ring-2');
      }
      expect(bookingHtml).not.toContain('checked=""');

      const giftHtml = renderInLanguage(
        language,
        React.createElement(ConsentBlock, { consent: uncheckedConsent, variant: 'gift', showOptionalMediaRelease: true })
      );
      expect(giftHtml.match(/type="checkbox"/g)).toHaveLength(1);
      expect(giftHtml).not.toContain('data-consent-optional="media-release"');
    }
  );
});

describe('GiftDesignSwatchGroup shared 7-swatch WCAG contrast picker', () => {
  it('renders accessible dark swatchCheckInk on light swatches for both Flight Gift Certificates and Digital Gift Cards', () => {
    const pearl = getGiftCardDesign('pearl');
    const ivory = getGiftCardDesign('ivory');

    const cardHtml = renderInLanguage(
      'en',
      React.createElement(GiftCardDesignPicker, {
        selectedDesignId: 'pearl',
        onChange: vi.fn(),
        label: 'Gift card design',
      })
    );
    expect(cardHtml).toContain('role="radiogroup"');
    expect(cardHtml).toContain('data-gift-card-design="pearl"');
    expect(cardHtml).toContain(`color:${pearl.boardingPass.swatchCheckInk}`);
    expect(cardHtml).not.toContain('lucide-check h-4 w-4 text-white');

    const certHtml = renderInLanguage(
      'en',
      React.createElement(CertificateDesignControls, {
        selectedDesignId: 'ivory',
        onSelectDesign: vi.fn(),
        hidePrice: false,
        onToggleHidePrice: vi.fn(),
      })
    );
    expect(certHtml).toContain('role="radiogroup"');
    expect(certHtml).toContain('data-certificate-design="ivory"');
    expect(certHtml).toContain(`color:${ivory.boardingPass.swatchCheckInk}`);
  });
});

describe('CBT window, Israel TZ/weekday, consent gate, .ics invite & Tier 1 UI guards', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('enforces CBT therapist window, Israel TZ/weekday helpers, and analytics consent gating', () => {
    const now = new Date('2026-12-20T08:00:00Z');
    for (const [d, t, ok] of [['2026-12-24', '14:00', true], ['2026-12-21', '14:00', false], ['2026-12-25', '14:00', false], ['2026-12-26', '14:00', false], ['2026-12-24', '09:00', false], ['2026-12-24', '21:00', false]] as const) {
      expect(isWithinCbtTherapistWindow(d, t, now), `${d} ${t}`).toBe(ok);
    }
    expect([getDayOperatingConfig('2026-12-20').dayOfWeek, getDayOperatingConfig('2026-12-26').isSaturday]).toEqual([0, true]);
    expect([israelTimeZoneLabel('2026-07-15'), israelTimeZoneLabel('2026-12-15'), israelTimeZoneLabel('bad-date'), israelTimeZoneLabel(new Date(Number.NaN))]).toEqual(['IDT', 'IST', 'IST', 'IST']);
    expect(['IST', 'IDT']).toContain(israelTimeZoneLabel());

    const deniedStore = createConsentStore({ storage: null, categoriesInUse: ['necessary'] });
    const allowedStore = createConsentStore({ storage: null, categoriesInUse: ['necessary', 'analytics'] });
    allowedStore.acceptAll();
    let ran = false;
    expect(whenConsented('analytics', () => { ran = true; }, deniedStore)).toBe(false);
    expect(ran).toBe(false);
    expect(whenConsented('analytics', () => { ran = true; }, allowedStore)).toBe(true);
    expect(ran).toBe(true);
  });

  it('builds RFC 5545 .ics invites (IST/IDT, validation, non-ASCII fallback) and handles browser download + sessionStorage', () => {
    expect(israelWallTimeToUtcDate('2026-12-20', '14:00')?.toISOString()).toBe('2026-12-20T12:00:00.000Z');
    expect(israelWallTimeToUtcDate('2026-07-15', '14:00')?.toISOString()).toBe('2026-07-15T11:00:00.000Z');
    expect([israelWallTimeToUtcDate('2026-02-31', '10:00'), israelWallTimeToUtcDate('2026-12-20', '25:00'), buildFlightBookingIcs({ date: 'invalid', startTime: '10:00', durationMinutes: 60 })]).toEqual([null, null, null]);

    const ics = buildFlightBookingIcs({ date: '2026-12-20', startTime: '18:30', durationMinutes: 90, title: 'Captains’ Challenge, 90 min; Tel Aviv', bookingReference: 'SD-737-1042' }, new Date('2026-12-19T12:00:00Z'));
    for (const token of ['BEGIN:VCALENDAR\r\n', 'DTSTART:20261220T163000Z\r\n', 'DTEND:20261220T180000Z\r\n', 'SUMMARY:SimDream 737 MAX — Captains’ Challenge\\, 90 min\\; Tel Aviv\r\n', 'UID:SD-737-1042@simdream.co.il\r\n', 'TRIGGER:-PT30M\r\n', FACILITY_INFO.contact.phoneDisplay, 'END:VCALENDAR\r\n']) {
      expect(ics).toContain(token);
    }
    const fallbackIcs = buildFlightBookingIcs({ date: '2026-12-20', startTime: '10:00', durationMinutes: 0, bookingReference: 'טיסה' });
    expect(fallbackIcs).toContain('SUMMARY:SimDream Boeing 737 MAX (60 min)\r\n');
    expect(fallbackIcs).toContain('UID:2026-12-20-1000@simdream.co.il\r\n');

    const ruIcs = buildFlightBookingIcs({ date: '2026-12-20', startTime: '18:30', durationMinutes: 60, bookingReference: 'SD-737-2048', language: 'ru' });
    expect(ruIcs).toContain('SUMMARY:SimDream Boeing 737 MAX (60 мин)\r\n');
    expect(ruIcs).toContain('ул. Гершона Шаца\\, 36');
    expect(ruIcs).toContain('Номер бронирования: SD-737-2048');
    expect(ruIcs).toContain('Бесплатный перенос');
    const ruNoRefIcs = buildFlightBookingIcs({ date: '2026-12-20', startTime: '18:30', durationMinutes: 90, title: 'Испытание командира', language: 'ru' });
    expect(ruNoRefIcs).toContain('SUMMARY:SimDream 737 MAX — Испытание командира\r\n');
    expect(ruNoRefIcs).not.toContain('Номер бронирования:');

    for (const lang of ALL_LANGUAGES) {
      expect(CALENDAR_ACTION_COPY[lang].addToCalendar).toContain('.ics');
      expect(CALENDAR_ACTION_COPY[lang].rescheduleOrCancel.length).toBeGreaterThan(4);
    }

    // SSR no-window guard, then mocked browser download + sessionStorage roundtrip & error resilience.
    expect([downloadFlightBookingIcs({ date: '2026-12-20', startTime: '14:00', durationMinutes: 60 }), readPendingFlightCalendar()]).toEqual([false, null]);
    expect(() => savePendingFlightCalendar({ date: '2026-12-20', startTime: '14:00', durationMinutes: 60 })).not.toThrow();

    vi.useFakeTimers();
    const store = new Map<string, string>();
    const createObjectURL = vi.fn(() => 'blob:simdream-ics');
    const revokeObjectURL = vi.fn();
    const click = vi.fn();
    const link = { href: '', download: '', click };
    vi.stubGlobal('window', { sessionStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { store.set(k, v); } } });
    vi.stubGlobal('document', { createElement: () => link, body: { appendChild: vi.fn(), removeChild: vi.fn() } });
    vi.stubGlobal('URL', { createObjectURL, revokeObjectURL });

    expect(downloadFlightBookingIcs({ date: 'bad', startTime: '14:00', durationMinutes: 60 })).toBe(false);
    expect(downloadFlightBookingIcs({ date: '2026-12-20', startTime: '14:00', durationMinutes: 60, bookingReference: 'SD-737-42' })).toBe(true);
    expect(link.download).toBe('simdream-flight-SD-737-42.ics');
    expect(downloadFlightBookingIcs({ date: '2026-12-20', startTime: '14:00', durationMinutes: 60 })).toBe(true);
    expect(link.download).toBe('simdream-flight-2026-12-20.ics');
    expect(click).toHaveBeenCalledTimes(2);
    vi.advanceTimersByTime(1000);
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:simdream-ics');

    expect(readPendingFlightCalendar()).toBeNull();
    savePendingFlightCalendar({ date: '2026-12-20', startTime: '14:00', durationMinutes: 90, title: 'Captain 90' });
    expect(readPendingFlightCalendar()).toEqual({ date: '2026-12-20', startTime: '14:00', durationMinutes: 90, title: 'Captain 90' });
    savePendingFlightCalendar({ date: '2026-12-20', startTime: '14:00', durationMinutes: 60 });
    expect(readPendingFlightCalendar()).toEqual({ date: '2026-12-20', startTime: '14:00', durationMinutes: 60, title: undefined });
    for (const bad of [JSON.stringify({ date: 'bad', startTime: '14:00', durationMinutes: 60 }), '{not-json']) {
      store.set('simdream:pending-flight-calendar', bad);
      expect(readPendingFlightCalendar()).toBeNull();
    }
    vi.stubGlobal('window', { sessionStorage: { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } } });
    expect(() => savePendingFlightCalendar({ date: '2026-12-20', startTime: '14:00', durationMinutes: 60 })).not.toThrow();
    expect(readPendingFlightCalendar()).toBeNull();
  });

  it('keeps all 5 recreational tiers on home, ₪200 gift-card default, and 44px switcher targets', () => {
    const read = (rel: string) => readFileSync(path.join(process.cwd(), rel), 'utf8');
    expect(read('components/home/HomeFeaturedPackages.tsx')).toContain("const featuredPackages = localizedPackages.filter((pkg) => pkg.category === 'recreational');");
    expect(read('components/vouchers/use-voucher-checkout.ts')).toContain('const DEFAULT_GIFT_CARD_AMOUNT = 200;');
    const switcher = read('components/booking/BookingViewSwitcher.tsx');
    expect(switcher).not.toContain('min-h-[40px]');
    expect(switcher.match(/min-h-\[44px\]/g)?.length).toBe(2);
  });

  it('hides standalone +min and strikes standalone price on AddonCard when a promo tier callout applies', () => {
    const ultimate90 = SIMULATOR_PACKAGES.find((pkg) => pkg.id === 'pkg-ultimate-90')!;
    const extremeAddon = FLIGHT_ADDONS.find((addon) => addon.id === 'addon-extreme-airports')!;
    const routeMeta = getWorldRouteByAddonId(extremeAddon.id)!;
    const preview = previewAddonUpgrade({
      pkg: ultimate90,
      selectedAddonIds: [],
      candidateAddon: extremeAddon,
      availableAddons: FLIGHT_ADDONS,
      maxSlotMinutes: 120,
    });
    const html = renderInLanguage(
      'en',
      React.createElement(AddonCard, {
        variant: 'storefront',
        addon: extremeAddon,
        icon: null,
        isWorldBundle: true,
        hasSelectedAddons: false,
        preview,
        isBundledInActivePromo: false,
        maxAvailableMinutes: 120,
        selectedStartTime: '10:00',
        expressCopy: STOREFRONT_EXPRESS_COPY.en,
        promoCopy: getUpgradePromoCopy('en'),
        onToggle: vi.fn(),
        routeMeta,
      })
    );
    expect(html).not.toContain('+25 min');
    expect(html).toContain('line-through');
    expect(html).toContain('data-addon-promo-callout="addon-extreme-airports"');
    expect(html).toContain('data-world-route-banner="route-extreme-airports"');
    expect(html).toContain('data-route-icao-chips="route-extreme-airports"');
    expect(html).toContain('VQPR');
    expect(html).not.toContain('-mx-6 -mt-6');

    const section = readFileSync(path.join(process.cwd(), 'components/scheduler/StorefrontAddonsSection.tsx'), 'utf8');
    expect(section).toContain('!packageHasWorldTrio(selectedPackage)');
    expect(section).toContain('flex flex-col gap-3 border-b border-slate-800/80 pb-4');
    expect(INCLUDED_TRIO_PICKER_COPY.ru.browseCta).not.toContain('{count} маршрутов');
    expect(getUpgradePromoCopy('ru').promoBundledNote(1, 90)).not.toContain('1 опция');
  });

  it('guards PR A UI/a11y regressions across CheckoutSubmit, AddonCard, ConsentBlock, PackageSelectorStrip, calendar/slots, and Brand danger CSS', () => {
    const read = (rel: string) => readFileSync(path.join(process.cwd(), rel), 'utf8');
    const checkoutSubmit = read('components/booking/CheckoutSubmit.tsx');
    expect(checkoutSubmit).toContain('flex-wrap');
    expect(checkoutSubmit).not.toContain('<span className="whitespace-nowrap">\n              {t.booking.proceedToPayment}');

    const addonCard = read('components/booking/AddonCard.tsx');
    expect(addonCard).not.toContain('onClick={isStorefront ? undefined :');
    expect(addonCard).toContain('htmlFor={`${formId}-addon-${addon.id}`}');
    expect(addonCard).toContain('focus-visible:ring-2');

    const consentBlock = read('components/booking/ConsentBlock.tsx');
    expect(consentBlock).toContain("'rounded-xl border px-3 py-2 transition-colors'");

    const strip = read('components/scheduler/PackageSelectorStrip.tsx');
    expect(strip).not.toContain('sm:pe-9');
    expect(strip).toContain('focus-visible:ring-offset-2');

    const cal = read('components/scheduler/BookingCalendarPicker.tsx');
    const slots = read('components/scheduler/DepartureSlotGrid.tsx');
    expect(cal).toContain('focus-visible:ring-offset-2');
    expect(slots).toContain('focus-visible:ring-offset-2');

    const css = read('app/globals.css');
    expect(css).toContain('html[data-ui="brand"] :is(.bg-sky-500, .bg-sky-700, .bg-red-600) *');

    // Wave 2 UI/a11y regressions (#2-#7)
    expect(read('components/booking/IncludedWorldTrioPicker.tsx')).toContain('max-h-[540px] overflow-y-auto p-1');
    expect(read('components/booking/IncludedWorldTrioPicker.tsx')).toContain('hover:bg-red-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400');
    expect(read('components/scheduler/AmazonFlightStorefront.tsx')).toContain('useStickyBarOffset');
    const dateStep = read('components/booking/DateSlotStep.tsx');
    expect(dateStep).toContain('useStickyBarOffset');
    expect(dateStep).toContain('<bdi dir="ltr">{formatCurrency(subtotal)}</bdi>');
    expect(dateStep).not.toContain('text-xs sm:text-sm font-bold text-white truncate');
    expect(read('components/layout/LanguageSelector.tsx')).not.toContain('aria-label={currentLanguageInfo.nativeName}');
    expect(read('components/scheduler/StorefrontAddonsSection.tsx')).not.toMatch(/data-selected-addons[\s\S]{0,60}aria-live="polite"/);
    expect(read('components/scheduler/PackageSelectorStrip.tsx')).toContain('hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 transition-colors touch-manipulation cursor-pointer');
    expect(read('components/booking/BookingStepper.tsx')).toContain('focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400');
    expect(read('components/booking/SlotAdjustmentBanner.tsx')).toContain('focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400');

    for (const lang of ALL_LANGUAGES) {
      const labels = CONSENT_UI_LABELS[lang];
      for (const value of [labels.summaryToggle, labels.bookingMetaHint, labels.giftMetaHint, labels.optionalNote]) {
        expect(value.trim().length, `${lang}: empty`).toBeGreaterThan(0);
        expect(findCopyHygieneViolations(lang, value), lang).toEqual([]);
      }
    }
  });
});
