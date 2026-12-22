import { describe, expect, it } from 'vitest';
import { FLIGHT_ADDONS, SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import {
  countOpenSlots,
  groupOpenSlotsByPeriod,
  isPromo45IneligibleDate,
  listPackageOptions,
  nextDayRecovery,
  nextPromo45DateRecovery,
  SLOT_PERIODS,
  zeroSlotAlternatives,
  type DurationAvailability,
} from '@/lib/scheduler/availability-view-model';
import { packageFromPriceIls } from '@/lib/scheduler/mission-calculator';
import type { FlightSlot, SimulatorPackage } from '@/types';
import { pkgById } from './_support/scheduler';

/**
 * The availability view-model both booking interfaces render (AGENTS.md section 4, rules 1-4):
 * never hide a sold-out package, never overwrite the visitor's selection, offer a next day and
 * only durations that still have open departures, and list open slots only.
 */

const DISCOVERY_30 = pkgById('pkg-discovery-30');
const PROMO_45 = pkgById('pkg-promo-45');
const CAPTAIN_60 = pkgById('pkg-captain-60');
const ULTIMATE_90 = pkgById('pkg-ultimate-90');
const PRO_60 = pkgById('pkg-pro-60');
const CORPORATE = pkgById('pkg-corporate-crm');
const RECREATIONAL = [DISCOVERY_30, PROMO_45, CAPTAIN_60, ULTIMATE_90];

function slot(startTime: string, available = true): FlightSlot {
  return {
    id: `slot-${startTime}`,
    date: '2026-11-21',
    startTime,
    endTime: startTime,
    reservedEndTime: startTime,
    durationMinutes: 60,
    totalReservedMinutes: 75,
    available,
    blockPeriod: 'morning',
    blockLabel: '',
    isPrimeTime: false,
    dynamicPriceIls: 690,
    basePriceIls: 690,
    yieldPerMinIls: 0,
  };
}

/** A Saturday as `GET /api/slots` reports it: the 45m promo has no departure that day. */
const SATURDAY: DurationAvailability = {
  30: { availableCount: 6, minPriceIls: 520 },
  45: { availableCount: 0, minPriceIls: 0 },
  60: { availableCount: 4, minPriceIls: 790 },
  90: { availableCount: 0, minPriceIls: 0 },
  120: { availableCount: 2, minPriceIls: 1590 },
};

describe('open slots only (AGENTS.md section 4 rule 3)', () => {
  const day = [slot('09:00'), slot('10:15', false), slot('14:59'), slot('15:00'), slot('17:45', false), slot('17:59'), slot('18:00'), slot('22:30')];

  it('counts only bookable departures', () => {
    expect(countOpenSlots(day)).toBe(6);
    expect(countOpenSlots([slot('09:00', false)])).toBe(0);
    expect(countOpenSlots([])).toBe(0);
  });

  it('groups open departures into morning (before 15:00), afternoon (before 18:00) and evening, in order', () => {
    const groups = groupOpenSlotsByPeriod(day);
    expect(groups.morning.map((s) => s.startTime)).toEqual(['09:00', '14:59']);
    expect(groups.afternoon.map((s) => s.startTime)).toEqual(['15:00', '17:59']);
    expect(groups.evening.map((s) => s.startTime)).toEqual(['18:00', '22:30']);
  });

  it('never lists a booked, reserved or locked departure', () => {
    const listed = SLOT_PERIODS.flatMap((period) => groupOpenSlotsByPeriod(day)[period]);
    expect(listed.every((s) => s.available)).toBe(true);
    expect(listed.map((s) => s.startTime)).not.toContain('10:15');
    expect(listed.map((s) => s.startTime)).not.toContain('17:45');
  });

  it('keeps an empty group empty and orders the groups morning, afternoon, evening', () => {
    expect(SLOT_PERIODS).toEqual(['morning', 'afternoon', 'evening']);
    expect(groupOpenSlotsByPeriod([slot('19:00'), slot('09:00', false)])).toEqual({
      morning: [],
      afternoon: [],
      evening: [slot('19:00')],
    });
  });
});

type ListPackageOptionsInput = Parameters<typeof listPackageOptions>[0];

function listOpts(overrides: Partial<ListPackageOptionsInput> = {}) {
  return listPackageOptions({
    packages: RECREATIONAL,
    selectedPackage: CAPTAIN_60,
    durationAvailability: SATURDAY,
    selectedOpenSlotCount: 0,
    layout: 'per-package',
    ...overrides,
  });
}

describe('listPackageOptions: one card per package (storefront)', () => {
  const options = (selected: SimulatorPackage, availability: DurationAvailability | undefined, selectedOpenSlotCount = 0) =>
    listOpts({
      packages: [...RECREATIONAL, CORPORATE],
      selectedPackage: selected,
      durationAvailability: availability,
      selectedOpenSlotCount,
    });

  it('keeps every bookable package in catalogue order and never lists the corporate offsite', () => {
    expect(options(CAPTAIN_60, SATURDAY).map((o) => o.pkg.id)).toEqual(RECREATIONAL.map((p) => p.id));
  });

  it('keeps a sold-out package listed and marks it with zero open slots (rule 1)', () => {
    const promo = options(CAPTAIN_60, SATURDAY).find((o) => o.pkg.id === PROMO_45.id);
    expect(promo).toMatchObject({ isSoldOut: true, openSlotCount: 0, isSelected: false });
  });

  it('keeps the visitor selection on a day it is sold out (rule 2)', () => {
    const list = options(PROMO_45, SATURDAY);
    expect(list.filter((o) => o.isSelected).map((o) => o.pkg.id)).toEqual([PROMO_45.id]);
    expect(list.find((o) => o.isSelected)).toMatchObject({ isSoldOut: true, openSlotCount: 0 });
  });

  it('reports the day count of each duration and its "from" price', () => {
    const captain = options(PROMO_45, SATURDAY).find((o) => o.pkg.id === CAPTAIN_60.id)!;
    expect(captain).toMatchObject({ isSoldOut: false, openSlotCount: 4 });
    expect(captain.fromPriceIls).toBe(packageFromPriceIls(CAPTAIN_60, 790));
    const ultimate = options(PROMO_45, SATURDAY).find((o) => o.pkg.id === ULTIMATE_90.id)!;
    expect(ultimate.fromPriceIls).toBe(packageFromPriceIls(ULTIMATE_90, 0));
  });

  it('without a day report, shows nothing as sold out and counts the loaded slots for the selection only', () => {
    const list = options(CAPTAIN_60, undefined, 7);
    expect(list.every((o) => !o.isSoldOut)).toBe(true);
    expect(list.map((o) => [o.pkg.id, o.openSlotCount])).toEqual([
      [DISCOVERY_30.id, 0],
      [PROMO_45.id, 0],
      [CAPTAIN_60.id, 7],
      [ULTIMATE_90.id, 0],
    ]);
    expect(list.map((o) => o.fromPriceIls)).toEqual(RECREATIONAL.map((p) => packageFromPriceIls(p, undefined)));
  });

  it('selects by package id, so another package of the same duration is not the selection', () => {
    const list = listOpts({ packages: [CAPTAIN_60, PRO_60], selectedPackage: PRO_60, selectedOpenSlotCount: 4 });
    expect(list.map((o) => [o.pkg.id, o.isSelected])).toEqual([
      [CAPTAIN_60.id, false],
      [PRO_60.id, true],
    ]);
  });
});

describe('listPackageOptions: one option per duration (guided wizard)', () => {
  it('lists each duration once, shortest first, without the corporate offsite', () => {
    const list = listOpts({
      packages: [ULTIMATE_90, CORPORATE, CAPTAIN_60, DISCOVERY_30, PROMO_45],
      selectedOpenSlotCount: 4,
      layout: 'per-duration',
    });
    expect(list.map((o) => o.pkg.durationMinutes)).toEqual([30, 45, 60, 90]);
  });

  it('represents a shared duration by the selected package, otherwise by the first one listed', () => {
    const selectedLater = listOpts({
      packages: [CAPTAIN_60, PRO_60],
      selectedPackage: PRO_60,
      selectedOpenSlotCount: 4,
      layout: 'per-duration',
    });
    expect(selectedLater.map((o) => o.pkg.id)).toEqual([PRO_60.id]);
    const selectedElsewhere = listOpts({
      packages: [CAPTAIN_60, PRO_60, PROMO_45],
      selectedPackage: PROMO_45,
      layout: 'per-duration',
    });
    expect(selectedElsewhere.map((o) => o.pkg.id)).toEqual([PROMO_45.id, CAPTAIN_60.id]);
  });

  it('selects by duration and keeps a sold-out selected duration visible (rules 1 and 2)', () => {
    const list = listOpts({ selectedPackage: PROMO_45, layout: 'per-duration' });
    expect(list.map((o) => [o.pkg.durationMinutes, o.isSelected, o.isSoldOut])).toEqual([
      [30, false, false],
      [45, true, true],
      [60, false, false],
      [90, false, true],
    ]);
  });
});

describe('zero-slot recovery (AGENTS.md section 4 rule 3)', () => {
  it.each([
    {
      label: 'offers only other open options in listed order with their "from" prices',
      overrides: { selectedPackage: PROMO_45, layout: 'per-package' as const },
      expectedIds: [DISCOVERY_30.id, CAPTAIN_60.id],
      expectedPrices: [packageFromPriceIls(DISCOVERY_30, 520), packageFromPriceIls(CAPTAIN_60, 790)],
    },
    {
      label: 'never offers the selection itself even when its duration has open departures',
      overrides: { selectedPackage: CAPTAIN_60, layout: 'per-duration' as const },
      expectedIds: [DISCOVERY_30.id],
      expectedPrices: [packageFromPriceIls(DISCOVERY_30, 520)],
    },
    {
      label: 'offers nothing while the day has not been reported',
      overrides: { selectedPackage: PROMO_45, durationAvailability: undefined, layout: 'per-package' as const },
      expectedIds: [],
      expectedPrices: [],
    },
  ])('zeroSlotAlternatives $label', ({ overrides, expectedIds, expectedPrices }) => {
    const alts = zeroSlotAlternatives(listOpts(overrides));
    expect(alts.map((o) => o.pkg.id)).toEqual(expectedIds);
    expect(alts.map((o) => o.fromPriceIls)).toEqual(expectedPrices);
  });

  it.each([
    ['moves one day inside the horizon', '2026-11-21', '2026-11-15', { date: '2026-11-22', beyondHorizon: false }],
    ['rolls across month end', '2026-11-30', '2026-11-15', { date: '2026-12-01', beyondHorizon: false }],
    ['rolls across year end', '2026-12-31', '2026-11-15', { date: '2027-01-01', beyondHorizon: false }],
    ['allows stepping onto the final bookable day', '2027-11-14', '2026-11-15', { date: '2027-11-15', beyondHorizon: false }],
    ['blocks stepping past the one-year horizon', '2027-11-15', '2026-11-15', { date: '2027-11-16', beyondHorizon: true }],
    ['never blocks before Israel today is known', '2027-11-15', '', { date: '2027-11-16', beyondHorizon: false }],
  ] as const)('nextDayRecovery %s', (_label, selectedDate, today, expected) => {
    expect(nextDayRecovery(selectedDate, today)).toEqual(expected);
  });

  it('distinguishes pkg-promo-45 ineligible Wed–Sat dates and jumps straight to the next Sun–Tue day', () => {
    // 2026-12-23 is Wednesday, 24 Thu, 25 Fri, 26 Sat, 27 Sun, 28 Mon, 29 Tue.
    expect(isPromo45IneligibleDate('pkg-promo-45', '2026-12-23')).toBe(true);
    expect(isPromo45IneligibleDate('pkg-promo-45', '2026-12-24')).toBe(true);
    expect(isPromo45IneligibleDate('pkg-promo-45', '2026-12-25')).toBe(true);
    expect(isPromo45IneligibleDate('pkg-promo-45', '2026-12-26')).toBe(true);
    expect(isPromo45IneligibleDate('pkg-promo-45', '2026-12-27')).toBe(false);
    expect(isPromo45IneligibleDate('pkg-promo-45', '2026-12-28')).toBe(false);
    expect(isPromo45IneligibleDate('pkg-promo-45', '2026-12-29')).toBe(false);
    expect(isPromo45IneligibleDate('pkg-captain-60', '2026-12-23')).toBe(false);

    expect(nextPromo45DateRecovery('2026-12-23', '2026-12-22')).toEqual({ date: '2026-12-27', beyondHorizon: false });
    expect(nextPromo45DateRecovery('2026-12-24', '2026-12-22')).toEqual({ date: '2026-12-27', beyondHorizon: false });
    expect(nextPromo45DateRecovery('2026-12-25', '2026-12-22')).toEqual({ date: '2026-12-27', beyondHorizon: false });
    expect(nextPromo45DateRecovery('2026-12-26', '2026-12-22')).toEqual({ date: '2026-12-27', beyondHorizon: false });
    expect(nextPromo45DateRecovery('2026-12-27', '2026-12-22')).toEqual({ date: '2026-12-28', beyondHorizon: false });
    expect(nextPromo45DateRecovery('2027-12-22', '2026-12-22').beyondHorizon).toBe(true);
  });

  it('computes effective upgraded duration/price with duration add-ons and recovers cleanly via direct or clear-addons fallback', () => {
    const recPackages = SIMULATOR_PACKAGES.filter((p) => p.category === 'recreational');
    const options = listOpts({
      packages: recPackages,
      durationAvailability: {
        30: { availableCount: 5, minPriceIls: 350 },
        45: { availableCount: 4, minPriceIls: 499 },
        60: { availableCount: 4, minPriceIls: 690 },
        90: { availableCount: 0, minPriceIls: 0 },
        120: { availableCount: 0, minPriceIls: 0 },
      },
      layout: 'per-duration',
      selectedAddonIds: ['addon-extreme-airports'],
      addons: FLIGHT_ADDONS,
    });

    const opt60 = options.find((o) => o.pkg.id === 'pkg-captain-60')!;
    expect(opt60.effectiveDurationMinutes).toBe(90);
    expect(opt60.fromPriceIls).toBe(850);
    expect(opt60.isSoldOut).toBe(true);

    const opt30 = options.find((o) => o.pkg.id === 'pkg-discovery-30')!;
    expect(opt30.effectiveDurationMinutes).toBe(60);
    expect(opt30.isSoldOut).toBe(false);

    const directAlts = zeroSlotAlternatives(options);
    expect(directAlts.some((a) => a.pkg.id === 'pkg-discovery-30' && !a.requiresClearingDurationAddons)).toBe(true);

    const allUpgradedSoldOut = listOpts({
      packages: recPackages,
      durationAvailability: {
        30: { availableCount: 2, minPriceIls: 350 },
        45: { availableCount: 3, minPriceIls: 499 },
        60: { availableCount: 0, minPriceIls: 0 },
        90: { availableCount: 0, minPriceIls: 0 },
        120: { availableCount: 0, minPriceIls: 0 },
      },
      layout: 'per-duration',
      selectedAddonIds: ['addon-extreme-airports'],
      addons: FLIGHT_ADDONS,
    });
    const fallbackAlts = zeroSlotAlternatives(allUpgradedSoldOut);
    expect(fallbackAlts.length).toBeGreaterThan(0);
    expect(fallbackAlts.every((a) => a.requiresClearingDurationAddons === true)).toBe(true);
    expect(fallbackAlts.map((a) => a.effectiveDurationMinutes)).toEqual([30, 45]);

    const extraSeatOnly = listOpts({
      packages: recPackages,
      durationAvailability: undefined,
      selectedOpenSlotCount: 3,
      selectedAddonIds: ['addon-extra-seat'],
      addons: FLIGHT_ADDONS,
    });
    expect(extraSeatOnly.find((o) => o.pkg.id === 'pkg-captain-60')).toMatchObject({
      effectiveDurationMinutes: 60,
      fromPriceIls: 690 + 90,
      openSlotCount: 3,
      isSoldOut: false,
    });
  });
});
