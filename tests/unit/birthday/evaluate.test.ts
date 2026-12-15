import fc from 'fast-check';
import { describe, expect, it, vi } from 'vitest';
import {
  BIRTHDAY_DISCOUNT_PERCENT,
  BIRTHDAY_LOOKAHEAD_DAYS,
  BIRTHDAY_LOOKBACK_DAYS,
  BIRTHDAY_MAX_PILOT_AGE_YEARS,
  BIRTHDAY_MIN_PILOT_AGE_YEARS,
  DEFAULT_BIRTHDAY_POLICY,
  evaluateBirthdayDiscount,
  type BirthdayPolicy,
} from '@/lib/discounts/birthday';

/** Fixed "today" so no case depends on the day the suite runs. */
const TODAY = '2026-11-11';
const evaluate = (birthDate: string, flightDate: string, policy?: BirthdayPolicy) =>
  evaluateBirthdayDiscount({ birthDate, flightDate, today: TODAY }, policy);
const WITH_LOOKAHEAD_7: BirthdayPolicy = { ...DEFAULT_BIRTHDAY_POLICY, lookaheadDays: 7 };

describe('policy constants', () => {
  it('pins the owner-vetoable decisions', () => {
    expect(BIRTHDAY_DISCOUNT_PERCENT).toBe(15);
    expect(BIRTHDAY_LOOKBACK_DAYS).toBe(14);
    expect(BIRTHDAY_LOOKAHEAD_DAYS).toBe(0);
    expect(BIRTHDAY_MIN_PILOT_AGE_YEARS).toBe(10);
    expect(BIRTHDAY_MAX_PILOT_AGE_YEARS).toBe(110);
  });
});

describe('same calendar month, backward grace, year boundaries & forward grace', () => {
  it.each<[string, string, string, BirthdayPolicy | undefined, Record<string, unknown>]>([
    [
      'earlier in flight month',
      '1990-11-02', '2026-11-20', undefined,
      { valid: true, eligible: true, reason: 'same_month', percent: 15, birthdayDate: '2026-11-02', windowStart: '2026-11-01', windowEnd: '2026-11-30', daysFromBirthday: 18 },
    ],
    [
      'later in flight month (grace extends into Dec)',
      '1990-11-25', '2026-11-03', undefined,
      { eligible: true, reason: 'same_month', daysFromBirthday: -22, windowStart: '2026-11-01', windowEnd: '2026-12-09' },
    ],
    ['first day of month to last day', '1990-11-01', '2026-11-30', undefined, { eligible: true, reason: 'same_month' }],
    ['last day of month to first day', '1990-11-30', '2026-11-01', undefined, { eligible: true, reason: 'same_month' }],
    ['exact birthday', '1990-11-15', '2026-11-15', undefined, { eligible: true, reason: 'same_month', daysFromBirthday: 0 }],
    ['next year birthday month', '1990-11-15', '2027-11-20', undefined, { eligible: true, reason: 'same_month' }],
    ['different month (June)', '1990-11-15', '2027-06-20', undefined, { eligible: false, reason: 'none', percent: 0 }],
    ['different month (Oct -> Dec)', '1990-10-15', '2026-12-15', undefined, { eligible: false, reason: 'none', percent: 0 }],
    [
      'previous-month end -> 1st of next month (grace_before)',
      '1990-10-31', '2026-11-01', undefined,
      { eligible: true, reason: 'grace_before', daysFromBirthday: 1, birthdayDate: '2026-10-31', windowStart: '2026-10-01', windowEnd: '2026-11-14' },
    ],
    ['exact 14-day backward grace (in)', '1990-10-28', '2026-11-11', undefined, { eligible: true, reason: 'grace_before', daysFromBirthday: 14 }],
    ['15-day backward grace (out)', '1990-10-28', '2026-11-12', undefined, { eligible: false, reason: 'none', daysFromBirthday: 15 }],
    ['Oct 31 -> Nov 14 (in)', '1990-10-31', '2026-11-14', undefined, { eligible: true }],
    ['Oct 31 -> Nov 15 (out)', '1990-10-31', '2026-11-15', undefined, { eligible: false }],
    ['mid-month grace stays same_month', '1990-10-10', '2026-10-24', undefined, { reason: 'same_month' }],
    ['previous month beyond grace', '1990-10-05', '2026-11-05', undefined, { eligible: false, reason: 'none' }],
    [
      'Dec birthday covering Jan flight',
      '1990-12-28', '2027-01-03', undefined,
      { eligible: true, reason: 'grace_before', birthdayDate: '2026-12-28', daysFromBirthday: 6, windowStart: '2026-12-01', windowEnd: '2027-01-11' },
    ],
    ['Dec 28 -> Jan 11 (14d in)', '1990-12-28', '2027-01-11', undefined, { eligible: true }],
    ['Dec 28 -> Jan 12 (15d out)', '1990-12-28', '2027-01-12', undefined, { eligible: false, birthdayDate: '2027-12-28' }],
    ['Dec 31 -> Jan 14 (in)', '1990-12-31', '2027-01-14', undefined, { eligible: true }],
    ['Dec 31 -> Jan 15 (out)', '1990-12-31', '2027-01-15', undefined, { eligible: false }],
    ['Jan flight cannot use future Dec birthday', '1990-12-02', '2027-01-20', undefined, { eligible: false, reason: 'none' }],
    ['Dec birthday in Dec', '1990-12-20', '2026-12-05', undefined, { eligible: true, reason: 'same_month' }],
    ['forward grace off by default', '1990-12-01', '2026-11-30', undefined, { eligible: false, reason: 'none' }],
    [
      'forward grace enabled (1d ahead)',
      '1990-12-01', '2026-11-30', WITH_LOOKAHEAD_7,
      { eligible: true, reason: 'grace_after', daysFromBirthday: -1, birthdayDate: '2026-12-01', windowStart: '2026-11-24', windowEnd: '2026-12-31' },
    ],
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

/**
 * An independent oracle built on UTC date arithmetic (Date.UTC), sharing no code with the engine's
 * Hinnant day numbers: it must agree with the engine on every sampled pair.
 */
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
          // The flight date always sits inside the window that is reported.
          expect(flight >= result.windowStart! && flight <= result.windowEnd!).toBe(true);
        }
      }),
      { numRuns: 600 }
    );
  });
});
