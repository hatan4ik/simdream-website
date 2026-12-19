import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { FlightAddon } from '@/types';
import { FLIGHT_ADDONS, SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import type { Language } from '@/lib/i18n/translations';
import { getLocalizedAddons, getLocalizedPackages } from './_support/i18n-helpers';
import { getUpgradePromoCopy, resolveAddonToggle, resolveWixBookingTarget } from '@/lib/booking/client';
import { generateKantorovichSlots, getKantorovichPricing, minutesToTime, timeToMinutes } from '@/lib/scheduler/kantorovich-engine';
import {
  addMinutesToTime,
  calculateMissionManifest,
  canAddonFitInSlot,
  packageFromPriceIls,
  packagePriceForSlot,
  pruneAddonsExceedingSlot,
  sanitizePackageTitle,
} from '@/lib/scheduler/mission-calculator';
import { getPackageFormulaBadge } from '@/lib/scheduler/package-presentation';
import {
  GRAND_120_ANCHOR_ILS,
  GRAND_120_PACKAGE_ID,
  GRAND_120_PRICE_ILS,
  MAX_MISSION_ADDONS,
  computeEffectiveMissionDuration,
  countSelectedMissionAddons,
  isMissionAddonCapReached,
  previewAddonUpgrade,
  resolveMissionUpgradePromo,
  resolveUpgradedDurationMinutes,
  resolveWorldTrioOffer,
} from '@/lib/scheduler/mission-upgrade-promo';
import { ALL_LANGUAGES } from './_support/i18n-helpers';
import { WEEKDAY_DATES, addonById, pkgById } from './_support/scheduler';

describe('catalog & tariff updates', () => {
  it('updates Cold & Dark and X-Wind/IFR durations to 30 minutes while keeping standalone prices', () => {
    expect(addonById('addon-cold-dark')).toMatchObject({ durationMinutes: 30, priceIls: 200 });
    expect(addonById('addon-xwind-ifr')).toMatchObject({ durationMinutes: 30, priceIls: 250 });
  });

  it('unifies 90-minute consumer package to flat ₪850 all day (daytime, evening & Saturday)', () => {
    const ultimate90 = pkgById('pkg-ultimate-90');
    expect(ultimate90.priceIls).toBe(850);
    expect(ultimate90.primeTimePriceIls).toBeUndefined();
    expect(getKantorovichPricing(90, timeToMinutes('10:00'), false).dynamicPriceIls).toBe(850);
    expect(getKantorovichPricing(90, timeToMinutes('19:30'), false).dynamicPriceIls).toBe(850);
    expect(getKantorovichPricing(90, timeToMinutes('14:00'), true).dynamicPriceIls).toBe(850);
  });

  it('adds pkg-grand-120 at 120m / ₪1,200 while keeping pkg-assessment-prep-120 PRO untouched at ₪1,590', () => {
    const grand120 = pkgById(GRAND_120_PACKAGE_ID);
    const pro120 = pkgById('pkg-assessment-prep-120');
    expect(grand120).toMatchObject({
      slug: 'grand-odyssey-120',
      category: 'recreational',
      durationMinutes: 120,
      priceIls: GRAND_120_PRICE_ILS,
      priceUsd: 330,
      guestSeats: 2,
    });
    expect(grand120.kantorovichVar).toBeUndefined();
    expect(pro120).toMatchObject({ category: 'training', durationMinutes: 120, priceIls: 1590 });
  });
});

describe('Smart Promotional Tier Bump-Up engine', () => {
  it('keeps standard pricing when 0 mission add-ons are selected', () => {
    for (const id of ['pkg-discovery-30', 'pkg-promo-45', 'pkg-captain-60', 'pkg-ultimate-90', 'pkg-grand-120']) {
      const pkg = pkgById(id);
      const promo = resolveMissionUpgradePromo({ pkg, selectedAddonIds: [], availableAddons: FLIGHT_ADDONS });
      expect(promo.isPromoActive).toBe(false);
      expect(promo.effectiveDurationMinutes).toBe(pkg.durationMinutes);
      expect(promo.promoSubtotalIls).toBe(pkg.priceIls);
    }
  });

  it('never activates promo bump-up for Extra Seat alone and always adds +₪90 cleanly', () => {
    const pkg = pkgById('pkg-captain-60');
    const manifest = calculateMissionManifest({
      pkg,
      selectedAddonIds: ['addon-extra-seat'],
      availableAddons: FLIGHT_ADDONS,
    });
    expect(manifest.upgradePromo).toBeUndefined();
    expect(manifest.totalDurationMinutes).toBe(60);
    expect(manifest.subtotalIls).toBe(690 + 90);
  });

  it.each([
    ['pkg-discovery-30', 'addon-cold-dark', 'pkg-captain-60', 60, 690, 890, 200],
    ['pkg-discovery-30', 'addon-xwind-ifr', 'pkg-captain-60', 60, 690, 940, 250],
    ['pkg-discovery-30', 'addon-classical-eu', 'pkg-captain-60', 60, 690, 1140, 450],
    ['pkg-promo-45', 'addon-cold-dark', 'pkg-ultimate-90', 90, 850, 1050, 200],
    ['pkg-promo-45', 'addon-xwind-ifr', 'pkg-ultimate-90', 90, 850, 1100, 250],
    ['pkg-promo-45', 'addon-classical-eu', 'pkg-ultimate-90', 90, 850, 1300, 450],
    ['pkg-captain-60', 'addon-cold-dark', 'pkg-ultimate-90', 90, 850, 890, 40],
    ['pkg-captain-60', 'addon-xwind-ifr', 'pkg-ultimate-90', 90, 850, 940, 90],
    ['pkg-captain-60', 'addon-classical-eu', 'pkg-ultimate-90', 90, 850, 1140, 290],
    ['pkg-ultimate-90', 'addon-cold-dark', 'pkg-grand-120', 120, 1200, 1412, 212],
    ['pkg-ultimate-90', 'addon-xwind-ifr', 'pkg-grand-120', 120, 1200, 1412, 212],
    ['pkg-ultimate-90', 'addon-classical-eu', 'pkg-grand-120', 120, 1200, 1412, 212],
    ['pkg-grand-120', 'addon-cold-dark', 'pkg-grand-120', 120, 1200, 1412, 212],
    ['pkg-grand-120', 'addon-classical-eu', 'pkg-grand-120', 120, 1200, 1650, 450],
  ])(
    '1 mission add-on: %s + %s -> %s (%im, ₪%i, anchor ₪%i, save ₪%i)',
    (pkgId, addonId, expectedPkgId, expectedMin, expectedPrice, expectedAnchor, expectedSavings) => {
      const manifest = calculateMissionManifest({
        pkg: pkgById(pkgId),
        selectedAddonIds: [addonId],
        availableAddons: FLIGHT_ADDONS,
      });
      expect(manifest.totalDurationMinutes).toBe(expectedMin);
      expect(manifest.subtotalIls).toBe(expectedPrice);
      expect(manifest.upgradePromo).toMatchObject({
        isPromoActive: true,
        missionAddonCount: 1,
        effectivePackageId: expectedPkgId,
        effectiveDurationMinutes: expectedMin,
        effectiveTierPriceIls: expectedPrice,
        promoSubtotalIls: expectedPrice,
        strikeOutAnchorSubtotalIls: expectedAnchor,
        savingsIls: expectedSavings,
        bundledMissionAddonIds: [addonId],
        standalonePaidAddonIds: [],
      });
    }
  );

  it.each([
    ['pkg-discovery-30', ['addon-cold-dark', 'addon-xwind-ifr'], 1412, 15],
    ['pkg-promo-45', ['addon-cold-dark', 'addon-classical-eu'], 1412, 15],
    ['pkg-captain-60', ['addon-classical-eu', 'addon-med-islands'], 1590, 25],
    ['pkg-ultimate-90', ['addon-classical-eu', 'addon-med-islands'], 1750, 31],
    ['pkg-grand-120', ['addon-classical-eu', 'addon-med-islands'], 2100, 43],
  ])(
    '2 mission add-ons from %s -> pkg-grand-120 (120m, ₪1,200, anchor ₪%i, %i%% OFF)',
    (pkgId, addonIds, expectedAnchor, expectedPercent) => {
      const manifest = calculateMissionManifest({
        pkg: pkgById(pkgId),
        selectedAddonIds: addonIds,
        availableAddons: FLIGHT_ADDONS,
      });
      expect(manifest.totalDurationMinutes).toBe(120);
      expect(manifest.subtotalIls).toBe(GRAND_120_PRICE_ILS);
      expect(manifest.upgradePromo).toMatchObject({
        isPromoActive: true,
        missionAddonCount: MAX_MISSION_ADDONS,
        effectivePackageId: GRAND_120_PACKAGE_ID,
        effectiveDurationMinutes: 120,
        promoSubtotalIls: GRAND_120_PRICE_ILS,
        strikeOutAnchorSubtotalIls: expectedAnchor,
        discountPercent: expectedPercent,
      });
      expect(manifest.upgradePromo?.discountPercent).toBeGreaterThanOrEqual(15);
    }
  );

  it('adds Extra Seat (+₪90) cleanly on top of a 120m promo pack without diluting 15% OFF', () => {
    const manifest = calculateMissionManifest({
      pkg: pkgById('pkg-discovery-30'),
      selectedAddonIds: ['addon-cold-dark', 'addon-xwind-ifr', 'addon-extra-seat'],
      availableAddons: FLIGHT_ADDONS,
    });
    expect(manifest.totalDurationMinutes).toBe(120);
    expect(manifest.subtotalIls).toBe(GRAND_120_PRICE_ILS + 90);
    expect(manifest.upgradePromo).toMatchObject({
      effectiveTierPriceIls: GRAND_120_PRICE_ILS,
      nonMissionAddonsPriceIls: 90,
      promoSubtotalIls: GRAND_120_PRICE_ILS + 90,
      strikeOutAnchorSubtotalIls: GRAND_120_ANCHOR_ILS + 90,
      discountPercent: 15,
      standalonePaidAddonIds: ['addon-extra-seat'],
    });
  });

  it('enforces the Max 2 Mission Add-Ons cap while keeping Extra Seat selectable and fitting 2 Trios in 120m', () => {
    const twoTrios = ['addon-classical-eu', 'addon-med-islands'];

    // Adding 2nd Trio on 60m package fits cleanly inside a 120m slot (120m, NOT 140m).
    expect(
      resolveAddonToggle({
        addonId: 'addon-med-islands',
        selectedAddonIds: ['addon-classical-eu'],
        addons: FLIGHT_ADDONS,
        baseDurationMinutes: 60,
        packageCategory: 'recreational',
        totalDurationMinutes: 90,
        maxSlotMinutes: 120,
      })
    ).toEqual({ kind: 'set', ids: twoTrios });

    // Adding a 3rd mission add-on is blocked by the 2-upgrade cap.
    expect(
      resolveAddonToggle({
        addonId: 'addon-cold-dark',
        selectedAddonIds: twoTrios,
        addons: FLIGHT_ADDONS,
        baseDurationMinutes: 60,
        packageCategory: 'recreational',
        totalDurationMinutes: 120,
        maxSlotMinutes: 180,
      })
    ).toEqual({ kind: 'max-mission-addons' });

    // Extra Seat remains selectable even when 2 mission add-ons are already active.
    expect(
      resolveAddonToggle({
        addonId: 'addon-extra-seat',
        selectedAddonIds: twoTrios,
        addons: FLIGHT_ADDONS,
        baseDurationMinutes: 60,
        packageCategory: 'recreational',
        totalDurationMinutes: 120,
        maxSlotMinutes: 120,
      })
    ).toEqual({ kind: 'set', ids: [...twoTrios, 'addon-extra-seat'] });

    // Pruning enforces the 2-mission cap while preserving Extra Seat.
    expect(
      pruneAddonsExceedingSlot(
        ['addon-classical-eu', 'addon-med-islands', 'addon-cold-dark', 'addon-extra-seat'],
        FLIGHT_ADDONS,
        60,
        120,
        'recreational'
      )
    ).toEqual(['addon-classical-eu', 'addon-med-islands', 'addon-extra-seat']);

    // Card preview marks 3rd mission add-on as capped, while Extra Seat is not capped.
    expect(
      previewAddonUpgrade({
        pkg: pkgById('pkg-captain-60'),
        selectedAddonIds: twoTrios,
        candidateAddon: addonById('addon-cold-dark'),
        availableAddons: FLIGHT_ADDONS,
        maxSlotMinutes: 180,
      }).wouldExceedCap
    ).toBe(true);
    expect(
      previewAddonUpgrade({
        pkg: pkgById('pkg-captain-60'),
        selectedAddonIds: twoTrios,
        candidateAddon: addonById('addon-extra-seat'),
        availableAddons: FLIGHT_ADDONS,
        maxSlotMinutes: 120,
      }).wouldExceedCap
    ).toBe(false);
  });
});

describe('7-language copy friction removal & promo copy completeness', () => {
  it.each(ALL_LANGUAGES)('removes prep/turnaround jargon, flight certificates, and ₪950 split in %s', (lang) => {
    const packages = getLocalizedPackages(lang);
    const promo45 = packages.find((p) => p.id === 'pkg-promo-45')!;
    const fof = packages.find((p) => p.id === 'pkg-fear-of-flying-90')!;
    const ultimate90 = packages.find((p) => p.id === 'pkg-ultimate-90')!;
    const grand120 = packages.find((p) => p.id === 'pkg-grand-120')!;

    const promo45Text = `${promo45.description} ${promo45.features.join(' ')}`;
    expect(promo45Text).not.toMatch(/15m Prep|60m Slot|15-minute technical|התארגנות|пауза|prép\.|تحضير|Vorbereitung|turnaround/i);

    expect(fof.features.join(' ')).not.toMatch(/15m Prep|\(60m \+/i);

    const ultimateText = `${ultimate90.description} ${ultimate90.features.join(' ')}`;
    expect(ultimateText).not.toContain('950');

    for (const pkg of packages) {
      const joined = pkg.features.join(' ');
      expect(joined).not.toMatch(/Flight Certificate|תעודת טיסה|תעודת קברניט|сертификат|Certificat de vol|شهادة طيران|شهادة كابتن|Flugurkunde/i);
    }

    expect(grand120.title.trim().length).toBeGreaterThan(5);
    expect(grand120.features.length).toBe(6);

    const addons = getLocalizedAddons(lang);
    expect(addons.find((a) => a.id === 'addon-cold-dark')?.description).toContain('30');
    expect(addons.find((a) => a.id === 'addon-xwind-ifr')?.description).toContain('30');

    const copy = getUpgradePromoCopy(lang);
    expect(copy.promoUpgradeBadge(90).trim().length).toBeGreaterThan(0);
    expect(copy.percentOffTierBadge(15, 120).trim().length).toBeGreaterThan(0);
    expect(copy.saveAmount('₪212').trim().length).toBeGreaterThan(0);
    expect(copy.maxUpgradesReached.trim().length).toBeGreaterThan(0);
    expect(copy.includedInPromo.trim().length).toBeGreaterThan(0);
    expect(copy.promoUpgradedTitle(90).trim().length).toBeGreaterThan(0);
    expect(copy.grandOdysseyBanner(15).trim().length).toBeGreaterThan(0);
    expect(copy.promoBundledNote(1, 90).trim().length).toBeGreaterThan(0);
    expect(copy.promoBundledNote(2, 120).trim().length).toBeGreaterThan(0);
    expect(copy.promoFooterBadge(90, 5).trim().length).toBeGreaterThan(0);
    expect(copy.promoFooterBadge(120, 15).trim().length).toBeGreaterThan(0);
    expect(copy.storefrontAddonsSubtitle.trim().length).toBeGreaterThan(0);
    expect(copy.slotAdjustedNotice('10:15', '10:45', 90)).toContain('10:15');
    expect(copy.slotAdjustedNotice('10:15', '10:45', 90)).toContain('10:45');
    expect(copy.changeTimeAction.trim().length).toBeGreaterThan(0);
  });

  it('covers edge branches across upgrade promo engine, addon toggle, and fallback copy', () => {
    // Fallback language & 120m formula badge
    expect(getUpgradePromoCopy('unknown' as Language).includedInPromo).toBe('Included');
    expect(getPackageFormulaBadge(120, 'recreational', 'en').text).toContain('2-Hour');
    expect(getPackageFormulaBadge(120, 'recreational', 'es').text).toContain('2 horas');

    // Duplicate & unknown add-on ids are ignored cleanly
    expect(countSelectedMissionAddons(['addon-cold-dark', 'addon-cold-dark', 'missing-id'], FLIGHT_ADDONS)).toBe(1);
    expect(isMissionAddonCapReached(['addon-cold-dark'], FLIGHT_ADDONS)).toBe(false);
    expect(isMissionAddonCapReached(['addon-cold-dark', 'addon-xwind-ifr'], FLIGHT_ADDONS)).toBe(true);

    // Duration ladder & additive fallback for non-recreational
    expect(resolveUpgradedDurationMinutes(60, 0)).toBe(60);
    expect(resolveUpgradedDurationMinutes(30, 1)).toBe(60);
    expect(resolveUpgradedDurationMinutes(45, 1)).toBe(90);
    expect(resolveUpgradedDurationMinutes(90, 1)).toBe(120);
    expect(resolveUpgradedDurationMinutes(30, 2)).toBe(120);
    expect(computeEffectiveMissionDuration(60, ['addon-cold-dark'], FLIGHT_ADDONS, 'recreational')).toBe(90);
    expect(computeEffectiveMissionDuration(60, ['addon-cold-dark', 'missing'], FLIGHT_ADDONS, 'training')).toBe(90);

    // Non-recreational package with prime-time & add-ons stays non-promo
    const trainingPromo = resolveMissionUpgradePromo({
      pkg: { ...pkgById('pkg-pro-60'), primeTimePriceIls: 1050 },
      isPrimeTime: true,
      selectedAddonIds: ['addon-cold-dark', 'addon-cold-dark', 'missing-id'],
      availableAddons: FLIGHT_ADDONS,
    });
    expect(trainingPromo.isPromoActive).toBe(false);
    expect(trainingPromo.promoSubtotalIls).toBe(1050 + 200);

    // Preview when already checked & when slot cannot fit upgraded duration
    const checkedPreview = previewAddonUpgrade({
      pkg: pkgById('pkg-captain-60'),
      selectedAddonIds: ['addon-cold-dark'],
      candidateAddon: addonById('addon-cold-dark'),
      availableAddons: FLIGHT_ADDONS,
      maxSlotMinutes: 60,
    });
    expect(checkedPreview.isChecked).toBe(true);
    expect(checkedPreview.fitsSlot).toBe(true);

    const tightSlotPreview = previewAddonUpgrade({
      pkg: pkgById('pkg-captain-60'),
      selectedAddonIds: [],
      candidateAddon: addonById('addon-cold-dark'),
      availableAddons: FLIGHT_ADDONS,
      maxSlotMinutes: 60,
    });
    expect(tightSlotPreview.fitsSlot).toBe(false);

    // resolveAddonToggle: recreational no-fit and removing an existing addon
    expect(
      resolveAddonToggle({
        addonId: 'addon-cold-dark',
        selectedAddonIds: [],
        addons: FLIGHT_ADDONS,
        baseDurationMinutes: 60,
        packageCategory: 'recreational',
        totalDurationMinutes: 60,
        maxSlotMinutes: 60,
      })
    ).toEqual({ kind: 'no-fit' });
    expect(
      resolveAddonToggle({
        addonId: 'addon-cold-dark',
        selectedAddonIds: ['addon-cold-dark'],
        addons: FLIGHT_ADDONS,
        baseDurationMinutes: 60,
        packageCategory: 'recreational',
        totalDurationMinutes: 90,
        maxSlotMinutes: 90,
      })
    ).toEqual({ kind: 'set', ids: [] });
  });

  it('allows recreational 60m -> 90m add-on toggle in Wix mode using durationAvailability summary', () => {
    const toggle = resolveAddonToggle({
      addonId: 'addon-cold-dark',
      selectedAddonIds: [],
      addons: FLIGHT_ADDONS,
      baseDurationMinutes: 60,
      packageCategory: 'recreational',
      totalDurationMinutes: 60,
      maxSlotMinutes: 60,
      durationAvailability: {
        30: { availableCount: 4 },
        45: { availableCount: 0 },
        60: { availableCount: 3 },
        90: { availableCount: 2 },
        120: { availableCount: 1 },
      },
    });
    expect(toggle).toEqual({ kind: 'set', ids: ['addon-cold-dark'] });
  });

  it('keeps resolveWorldTrioOffer and resolveWixBookingTarget consistent', () => {
    expect(resolveWorldTrioOffer('addon-extreme-airports')).toMatchObject({
      totalMinutes: 90,
      totalIls: 850,
      upgradeDeltaIls: 160,
      savingsIls: 290,
    });
    expect(resolveWorldTrioOffer('addon-extra-seat')).toMatchObject({
      totalMinutes: 60,
      totalIls: 690,
      upgradeDeltaIls: 0,
      savingsIls: 0,
    });

    const captain60 = pkgById('pkg-captain-60');
    const promo = resolveMissionUpgradePromo({
      pkg: captain60,
      selectedAddonIds: ['addon-extreme-airports', 'addon-extra-seat'],
      availableAddons: FLIGHT_ADDONS,
    });
    expect(
      resolveWixBookingTarget(captain60.id, ['addon-extreme-airports', 'addon-extra-seat'], promo, () => true)
    ).toEqual({
      packageId: 'pkg-ultimate-90',
      addonIds: ['addon-extra-seat'],
      usesUpgradedWixPackage: true,
    });

    expect(resolveWixBookingTarget(captain60.id, ['addon-extreme-airports'], promo, () => false)).toEqual({
      packageId: captain60.id,
      addonIds: ['addon-extreme-airports'],
      usesUpgradedWixPackage: false,
    });
  });
});

// ---------------------------------------------------------------------------
// Mission calculator property suites, server pricing & title sanitization
// ---------------------------------------------------------------------------

const DEFAULT_MAX_SLOT_MINUTES = 180;

const addonArb = (id: string) =>
  fc.record({
    id: fc.constant(id),
    name: fc.constant(`Add-on ${id}`),
    description: fc.constant(''),
    priceIls: fc.integer({ min: 0, max: 1_000 }),
    durationMinutes: fc.oneof(fc.constant(0), fc.integer({ min: 1, max: 60 })),
    icon: fc.constant<FlightAddon['icon']>('Zap'),
  });

const registryArb = fc
  .integer({ min: 0, max: 8 })
  .chain((size) => fc.tuple(...Array.from({ length: size }, (_, i) => addonArb(`addon-${i}`))))
  .chain((registry) =>
    fc.record({
      registry: fc.constant<FlightAddon[]>(registry),
      selected: fc.shuffledSubarray(registry.map((a) => a.id)),
    })
  );

const pkgArb = fc.record({
  title: fc.constantFrom("Captain's Command Flight (60m)", 'Daytime Special Flight (45m Promo)', 'Airline Interview Prep 90 PRO'),
  durationMinutes: fc.constantFrom(30, 45, 60, 90, 120) as fc.Arbitrary<30 | 45 | 60 | 90 | 120>,
  priceIls: fc.integer({ min: 1, max: 5_000 }),
});

const slotArb = fc.option(
  fc.record({
    startTime: fc.integer({ min: 0, max: 23 * 60 + 59 }).map(minutesToTime),
    endTime: fc.constant('00:00'),
    dynamicPriceIls: fc.integer({ min: 0, max: 5_000 }),
    maxAvailableMinutes: fc.option(fc.integer({ min: 20, max: 400 }), { nil: undefined }),
  }),
  { nil: null }
);

const sum = (values: number[]) => values.reduce((t, v) => t + v, 0);
const pickAddons = (registry: readonly FlightAddon[], ids: readonly string[]) =>
  ids.map((id) => registry.find((a) => a.id === id)).filter((a): a is FlightAddon => Boolean(a));
const minutesOf = (registry: readonly FlightAddon[], ids: readonly string[]) =>
  sum(pickAddons(registry, ids).map((a) => a.durationMinutes));

describe('calculateMissionManifest', () => {
  const manifestInput = fc.record({
    pkg: pkgArb,
    slot: slotArb,
    choice: registryArb,
    voucherDiscountIls: fc.integer({ min: -10_000, max: 20_000 }),
    unknownIds: fc.array(fc.uuid(), { minLength: 1, maxLength: 4 }),
  });

  it('preserves duration, end-time, pricing, discount clamping, slot-window default, and unknown-addon immunity', () => {
    fc.assert(
      fc.property(manifestInput, ({ pkg, slot, choice, voucherDiscountIls, unknownIds }) => {
        const baseInput = { pkg, slot, availableAddons: choice.registry, voucherDiscountIls };
        const manifest = calculateMissionManifest({ ...baseInput, selectedAddonIds: choice.selected });
        const picked = pickAddons(choice.registry, choice.selected);
        const addonMinutes = sum(picked.map((a) => a.durationMinutes));
        const addonPrice = sum(picked.map((a) => a.priceIls));

        expect(manifest.addonsDurationMinutes).toBe(addonMinutes);
        expect(manifest.totalDurationMinutes).toBe(pkg.durationMinutes + addonMinutes);
        expect(manifest.startTime).toBe(slot?.startTime ?? '10:00');
        expect(timeToMinutes(manifest.effectiveEndTime) - timeToMinutes(manifest.startTime)).toBe(manifest.totalDurationMinutes);
        expect(manifest.basePriceIls).toBeGreaterThan(0);
        if (!slot) expect(manifest.basePriceIls).toBe(pkg.priceIls);
        expect(manifest.addonsPriceIls).toBe(addonPrice);
        expect(manifest.subtotalIls).toBe(manifest.basePriceIls + addonPrice);
        expect(manifest.discountIls).toBe(Math.min(Math.max(0, voucherDiscountIls), manifest.subtotalIls));
        expect(manifest.totalIls).toBe(manifest.subtotalIls - manifest.discountIls);
        expect(manifest.totalIls).toBeGreaterThanOrEqual(0);
        expect(manifest.maxAvailableMinutes).toBe(slot?.maxAvailableMinutes ?? DEFAULT_MAX_SLOT_MINUTES);

        const noisy = calculateMissionManifest({ ...baseInput, selectedAddonIds: [...unknownIds, ...choice.selected] });
        expect(noisy).toEqual(manifest);
      })
    );
  });

  it('itemises selected add-ons in selection order and deduplicates repeated add-on IDs', () => {
    const manifest = calculateMissionManifest({
      pkg: { title: 'Discovery Flight', durationMinutes: 30, priceIls: 450 },
      selectedAddonIds: ['addon-extra-seat', 'addon-cold-dark'],
      availableAddons: FLIGHT_ADDONS,
    });
    expect(manifest.selectedAddonItems.map(({ addon, durationMinutes, priceIls }) => [addon.id, durationMinutes, priceIls])).toEqual([
      ['addon-extra-seat', 0, 90],
      ['addon-cold-dark', 30, 200],
    ]);
    expect(manifest).toMatchObject({ startTime: '10:00', effectiveEndTime: '11:00', subtotalIls: 740, totalIls: 740 });

    const captain60 = pkgById('pkg-captain-60');
    const slot = {
      id: 'slot-1000', date: '2026-12-27', startTime: '10:00', endTime: '11:00', reservedEndTime: '11:00',
      durationMinutes: 60, totalReservedMinutes: 60, available: true, blockPeriod: 'morning' as const,
      blockLabel: 'Wix availability', isPrimeTime: false, dynamicPriceIls: 690, basePriceIls: 690,
      yieldPerMinIls: 11.5, disabledReason: null, maxAvailableMinutes: 180,
    };
    const dedup = calculateMissionManifest({ pkg: captain60, slot, selectedAddonIds: ['addon-cold-dark', 'addon-cold-dark'], availableAddons: FLIGHT_ADDONS });
    expect(dedup.selectedAddonItems).toHaveLength(1);
    expect([dedup.totalDurationMinutes, dedup.subtotalIls]).toEqual([90, 850]);
  });
});

describe('server-side package pricing', () => {
  const DATES = [WEEKDAY_DATES.sunday, WEEKDAY_DATES.friday, WEEKDAY_DATES.saturday];
  const PACKAGES = SIMULATOR_PACKAGES.filter((pkg) => pkg.category !== 'corporate');

  it.each(PACKAGES)('charges the catalog tariff for $id on every open departure', (pkg) => {
    const priced = DATES.flatMap((date) =>
      generateKantorovichSlots(date, pkg.durationMinutes, [])
        .filter((slot) => slot.available)
        .map((slot) => ({
          where: `${date} ${slot.startTime}`,
          expected: slot.isPrimeTime ? pkg.primeTimePriceIls ?? pkg.priceIls : pkg.priceIls,
          charged: calculateMissionManifest({ pkg, slot, selectedAddonIds: [], availableAddons: FLIGHT_ADDONS }).totalIls,
        }))
    );
    expect(priced.length).toBeGreaterThan(0);
    expect(priced.filter(({ expected, charged }) => expected !== charged)).toEqual([]);
  });
});

describe('addMinutesToTime, canAddonFitInSlot & package price helpers', () => {
  it('adds non-negative deltas, leaves malformed starts unchanged, and checks slot window fit', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 23 * 60 + 59 }), fc.integer({ min: -500, max: 500 }), (start, delta) => {
        expect(timeToMinutes(addMinutesToTime(minutesToTime(start), delta))).toBe(start + Math.max(0, delta));
      })
    );
    for (const bad of ['', '1000', 'noon']) expect(addMinutesToTime(bad, 30)).toBe(bad);

    fc.assert(
      fc.property(fc.integer({ min: 0, max: 60 }), fc.integer({ min: 0, max: 300 }), fc.integer({ min: 0, max: 400 }), (minutes, current, max) => {
        expect(canAddonFitInSlot({ durationMinutes: minutes }, current, max)).toBe(minutes === 0 || current + minutes <= max);
      })
    );
    expect([canAddonFitInSlot({ durationMinutes: 40 }, 140), canAddonFitInSlot({ durationMinutes: 41 }, 140)]).toEqual([true, false]);

    const pro60 = { durationMinutes: 60, priceIls: 890 } as const;
    const ultimate90 = { durationMinutes: 90, priceIls: 850, primeTimePriceIls: 950 } as const;
    expect([packagePriceForSlot(pro60, true), packagePriceForSlot(ultimate90, false), packagePriceForSlot(ultimate90, true)]).toEqual([890, 850, 950]);
    expect([packageFromPriceIls(pro60, 690), packageFromPriceIls(pro60, undefined), packageFromPriceIls(ultimate90, 850), packageFromPriceIls(ultimate90, 950)]).toEqual([890, 890, 850, 950]);
  });
});

describe('pruneAddonsExceedingSlot', () => {
  const pruneInput = registryArb.chain((choice) =>
    fc.record({ choice: fc.constant(choice), base: fc.constantFrom(30, 45, 60, 90, 120), extra: fc.integer({ min: 0, max: 200 }) })
  );

  it('respects slot window, preserves order/zero-minute/fitting selections, stays maximal, and is idempotent', () => {
    fc.assert(
      fc.property(pruneInput, ({ choice, base, extra }) => {
        const max = base + extra;
        const kept = pruneAddonsExceedingSlot(choice.selected, choice.registry, base, max);
        const keptMin = minutesOf(choice.registry, kept);
        expect(base + keptMin).toBeLessThanOrEqual(max);
        expect(kept).toEqual(choice.selected.filter((id) => kept.includes(id)));
        const zeroMin = pickAddons(choice.registry, choice.selected).filter((a) => a.durationMinutes === 0).map((a) => a.id);
        expect(kept).toEqual(expect.arrayContaining(zeroMin));
        const recoverable = pickAddons(choice.registry, choice.selected.filter((id) => !kept.includes(id)))
          .filter((a) => base + keptMin + a.durationMinutes <= max);
        expect(recoverable).toEqual([]);
        expect(pruneAddonsExceedingSlot(kept, choice.registry, base, max)).toEqual(kept);

        const generousMax = base + minutesOf(choice.registry, choice.selected) + extra;
        expect(pruneAddonsExceedingSlot(choice.selected, choice.registry, base, generousMax)).toEqual(choice.selected);
      })
    );
  });

  it.each<{ label: string; ids: string[]; base: number; max: number; category?: 'recreational'; expected: string[] }>([
    { label: 'drops time-extending addon exceeding tight slot', ids: ['addon-cold-dark', 'addon-classical-eu', 'addon-extra-seat'], base: 60, max: 100, expected: ['addon-cold-dark', 'addon-extra-seat'] },
    { label: 'deduplicates repeated IDs with category', ids: ['addon-cold-dark', 'addon-cold-dark'], base: 60, max: 180, category: 'recreational', expected: ['addon-cold-dark'] },
    { label: 'deduplicates repeated IDs without category', ids: ['addon-cold-dark', 'addon-cold-dark'], base: 60, max: 180, expected: ['addon-cold-dark'] },
  ])('$label', ({ ids, base, max, category, expected }) => {
    expect(pruneAddonsExceedingSlot(ids, FLIGHT_ADDONS, base, max, category)).toEqual(expected);
  });
});

describe('sanitizePackageTitle', () => {
  it.each([
    ["Captain's Command Flight (60m)", "Captain's Command Flight"],
    ['Daytime Special Flight (45m Promo)', 'Daytime Special Flight'],
    ['Odyssey (90M PROMO)', 'Odyssey'],
    ['Discovery Flight (30m) Experience', 'Discovery Flight Experience'],
    ['Airline Interview Prep 60 PRO', 'Airline Interview Prep 60 PRO'],
    ['Fear of Flying (Private)', 'Fear of Flying (Private)'],
  ])('turns %j into %j', (raw, expected) => {
    expect(sanitizePackageTitle(raw)).toBe(expected);
  });

  const word = fc.string({ unit: fc.constantFrom(...'abcdefghijklmnopqrstuvwxyz ABCXYZ0123456789-&\'.'.split('')), maxLength: 12 });
  const suffix = fc.tuple(fc.integer({ min: 1, max: 240 }), fc.boolean(), fc.constantFrom('', ' ', '  '))
    .map(([m, promo, gap]) => `${gap}(${m}m${promo ? ' Promo' : ''})`);
  const titleArb = fc.array(fc.oneof(word, suffix), { maxLength: 6 }).map((parts) => parts.join(''));

  it('strips duration suffixes, trims whitespace, and stays idempotent across random and 7-locale catalog titles', () => {
    fc.assert(
      fc.property(titleArb, (title) => {
        const clean = sanitizePackageTitle(title);
        expect(clean).not.toMatch(/\(\d+m(\s+Promo)?\)/i);
        expect(clean).toBe(clean.trim());
        expect(sanitizePackageTitle(clean)).toBe(clean);
      }),
      { numRuns: 500 }
    );
    const titles = ALL_LANGUAGES.flatMap((lang) => getLocalizedPackages(lang).map((pkg) => pkg.title));
    expect(titles).toHaveLength(ALL_LANGUAGES.length * SIMULATOR_PACKAGES.length);
    expect(titles.filter((t) => sanitizePackageTitle(sanitizePackageTitle(t)) !== sanitizePackageTitle(t))).toEqual([]);
  });
});
