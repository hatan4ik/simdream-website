import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { FLIGHT_ADDONS, SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import {
  BIRTHDAY_ELIGIBLE_CATEGORIES,
  BIRTHDAY_LOOKBACK_DAYS,
  DEFAULT_BIRTHDAY_POLICY,
  WIX_PATH_CAN_ENFORCE_BIRTHDAY_DISCOUNT,
  applyBirthdayDiscount,
  calculateBirthdayDiscountIls,
  getBirthdayEligiblePackages,
  getBirthdayPackageEligibility,
  isBirthdayDiscountApplicablePackage,
  isBirthdayDiscountEnforceableOnActivePath,
  resolveBookingBirthday,
  toBirthdayMonthDay,
  type BookingBirthdayInput,
} from '@/lib/discounts/birthday';
import {
  addDays,
  daysInMonth,
  formatIsoDate,
  fromDayNumber,
  isLeapYear,
  parseIsoDate,
  toDayNumber,
} from '@/lib/discounts/birthday/civil-date';

// ---------------------------------------------------------------------------
// Civil date arithmetic
// ---------------------------------------------------------------------------

describe('civil-date helpers', () => {
  it.each(['2026-11-11', '2000-02-29', '1999-12-31', '1000-01-01'])('parseIsoDate accepts %s', (value) => {
    expect(parseIsoDate(value)).not.toBeNull();
  });

  it.each([
    '', ' 2026-11-11', '2026-11-11 ', '2026-1-1', '26-11-11', '2026/11/11', '2026-11-11T00:00:00Z',
    '2026-13-01', '2026-00-10', '2026-11-00', '2026-11-31', '2026-02-29', '1900-02-29',
    '0999-12-31', '2026-11-1٢', 'tomorrow',
  ])('parseIsoDate rejects %j', (value) => {
    expect(parseIsoDate(value)).toBeNull();
  });

  it('rejects non-strings, round-trips formatIsoDate, and follows Gregorian leap-year rules', () => {
    for (const value of [null, undefined, 20261111, {}, [], new Date()]) expect(parseIsoDate(value)).toBeNull();
    expect(formatIsoDate(parseIsoDate('2026-03-07')!)).toBe('2026-03-07');
    expect([1900, 2000, 2024, 2026, 2100].map(isLeapYear)).toEqual([false, true, true, false, false]);
    expect([daysInMonth(2024, 2), daysInMonth(2026, 2)]).toEqual([29, 28]);
    expect([1, 3, 5, 7, 8, 10, 12].every((m) => daysInMonth(2026, m) === 31)).toBe(true);
    expect([4, 6, 9, 11].every((m) => daysInMonth(2026, m) === 30)).toBe(true);
  });

  it('anchors 1970-01-01 at 0, agrees with UTC 1900-2100, crosses boundaries, and inverts addDays', () => {
    expect(toDayNumber({ year: 1970, month: 1, day: 1 })).toBe(0);
    expect(toDayNumber({ year: 1969, month: 12, day: 31 })).toBe(-1);

    let checked = 0;
    for (let ms = Date.UTC(1900, 0, 1); ms <= Date.UTC(2100, 11, 31); ms += 86_400_000) {
      const utc = new Date(ms);
      const y = utc.getUTCFullYear(), m = utc.getUTCMonth() + 1, d = utc.getUTCDate();
      const expected = ms / 86_400_000;
      const num = toDayNumber({ year: y, month: m, day: d });
      if (num !== expected) throw new Error(`toDayNumber mismatch for ${y}-${m}-${d}`);
      const rt = fromDayNumber(num);
      if (rt.year !== y || rt.month !== m || rt.day !== d) throw new Error(`fromDayNumber mismatch for ${num}`);
      checked += 1;
    }
    expect(checked).toBe(73_414);

    for (const [iso, delta, expected] of [
      ['2026-12-31', 1, '2027-01-01'], ['2027-01-01', -1, '2026-12-31'],
      ['2028-02-28', 1, '2028-02-29'], ['2027-02-28', 1, '2027-03-01'], ['2026-10-28', 14, '2026-11-11'],
    ] as const) {
      expect(formatIsoDate(addDays(parseIsoDate(iso)!, delta))).toBe(expected);
    }

    fc.assert(
      fc.property(fc.integer({ min: -60_000, max: 60_000 }), fc.integer({ min: -4000, max: 4000 }), (base, offset) => {
        expect(toDayNumber(addDays(addDays(fromDayNumber(base), offset), -offset))).toBe(base);
      })
    );
  });
});

// ---------------------------------------------------------------------------
// Money arithmetic
// ---------------------------------------------------------------------------

describe('birthday money arithmetic', () => {
  it.each<[number, number | undefined, number]>([
    [450, undefined, 68], [690, undefined, 104], [850, undefined, 128], [10, undefined, 2],
    [30, undefined, 5], [3, undefined, 0], [4, undefined, 1], [100, undefined, 15],
    [0, undefined, 0], [1, undefined, 0], [1_000_000, undefined, 150_000],
    [200, 0, 0], [200, 100, 200], [5, 10, 1],
  ])('calculateBirthdayDiscountIls(%i, %j) -> %i', (subtotal, percent, expected) => {
    expect(calculateBirthdayDiscountIls(subtotal, percent)).toBe(expected);
  });

  it('rejects invalid subtotals/percentages and matches Math.round across 0..20000', () => {
    for (const bad of [-1, 0.5, 450.5, Number.NaN, Infinity, -Infinity, Number.MAX_SAFE_INTEGER + 1]) {
      expect(() => calculateBirthdayDiscountIls(bad), String(bad)).toThrow(RangeError);
    }
    for (const bad of [-1, 101, 12.5, Number.NaN]) {
      expect(() => calculateBirthdayDiscountIls(100, bad), String(bad)).toThrow(RangeError);
    }
    for (let subtotal = 0; subtotal <= 20_000; subtotal += 1) {
      expect(calculateBirthdayDiscountIls(subtotal)).toBe(Math.round((subtotal * 15) / 100));
    }
  });

  it('applyBirthdayDiscount stays whole-shekel, balances subtotal, prices registry packages, and rejects bad subtotals', () => {
    expect(applyBirthdayDiscount(690)).toEqual({ percent: 15, subtotalIls: 690, discountIls: 104, totalIls: 586 });
    expect(() => applyBirthdayDiscount(-5)).toThrow(RangeError);
    expect(() => applyBirthdayDiscount(1.25)).toThrow(RangeError);

    for (const pkg of SIMULATOR_PACKAGES) {
      const price = applyBirthdayDiscount(pkg.priceIls);
      expect(price.totalIls, pkg.id).toBeLessThan(pkg.priceIls);
      expect(price.totalIls, pkg.id).toBeGreaterThan(0);
    }

    fc.assert(
      fc.property(fc.integer({ min: 0, max: 5_000_000 }), fc.integer({ min: 0, max: 100 }), (subtotal, percent) => {
        const price = applyBirthdayDiscount(subtotal, percent);
        expect(Number.isInteger(price.discountIls) && price.discountIls >= 0).toBe(true);
        expect(Number.isInteger(price.totalIls) && price.totalIls >= 0).toBe(true);
        expect(price.discountIls + price.totalIls).toBe(subtotal);
      })
    );
  });
});

// ---------------------------------------------------------------------------
// Package eligibility, path capability & data minimisation
// ---------------------------------------------------------------------------

describe('package eligibility, path capability, and toBirthdayMonthDay', () => {
  it('derives eligibility from registry flags/categories, rejects stacking/unknowns, and lists 3 eligible packages', () => {
    const promotional = SIMULATOR_PACKAGES.filter((pkg) => pkg.daytimeOnly);
    expect(promotional).toHaveLength(1);
    expect(promotional[0].durationMinutes).toBe(45);
    expect(isBirthdayDiscountApplicablePackage(promotional[0].id)).toBe(false);

    for (const pkg of SIMULATOR_PACKAGES) {
      const verdict = getBirthdayPackageEligibility(pkg.id);
      if (pkg.daytimeOnly) expect(verdict, pkg.id).toEqual({ applicable: false, reason: 'discounted_promotion' });
      else if (!BIRTHDAY_ELIGIBLE_CATEGORIES.includes(pkg.category)) expect(verdict, pkg.id).toEqual({ applicable: false, reason: 'category_excluded' });
      else if (pkg.durationMinutes < 60) expect(verdict, pkg.id).toEqual({ applicable: false, reason: 'duration_too_short' });
      else expect(verdict, pkg.id).toEqual({ applicable: true, reason: 'ok' });

      if (!pkg.daytimeOnly) {
        expect(isBirthdayDiscountApplicablePackage(pkg.id), pkg.id).toBe(pkg.category === 'recreational' && pkg.durationMinutes >= 60);
      }
    }

    const consumer = SIMULATOR_PACKAGES.find((p) => p.category === 'recreational' && !p.daytimeOnly && p.durationMinutes >= 60)!;
    expect(getBirthdayPackageEligibility(consumer.id, { isSubscriptionRedemption: true })).toEqual({ applicable: false, reason: 'subscription_redemption' });
    expect(getBirthdayPackageEligibility(consumer.id, { isGiftVoucherPurchase: true })).toEqual({ applicable: false, reason: 'gift_voucher_purchase' });
    expect(isBirthdayDiscountApplicablePackage(consumer.id, { isSubscriptionRedemption: false, isGiftVoucherPurchase: false })).toBe(true);
    expect(getBirthdayPackageEligibility('pkg-does-not-exist')).toEqual({ applicable: false, reason: 'unknown_package' });
    expect(getBirthdayPackageEligibility('')).toEqual({ applicable: false, reason: 'unknown_package' });

    const eligible = getBirthdayEligiblePackages();
    expect(eligible).toHaveLength(3);
    for (const entry of eligible) {
      const pkg = SIMULATOR_PACKAGES.find((c) => c.id === entry.id)!;
      expect(entry.priceIls).toBe(pkg.priceIls);
      expect(entry.durationMinutes).toBe(pkg.durationMinutes);
      expect(entry.durationMinutes).toBeGreaterThanOrEqual(60);
      expect(pkg.daytimeOnly).toBeFalsy();
      expect([10, 15]).toContain(entry.discountPercent);
    }
  });

  it('enforces path capability flags and minimizes birth dates to month/day', () => {
    expect(WIX_PATH_CAN_ENFORCE_BIRTHDAY_DISCOUNT).toBe(false);
    expect(isBirthdayDiscountEnforceableOnActivePath()).toBe(true);
    expect(isBirthdayDiscountEnforceableOnActivePath({ wixAuthoritative: false })).toBe(true);
    expect(isBirthdayDiscountEnforceableOnActivePath({ wixAuthoritative: true })).toBe(false);
    expect(isBirthdayDiscountEnforceableOnActivePath({ wixAuthoritative: true, wixPathCanEnforce: true })).toBe(true);
    expect(isBirthdayDiscountEnforceableOnActivePath({ wixAuthoritative: false, wixPathCanEnforce: false })).toBe(true);

    expect(toBirthdayMonthDay('1990-11-25')).toEqual({ month: 11, day: 25 });
    expect(toBirthdayMonthDay('2000-02-29')).toEqual({ month: 2, day: 29 });
    expect(toBirthdayMonthDay('1990-02-30')).toBeNull();
    expect(toBirthdayMonthDay('')).toBeNull();
    expect(JSON.stringify(toBirthdayMonthDay('1987-06-05'))).not.toContain('1987');
  });
});

// ---------------------------------------------------------------------------
// Booking-level birthday discount resolution
// ---------------------------------------------------------------------------

const TODAY = '2026-11-01';
const baseBookingBirthday = (overrides: Partial<BookingBirthdayInput> = {}): BookingBirthdayInput => ({
  birthDate: '1990-11-25', flightDate: '2026-11-13', packageId: 'pkg-captain-60', subtotalIls: 690, today: TODAY, ...overrides,
});
const findPackage = (id: string) => SIMULATOR_PACKAGES.find((item) => item.id === id)!;

describe('resolveBookingBirthday', () => {
  it.each([
    ['pkg-captain-60', 690, 69, 621, 10],
    ['pkg-ultimate-90', 850, 128, 722, 15],
    ['pkg-grand-120', 1200, 180, 1020, 15],
  ])('tier arithmetic %s: subtotal %i -> -%i = %i (%i%%)', (packageId, subtotalIls, discountIls, totalIls, percent) => {
    expect(findPackage(packageId).priceIls).toBe(subtotalIls);
    const result = resolveBookingBirthday(baseBookingBirthday({ packageId, subtotalIls }));
    expect(result).toMatchObject({ ok: true, applied: true, discountIls, totalIls, percent });
    if (result.ok) {
      expect(result.totalIls + result.discountIls).toBe(result.subtotalIls);
      expect(Number.isInteger(result.totalIls)).toBe(true);
    }
  });

  it('applies to subtotals with add-ons and honors explicit custom policy.percent', () => {
    const addon = FLIGHT_ADDONS.find((item) => item.priceIls === 250)!;
    expect(resolveBookingBirthday(baseBookingBirthday({ subtotalIls: findPackage('pkg-captain-60').priceIls + addon.priceIls }))).toMatchObject({
      discountIls: 94, totalIls: 846,
    });
    expect(resolveBookingBirthday(baseBookingBirthday({ packageId: 'pkg-ultimate-90', subtotalIls: findPackage('pkg-ultimate-90').priceIls + 90 }))).toMatchObject({
      discountIls: 141, totalIls: 799,
    });

    const customPolicy = { ...DEFAULT_BIRTHDAY_POLICY, percent: 20 };
    expect(resolveBookingBirthday(baseBookingBirthday({ packageId: 'pkg-captain-60', subtotalIls: 690, policy: customPolicy }))).toMatchObject({
      ok: true, applied: true, percent: 20, discountIls: 138, totalIls: 552,
    });
    expect(resolveBookingBirthday(baseBookingBirthday({ packageId: 'pkg-ultimate-90', subtotalIls: 850, policy: customPolicy }))).toMatchObject({
      ok: true, applied: true, percent: 20, discountIls: 170, totalIls: 680,
    });
  });

  it.each([
    ['pkg-promo-45', { packageId: 'pkg-promo-45', subtotalIls: 490 }, 'discounted_promotion', 'same_month'],
    ['pkg-discovery-30', { packageId: 'pkg-discovery-30', subtotalIls: 450 }, 'duration_too_short', 'same_month'],
    ['pkg-pro-60', { packageId: 'pkg-pro-60', subtotalIls: findPackage('pkg-pro-60').priceIls }, 'category_excluded', undefined],
    ['pkg-pro-90', { packageId: 'pkg-pro-90', subtotalIls: findPackage('pkg-pro-90').priceIls }, 'category_excluded', undefined],
    ['pkg-assessment-prep-120', { packageId: 'pkg-assessment-prep-120', subtotalIls: findPackage('pkg-assessment-prep-120').priceIls }, 'category_excluded', undefined],
    ['pkg-fear-of-flying-90', { packageId: 'pkg-fear-of-flying-90', subtotalIls: findPackage('pkg-fear-of-flying-90').priceIls }, 'category_excluded', undefined],
    ['subscription redemption', { isSubscriptionRedemption: true }, 'subscription_redemption', undefined],
    ['wix authoritative checkout', { wixAuthoritative: true }, 'checkout_path', undefined],
  ])('blocks offer for %s (%s)', (_label, overrides, blockedBy, reason) => {
    const result = resolveBookingBirthday(baseBookingBirthday(overrides));
    expect(result).toMatchObject({ ok: true, applied: false, blockedBy, discountIls: 0, ...(reason ? { reason } : {}) });
  });

  it.each([
    ['non-qualifying date has no block', { birthDate: '1990-06-15' }, { ok: true, applied: false, reason: 'none', discountIls: 0 }, true],
    ['flight next year booked in birthday month', { flightDate: '2027-09-14' }, { applied: false, reason: 'none' }, false],
    ['flight in birthday month booked earlier', { flightDate: '2027-11-02', today: '2026-11-11' }, { applied: true }, false],
    ['first day of birthday month', { flightDate: '2026-11-01' }, { applied: true, reason: 'same_month' }, false],
    ['last day of birthday month', { flightDate: '2026-11-30' }, { applied: true, reason: 'same_month' }, false],
    ['14-day grace exact boundary', { birthDate: '1990-10-28', flightDate: '2026-11-11' }, { applied: true, reason: 'grace_before' }, false],
    ['15th day past grace', { birthDate: '1990-10-28', flightDate: '2026-11-12' }, { applied: false, reason: 'none' }, false],
    ['grace across New Year', { birthDate: '1990-12-28', flightDate: '2027-01-03', today: '2026-11-11' }, { applied: true, reason: 'grace_before' }, false],
    ['no forward lookahead', { birthDate: '1990-12-01', flightDate: '2026-11-30' }, { applied: false }, false],
  ])('date & grace rule: %s', (_label, overrides, expected, expectNoBlock) => {
    expect(BIRTHDAY_LOOKBACK_DAYS).toBe(14);
    const result = resolveBookingBirthday(baseBookingBirthday(overrides));
    expect(result).toMatchObject(expected);
    if (expectNoBlock) expect(result.ok && result.blockedBy).toBeUndefined();
  });

  it.each([
    ['2027-01-01', 'birth_date_in_future'],
    ['2020-01-01', 'pilot_too_young'],
    ['1890-01-01', 'pilot_too_old'],
    ['1990-02-30', 'invalid_birth_date'],
    ['nonsense', 'invalid_birth_date'],
  ])('refuses invalid birthDate %s with %s in every flow', (birthDate, error) => {
    expect(resolveBookingBirthday(baseBookingBirthday({ birthDate }))).toEqual({ ok: false, error });
    expect(resolveBookingBirthday(baseBookingBirthday({ birthDate, packageId: 'pkg-pro-90', subtotalIls: 1285 }))).toEqual({ ok: false, error });
  });

  it('minimizes birthDate to month/day in resolved output', () => {
    const result = resolveBookingBirthday(baseBookingBirthday({ birthDate: '1990-11-25' }));
    expect(result.ok && result.birthday).toEqual({ month: 11, day: 25 });
    expect(JSON.stringify(result)).not.toContain('1990');
  });
});
