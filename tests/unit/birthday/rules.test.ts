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

describe('parseIsoDate', () => {
  it.each(['2026-11-11', '2000-02-29', '1999-12-31', '1000-01-01'])('accepts %s', (value) => {
    expect(parseIsoDate(value)).not.toBeNull();
  });

  it.each([
    '',
    ' 2026-11-11',
    '2026-11-11 ',
    '2026-1-1',
    '26-11-11',
    '2026/11/11',
    '2026-11-11T00:00:00Z',
    '2026-13-01',
    '2026-00-10',
    '2026-11-00',
    '2026-11-31',
    '2026-02-29', // not a leap year
    '1900-02-29', // century, not a leap year
    '0999-12-31',
    '2026-11-1٢', // Arabic-Indic digit
    'tomorrow',
  ])('rejects %j', (value) => {
    expect(parseIsoDate(value)).toBeNull();
  });

  it('rejects non-strings', () => {
    for (const value of [null, undefined, 20261111, {}, [], new Date()]) expect(parseIsoDate(value)).toBeNull();
  });

  it('round-trips through formatIsoDate', () => {
    expect(formatIsoDate(parseIsoDate('2026-03-07')!)).toBe('2026-03-07');
  });
});

describe('leap years and month lengths', () => {
  it('follows the Gregorian rule', () => {
    expect([1900, 2000, 2024, 2026, 2100].map(isLeapYear)).toEqual([false, true, true, false, false]);
    expect(daysInMonth(2024, 2)).toBe(29);
    expect(daysInMonth(2026, 2)).toBe(28);
    expect([1, 3, 5, 7, 8, 10, 12].every((month) => daysInMonth(2026, month) === 31)).toBe(true);
    expect([4, 6, 9, 11].every((month) => daysInMonth(2026, month) === 30)).toBe(true);
  });
});

describe('day numbers', () => {
  it('anchors 1970-01-01 at zero', () => {
    expect(toDayNumber({ year: 1970, month: 1, day: 1 })).toBe(0);
    expect(toDayNumber({ year: 1969, month: 12, day: 31 })).toBe(-1);
  });

  it('agrees with UTC midnight arithmetic on every day from 1900 to 2100', () => {
    const start = Date.UTC(1900, 0, 1);
    const end = Date.UTC(2100, 11, 31);
    let checked = 0;
    for (let ms = start; ms <= end; ms += 86_400_000) {
      const utc = new Date(ms);
      const year = utc.getUTCFullYear();
      const month = utc.getUTCMonth() + 1;
      const day = utc.getUTCDate();
      const expectedDayNumber = ms / 86_400_000;
      const dayNumber = toDayNumber({ year, month, day });
      if (dayNumber !== expectedDayNumber) {
        throw new Error(`toDayNumber mismatch for ${year}-${month}-${day}: expected ${expectedDayNumber}, got ${dayNumber}`);
      }
      const roundTripped = fromDayNumber(dayNumber);
      if (roundTripped.year !== year || roundTripped.month !== month || roundTripped.day !== day) {
        throw new Error(
          `fromDayNumber mismatch for ${dayNumber}: expected ${year}-${month}-${day}, got ${roundTripped.year}-${roundTripped.month}-${roundTripped.day}`
        );
      }
      checked += 1;
    }
    expect(checked).toBe(73_414);
  });

  it('adds days across month, year and leap boundaries', () => {
    expect(formatIsoDate(addDays(parseIsoDate('2026-12-31')!, 1))).toBe('2027-01-01');
    expect(formatIsoDate(addDays(parseIsoDate('2027-01-01')!, -1))).toBe('2026-12-31');
    expect(formatIsoDate(addDays(parseIsoDate('2028-02-28')!, 1))).toBe('2028-02-29');
    expect(formatIsoDate(addDays(parseIsoDate('2027-02-28')!, 1))).toBe('2027-03-01');
    expect(formatIsoDate(addDays(parseIsoDate('2026-10-28')!, 14))).toBe('2026-11-11');
  });

  it('is its own inverse for any offset', () => {
    fc.assert(
      fc.property(fc.integer({ min: -60_000, max: 60_000 }), fc.integer({ min: -4000, max: 4000 }), (base, offset) => {
        const date = fromDayNumber(base);
        expect(toDayNumber(addDays(addDays(date, offset), -offset))).toBe(base);
      })
    );
  });
});

// ---------------------------------------------------------------------------
// Money arithmetic
// ---------------------------------------------------------------------------

describe('calculateBirthdayDiscountIls', () => {
  it('rounds half up to a whole shekel', () => {
    // 15%: x.5 shekel results round up, anything below .5 rounds down.
    expect(calculateBirthdayDiscountIls(450)).toBe(68); // 67.5
    expect(calculateBirthdayDiscountIls(690)).toBe(104); // 103.5
    expect(calculateBirthdayDiscountIls(850)).toBe(128); // 127.5
    expect(calculateBirthdayDiscountIls(10)).toBe(2); // 1.5
    expect(calculateBirthdayDiscountIls(30)).toBe(5); // 4.5
    expect(calculateBirthdayDiscountIls(3)).toBe(0); // 0.45
    expect(calculateBirthdayDiscountIls(4)).toBe(1); // 0.6
    expect(calculateBirthdayDiscountIls(100)).toBe(15);
  });

  it('handles zero, one and a large subtotal', () => {
    expect(calculateBirthdayDiscountIls(0)).toBe(0);
    expect(calculateBirthdayDiscountIls(1)).toBe(0);
    expect(calculateBirthdayDiscountIls(1_000_000)).toBe(150_000);
  });

  it('supports other percentages for tests and future campaigns', () => {
    expect(calculateBirthdayDiscountIls(200, 0)).toBe(0);
    expect(calculateBirthdayDiscountIls(200, 100)).toBe(200);
    expect(calculateBirthdayDiscountIls(5, 10)).toBe(1); // 0.5 rounds up
  });

  it('refuses amounts that are not whole non-negative shekels', () => {
    for (const bad of [-1, 0.5, 450.5, Number.NaN, Infinity, -Infinity, Number.MAX_SAFE_INTEGER + 1]) {
      expect(() => calculateBirthdayDiscountIls(bad), String(bad)).toThrow(RangeError);
    }
  });

  it('refuses a percentage outside 0 to 100 or not whole', () => {
    for (const bad of [-1, 101, 12.5, Number.NaN]) expect(() => calculateBirthdayDiscountIls(100, bad), String(bad)).toThrow(RangeError);
  });

  it('matches Math.round(subtotal * percent / 100) for every subtotal to 20000 shekels', () => {
    for (let subtotal = 0; subtotal <= 20_000; subtotal += 1) {
      expect(calculateBirthdayDiscountIls(subtotal), String(subtotal)).toBe(Math.round((subtotal * 15) / 100));
    }
  });
});

describe('applyBirthdayDiscount', () => {
  it('returns the discount, the total and the agorot Stripe needs', () => {
    expect(applyBirthdayDiscount(690)).toEqual({
      percent: 15,
      subtotalIls: 690,
      discountIls: 104,
      totalIls: 586,
      discountAgorot: 10_400,
      totalAgorot: 58_600,
    });
  });

  it('never goes negative or fractional, whatever the subtotal', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 5_000_000 }), fc.integer({ min: 0, max: 100 }), (subtotal, percent) => {
        const price = applyBirthdayDiscount(subtotal, percent);
        for (const value of [price.discountIls, price.totalIls, price.discountAgorot, price.totalAgorot]) {
          expect(Number.isInteger(value)).toBe(true);
          expect(value).toBeGreaterThanOrEqual(0);
        }
        expect(price.discountIls + price.totalIls).toBe(subtotal);
        expect(price.discountAgorot + price.totalAgorot).toBe(subtotal * 100);
      })
    );
  });

  it('prices every registry package into a cheaper whole-shekel total', () => {
    for (const pkg of SIMULATOR_PACKAGES) {
      const price = applyBirthdayDiscount(pkg.priceIls);
      expect(price.totalIls, pkg.id).toBeLessThan(pkg.priceIls);
      expect(price.totalIls, pkg.id).toBeGreaterThan(0);
    }
  });

  it('refuses a bad subtotal instead of producing a bad price', () => {
    expect(() => applyBirthdayDiscount(-5)).toThrow(RangeError);
    expect(() => applyBirthdayDiscount(1.25)).toThrow(RangeError);
  });
});

// ---------------------------------------------------------------------------
// Package eligibility & path capability
// ---------------------------------------------------------------------------

describe('package eligibility reads the registry, not retyped ids', () => {
  it('pins the one registry flag that marks the Discounted Promotion', () => {
    const promotional = SIMULATOR_PACKAGES.filter((pkg) => pkg.daytimeOnly);
    expect(promotional).toHaveLength(1);
    expect(promotional[0].durationMinutes).toBe(45);
  });

  it('decides every registry package from its flags and category', () => {
    for (const pkg of SIMULATOR_PACKAGES) {
      const verdict = getBirthdayPackageEligibility(pkg.id);
      if (pkg.daytimeOnly) {
        expect(verdict, pkg.id).toEqual({ applicable: false, reason: 'discounted_promotion' });
      } else if (!BIRTHDAY_ELIGIBLE_CATEGORIES.includes(pkg.category)) {
        expect(verdict, pkg.id).toEqual({ applicable: false, reason: 'category_excluded' });
      } else if (pkg.durationMinutes < 60) {
        expect(verdict, pkg.id).toEqual({ applicable: false, reason: 'duration_too_short' });
      } else {
        expect(verdict, pkg.id).toEqual({ applicable: true, reason: 'ok' });
      }
    }
  });

  it('never applies to the Discounted Promotion (no stacking of promotions)', () => {
    const promo = SIMULATOR_PACKAGES.find((pkg) => pkg.daytimeOnly)!;
    expect(isBirthdayDiscountApplicablePackage(promo.id)).toBe(false);
  });

  it('applies to the consumer flights of at least 60m and not to discovery, professional training, fear of flying or corporate', () => {
    for (const pkg of SIMULATOR_PACKAGES.filter((candidate) => !candidate.daytimeOnly)) {
      expect(isBirthdayDiscountApplicablePackage(pkg.id), pkg.id).toBe(
        pkg.category === 'recreational' && pkg.durationMinutes >= 60
      );
    }
  });

  it('never applies to a subscription redemption or a gift voucher purchase, whatever the package', () => {
    const consumer = SIMULATOR_PACKAGES.find(
      (pkg) => pkg.category === 'recreational' && !pkg.daytimeOnly && pkg.durationMinutes >= 60
    )!;
    expect(getBirthdayPackageEligibility(consumer.id, { isSubscriptionRedemption: true })).toEqual({
      applicable: false,
      reason: 'subscription_redemption',
    });
    expect(getBirthdayPackageEligibility(consumer.id, { isGiftVoucherPurchase: true })).toEqual({
      applicable: false,
      reason: 'gift_voucher_purchase',
    });
    expect(isBirthdayDiscountApplicablePackage(consumer.id, { isSubscriptionRedemption: false, isGiftVoucherPurchase: false })).toBe(true);
  });

  it('refuses an unknown package id', () => {
    expect(getBirthdayPackageEligibility('pkg-does-not-exist')).toEqual({ applicable: false, reason: 'unknown_package' });
    expect(getBirthdayPackageEligibility('')).toEqual({ applicable: false, reason: 'unknown_package' });
  });

  it('lists the eligible packages with registry prices only', () => {
    const eligible = getBirthdayEligiblePackages();
    expect(eligible).toHaveLength(3);
    for (const entry of eligible) {
      const pkg = SIMULATOR_PACKAGES.find((candidate) => candidate.id === entry.id)!;
      expect(entry.priceIls).toBe(pkg.priceIls);
      expect(entry.durationMinutes).toBe(pkg.durationMinutes);
      expect(entry.durationMinutes).toBeGreaterThanOrEqual(60);
      expect(pkg.daytimeOnly).toBeFalsy();
      expect([10, 15]).toContain(entry.discountPercent);
    }
  });
});

describe('isBirthdayDiscountEnforceableOnActivePath', () => {
  it('is true on the local Stripe path by default', () => {
    expect(isBirthdayDiscountEnforceableOnActivePath()).toBe(true);
    expect(isBirthdayDiscountEnforceableOnActivePath({ wixAuthoritative: false })).toBe(true);
  });

  it('is false on the Wix-authoritative path until an enforceable mechanism is proven', () => {
    expect(WIX_PATH_CAN_ENFORCE_BIRTHDAY_DISCOUNT).toBe(false);
    expect(isBirthdayDiscountEnforceableOnActivePath({ wixAuthoritative: true })).toBe(false);
  });

  it('follows the injected flag so the day Wix can enforce it is a one-line change', () => {
    expect(isBirthdayDiscountEnforceableOnActivePath({ wixAuthoritative: true, wixPathCanEnforce: true })).toBe(true);
    expect(isBirthdayDiscountEnforceableOnActivePath({ wixAuthoritative: false, wixPathCanEnforce: false })).toBe(true);
  });
});

describe('toBirthdayMonthDay (data minimisation)', () => {
  it('keeps only the month and the day', () => {
    expect(toBirthdayMonthDay('1990-11-25')).toEqual({ month: 11, day: 25 });
    expect(toBirthdayMonthDay('2000-02-29')).toEqual({ month: 2, day: 29 });
  });

  it('returns nothing for an unusable date and never leaks the year', () => {
    expect(toBirthdayMonthDay('1990-02-30')).toBeNull();
    expect(toBirthdayMonthDay('')).toBeNull();
    expect(JSON.stringify(toBirthdayMonthDay('1987-06-05'))).not.toContain('1987');
  });
});

// ---------------------------------------------------------------------------
// Booking-level birthday discount resolution
// ---------------------------------------------------------------------------

/** Booking-level decision: validate, decide eligibility, price. The server and the browser preview share it. */
const TODAY = '2026-11-01';
const baseBookingBirthday = (overrides: Partial<BookingBirthdayInput> = {}): BookingBirthdayInput => ({
  birthDate: '1990-11-25',
  flightDate: '2026-11-13',
  packageId: 'pkg-captain-60',
  subtotalIls: 690,
  today: TODAY,
  ...overrides,
});
const findPackage = (id: string) => SIMULATOR_PACKAGES.find((item) => item.id === id)!;

describe('resolveBookingBirthday: arithmetic', () => {
  it.each([
    ['pkg-captain-60', 690, 69, 621, 10], // 10%: 690 * 0.10 = 69
    ['pkg-ultimate-90', 850, 128, 722, 15], // 15%: 850 * 0.15 = 127.5 rounds to 128
    ['pkg-grand-120', 1200, 180, 1020, 15], // 15%: 1200 * 0.15 = 180
  ])('%s: subtotal %i takes %i off, leaving %i (%i%%)', (packageId, subtotalIls, discountIls, totalIls, percent) => {
    expect(findPackage(packageId).priceIls).toBe(subtotalIls);
    const result = resolveBookingBirthday(baseBookingBirthday({ packageId, subtotalIls }));
    expect(result).toMatchObject({ ok: true, applied: true, discountIls, totalIls, percent });
  });

  it('reports the Stripe amounts in agorot, exactly 100 times the shekels', () => {
    const result = resolveBookingBirthday(baseBookingBirthday());
    if (!result.ok) throw new Error('expected a valid result');
    expect(result.discountAgorot).toBe(result.discountIls * 100);
    expect(result.totalAgorot).toBe(result.totalIls * 100);
    expect(result.totalAgorot + result.discountAgorot).toBe(result.subtotalIls * 100);
    expect(Number.isInteger(result.totalAgorot)).toBe(true);
  });

  it('applies the percentage to the whole subtotal, add-ons included', () => {
    const addon = FLIGHT_ADDONS.find((item) => item.priceIls === 250)!;
    const subtotalIls = findPackage('pkg-captain-60').priceIls + addon.priceIls; // 940
    expect(resolveBookingBirthday(baseBookingBirthday({ subtotalIls }))).toMatchObject({ discountIls: 94, totalIls: 846 });
  });

  it('prices the subtotal it is given, not just the base package price', () => {
    const subtotalIls = findPackage('pkg-ultimate-90').priceIls + 90; // 940 (90m + Extra Seat)
    expect(resolveBookingBirthday(baseBookingBirthday({ packageId: 'pkg-ultimate-90', subtotalIls }))).toMatchObject({
      discountIls: 141,
      totalIls: 799,
    });
  });

  it('honors an explicit custom policy.percent while keeping default 10% (60m) / 15% (90m, 120m) tiers when omitted', () => {
    const customPolicy = { ...DEFAULT_BIRTHDAY_POLICY, percent: 20 };
    expect(
      resolveBookingBirthday(baseBookingBirthday({ packageId: 'pkg-captain-60', subtotalIls: 690, policy: customPolicy }))
    ).toMatchObject({
      ok: true,
      applied: true,
      percent: 20,
      discountIls: 138,
      totalIls: 552,
    });
    expect(
      resolveBookingBirthday(baseBookingBirthday({ packageId: 'pkg-ultimate-90', subtotalIls: 850, policy: customPolicy }))
    ).toMatchObject({
      ok: true,
      applied: true,
      percent: 20,
      discountIls: 170,
      totalIls: 680,
    });
    expect(resolveBookingBirthday(baseBookingBirthday({ packageId: 'pkg-captain-60', subtotalIls: 690 }))).toMatchObject({
      ok: true,
      applied: true,
      percent: 10,
      discountIls: 69,
      totalIls: 621,
    });
    expect(resolveBookingBirthday(baseBookingBirthday({ packageId: 'pkg-grand-120', subtotalIls: 1200 }))).toMatchObject({
      ok: true,
      applied: true,
      percent: 15,
      discountIls: 180,
      totalIls: 1020,
    });
  });
});

describe('resolveBookingBirthday: which flights carry the offer', () => {
  it('never discounts the Discounted Promotion (no stacking, Terms 8.1), though the date qualifies', () => {
    const result = resolveBookingBirthday(baseBookingBirthday({ packageId: 'pkg-promo-45', subtotalIls: 490 }));
    expect(result).toMatchObject({
      ok: true,
      applied: false,
      reason: 'same_month',
      blockedBy: 'discounted_promotion',
      discountIls: 0,
      totalIls: 490,
    });
  });

  it('does not discount discovery flights (under 60 minutes), though the date qualifies', () => {
    const result = resolveBookingBirthday(baseBookingBirthday({ packageId: 'pkg-discovery-30', subtotalIls: 450 }));
    expect(result).toMatchObject({
      ok: true,
      applied: false,
      reason: 'same_month',
      blockedBy: 'duration_too_short',
      discountIls: 0,
      totalIls: 450,
    });
  });

  it.each(['pkg-pro-60', 'pkg-pro-90', 'pkg-assessment-prep-120', 'pkg-fear-of-flying-90'])(
    'does not discount %s (PRO training and fear of flying are outside the offer)',
    (packageId) => {
      const subtotalIls = findPackage(packageId).priceIls;
      expect(resolveBookingBirthday(baseBookingBirthday({ packageId, subtotalIls }))).toMatchObject({
        ok: true,
        applied: false,
        blockedBy: 'category_excluded',
        discountIls: 0,
        totalIls: subtotalIls,
      });
    }
  );

  it('does not discount a subscription redemption', () => {
    expect(resolveBookingBirthday(baseBookingBirthday({ isSubscriptionRedemption: true }))).toMatchObject({
      applied: false,
      blockedBy: 'subscription_redemption',
      discountIls: 0,
    });
  });

  it('does not discount on the Wix-hosted checkout, which cannot enforce it', () => {
    expect(resolveBookingBirthday(baseBookingBirthday({ wixAuthoritative: true }))).toMatchObject({
      applied: false,
      blockedBy: 'checkout_path',
      discountIls: 0,
      totalIls: 690,
    });
  });

  it('records no block for a date that simply does not qualify', () => {
    const result = resolveBookingBirthday(baseBookingBirthday({ birthDate: '1990-06-15' }));
    expect(result).toMatchObject({ ok: true, applied: false, reason: 'none', discountIls: 0 });
    expect(result.ok && result.blockedBy).toBeUndefined();
  });
});

describe('resolveBookingBirthday: the flight date decides, not the booking date', () => {
  it('earns nothing for a flight a year ahead even though the booking is made in the birthday month', () => {
    // Booked on 2026-11-01 (the pilot's birthday month) for a flight on 2027-09-14.
    expect(resolveBookingBirthday(baseBookingBirthday({ flightDate: '2027-09-14' }))).toMatchObject({
      applied: false,
      reason: 'none',
    });
  });

  it('honours a flight in the birthday month booked months earlier', () => {
    expect(resolveBookingBirthday(baseBookingBirthday({ flightDate: '2027-11-02', today: '2026-11-11' }))).toMatchObject({
      applied: true,
    });
  });

  it('is the same for the first and the last day of the birthday month', () => {
    expect(resolveBookingBirthday(baseBookingBirthday({ flightDate: '2026-11-01' }))).toMatchObject({
      applied: true,
      reason: 'same_month',
    });
    expect(resolveBookingBirthday(baseBookingBirthday({ flightDate: '2026-11-30' }))).toMatchObject({
      applied: true,
      reason: 'same_month',
    });
  });
});

describe('resolveBookingBirthday: month boundary and the 14-day grace', () => {
  it('honours a birthday up to 14 days back across the month boundary, and not the 15th day', () => {
    expect(BIRTHDAY_LOOKBACK_DAYS).toBe(14);
    const birthDate = '1990-10-28';
    expect(resolveBookingBirthday(baseBookingBirthday({ birthDate, flightDate: '2026-11-11' }))).toMatchObject({
      applied: true,
      reason: 'grace_before',
    });
    expect(resolveBookingBirthday(baseBookingBirthday({ birthDate, flightDate: '2026-11-12' }))).toMatchObject({
      applied: false,
      reason: 'none',
    });
  });

  it('works across New Year (a late December birthday, an early January flight)', () => {
    const input = baseBookingBirthday({ birthDate: '1990-12-28', flightDate: '2027-01-03', today: '2026-11-11' });
    expect(resolveBookingBirthday(input)).toMatchObject({ applied: true, reason: 'grace_before' });
  });

  it('does not look forward by default: a birthday on 1 December earns nothing on 30 November', () => {
    expect(resolveBookingBirthday(baseBookingBirthday({ birthDate: '1990-12-01', flightDate: '2026-11-30' }))).toMatchObject({
      applied: false,
    });
  });
});

describe('resolveBookingBirthday: validity', () => {
  it.each([
    ['2027-01-01', 'birth_date_in_future'],
    ['2020-01-01', 'pilot_too_young'],
    ['1890-01-01', 'pilot_too_old'],
    ['1990-02-30', 'invalid_birth_date'],
    ['nonsense', 'invalid_birth_date'],
  ])('refuses %s with %s, in every flow', (birthDate, error) => {
    expect(resolveBookingBirthday(baseBookingBirthday({ birthDate }))).toEqual({ ok: false, error });
    expect(resolveBookingBirthday(baseBookingBirthday({ birthDate, packageId: 'pkg-pro-90', subtotalIls: 1285 }))).toEqual({
      ok: false,
      error,
    });
  });

  it('keeps only the month and the day of the birth date', () => {
    const result = resolveBookingBirthday(baseBookingBirthday({ birthDate: '1990-11-25' }));
    expect(result.ok && result.birthday).toEqual({ month: 11, day: 25 });
    expect(JSON.stringify(result)).not.toContain('1990');
  });
});
