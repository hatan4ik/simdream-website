import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { z } from 'zod';
import {
  CHECKOUT_CONSENT_LANGUAGES,
  bookingCheckoutSchema,
  checkoutRequestSchema,
  validationError,
  voucherCheckoutSchema,
  workshopInquirySchema,
} from '@/lib/validation';
import { minutesToTime } from '@/lib/scheduler/kantorovich-engine';
import { LANGUAGES } from '@/lib/i18n/translations';
import { bookingCheckoutBody, voucherCheckoutBody } from '../support/app';

const PRICE_FIELDS = ['priceIls', 'totalIls', 'subtotalIls', 'discountIls', 'dynamicPriceIls', 'basePriceIls'] as const;

/** Paths of every issue, as validationError reports them. */
function failedFields(schema: z.ZodType, input: unknown): string[] {
  const result = schema.safeParse(input);
  return result.success ? [] : Object.keys(validationError(result.error).fields);
}

const text = (max: number) =>
  fc
    .string({ minLength: 1, maxLength: max })
    .filter((value) => value.trim().length > 0)
    .chain((value) => fc.constantFrom(value, `  ${value} `));
const emailArb = fc.stringMatching(/^[a-z0-9]{1,16}(\.[a-z0-9]{1,8})?(\+[a-z0-9]{1,6})?@[a-z0-9]{1,12}(-[a-z0-9]{1,6})?\.[a-z]{2,6}$/);
const isoDateArb = fc
  .date({ min: new Date('2000-01-01T00:00:00Z'), max: new Date('2099-12-31T00:00:00Z'), noInvalidDate: true })
  .map((date) => date.toISOString().slice(0, 10));
const timeArb = fc.integer({ min: 0, max: 23 * 60 + 59 }).map(minutesToTime);
const digits = (min: number, max: number) =>
  fc.string({ unit: fc.constantFrom(...'0123456789'.split('')), minLength: min, maxLength: max });

const validBookingArb = fc.record(
  {
    kind: fc.constant('booking' as const),
    packageId: fc.stringMatching(/^[a-z0-9-]{1,80}$/),
    bookingDate: isoDateArb,
    startTime: timeArb,
    pilotName: text(120),
    pilotEmail: emailArb,
    pilotPhone: digits(6, 32),
    experienceLevel: fc.constantFrom('beginner', 'enthusiast', 'student_pilot', 'atpl'),
    addons: fc.array(fc.stringMatching(/^addon-[a-z-]{1,40}$/), { maxLength: 16 }),
    requestedRouteId: fc.option(fc.stringMatching(/^route-[a-z0-9-]{1,40}$/), { nil: undefined }),
    voucherCode: fc.stringMatching(/^[a-z0-9-]{0,64}$/),
    notes: fc.string({ maxLength: 2_000 }),
    pilotBirthDate: isoDateArb,
    consent: fc.record({
      rulesRefundsAndPrivacy: fc.constant(true as const),
      mediaReleaseAndWaiver: fc.constant(true as const),
      language: fc.constantFrom(...CHECKOUT_CONSENT_LANGUAGES),
    }),
  },
  {
    requiredKeys: [
      'kind', 'packageId', 'bookingDate', 'startTime', 'pilotName', 'pilotEmail', 'pilotPhone', 'experienceLevel',
      'pilotBirthDate', 'consent',
    ],
  }
);

const validVoucherArb = fc.record(
  {
    kind: fc.constant('voucher' as const),
    // A Gift Card is sold only at the preset balances (agora precision is covered separately on a certificate).
    amountIls: fc.constantFrom(50, 100, 200, 300, 500, 700, 1000),
    recipientName: text(120),
    recipientEmail: emailArb,
    senderName: text(120),
    senderEmail: emailArb,
    senderPhone: digits(6, 32),
    personalMessage: fc.string({ maxLength: 1_500 }),
  },
  { requiredKeys: ['kind', 'amountIls', 'recipientName', 'recipientEmail', 'senderName', 'senderEmail', 'senderPhone'] }
);

describe('bookingCheckoutSchema', () => {
  it('accepts every well-formed booking command and normalises its text', () => {
    fc.assert(
      fc.property(validBookingArb, (command) => {
        const result = checkoutRequestSchema.safeParse(command);
        expect(result.success).toBe(true);
        expect(result.data).toMatchObject({
          kind: 'booking',
          pilotName: command.pilotName.trim(),
          addons: command.addons ?? [],
          ...(command.voucherCode === undefined ? {} : { voucherCode: command.voucherCode.toUpperCase() }),
        });
      }),
      { numRuns: 300 }
    );
  });

  it.each([
    ['kind', 'reservation'],
    ['packageId', ''],
    ['packageId', '    '],
    ['packageId', 'p'.repeat(81)],
    ['bookingDate', '2026-1-05'],
    ['bookingDate', '05/11/2026'],
    ['bookingDate', '2026-11-05T10:00'],
    ['startTime', '24:00'],
    ['startTime', '9:00'],
    ['startTime', '10:60'],
    ['startTime', '10:00:00'],
    ['pilotName', ''],
    ['pilotName', '   '],
    ['pilotName', 'n'.repeat(121)],
    ['pilotName', 42],
    ['pilotEmail', 'not-an-email'],
    ['pilotEmail', 'pilot@'],
    ['pilotEmail', `${'a'.repeat(64)}@${'b'.repeat(186)}.com`],
    ['pilotPhone', '12345'],
    ['pilotPhone', '   123   '],
    ['pilotPhone', '1'.repeat(33)],
    ['experienceLevel', 'expert'],
    ['addons', 'addon-extra-seat'],
    ['addons', Array.from({ length: 17 }, () => 'addon-extra-seat')],
    ['addons', ['']],
    ['addons', ['a'.repeat(81)]],
    ['requestedRouteId', 'route-INVALID'],
    ['requestedRouteId', 'route-'],
    ['requestedRouteId', 'r'.repeat(81)],
    ['voucherCode', 'V'.repeat(65)],
    ['notes', 'n'.repeat(2_001)],
  ])('rejects %s = %j and names that field', (field, value) => {
    const fields = failedFields(checkoutRequestSchema, bookingCheckoutBody({ [field]: value }));
    expect(fields.length).toBeGreaterThan(0);
    expect(fields.every((path) => path === field || path.startsWith(`${field}.`))).toBe(true);
  });

  it.each([
    ['packageId', 'p'.repeat(80)],
    ['pilotName', 'n'.repeat(120)],
    ['pilotName', `   ${'n'.repeat(120)}   `],
    ['pilotEmail', `${'a'.repeat(64)}@${'b'.repeat(185)}.com`],
    ['pilotPhone', '123456'],
    ['pilotPhone', '1'.repeat(32)],
    ['startTime', '00:00'],
    ['startTime', '23:59'],
    ['addons', Array.from({ length: 16 }, () => 'addon-extra-seat')],
    ['requestedRouteId', 'route-israel-home-skies'],
    ['voucherCode', 'V'.repeat(64)],
    ['notes', 'n'.repeat(2_000)],
  ])('accepts the boundary value %s = %j', (field, value) => {
    expect(failedFields(checkoutRequestSchema, bookingCheckoutBody({ [field]: value }))).toEqual([]);
  });

  it('defaults a missing add-on list to empty and upper-cases the voucher code', () => {
    const { addons: _addons, ...withoutAddons } = bookingCheckoutBody({ voucherCode: '  sd-vouch-abc  ' });
    expect(bookingCheckoutSchema.parse(withoutAddons)).toMatchObject({ addons: [], voucherCode: 'SD-VOUCH-ABC' });
  });

  it('rejects calendar dates that do not exist (UNIT-4)', () => {
    const impossible = ['2027-02-30', '2027-02-29', '2026-11-31', '2026-13-01', '2026-00-10', '2026-11-00'];
    const accepted = impossible.filter((bookingDate) => bookingCheckoutSchema.safeParse(bookingCheckoutBody({ bookingDate })).success);
    expect(accepted).toEqual([]);
  });
});

describe('voucherCheckoutSchema', () => {
  it('accepts every well-formed voucher command and defaults the message', () => {
    fc.assert(
      fc.property(validVoucherArb, (command) => {
        const result = checkoutRequestSchema.safeParse(command);
        expect(result.success).toBe(true);
        expect(result.data).toMatchObject({
          kind: 'voucher',
          amountIls: command.amountIls,
          personalMessage: (command.personalMessage ?? '').trim(),
        });
      }),
      { numRuns: 300 }
    );
  });

  it.each([
    ['amountIls', 49.99],
    ['amountIls', 100_000.01],
    ['amountIls', -500],
    ['amountIls', Number.POSITIVE_INFINITY],
    ['amountIls', Number.NaN],
    ['amountIls', '500'],
    ['recipientName', ''],
    ['recipientName', 'r'.repeat(121)],
    ['recipientEmail', 'recipient'],
    ['senderName', '  '],
    ['senderEmail', 'sender@@example.test'],
    ['senderPhone', '12345'],
    ['senderPhone', '1'.repeat(33)],
    ['personalMessage', 'm'.repeat(1_501)],
  ])('rejects %s = %j and names that field', (field, value) => {
    const fields = failedFields(checkoutRequestSchema, voucherCheckoutBody({ [field]: value }));
    expect(fields).toEqual([field]);
  });

  it.each([
    ['amountIls', 100],
    // The highest preset Gift Card balance; the schema maximum is reachable only with a certificate package.
    ['amountIls', 1000],
    ['senderPhone', '123456'],
    ['senderPhone', '1'.repeat(32)],
    ['personalMessage', 'm'.repeat(1_500)],
  ])('accepts the boundary value %s = %j', (field, value) => {
    expect(failedFields(voucherCheckoutSchema, voucherCheckoutBody({ [field]: value }))).toEqual([]);
  });
});

describe('checkoutRequestSchema', () => {
  it.each([[{}], [{ kind: 'gift' }], [{ ...voucherCheckoutBody(), kind: 'subscription' }]])(
    'rejects an unknown or missing kind %j',
    (input) => {
      expect(failedFields(checkoutRequestSchema, input)).toEqual(['kind']);
    }
  );

  it('never lets client-supplied price fields survive parsing', () => {
    const priceOverrides = fc.record(
      Object.fromEntries(PRICE_FIELDS.map((field) => [field, fc.oneof(fc.integer(), fc.double(), fc.string(), fc.constant(0))])),
      { requiredKeys: [] }
    );
    fc.assert(
      fc.property(fc.oneof(validBookingArb, validVoucherArb), priceOverrides, (command, overrides) => {
        const result = checkoutRequestSchema.safeParse({ ...command, ...overrides });
        expect(result.success).toBe(true);
        expect(PRICE_FIELDS.filter((field) => result.data !== undefined && field in result.data)).toEqual([]);
      }),
      { numRuns: 300 }
    );
  });

  it('rejects voucher amounts finer than one agora', () => {
    // A named certificate carries the package id; its amount is replaced by the catalogue price on the server.
    expect(failedFields(checkoutRequestSchema, voucherCheckoutBody({ amountIls: 500.005, packageId: 'pkg-captain-60' }))).toEqual(['amountIls']);
    expect(failedFields(checkoutRequestSchema, voucherCheckoutBody({ amountIls: 500.05, packageId: 'pkg-captain-60' }))).toEqual([]);
  });

  it('sells a Gift Card only at the preset balances', () => {
    for (const amountIls of [50, 100, 200, 300, 500, 700, 1000]) {
      expect(failedFields(checkoutRequestSchema, voucherCheckoutBody({ amountIls }))).toEqual([]);
    }
    expect(failedFields(checkoutRequestSchema, voucherCheckoutBody({ amountIls: 250 }))).toEqual(['amountIls']);
    expect(failedFields(checkoutRequestSchema, voucherCheckoutBody({ amountIls: 1_500 }))).toEqual(['amountIls']);
  });

  it('ignores a client-chosen amount on a booking command', () => {
    const parsed = checkoutRequestSchema.parse(bookingCheckoutBody({ amountIls: 1, totalIls: 1 }));
    expect(parsed).not.toHaveProperty('amountIls');
    expect(parsed).not.toHaveProperty('totalIls');
  });
});

describe('workshop inquiry schema', () => {
  const workshop = {
    companyName: 'Acme Aviation',
    contactName: 'Dana',
    email: 'dana@example.test',
    phone: '+972501234567',
    teamSize: 12,
    primaryGoal: 'leadership',
  };

  it.each([
    ['teamSize', 0],
    ['teamSize', 501],
    ['teamSize', 2.5],
    ['teamSize', '12'],
    ['primaryGoal', 'fun'],
    ['targetDate', 'next week'],
    ['companyName', 'c'.repeat(161)],
    ['email', 'dana'],
    ['message', 'm'.repeat(2_001)],
  ])('rejects a workshop inquiry with %s = %j', (field, value) => {
    expect(failedFields(workshopInquirySchema, { ...workshop, [field]: value })).toEqual([field]);
  });

  it.each([1, 500])('accepts a workshop team of %i', (teamSize) => {
    expect(workshopInquirySchema.safeParse({ ...workshop, teamSize }).success).toBe(true);
  });
});

describe('validationError', () => {
  it('returns one non-empty message per failing field of a checkout command', () => {
    const result = checkoutRequestSchema.safeParse(bookingCheckoutBody({ pilotEmail: 'nope', startTime: '7am', pilotName: '' }));
    expect(result.error && validationError(result.error).fields).toEqual({
      pilotEmail: expect.any(String),
      startTime: 'Use HH:mm.',
      pilotName: expect.any(String),
    });
  });
});

describe('booking checkout: consent and pilot birth date', () => {
  it('lists exactly the six site languages for the consent', () => {
    expect([...CHECKOUT_CONSENT_LANGUAGES].sort()).toEqual(LANGUAGES.map((language) => language.code).sort());
  });

  it('requires both confirmations to be literally true and the birth date to be a calendar date', () => {
    expect(failedFields(checkoutRequestSchema, bookingCheckoutBody())).toEqual([]);
    expect(failedFields(checkoutRequestSchema, bookingCheckoutBody({ consent: undefined }))).toEqual(['consent']);
    expect(failedFields(checkoutRequestSchema, bookingCheckoutBody({ pilotBirthDate: undefined }))).toEqual(['pilotBirthDate']);
    expect(failedFields(checkoutRequestSchema, bookingCheckoutBody({ pilotBirthDate: '1990-02-30' }))).toEqual(['pilotBirthDate']);
  });

  it('drops versions, times and discounts a client adds to the consent or the body', () => {
    const parsed = bookingCheckoutSchema.parse(
      bookingCheckoutBody({
        consent: { rulesRefundsAndPrivacy: true, mediaReleaseAndWaiver: true, language: 'fr', acceptedAt: '1999-01-01T00:00:00Z', consentVersion: 'x' },
        birthdayDiscountIls: 500,
      })
    );
    expect(parsed.consent).toEqual({ rulesRefundsAndPrivacy: true, mediaReleaseAndWaiver: true, language: 'fr' });
    expect('birthdayDiscountIls' in parsed).toBe(false);
  });
});
