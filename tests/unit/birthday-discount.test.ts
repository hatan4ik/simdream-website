import * as fc from 'fast-check';
import { describe, expect, it, vi } from 'vitest';
import { FLIGHT_ADDONS, SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import {
  BIRTHDAY_DISCOUNT_PERCENT,
  BIRTHDAY_ELIGIBLE_CATEGORIES,
  BIRTHDAY_LOOKAHEAD_DAYS,
  BIRTHDAY_LOOKBACK_DAYS,
  BIRTHDAY_MAX_PILOT_AGE_YEARS,
  BIRTHDAY_MIN_PILOT_AGE_YEARS,
  DEFAULT_BIRTHDAY_POLICY,
  WIX_PATH_CAN_ENFORCE_BIRTHDAY_DISCOUNT,
  applyBirthdayDiscount,
  calculateBirthdayDiscountIls,
  evaluateBirthdayDiscount,
  getBirthdayEligiblePackages,
  getBirthdayPackageEligibility,
  isBirthdayDiscountApplicablePackage,
  isBirthdayDiscountEnforceableOnActivePath,
  resolveBookingBirthday,
  toBirthdayMonthDay,
  type BirthdayPolicy,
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
// Money arithmetic & policy constants
// ---------------------------------------------------------------------------

describe('birthday money arithmetic & policy constants', () => {
  it('pins the owner-vetoable decisions', () => {
    expect(BIRTHDAY_DISCOUNT_PERCENT).toBe(15);
    expect(BIRTHDAY_LOOKBACK_DAYS).toBe(14);
    expect(BIRTHDAY_LOOKAHEAD_DAYS).toBe(0);
    expect(BIRTHDAY_MIN_PILOT_AGE_YEARS).toBe(10);
    expect(BIRTHDAY_MAX_PILOT_AGE_YEARS).toBe(110);
  });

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

const BOOKING_TODAY = '2026-11-01';
const baseBookingBirthday = (overrides: Partial<BookingBirthdayInput> = {}): BookingBirthdayInput => ({
  birthDate: '1990-11-25', flightDate: '2026-11-13', packageId: 'pkg-captain-60', subtotalIls: 690, today: BOOKING_TODAY, ...overrides,
});
const findPackage = (id: string) => SIMULATOR_PACKAGES.find((item) => item.id === id)!;

describe('resolveBookingBirthday', () => {
  it.each([
    ['pkg-captain-60', 690, 69, 621, 10],
    ['pkg-ultimate-90', 890, 134, 756, 15],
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
      discountIls: 147, totalIls: 833,
    });

    const customPolicy = { ...DEFAULT_BIRTHDAY_POLICY, percent: 20 };
    expect(resolveBookingBirthday(baseBookingBirthday({ packageId: 'pkg-captain-60', subtotalIls: 690, policy: customPolicy }))).toMatchObject({
      ok: true, applied: true, percent: 20, discountIls: 138, totalIls: 552,
    });
    expect(resolveBookingBirthday(baseBookingBirthday({ packageId: 'pkg-ultimate-90', subtotalIls: 890, policy: customPolicy }))).toMatchObject({
      ok: true, applied: true, percent: 20, discountIls: 178, totalIls: 712,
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

// ---------------------------------------------------------------------------
// Eligibility evaluation, DST, leap years & independent UTC oracle
// ---------------------------------------------------------------------------

const EVAL_TODAY = '2026-11-11';
const evaluate = (birthDate: string, flightDate: string, policy?: BirthdayPolicy) =>
  evaluateBirthdayDiscount({ birthDate, flightDate, today: EVAL_TODAY }, policy);
const WITH_LOOKAHEAD_7: BirthdayPolicy = { ...DEFAULT_BIRTHDAY_POLICY, lookaheadDays: 7 };

describe('same calendar month, backward grace, year boundaries & forward grace', () => {
  it.each<[string, string, string, BirthdayPolicy | undefined, Record<string, unknown>]>([
    ['earlier in flight month', '1990-11-02', '2026-11-20', undefined, { valid: true, eligible: true, reason: 'same_month', percent: 15, birthdayDate: '2026-11-02', windowStart: '2026-11-01', windowEnd: '2026-11-30', daysFromBirthday: 18 }],
    ['later in flight month (grace extends into Dec)', '1990-11-25', '2026-11-03', undefined, { eligible: true, reason: 'same_month', daysFromBirthday: -22, windowStart: '2026-11-01', windowEnd: '2026-12-09' }],
    ['first day of month to last day', '1990-11-01', '2026-11-30', undefined, { eligible: true, reason: 'same_month' }],
    ['last day of month to first day', '1990-11-30', '2026-11-01', undefined, { eligible: true, reason: 'same_month' }],
    ['exact birthday', '1990-11-15', '2026-11-15', undefined, { eligible: true, reason: 'same_month', daysFromBirthday: 0 }],
    ['next year birthday month', '1990-11-15', '2027-11-20', undefined, { eligible: true, reason: 'same_month' }],
    ['different month (June)', '1990-11-15', '2027-06-20', undefined, { eligible: false, reason: 'none', percent: 0 }],
    ['different month (Oct -> Dec)', '1990-10-15', '2026-12-15', undefined, { eligible: false, reason: 'none', percent: 0 }],
    ['previous-month end -> 1st of next month (grace_before)', '1990-10-31', '2026-11-01', undefined, { eligible: true, reason: 'grace_before', daysFromBirthday: 1, birthdayDate: '2026-10-31', windowStart: '2026-10-01', windowEnd: '2026-11-14' }],
    ['exact 14-day backward grace (in)', '1990-10-28', '2026-11-11', undefined, { eligible: true, reason: 'grace_before', daysFromBirthday: 14 }],
    ['15-day backward grace (out)', '1990-10-28', '2026-11-12', undefined, { eligible: false, reason: 'none', daysFromBirthday: 15 }],
    ['Oct 31 -> Nov 14 (in)', '1990-10-31', '2026-11-14', undefined, { eligible: true }],
    ['Oct 31 -> Nov 15 (out)', '1990-10-31', '2026-11-15', undefined, { eligible: false }],
    ['mid-month grace stays same_month', '1990-10-10', '2026-10-24', undefined, { reason: 'same_month' }],
    ['previous month beyond grace', '1990-10-05', '2026-11-05', undefined, { eligible: false, reason: 'none' }],
    ['Dec birthday covering Jan flight', '1990-12-28', '2027-01-03', undefined, { eligible: true, reason: 'grace_before', birthdayDate: '2026-12-28', daysFromBirthday: 6, windowStart: '2026-12-01', windowEnd: '2027-01-11' }],
    ['Dec 28 -> Jan 11 (14d in)', '1990-12-28', '2027-01-11', undefined, { eligible: true }],
    ['Dec 28 -> Jan 12 (15d out)', '1990-12-28', '2027-01-12', undefined, { eligible: false, birthdayDate: '2027-12-28' }],
    ['Dec 31 -> Jan 14 (in)', '1990-12-31', '2027-01-14', undefined, { eligible: true }],
    ['Dec 31 -> Jan 15 (out)', '1990-12-31', '2027-01-15', undefined, { eligible: false }],
    ['Jan flight cannot use future Dec birthday', '1990-12-02', '2027-01-20', undefined, { eligible: false, reason: 'none' }],
    ['Dec birthday in Dec', '1990-12-20', '2026-12-05', undefined, { eligible: true, reason: 'same_month' }],
    ['forward grace off by default', '1990-12-01', '2026-11-30', undefined, { eligible: false, reason: 'none' }],
    ['forward grace enabled (1d ahead)', '1990-12-01', '2026-11-30', WITH_LOOKAHEAD_7, { eligible: true, reason: 'grace_after', daysFromBirthday: -1, birthdayDate: '2026-12-01', windowStart: '2026-11-24', windowEnd: '2026-12-31' }],
    ['forward grace 7d ahead (in)', '1990-12-07', '2026-11-30', WITH_LOOKAHEAD_7, { eligible: true }],
    ['forward grace 8d ahead (out)', '1990-12-08', '2026-11-30', WITH_LOOKAHEAD_7, { eligible: false }],
    ['forward grace across year (Jan bday, Dec flight)', '1990-01-02', '2026-12-28', WITH_LOOKAHEAD_7, { eligible: true, reason: 'grace_after', birthdayDate: '2027-01-02', daysFromBirthday: -5 }],
    ['same_month wins over forward grace', '1990-11-29', '2026-11-30', WITH_LOOKAHEAD_7, { reason: 'same_month' }],
  ])('%s', (_label, birthDate, flightDate, policy, expected) => {
    expect(evaluate(birthDate, flightDate, policy)).toMatchObject(expected);
  });

  it('works for every month boundary of a year (14 days in, 15 days out)', () => {
    for (let month = 1; month <= 12; month += 1) {
      const last = new Date(Date.UTC(2026, month, 0)).getUTCDate();
      const birth = `1990-${String(month).padStart(2, '0')}-${String(last).padStart(2, '0')}`;
      const flightYear = month === 12 ? 2027 : 2026;
      const nextMonth = month === 12 ? 1 : month + 1;
      const flightAt = (day: number) => `${flightYear}-${String(nextMonth).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      expect(evaluate(birth, flightAt(14)), `${birth} -> ${flightAt(14)}`).toMatchObject({ eligible: true, reason: 'grace_before' });
      expect(evaluate(birth, flightAt(15)), `${birth} -> ${flightAt(15)}`).toMatchObject({ eligible: false });
    }
  });
});

describe('29 February, Israel DST, pilot age & invalid input', () => {
  it.each<[string, string, string, Record<string, unknown>]>([
    ['Feb 29 in common year -> Feb 28', '2000-02-29', '2027-02-10', { eligible: true, reason: 'same_month', birthdayDate: '2027-02-28' }],
    ['Feb 29 common year 14d grace (in)', '2000-02-29', '2027-03-14', { eligible: true, reason: 'grace_before', daysFromBirthday: 14 }],
    ['Feb 29 common year 15d grace (out)', '2000-02-29', '2027-03-15', { eligible: false }],
    ['Feb 29 in leap year', '2000-02-29', '2028-02-10', { eligible: true, birthdayDate: '2028-02-29' }],
    ['Feb 29 leap year 14d grace (in)', '2000-02-29', '2028-03-14', { eligible: true, daysFromBirthday: 14 }],
    ['Feb 29 leap year 15d grace (out)', '2000-02-29', '2028-03-15', { eligible: false }],
    ['Feb 29 turns 10 on Feb 28 of common year', '2016-02-29', '2026-02-28', { valid: true }],
    ['Feb 29 day before 10th birthday', '2016-02-29', '2026-02-27', { valid: false, error: 'pilot_too_young' }],
    ['spring DST 14d (in)', '1990-03-20', '2026-04-03', { eligible: true, daysFromBirthday: 14 }],
    ['spring DST 15d (out)', '1990-03-20', '2026-04-04', { eligible: false, daysFromBirthday: 15 }],
    ['autumn DST 14d (in)', '1990-10-20', '2026-11-03', { eligible: true, daysFromBirthday: 14 }],
    ['autumn DST 15d (out)', '1990-10-20', '2026-11-04', { eligible: false, daysFromBirthday: 15 }],
    ['spring DST day itself', '1990-03-26', '2026-03-27', { eligible: true, reason: 'same_month' }],
    ['autumn DST day itself', '1990-10-11', '2026-10-25', { eligible: true, reason: 'same_month' }],
    ['age exactly 10 on flight date', '2016-11-11', '2026-11-11', { valid: true, eligible: true }],
    ['age 1 day shy of 10', '2016-11-12', '2026-11-11', { valid: false, error: 'pilot_too_young', eligible: false, percent: 0 }],
    ['age 9 today, 10 on future flight', '2016-12-01', '2026-12-05', { valid: true }],
    ['age 9 on future flight', '2016-12-10', '2026-12-05', { valid: false, error: 'pilot_too_young' }],
    ['young child rejected', '2024-01-01', '2026-11-20', { valid: false, error: 'pilot_too_young' }],
    ['birth date after flight', '2026-11-05', '2026-11-04', { valid: false }],
    ['age exactly 110', '1916-11-11', '2026-11-11', { valid: true }],
    ['age 111 rejected', '1915-11-11', '2026-11-11', { valid: false, error: 'pilot_too_old', eligible: false }],
    ['age 176 rejected', '1850-05-05', '2026-11-11', { valid: false, error: 'pilot_too_old' }],
    ['future birth date (tomorrow)', '2026-11-12', '2026-12-20', { valid: false, error: 'birth_date_in_future' }],
    ['future birth date (next year)', '2027-01-01', '2027-02-01', { valid: false, error: 'birth_date_in_future' }],
    ['born today, flying at 10', '2026-11-11', '2036-11-11', { valid: true }],
    ['both dates invalid reports birth date first', 'not-a-date', 'also-not', { error: 'invalid_birth_date' }],
  ])('%s', (_label, birthDate, flightDate, expected) => {
    expect(evaluate(birthDate, flightDate)).toMatchObject(expected);
  });

  it('keeps February eligible every year, is TZ-independent, validates bad dates, and reads Israel clock when today is omitted', () => {
    for (const flight of ['2027-02-01', '2027-02-28', '2028-02-01', '2028-02-29']) {
      expect(evaluate('2000-02-29', flight).eligible, flight).toBe(true);
    }

    const original = process.env.TZ;
    try {
      const answers = ['Asia/Jerusalem', 'America/Los_Angeles', 'Pacific/Kiritimati', 'UTC'].map((zone) => {
        process.env.TZ = zone;
        return JSON.stringify(evaluate('1990-10-28', '2026-11-11'));
      });
      expect(new Set(answers).size).toBe(1);
    } finally {
      process.env.TZ = original;
    }

    for (const birthDate of ['', 'abc', '1990-02-30', '1990-13-01', '1990-1-1', '2026-02-29']) {
      expect(evaluate(birthDate, '2026-11-20'), birthDate).toEqual({
        valid: false, error: 'invalid_birth_date', eligible: false, reason: 'none', percent: 0,
        birthdayDate: null, windowStart: null, windowEnd: null, daysFromBirthday: null,
      });
    }
    for (const flightDate of ['', 'soon', '2026-11-31', '2026-02-29', '20261120']) {
      expect(evaluate('1990-11-20', flightDate), flightDate).toMatchObject({ valid: false, error: 'invalid_flight_date', eligible: false });
    }

    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date('2026-11-11T22:30:00Z'));
      expect(evaluateBirthdayDiscount({ birthDate: '2026-11-12', flightDate: '2036-11-12' })).toMatchObject({ valid: true });
      expect(evaluateBirthdayDiscount({ birthDate: '2026-11-13', flightDate: '2036-11-13' })).toMatchObject({
        valid: false, error: 'birth_date_in_future',
      });
    } finally {
      vi.useRealTimers();
    }
  });
});

function oracle(birthMonth: number, birthDay: number, flightIso: string, lookback: number, lookahead: number) {
  const [fy, fm, fd] = flightIso.split('-').map(Number);
  const flightMs = Date.UTC(fy, fm - 1, fd);
  const leap = (y: number) => new Date(Date.UTC(y, 1, 29)).getUTCMonth() === 1;
  const occurrence = (year: number) => {
    const day = birthMonth === 2 && birthDay === 29 && !leap(year) ? 28 : birthDay;
    return Date.UTC(year, birthMonth - 1, day);
  };
  if (birthMonth === fm) return 'same_month';
  for (const year of [fy - 1, fy, fy + 1]) {
    const days = Math.round((flightMs - occurrence(year)) / 86_400_000);
    if (days >= 1 && days <= lookback) return 'grace_before';
  }
  for (const year of [fy - 1, fy, fy + 1]) {
    const days = Math.round((occurrence(year) - flightMs) / 86_400_000);
    if (days >= 1 && days <= lookahead) return 'grace_after';
  }
  return 'none';
}

describe('property: agrees with an independent UTC oracle', () => {
  const dateArb = fc
    .integer({ min: Date.UTC(2024, 0, 1), max: Date.UTC(2032, 11, 31) })
    .map((ms) => new Date(ms).toISOString().slice(0, 10));
  const birthArb = fc.record({
    year: fc.integer({ min: 1950, max: 2012 }),
    month: fc.integer({ min: 1, max: 12 }),
    day: fc.integer({ min: 1, max: 31 }),
  });

  it.each([
    { lookbackDays: 14, lookaheadDays: 0 },
    { lookbackDays: 14, lookaheadDays: 7 },
    { lookbackDays: 3, lookaheadDays: 20 },
    { lookbackDays: 0, lookaheadDays: 0 },
  ])('with lookback $lookbackDays and lookahead $lookaheadDays', (grace) => {
    const policy: BirthdayPolicy = { ...DEFAULT_BIRTHDAY_POLICY, ...grace };
    fc.assert(
      fc.property(birthArb, dateArb, ({ year, month, day }, flight) => {
        const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
        const birth = `${year}-${String(month).padStart(2, '0')}-${String(Math.min(day, last)).padStart(2, '0')}`;
        const result = evaluate(birth, flight, policy);
        expect(result.valid).toBe(true);
        expect(result.reason).toBe(oracle(month, Math.min(day, last), flight, grace.lookbackDays, grace.lookaheadDays));
        expect(result.eligible).toBe(result.reason !== 'none');
        expect(result.percent).toBe(result.eligible ? 15 : 0);
        if (result.eligible) {
          expect(flight >= result.windowStart! && flight <= result.windowEnd!).toBe(true);
        }
      }),
      { numRuns: 600 }
    );
  });
});
