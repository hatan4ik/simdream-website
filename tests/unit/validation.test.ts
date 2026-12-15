import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { z } from 'zod';
import {
  CHECKOUT_CONSENT_LANGUAGES,
  groundSchoolCheckoutSchema,
  validationError,
  voucherCheckoutSchema,
  voucherConsentSchema,
  workshopInquirySchema,
} from '@/lib/validation';
import { LANGUAGES } from '@/lib/i18n/translations';
import { CONSENT_VERSION, LEGAL_DOCUMENT_VERSION } from '@/lib/legal/versions';
import { validConsentBody, voucherCheckoutBody } from '../support/app';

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
const digits = (min: number, max: number) =>
  fc.string({ unit: fc.constantFrom(...'0123456789'.split('')), minLength: min, maxLength: max });
const isoTimestampArb = fc
  .date({ min: new Date('2026-01-01T00:00:00Z'), max: new Date('2035-12-31T23:59:59Z'), noInvalidDate: true })
  .map((date) => date.toISOString());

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
    consent: fc.record({
      rulesAccepted: fc.constant(true as const),
      legalVersion: fc.constant(LEGAL_DOCUMENT_VERSION),
      consentVersion: fc.constant(CONSENT_VERSION),
      language: fc.constantFrom(...CHECKOUT_CONSENT_LANGUAGES),
      acceptedAt: isoTimestampArb,
    }),
  },
  { requiredKeys: ['kind', 'amountIls', 'recipientName', 'recipientEmail', 'senderName', 'senderEmail', 'senderPhone', 'consent'] }
);

describe('voucherCheckoutSchema', () => {
  it('accepts every well-formed voucher command and defaults the message', () => {
    fc.assert(
      fc.property(validVoucherArb, (command) => {
        const result = voucherCheckoutSchema.safeParse(command);
        expect(result.success).toBe(true);
        expect(result.data).toMatchObject({
          kind: 'voucher',
          amountIls: command.amountIls,
          personalMessage: (command.personalMessage ?? '').trim(),
          consent: command.consent,
        });
      }),
      { numRuns: 300 }
    );
  });

  it.each([
    ['kind', 'gift'],
    ['kind', 'booking'],
    ['kind', 'subscription'],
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
    ['senderBirthDate', '2027-02-30'],
    ['consent', undefined],
  ])('rejects %s = %j and names that field', (field, value) => {
    const fields = failedFields(voucherCheckoutSchema, voucherCheckoutBody({ [field]: value }));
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

  it('never lets client-supplied price fields survive parsing', () => {
    const priceOverrides = fc.record(
      Object.fromEntries(PRICE_FIELDS.map((field) => [field, fc.oneof(fc.integer(), fc.double(), fc.string(), fc.constant(0))])),
      { requiredKeys: [] }
    );
    fc.assert(
      fc.property(validVoucherArb, priceOverrides, (command, overrides) => {
        const result = voucherCheckoutSchema.safeParse({ ...command, ...overrides });
        expect(result.success).toBe(true);
        expect(PRICE_FIELDS.filter((field) => result.data !== undefined && field in result.data)).toEqual([]);
      }),
      { numRuns: 300 }
    );
  });

  it('rejects voucher amounts finer than one agora', () => {
    // A named certificate carries the package id; its amount is replaced by the catalogue price on the server.
    expect(failedFields(voucherCheckoutSchema, voucherCheckoutBody({ amountIls: 500.005, packageId: 'pkg-captain-60' }))).toEqual(['amountIls']);
    expect(failedFields(voucherCheckoutSchema, voucherCheckoutBody({ amountIls: 500.05, packageId: 'pkg-captain-60' }))).toEqual([]);
  });

  it('sells a Gift Card only at the preset balances', () => {
    for (const amountIls of [50, 100, 200, 300, 500, 700, 1000]) {
      expect(failedFields(voucherCheckoutSchema, voucherCheckoutBody({ amountIls }))).toEqual([]);
    }
    expect(failedFields(voucherCheckoutSchema, voucherCheckoutBody({ amountIls: 250 }))).toEqual(['amountIls']);
    expect(failedFields(voucherCheckoutSchema, voucherCheckoutBody({ amountIls: 1_500 }))).toEqual(['amountIls']);
  });
});

describe('voucherConsentSchema', () => {
  it('lists exactly the seven site languages for checkout consent', () => {
    expect([...CHECKOUT_CONSENT_LANGUAGES].sort()).toEqual(LANGUAGES.map((language) => language.code).sort());
  });

  it('requires rulesAccepted: true, legalVersion, consentVersion, language, and ISO acceptedAt', () => {
    expect(failedFields(voucherConsentSchema, validConsentBody())).toEqual([]);
    expect(failedFields(voucherConsentSchema, { ...validConsentBody(), rulesAccepted: false })).toEqual(['rulesAccepted']);
    expect(failedFields(voucherConsentSchema, { ...validConsentBody(), legalVersion: '' })).toEqual(['legalVersion']);
    expect(failedFields(voucherConsentSchema, { ...validConsentBody(), consentVersion: '   ' })).toEqual(['consentVersion']);
    expect(failedFields(voucherConsentSchema, { ...validConsentBody(), language: 'pt' })).toEqual(['language']);
    expect(failedFields(voucherConsentSchema, { ...validConsentBody(), acceptedAt: 'not-a-timestamp' })).toEqual(['acceptedAt']);
  });

  it('strips unexpected properties from consent and rejects stale legalVersion/consentVersion strings', () => {
    const parsed = voucherConsentSchema.parse({ ...validConsentBody('fr'), extraFlag: true });
    expect(parsed).toEqual(validConsentBody('fr'));
    expect('extraFlag' in parsed).toBe(false);

    expect(failedFields(voucherConsentSchema, { ...validConsentBody(), legalVersion: '2025-01-01' })).toEqual(['legalVersion']);
    expect(failedFields(voucherConsentSchema, { ...validConsentBody(), consentVersion: '2025-01-01.1' })).toEqual(['consentVersion']);
    expect(
      failedFields(
        voucherCheckoutSchema,
        voucherCheckoutBody({ consent: { ...validConsentBody(), legalVersion: '2025-01-01', consentVersion: '2025-01-01.1' } })
      )
    ).toEqual(['consent.legalVersion', 'consent.consentVersion']);
  });

  it('strips removed packageTitle field from voucherCheckoutSchema', () => {
    const parsed = voucherCheckoutSchema.parse({ ...voucherCheckoutBody(), packageTitle: 'Legacy Title' });
    expect('packageTitle' in parsed).toBe(false);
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

describe('groundSchoolCheckoutSchema', () => {
  const base = {
    fullName: 'Dana Candidate',
    email: 'dana@example.test',
    phone: '+972501234567',
    pathway: 'faa' as const,
    modality: 'hybrid' as const,
    consent: validConsentBody('en'),
  };

  it('accepts a valid Ground School checkout command', () => {
    expect(failedFields(groundSchoolCheckoutSchema, base)).toEqual([]);
  });

  it.each([
    ['unknown pathway', { pathway: 'caa' }, ['pathway']],
    ['unknown modality', { modality: 'remote' }, ['modality']],
    ['stale legalVersion', { consent: { ...validConsentBody(), legalVersion: '2025-01-01' } }, ['consent.legalVersion']],
    ['stale consentVersion', { consent: { ...validConsentBody(), consentVersion: '2025-01-01.1' } }, ['consent.consentVersion']],
    [
      'stale legalVersion + consentVersion',
      { consent: { ...validConsentBody(), legalVersion: '2025-01-01', consentVersion: '2025-01-01.1' } },
      ['consent.legalVersion', 'consent.consentVersion'],
    ],
  ])('rejects %s', (_label, overrides, expectedFields) => {
    expect(failedFields(groundSchoolCheckoutSchema, { ...base, ...overrides })).toEqual(expectedFields);
  });
});

describe('validationError', () => {
  it('returns one non-empty message per failing field of a voucher checkout command', () => {
    const result = voucherCheckoutSchema.safeParse(
      voucherCheckoutBody({ senderEmail: 'nope', recipientName: '', consent: { ...validConsentBody(), rulesAccepted: false } })
    );
    expect(result.error && validationError(result.error).fields).toEqual({
      senderEmail: expect.any(String),
      recipientName: expect.any(String),
      'consent.rulesAccepted': 'Accept the Terms of Service, Cancellation & Refund Policy, and Privacy Policy to continue.',
    });
  });
});
