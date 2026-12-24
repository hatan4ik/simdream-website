import { existsSync } from 'node:fs';
import path from 'node:path';
import React from 'react';
import { describe, expect, it } from 'vitest';
import { FearOfFlyingView } from '@/components/fear-of-flying';
import { FEAR_COPY } from '@/components/fear-of-flying/fear-copy';
import { STOREFRONT_ADDON_COPY } from '@/components/scheduler/storefront-copy';
import { resolveAddonToggle } from '@/lib/booking/client/addon-selection';
import { FLIGHT_ADDONS } from '@/lib/catalog/flight-catalog';
import { FACILITY_INFO } from '@/lib/config/facility-info';
import type { Language } from '@/lib/i18n/translations';
import { getLocalizedAddons } from './_support/i18n-helpers';
import {
  CBT_THERAPIST_ADDON_ID,
  calculateMissionManifest,
  filterAddonsForPackage,
  isAddonAllowedForPackage,
  packageAllowsAddons,
} from '@/lib/scheduler/mission-calculator';
import { isMissionAddon, resolveMissionUpgradePromo } from '@/lib/scheduler/mission-upgrade-promo';
import { getPackageFormulaBadge } from '@/lib/scheduler/package-presentation';
import { wixBookingCheckoutSchema } from '@/lib/wix/booking-checkout';
import { WIX_ADDON_PRODUCT_IDS, wixAddonProductIdFor } from '@/lib/wix/catalog';
import { isUnappliedLoyaltyClaim } from '@/lib/wix/loyalty-claim-pricing';
import {
  WIX_NATIVE_ADDON_ENTRIES,
  wixAvailabilityAddOnIds,
  wixBookedAddOnsFor,
  wixCartAddonIds,
  wixNativeAddonIdsFor,
} from '@/lib/wix/native-addons';
import {
  ALL_LANGUAGES,
  EASTERN_ARABIC_DIGITS_RE,
  FORBIDDEN_SCRIPTS,
  UNHYPHENATED_HEBREW_PREFIX_RE,
  WIX_WORD_RE,
  renderInLanguage,
  shapeOf,
  stringLeaves,
} from './_support/i18n-helpers';
import { pkgById } from './_support/scheduler';

describe('Fear of Flying — Licensed CBT Therapist add-on catalog, Wix mapping & strict isolation', () => {
  const fofPkg = pkgById('pkg-fear-of-flying-90');
  const captainPkg = pkgById('pkg-captain-60');
  const proPkg = pkgById('pkg-pro-60');
  const corpPkg = pkgById('pkg-corporate-crm');

  it('registers addon-cbt-therapist in FLIGHT_ADDONS, WIX_NATIVE_ADDON_ENTRIES (native clinical group), and WIX_ADDON_PRODUCT_IDS fallback', () => {
    const addon = FLIGHT_ADDONS.find((candidate) => candidate.id === CBT_THERAPIST_ADDON_ID);
    expect(addon).toMatchObject({
      id: 'addon-cbt-therapist',
      priceIls: 350,
      durationMinutes: 0,
      icon: 'HeartHandshake',
    });
    expect(WIX_ADDON_PRODUCT_IDS[CBT_THERAPIST_ADDON_ID]).toBe('a73ebe15-f0dd-4384-bf9a-f68a88f19e0b');
    expect(wixAddonProductIdFor(CBT_THERAPIST_ADDON_ID)).toBe('a73ebe15-f0dd-4384-bf9a-f68a88f19e0b');
    expect(WIX_NATIVE_ADDON_ENTRIES[CBT_THERAPIST_ADDON_ID]).toEqual({
      id: '7f8391cd-bc98-400d-8862-032ec13f9fdb',
      group: 'clinical',
      durationBased: false,
    });
    expect(wixBookedAddOnsFor('pkg-fear-of-flying-90', [CBT_THERAPIST_ADDON_ID])).toEqual([
      { id: '7f8391cd-bc98-400d-8862-032ec13f9fdb', groupId: '9d2c8058-cdd2-46b0-8f77-556e33a92eed', quantity: 1 },
    ]);
    expect(wixAvailabilityAddOnIds('pkg-fear-of-flying-90', [CBT_THERAPIST_ADDON_ID])).toEqual([]);
    expect(wixNativeAddonIdsFor('pkg-fear-of-flying-90', [CBT_THERAPIST_ADDON_ID])).toEqual([CBT_THERAPIST_ADDON_ID]);
    expect(wixCartAddonIds([CBT_THERAPIST_ADDON_ID], { nativeAddonIds: [CBT_THERAPIST_ADDON_ID] })).toEqual([]);
    expect(wixBookedAddOnsFor('pkg-captain-60', [CBT_THERAPIST_ADDON_ID])).toEqual([]);
    expect(isMissionAddon(CBT_THERAPIST_ADDON_ID)).toBe(false);
    expect(isMissionAddon(addon!)).toBe(false);
  });

  it('enforces strict category isolation across fear_of_flying, recreational, training, and corporate packages', () => {
    expect(packageAllowsAddons(proPkg)).toBe(false);
    expect(packageAllowsAddons(fofPkg)).toBe(false);
    expect(packageAllowsAddons(captainPkg)).toBe(true);

    // Fear of Flying: ONLY addon-cbt-therapist allowed; all recreational/guest add-ons forbidden.
    expect(isAddonAllowedForPackage(CBT_THERAPIST_ADDON_ID, fofPkg)).toBe(true);
    expect(isAddonAllowedForPackage('addon-cold-dark', fofPkg)).toBe(false);
    expect(isAddonAllowedForPackage('addon-extra-seat', fofPkg)).toBe(false);
    expect(isAddonAllowedForPackage('addon-isafjordur-aurora', fofPkg)).toBe(false);
    expect(isAddonAllowedForPackage('addon-ifr-easter-eggs', fofPkg)).toBe(false);
    expect(
      filterAddonsForPackage(['addon-cold-dark', CBT_THERAPIST_ADDON_ID, 'addon-extra-seat', CBT_THERAPIST_ADDON_ID], fofPkg)
    ).toEqual([CBT_THERAPIST_ADDON_ID]);

    // Recreational: addon-cbt-therapist is NEVER allowed; consumer add-ons remain allowed.
    expect(isAddonAllowedForPackage(CBT_THERAPIST_ADDON_ID, captainPkg)).toBe(false);
    expect(isAddonAllowedForPackage('addon-cold-dark', captainPkg)).toBe(true);
    expect(isAddonAllowedForPackage('addon-extra-seat', captainPkg)).toBe(true);
    expect(filterAddonsForPackage([CBT_THERAPIST_ADDON_ID, 'addon-cold-dark'], captainPkg)).toEqual(['addon-cold-dark']);

    // PRO & Corporate: ZERO add-ons allowed.
    expect(isAddonAllowedForPackage(CBT_THERAPIST_ADDON_ID, proPkg)).toBe(false);
    expect(isAddonAllowedForPackage('addon-cold-dark', proPkg)).toBe(false);
    expect(isAddonAllowedForPackage('addon-isafjordur-aurora', proPkg)).toBe(false);
    expect(isAddonAllowedForPackage('addon-ifr-easter-eggs', proPkg)).toBe(false);
    expect(filterAddonsForPackage([CBT_THERAPIST_ADDON_ID, 'addon-cold-dark'], proPkg)).toEqual([]);
    expect(isAddonAllowedForPackage(CBT_THERAPIST_ADDON_ID, corpPkg)).toBe(false);

    // Client-side resolveAddonToggle mirrors isolation rules.
    expect(
      resolveAddonToggle({
        addonId: CBT_THERAPIST_ADDON_ID,
        selectedAddonIds: [],
        addons: FLIGHT_ADDONS,
        packageCategory: 'fear_of_flying',
        totalDurationMinutes: 60,
        maxSlotMinutes: 60,
      })
    ).toEqual({ kind: 'set', ids: [CBT_THERAPIST_ADDON_ID] });
    expect(
      resolveAddonToggle({
        addonId: 'addon-cold-dark',
        selectedAddonIds: [],
        addons: FLIGHT_ADDONS,
        packageCategory: 'fear_of_flying',
        totalDurationMinutes: 60,
        maxSlotMinutes: 180,
      })
    ).toEqual({ kind: 'set', ids: [] });
    expect(
      resolveAddonToggle({
        addonId: CBT_THERAPIST_ADDON_ID,
        selectedAddonIds: [],
        addons: FLIGHT_ADDONS,
        packageCategory: 'recreational',
        totalDurationMinutes: 60,
        maxSlotMinutes: 180,
      })
    ).toEqual({ kind: 'set', ids: [] });
  });

  it('prices Fear of Flying + CBT Therapist at ₪1,040 (60m, no recreational promo) and keeps loyalty pricing clean', () => {
    const manifest = calculateMissionManifest({
      pkg: fofPkg,
      selectedAddonIds: [CBT_THERAPIST_ADDON_ID],
      availableAddons: FLIGHT_ADDONS,
    });
    expect(manifest.basePriceIls).toBe(690);
    expect(manifest.addonsPriceIls).toBe(350);
    expect(manifest.subtotalIls).toBe(1040);
    expect(manifest.totalIls).toBe(1040);
    expect(manifest.totalDurationMinutes).toBe(60);
    expect(manifest.upgradePromo).toBeUndefined();

    const promo = resolveMissionUpgradePromo({
      pkg: fofPkg,
      selectedAddonIds: [CBT_THERAPIST_ADDON_ID],
      availableAddons: FLIGHT_ADDONS,
    });
    expect(promo.isPromoActive).toBe(false);
    expect(promo.standalonePaidAddonIds).toEqual([CBT_THERAPIST_ADDON_ID]);

    // Recreational ₪350 direct loyalty discount must not be confused with CBT Therapist add-on price when bookedAddOns is omitted.
    expect(
      isUnappliedLoyaltyClaim({
        claim: { promoKind: 'loyalty', packageId: 'pkg-captain-60', discountIls: 350 },
        paidPriceIls: 690,
        pkg: captainPkg,
      })
    ).toBe(true);
    // Explicit Fear of Flying booking with CBT Therapist native Bookings ID or Stores fallback ID resolves exact undiscounted ₪1,040 total.
    expect(
      isUnappliedLoyaltyClaim({
        claim: { promoKind: 'loyalty', packageId: 'pkg-fear-of-flying-90', discountIls: 100 },
        paidPriceIls: 1040,
        pkg: fofPkg,
        bookedAddOns: [{ id: WIX_NATIVE_ADDON_ENTRIES[CBT_THERAPIST_ADDON_ID].id, quantity: 1 }],
      })
    ).toBe(true);
    expect(
      isUnappliedLoyaltyClaim({
        claim: { promoKind: 'loyalty', packageId: 'pkg-fear-of-flying-90', discountIls: 100 },
        paidPriceIls: 1040,
        pkg: fofPkg,
        bookedAddOns: [{ id: WIX_ADDON_PRODUCT_IDS[CBT_THERAPIST_ADDON_ID] }],
      })
    ).toBe(true);
  });

  it('validates Wix checkout schema: accepts FoF + CBT Therapist and rejects cross-category add-ons', () => {
    expect(
      wixBookingCheckoutSchema.safeParse({
        packageId: 'pkg-fear-of-flying-90',
        bookingDate: '2027-01-18',
        startTime: '10:00',
        addonIds: [CBT_THERAPIST_ADDON_ID],
      }).success
    ).toBe(true);
    expect(
      wixBookingCheckoutSchema.safeParse({
        packageId: 'pkg-fear-of-flying-90',
        bookingDate: '2027-01-18',
        startTime: '10:00',
        addonIds: ['addon-cold-dark'],
      }).success
    ).toBe(false);
    expect(
      wixBookingCheckoutSchema.safeParse({
        packageId: 'pkg-captain-60',
        bookingDate: '2027-01-18',
        startTime: '10:00',
        addonIds: [CBT_THERAPIST_ADDON_ID],
      }).success
    ).toBe(false);
    expect(
      wixBookingCheckoutSchema.safeParse({
        packageId: 'pkg-fear-of-flying-90',
        bookingDate: '2027-01-18',
        startTime: '10:00',
        addonIds: ['addon-isafjordur-aurora'],
      }).success
    ).toBe(false);
    expect(
      wixBookingCheckoutSchema.safeParse({
        packageId: 'pkg-pro-60',
        bookingDate: '2027-01-18',
        startTime: '10:00',
        addonIds: ['addon-ifr-easter-eggs'],
      }).success
    ).toBe(false);
    expect(
      wixBookingCheckoutSchema.safeParse({
        packageId: 'pkg-pro-60',
        bookingDate: '2027-01-18',
        startTime: '10:00',
        addonIds: [CBT_THERAPIST_ADDON_ID],
      }).success
    ).toBe(false);
  });
});

describe('Fear of Flying — 7-locale CBT & Exposure copy parity and SSR rendering', () => {
  it.each(ALL_LANGUAGES)(
    'validates FEAR_COPY, CBT add-on localization, script purity, digits, and zero Wix leaks in %s',
    (lang: Language) => {
      const copy = FEAR_COPY[lang];
      expect(shapeOf(copy)).toEqual(shapeOf(FEAR_COPY.en));
      expect(copy.pillars).toHaveLength(3);
      expect(copy.exposureLevels).toHaveLength(5);
      expect(copy.trackSessions).toHaveLength(3);
      expect(copy.testimonials.items.map((item) => item.id)).toEqual([
        'rafael-balaish',
        'limor-samai',
        'natan-schwartz',
      ]);
      for (const item of copy.testimonials.items) {
        expect(
          existsSync(path.join(process.cwd(), 'public/media/fear-of-flying', `review-${item.id}.webp`)),
          `missing WebP screenshot for ${item.id}`
        ).toBe(true);
      }
      expect(copy.minutes).toContain('{count}');
      expect(copy.minutes).toContain('45');

      const leaves = stringLeaves(copy, `fear.${lang}`);
      expect(leaves.filter(([, text]) => text.trim() === '')).toEqual([]);

      for (const [pathKey, text] of leaves) {
        expect(WIX_WORD_RE.test(text), `${pathKey} exposes Wix`).toBe(false);
        for (const { pattern, name } of FORBIDDEN_SCRIPTS[lang]) {
          expect(pattern.test(text), `${pathKey} contains ${name}`).toBe(false);
        }
        if (lang === 'ar') {
          expect(EASTERN_ARABIC_DIGITS_RE.test(text), `${pathKey} Eastern Arabic digits`).toBe(false);
        }
        if (lang === 'he') {
          expect([...text.matchAll(UNHYPHENATED_HEBREW_PREFIX_RE)], `${pathKey} unhyphenated prefix`).toEqual([]);
        }
        if (lang === 'de') {
          expect(text, `${pathKey} soft hyphen`).not.toContain('\u00AD');
        }
      }

      const localizedCbt = getLocalizedAddons(lang).find((addon) => addon.id === CBT_THERAPIST_ADDON_ID);
      expect(localizedCbt?.name.trim()).not.toBe('');
      expect(localizedCbt?.description.trim()).not.toBe('');
      expect(localizedCbt?.priceIls).toBe(350);
      expect(STOREFRONT_ADDON_COPY[lang].cbtOptionalBadge.trim()).not.toBe('');
      expect(STOREFRONT_ADDON_COPY[lang].cbtAddLabel.trim()).not.toBe('');
      expect(STOREFRONT_ADDON_COPY[lang].cbtSelectedLabel.trim()).not.toBe('');

      // Base captain-only pkg-fear-of-flying-90 badge must describe aviation coaching & graduated exposure (Cl. 9.2–9.3), never clinical therapy.
      const fofBadge = getPackageFormulaBadge(90, 'fear_of_flying', lang).text;
      expect(fofBadge.trim()).not.toBe('');
      expect(/\btherapy\b|טיפול|терапи|علاج/i.test(fofBadge), `fofBadge.${lang}`).toBe(false);
      for (const { pattern, name } of FORBIDDEN_SCRIPTS[lang]) {
        expect(pattern.test(fofBadge), `fofBadge.${lang} contains ${name}`).toBe(false);
      }
      if (lang === 'he') {
        expect([...fofBadge.matchAll(UNHYPHENATED_HEBREW_PREFIX_RE)], `fofBadge.he unhyphenated prefix`).toEqual([]);
      }
    }
  );

  it.each<Language>(['he', 'en', 'ru', 'ar'])(
    'renders FearOfFlyingView SSR with 3 pillars, 5 exposure levels, verified review screenshots, CBT toggle, BYOT, 3-session track, and Chapter 9 link in %s',
    (lang) => {
      const copy = FEAR_COPY[lang];
      const html = renderInLanguage(lang, React.createElement(FearOfFlyingView, { initialLanguage: lang, initialCopy: copy }));
      expect(html).toContain('data-testid="fof-cbt-toggle"');
      expect(html).toContain('data-testid="fof-session-total"');
      expect(html).toContain('data-testid="fof-book-cta"');
      expect(html).toContain('data-testid="fof-testimonials-list"');
      expect(html).toContain(copy.pillarsTitle);
      expect(html).toContain(copy.ladderTitle);
      expect(html).toContain(copy.testimonials.title);
      for (const item of copy.testimonials.items) {
        expect(html).toContain(item.author);
        expect(html).toContain(`/media/fear-of-flying/review-${item.id}.webp`);
      }
      expect(html).toContain(FACILITY_INFO.googleReviewsDirectUrl);
      expect(html).toContain(copy.byotTitle);
      expect(html).toContain(copy.trackTitle);
      expect(html).toContain('/rules#fear-of-flying');
      expect(html).toContain(FACILITY_INFO.contact.whatsappHref);
      expect(html).toContain('₪690');
      expect(html).toContain('+₪350');
    }
  );
});
