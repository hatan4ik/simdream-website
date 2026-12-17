import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { FlightAddon } from '@/types';
import { FLIGHT_ADDONS, SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { getLocalizedPackages } from '@/lib/i18n/translations';
import { generateKantorovichSlots, minutesToTime, timeToMinutes } from '@/lib/scheduler/kantorovich-engine';
import {
  addMinutesToTime,
  calculateMissionManifest,
  canAddonFitInSlot,
  packageFromPriceIls,
  packagePriceForSlot,
  pruneAddonsExceedingSlot,
  sanitizePackageTitle,
} from '@/lib/scheduler/mission-calculator';
import { ALL_LANGUAGES } from './_support/i18n-helpers';
import { WEEKDAY_DATES } from './_support/scheduler';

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
const byId = (registry: readonly FlightAddon[], ids: readonly string[]) =>
  ids.map((id) => registry.find((a) => a.id === id)).filter((a): a is FlightAddon => Boolean(a));
const minutesOf = (registry: readonly FlightAddon[], ids: readonly string[]) =>
  sum(byId(registry, ids).map((a) => a.durationMinutes));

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
        const baseInput = { pkg, slot, availableAddons: choice.registry, fallbackStartTime: '10:00', voucherDiscountIls };
        const manifest = calculateMissionManifest({ ...baseInput, selectedAddonIds: choice.selected });
        const picked = byId(choice.registry, choice.selected);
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

    const captain60 = SIMULATOR_PACKAGES.find((p) => p.id === 'pkg-captain-60')!;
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
        const zeroMin = byId(choice.registry, choice.selected).filter((a) => a.durationMinutes === 0).map((a) => a.id);
        expect(kept).toEqual(expect.arrayContaining(zeroMin));
        const recoverable = byId(choice.registry, choice.selected.filter((id) => !kept.includes(id)))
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
