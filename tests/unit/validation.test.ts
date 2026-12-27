import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import fc from 'fast-check';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { z } from 'zod';
import { BidiText } from '@/components/ui/BidiText';
import { createTtlCache } from '@/lib/cache/ttl-cache';
import {
  cn,
  extractErrorMessage,
  formatCurrency,
  formatDate,
} from '@/lib/utils';
import {
  CHECKOUT_CONSENT_LANGUAGES,
  groundSchoolCheckoutSchema,
  validationError,
  voucherCheckoutSchema,
  voucherConsentSchema,
  workshopInquirySchema,
} from '@/lib/validation';
import {
  emptyToUndefined as nonEmptyString,
  isRecord,
  parseMoneyNumber,
  parseNonNegativeIls,
} from '@/lib/wix/schemas';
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

  it('handles optional boolean mediaReleaseAccepted and rejects non-boolean values', () => {
    const accepted = voucherConsentSchema.parse({ ...validConsentBody('he'), mediaReleaseAccepted: true });
    expect(accepted.mediaReleaseAccepted).toBe(true);

    const declined = voucherConsentSchema.parse({ ...validConsentBody('en'), mediaReleaseAccepted: false });
    expect(declined.mediaReleaseAccepted).toBe(false);

    const omitted = voucherConsentSchema.parse(validConsentBody('he'));
    expect('mediaReleaseAccepted' in omitted).toBe(false);

    for (const invalid of ['true', 1, null, {}]) {
      expect(failedFields(voucherConsentSchema, { ...validConsentBody(), mediaReleaseAccepted: invalid })).toEqual([
        'mediaReleaseAccepted',
      ]);
    }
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

// ---------------------------------------------------------------------------
// Core utilities, BidiText, TTL cache & Wix schema parsers
// ---------------------------------------------------------------------------

describe('formatDate, extractErrorMessage, formatCurrency & cn', () => {
  it('formats YYYY-MM-DD and full timestamps without timezone drift, formats ILS, and merges Tailwind classes', () => {
    expect(formatDate('2026-11-01')).toBe('Sun, 1 Nov 2026');
    expect(formatDate('2026-11-07')).toBe('Sat, 7 Nov 2026');
    expect(formatDate('2026-11-06T12:00:00')).toBe('Fri, 6 Nov 2026');

    const whole = formatCurrency(690);
    expect(whole).toContain('₪');
    expect(whole).toContain('690');
    expect(whole).not.toContain('.00');
    expect(whole).not.toContain('ILS');

    const fractional = formatCurrency(586.5);
    expect(fractional).toContain('₪');
    expect(fractional).toContain('586.50');
    expect(fractional).not.toContain('ILS');

    expect(cn('px-2 text-sm', false, undefined, 'px-4')).toBe('text-sm px-4');
  });

  it.each([
    [new Error('Slot taken'), 'Slot taken'],
    [new Error(''), 'fallback'],
    ['Network down', 'Network down'],
    ['   ', 'fallback'],
    [{ message: 'not an Error' }, 'fallback'],
    [null, 'fallback'],
    [undefined, 'fallback'],
  ])('extractErrorMessage(%j) -> %j', (error, expected) => {
    expect(extractErrorMessage(error, 'fallback')).toBe(expected);
  });
});

describe('BidiText', () => {
  it.each<[string, string[]]>([
    ['א׳–ש׳: 09:00–24:00', ['09:00–24:00']],
    ['פתוח כעת • היום 09:00 – 24:00', ['09:00 – 24:00']],
    ['مغلق حالياً • الحجز الإلكتروني متاح 24/7', ['24/7']],
    ['שדרוג חבילה 60m→90m במחיר ₪690→₪850', ['60m→90m', '₪690→₪850']],
    ['ترقية 60m→90m بسعر ₪690→₪850 مع خصم BRAVO15', ['60m→90m', '₪690→₪850', 'BRAVO15']],
    ['דירוג 4.9 ★ בקוד הטבה BRAVO15 באתר SimDream', ['4.9 ★', 'BRAVO15', 'SimDream']],
    ['تقييم 4.9 ★ على Google خلال ساعات 09:00–24:00 يومياً 24/7', ['4.9 ★', 'Google', '09:00–24:00', '24/7']],
    [
      'דרישות הכשירות (14 CFR Part 61) וציוד לא תקין (14 CFR 91.213) לפי (FAA-S-ACS-6C)',
      ['14 CFR Part 61', '14 CFR 91.213', 'FAA-S-ACS-6C'],
    ],
    [
      'مراجعة مؤهلات الطيار (14 CFR Part 61) ومسار المعدات (14 CFR 91.213) وفق (FAA-S-ACS-6C)',
      ['14 CFR Part 61', '14 CFR 91.213', 'FAA-S-ACS-6C'],
    ],
    [
      'אגרת מבחן חוזר בסך $700–$1,200, בחבילה של 3 × 2 שעות (גם 3×2) או $700 למפגש',
      ['$700–$1,200', '3 × 2', '3×2', '$700'],
    ],
    [
      'שיחה מהירה ב-WhatsApp (055-507-1307) או במייל desk@simdream.co.il עם פלטפורמת 3DoF',
      ['WhatsApp', '055-507-1307', 'desk@simdream.co.il', '3DoF'],
    ],
    [
      'توقيت تل أبيب: 14:07 IST • تواصل عبر desk@simdream.co.il',
      ['14:07', 'IST', 'desk@simdream.co.il'],
    ],
    [
      'قد يكلّف $700–$1,200 رسوم إعادة اختبار ضمن باقة 3 × 2 س وفق معيار FAA-H-8083-25C',
      ['$700–$1,200', '3 × 2', 'FAA-H-8083-25C'],
    ],
  ])('isolates LTR tokens in %j', (text, tokens) => {
    const html = renderToStaticMarkup(React.createElement(BidiText, { text }));
    for (const token of tokens) {
      expect(html).toContain(`<bdi dir="ltr">${token}</bdi>`);
    }
  });

  it('keeps FAA citations, USD ranges, spaced multipliers, and ACS codes unbroken without partial splits', () => {
    const he = renderToStaticMarkup(
      React.createElement(BidiText, {
        text: 'תקנות (14 CFR Part 61), ציוד (14 CFR 91.213), אגרה $700–$1,200, מפגשים 3 × 2 ותקן (FAA-S-ACS-6C)',
      }),
    );
    expect(he).toBe(
      '<span>תקנות (<bdi dir="ltr">14 CFR Part 61</bdi>), ציוד (<bdi dir="ltr">14 CFR 91.213</bdi>), אגרה <bdi dir="ltr">$700–$1,200</bdi>, מפגשים <bdi dir="ltr">3 × 2</bdi> ותקן (<bdi dir="ltr">FAA-S-ACS-6C</bdi>)</span>',
    );
  });
});

describe('createTtlCache', () => {
  afterEach(() => { vi.useRealTimers(); });

  it('drops stale-epoch getOrLoad results when epoch advances mid-load', async () => {
    let epoch = 1;
    const cache = createTtlCache<string, string>({ maxEntries: 4, ttlMs: 1_000, epoch: () => epoch });
    let resolveLoader!: (v: string) => void;
    const loader = vi.fn(() => new Promise<string>((r) => { resolveLoader = r; }));

    const pending = cache.getOrLoad('k', loader);
    epoch = 2; // epoch rotates while loader is in-flight
    resolveLoader('stale-val');
    expect(await pending).toBe('stale-val');
    expect(cache.get('k')).toBeUndefined();

    // Next load under epoch 2 caches normally, and drops once epoch advances again
    expect(await cache.getOrLoad('k', async () => 'fresh-val')).toBe('fresh-val');
    expect(cache.get('k')).toBe('fresh-val');
    epoch = 3;
    expect(cache.get('k')).toBeUndefined();
  });

  it('sweeps expired entries before FIFO maxEntries eviction', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-10T10:00:00.000Z'));
    const cache = createTtlCache<string, number>({ maxEntries: 2, ttlMs: 1_000 });

    cache.set('a', 1, { ttlMs: 100 });
    cache.set('b', 2, { ttlMs: 5_000 });
    vi.advanceTimersByTime(200); // 'a' expired, 'b' still live

    cache.set('c', 3); // sweeps expired 'a' instead of evicting live 'b'
    expect(cache.get('a')).toBeUndefined();
    expect(cache.get('b')).toBe(2);
    expect(cache.get('c')).toBe(3);

    // When all entries are fresh, FIFO evicts oldest ('b')
    cache.set('d', 4);
    expect(cache.get('b')).toBeUndefined();
    expect(cache.get('c')).toBe(3);
    expect(cache.get('d')).toBe(4);
  });

  it('supports ttlMs === Infinity and respects shouldCache: () => false', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-10T10:00:00.000Z'));
    const cache = createTtlCache<string, string>({ maxEntries: 2, ttlMs: Infinity });

    cache.set('forever', 'v1');
    vi.advanceTimersByTime(365 * 24 * 60 * 60 * 1_000);
    expect(cache.get('forever')).toBe('v1');

    const loader = vi.fn(async () => 'uncached');
    expect(await cache.getOrLoad('skip', loader, { shouldCache: () => false })).toBe('uncached');
    expect(cache.get('skip')).toBeUndefined();
    expect(await cache.getOrLoad('skip', loader, { shouldCache: () => false })).toBe('uncached');
    expect(loader).toHaveBeenCalledTimes(2);
  });
});

describe('lib/wix/schemas helpers', () => {
  it.each<[unknown, number | undefined]>([
    ['', undefined],
    ['   ', undefined],
    [NaN, undefined],
    [Infinity, undefined],
    [-Infinity, undefined],
    [-5, -5],
    [0, 0],
    ['0', 0],
    [{ amount: '0' }, 0],
    [{ amount: ' 42.5 ' }, 42.5],
    [{ amount: '' }, undefined],
    [{}, undefined],
    [null, undefined],
    [undefined, undefined],
  ])('parseMoneyNumber(%j) -> %j', (input, expected) => {
    expect(parseMoneyNumber(input)).toBe(expected);
  });

  it.each<[unknown, number | undefined, number | undefined]>([
    ['', undefined, undefined],
    ['   ', undefined, undefined],
    [NaN, undefined, undefined],
    [Infinity, undefined, undefined],
    [-5, undefined, undefined],
    [{ amount: '0' }, undefined, 0],
    [{ amount: '12.6' }, undefined, 13],
    [{ amount: '12.34' }, 100, 1234],
    ['5.5', 2, 11],
  ])('parseNonNegativeIls(%j, %j) -> %j', (input, multiplier, expected) => {
    expect(parseNonNegativeIls(input, multiplier)).toBe(expected);
  });

  it('guards plain objects with isRecord and trims strings with nonEmptyString', () => {
    expect(isRecord({})).toBe(true);
    expect(isRecord({ a: 1 })).toBe(true);
    for (const v of [null, undefined, [], ['a'], 'str', 42, true]) expect(isRecord(v)).toBe(false);

    expect(nonEmptyString('  hello  ')).toBe('hello');
    for (const v of ['', '   ', null, undefined, 0, {}, []]) expect(nonEmptyString(v)).toBeUndefined();
  });
});
