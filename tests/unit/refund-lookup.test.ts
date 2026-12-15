import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Language } from '@/lib/i18n/languages';
import { REFUND_COPY } from '@/lib/refund/copy';
import { evaluateRefundEligibility } from '@/lib/refund/eligibility';
import {
  addMonthsToYmd,
  isIsraelNonRestDay,
  isIsraelStatutoryHoliday,
  subtractIsraelNonRestDays,
} from '@/lib/refund/israel-non-rest-days';
import { computeCancellationFee } from '@/lib/refund/policy';
import { describeEvaluation, formatRefundIls } from '@/lib/refund/presenter';
import { lookupWixOrderForRefund, parseWixOrderNumber } from '@/lib/refund/wix-order-lookup';
import * as bookingsReader from '@/lib/wix/bookings-reader';
import { WIX_GIFT_CARD_PRODUCT_ID, WIX_GIFT_CARDS_APP_ID, WIX_SERVICE_IDS } from '@/lib/wix/catalog';
import * as managedAppAuth from '@/lib/wix/managed-app-auth';

const at = (date: string, time = '10:00') => new Date(`${date}T${time}:00+02:00`);

describe('Israeli non-rest days calendar (native Hebrew Intl) & month arithmetic', () => {
  it('excludes Saturdays and Israeli statutory rest holidays while counting Fridays as non-rest days (§18A)', () => {
    // Friday is a statutory non-rest day (§18A); Saturday is a statutory rest day
    expect(isIsraelNonRestDay('2026-12-11')).toBe(true); // Fri
    expect(isIsraelNonRestDay('2026-12-12')).toBe(false); // Sat
    // 2026 statutory holidays
    expect(isIsraelStatutoryHoliday('2026-04-02')).toBe(true); // Pesach I (Thu)
    expect(isIsraelStatutoryHoliday('2026-04-08')).toBe(true); // Pesach VII (Wed)
    expect(isIsraelStatutoryHoliday('2026-04-22')).toBe(true); // Yom HaAtzmaut (Wed)
    expect(isIsraelStatutoryHoliday('2026-09-21')).toBe(true); // Yom Kippur (Mon)
    expect(isIsraelNonRestDay('2026-09-21')).toBe(false);
    expect(isIsraelNonRestDay('2026-09-22')).toBe(true); // Tue after Yom Kippur
    // Yom HaAtzmaut statutory shifts (2028 deferred to Tue 6 Iyar; 2029 advanced to Thu 4 Iyar; 2032 advanced to Thu 3 Iyar)
    expect(isIsraelStatutoryHoliday('2028-05-02')).toBe(true);
    expect(isIsraelStatutoryHoliday('2028-05-01')).toBe(false);
    expect(isIsraelStatutoryHoliday('2029-04-19')).toBe(true);
    expect(isIsraelStatutoryHoliday('2029-04-20')).toBe(false);
    expect(isIsraelStatutoryHoliday('2031-04-08')).toBe(true); // 2031 Pesach I
    expect(isIsraelStatutoryHoliday('2031-09-27')).toBe(true); // 2031 Yom Kippur
    expect(isIsraelStatutoryHoliday('2032-04-15')).toBe(true); // 2032 Yom HaAtzmaut (Thu 3 Iyar)
  });

  it('skips Yom Kippur, Pesach VII, and Saturdays when subtracting non-rest days (counting Fridays)', () => {
    // Session Tue 2026-09-22: skips Mon 2026-09-21 (Yom Kippur), counts Sun 20 (1), skips Sat 19, counts Fri 18 (2) -> 2026-09-18
    expect(subtractIsraelNonRestDays('2026-09-22', 2)).toBe('2026-09-18');
    // Session Thu 2026-04-09: skips Wed 2026-04-08 (Pesach VII) -> 2 non-rest days before = Mon 2026-04-06 (Tue 7 = 1, Mon 6 = 2)
    expect(subtractIsraelNonRestDays('2026-04-09', 2)).toBe('2026-04-06');
  });

  it('clamps end-of-month dates cleanly in addMonthsToYmd (§14C1 4-month window)', () => {
    expect(addMonthsToYmd('2026-10-31', 4)).toBe('2027-02-28');
    expect(addMonthsToYmd('2027-10-31', 4)).toBe('2028-02-29'); // leap year
    expect(addMonthsToYmd('2026-05-15', 4)).toBe('2026-09-15');
  });
});

describe('Chapter 4 rules engine: PRO, in-person, §14C1, vouchers, net refund & already refunded', () => {
  it('computes statutory Clause 4.10 fee (5% or ₪100 cap) and Clause 4.11 ₪0 fault fee', () => {
    expect(computeCancellationFee(690)).toEqual({ paidIls: 690, cancellationFeeIls: 34.5, estimatedNetRefundIls: 655.5 });
    expect(computeCancellationFee(2000)).toEqual({ paidIls: 2000, cancellationFeeIls: 100, estimatedNetRefundIls: 1900 });
    expect(computeCancellationFee(3500)).toEqual({ paidIls: 3500, cancellationFeeIls: 100, estimatedNetRefundIls: 3400 });
    expect(computeCancellationFee(0)).toEqual({ paidIls: 0, cancellationFeeIls: 0, estimatedNetRefundIls: 0 });
    expect(computeCancellationFee(-5)).toBeNull();
    expect(formatRefundIls(655.5)).toBe('₪655.50');
    expect(formatRefundIls(1900)).toBe('₪1,900');

    const fault = evaluateRefundEligibility({
      productKind: 'flight',
      reason: 'centre_fault',
      paidIls: 690,
      requestedAt: at('2026-12-07'),
    });
    expect(fault).toMatchObject({
      outcome: 'centre_fault_review',
      clauses: ['4.11', '13.4'],
      amounts: { refundPercent: 100, paidIls: 690, cancellationFeeIls: 0, estimatedNetRefundIls: 690 },
    });
  });

  it('enforces PRO 2-non-rest-day cutoff (Clause 4.5) and in-person 14-non-rest-day cutoff (Clause 4.6)', () => {
    // PRO flight on Thu 2026-12-17: 2 non-rest days before = Tue 2026-12-15
    const proOk = evaluateRefundEligibility({
      productKind: 'pro_flight',
      reason: 'change_of_plans',
      orderDate: '2026-12-10',
      sessionDateTime: '2026-12-17T10:00',
      paidIls: 950,
      requestedAt: at('2026-12-15'),
    });
    expect(proOk).toMatchObject({
      outcome: 'full_refund_possible',
      clauses: ['4.5', '4.10', '4.23', '4.12'],
      amounts: { paidIls: 950, cancellationFeeIls: 47.5, estimatedNetRefundIls: 902.5 },
    });

    const proLate = evaluateRefundEligibility({
      productKind: 'pro_flight',
      reason: 'change_of_plans',
      orderDate: '2026-12-10',
      sessionDateTime: '2026-12-17T10:00',
      requestedAt: at('2026-12-16', '09:00'),
    });
    expect(proLate).toMatchObject({
      outcome: 'reschedule_free',
      clauses: ['4.12', '4.5'],
      refundBlockers: ['less_than_2_business_days'],
    });

    // In-person leisure on Thu 2026-12-24: 14 non-rest days (Sat skipped, Fri counted) ends Tue 2026-12-08 -> last eligible Mon 2026-12-07
    const inPersonOk = evaluateRefundEligibility({
      productKind: 'flight',
      purchaseChannel: 'in_person',
      reason: 'change_of_plans',
      orderDate: '2026-12-01',
      sessionDateTime: '2026-12-24T10:00',
      requestedAt: at('2026-12-07'),
    });
    expect(inPersonOk).toMatchObject({
      outcome: 'full_refund_possible',
      clauses: ['4.6', '4.10', '4.23', '4.12'],
      facts: { fullRefundDeadline: '2026-12-07' },
    });

    const inPersonBlocked = evaluateRefundEligibility({
      productKind: 'flight',
      purchaseChannel: 'in_person',
      reason: 'change_of_plans',
      orderDate: '2026-12-01',
      sessionDateTime: '2026-12-24T10:00',
      requestedAt: at('2026-12-08'),
    });
    expect(inPersonBlocked).toMatchObject({
      outcome: 'reschedule_free',
      clauses: ['4.12', '4.6'],
      refundBlockers: ['within_14_non_rest_days'],
    });
    expect(inPersonBlocked.staff.flags).toContain('in_person_purchase');
  });

  it('applies §14C1 4-month extended window (Clause 4.20) only on distance purchases', () => {
    const extendedOk = evaluateRefundEligibility({
      productKind: 'flight',
      purchaseChannel: 'distance',
      extendedConsumerRight: true,
      reason: 'change_of_plans',
      orderDate: '2026-10-01',
      sessionDateTime: '2026-12-20T10:00',
      paidIls: 850,
      requestedAt: at('2026-12-01'),
    });
    expect(extendedOk).toMatchObject({
      outcome: 'full_refund_possible',
      clauses: ['4.3', '4.20', '4.10', '4.23', '4.12'],
      amounts: { paidIls: 850, cancellationFeeIls: 42.5, estimatedNetRefundIls: 807.5 },
      facts: { extendedConsumerRightApplied: true, orderWithinRefundWindow: true },
    });
    expect(extendedOk.staff.flags).toContain('protected_consumer_14c1');

    const extendedExpired = evaluateRefundEligibility({
      productKind: 'voucher',
      purchaseChannel: 'distance',
      extendedConsumerRight: true,
      reason: 'gift_voucher',
      orderDate: '2026-07-01',
      requestedAt: at('2026-12-01'),
    });
    expect(extendedExpired).toMatchObject({
      outcome: 'voucher_valid_no_refund',
      refundBlockers: ['order_older_than_4_months'],
    });

    const inPersonDoesNotExtend = evaluateRefundEligibility({
      productKind: 'voucher',
      purchaseChannel: 'in_person',
      extendedConsumerRight: true,
      reason: 'gift_voucher',
      orderDate: '2026-10-01',
      requestedAt: at('2026-11-15'),
    });
    expect(inPersonDoesNotExtend).toMatchObject({
      outcome: 'voucher_valid_no_refund',
      refundBlockers: ['order_older_than_14_days'],
      facts: { extendedConsumerRightApplied: false },
    });
  });

  it('handles unredeemed vouchers, voucher-booked flights, and already-canceled orders accurately', () => {
    const voucherOk = evaluateRefundEligibility({
      productKind: 'voucher',
      reason: 'gift_voucher',
      orderDate: '2026-12-01',
      paidIls: 690,
      requestedAt: at('2026-12-10'),
    });
    expect(voucherOk).toMatchObject({
      outcome: 'full_refund_possible',
      clauses: ['4.2', '4.10', '4.23'],
      amounts: { paidIls: 690, cancellationFeeIls: 34.5, estimatedNetRefundIls: 655.5 },
    });

    const voucherUnknown = evaluateRefundEligibility({
      productKind: 'voucher',
      reason: 'gift_voucher',
      requestedAt: at('2026-12-10'),
    });
    expect(voucherUnknown).toMatchObject({ outcome: 'manual_review', clauses: ['4.2', '6.3'] });
    expect(voucherUnknown.staff.flags).toContain('order_date_unknown');

    const vbFree = evaluateRefundEligibility({
      productKind: 'voucher_booking',
      reason: 'change_of_plans',
      sessionDateTime: '2026-12-15T10:00',
      requestedAt: at('2026-12-10'),
    });
    expect(vbFree).toMatchObject({
      outcome: 'voucher_booking_restore',
      clauses: ['4.4.2', '4.19', '4.12'],
      alsoPossible: ['reschedule_free'],
    });

    // Rev2 Clause 4.4.4: < 24h cancellation does NOT guarantee voucher restoration for ₪150
    const vbUnder24h = evaluateRefundEligibility({
      productKind: 'voucher_booking',
      reason: 'change_of_plans',
      sessionDateTime: '2026-12-11T09:00',
      requestedAt: at('2026-12-10', '18:00'),
    });
    expect(vbUnder24h).toMatchObject({
      outcome: 'no_refund_window',
      clauses: ['4.4.4', '4.4.3', '4.16', '4.13'],
      alsoPossible: ['reschedule_fee'],
      amounts: { rescheduleFeeIls: 150 },
    });

    const already = evaluateRefundEligibility({
      productKind: 'flight',
      reason: 'change_of_plans',
      paidIls: 0,
      alreadyCanceled: true,
      requestedAt: at('2026-12-10'),
    });
    expect(already).toMatchObject({
      outcome: 'already_refunded',
      clauses: ['4.24'],
      amounts: { estimatedNetRefundIls: 0, refundPercent: 0 },
    });
    const view = describeEvaluation(already, REFUND_COPY.en, 'en');
    expect(view.amountSummary.primaryFigure).toBe('₪0');
  });
});

describe('Wix order lookup adapter (non-PII & anti-enumeration)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('parses numeric order numbers and handles missing credentials or non-numeric refs cleanly', async () => {
    expect(parseWixOrderNumber('#10042')).toBe('10042');
    expect(parseWixOrderNumber(' 10042 ')).toBe('10042');
    expect(parseWixOrderNumber('SD-VOUCH-ABC')).toBeNull();
    expect(parseWixOrderNumber('12')).toBeNull();

    vi.spyOn(managedAppAuth, 'getManagedWixAppCredentials').mockReturnValue(null);
    expect(await lookupWixOrderForRefund('#10042', '2026-12-01', 'buyer@example.com')).toEqual({ status: 'unavailable' });

    vi.spyOn(managedAppAuth, 'getManagedWixAppCredentials').mockReturnValue({
      clientId: 'cid',
      clientSecret: 'sec',
      instanceId: 'inst',
    });
    expect(await lookupWixOrderForRefund('SD-VOUCH-XYZ', '2026-12-01', 'buyer@example.com')).toEqual({ status: 'not_found' });
  });

  it('matches exact order number + Israel date + buyer email, returns ZERO PII, rejects wrong email/unpaid orders, and fails closed on booking.id', async () => {
    vi.spyOn(managedAppAuth, 'getManagedWixAppCredentials').mockReturnValue({
      clientId: 'cid',
      clientSecret: 'sec',
      instanceId: 'inst',
    });

    const fetchSpy = vi.spyOn(managedAppAuth, 'fetchManagedWixJson').mockResolvedValueOnce({
      orders: [
        {
          number: '10042',
          status: 'APPROVED',
          paymentStatus: 'PAID',
          purchasedDate: '2026-11-30T22:30:00Z', // 2026-12-01 00:30 Israel time
          buyerInfo: { email: 'secret@example.com', contactId: 'contact-secret' },
          balanceSummary: { paid: { amount: '690.00' }, refunded: { amount: '0' } },
          lineItems: [
            {
              catalogReference: { catalogItemId: WIX_SERVICE_IDS['pkg-pro-60'] },
              bookingId: 'bkg-123',
            },
          ],
        },
      ],
    });
    vi.spyOn(bookingsReader, 'queryWixExtendedBookings').mockResolvedValueOnce({
      extendedBookings: [
        { booking: { id: 'bkg-123', startDate: '2026-12-17T08:00:00Z' } }, // 10:00 Israel winter
      ],
    });

    const matched = await lookupWixOrderForRefund('#10042', '2026-12-01', ' SECRET@example.com ');
    expect(matched).toEqual({
      status: 'matched',
      orderNumber: '10042',
      orderDate: '2026-12-01',
      paidIls: 690,
      alreadyRefundedIls: 0,
      alreadyCanceled: false,
      detectedProductKind: 'pro_flight',
      sessionDate: '2026-12-17',
      sessionTime: '10:00',
    });
    expect(JSON.stringify(matched)).not.toContain('secret@example.com');
    expect(JSON.stringify(matched)).not.toContain('contact-secret');
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    // Wrong date on existing order -> indistinguishable not_found
    vi.spyOn(managedAppAuth, 'fetchManagedWixJson').mockResolvedValueOnce({
      orders: [
        {
          number: '10042',
          status: 'APPROVED',
          paymentStatus: 'PAID',
          purchasedDate: '2026-12-01T10:00:00Z',
          buyerInfo: { email: 'secret@example.com' },
          balanceSummary: { paid: { amount: '690' }, refunded: { amount: '0' } },
          lineItems: [],
        },
      ],
    });
    expect(await lookupWixOrderForRefund('10042', '2026-12-02', 'secret@example.com')).toEqual({ status: 'not_found' });

    // Wrong email on existing order -> indistinguishable not_found
    vi.spyOn(managedAppAuth, 'fetchManagedWixJson').mockResolvedValueOnce({
      orders: [
        {
          number: '10042',
          status: 'APPROVED',
          paymentStatus: 'PAID',
          purchasedDate: '2026-12-01T10:00:00Z',
          buyerInfo: { email: 'secret@example.com' },
          balanceSummary: { paid: { amount: '690' }, refunded: { amount: '0' } },
          lineItems: [],
        },
      ],
    });
    expect(await lookupWixOrderForRefund('10042', '2026-12-01', 'attacker@example.com')).toEqual({ status: 'not_found' });

    // Unpaid / pending order (grossPaid <= 0 && !alreadyCanceled) -> not_found (never full_refund_possible for ₪0)
    vi.spyOn(managedAppAuth, 'fetchManagedWixJson').mockResolvedValueOnce({
      orders: [
        {
          number: '10055',
          status: 'APPROVED',
          paymentStatus: 'NOT_PAID',
          purchasedDate: '2026-12-01T10:00:00Z',
          buyerInfo: { email: 'secret@example.com' },
          balanceSummary: { paid: { amount: '0' }, refunded: { amount: '0' } },
          priceSummary: { total: { amount: '690' } },
          lineItems: [],
        },
      ],
    });
    expect(await lookupWixOrderForRefund('10055', '2026-12-01', 'secret@example.com')).toEqual({ status: 'not_found' });

    // Fail-closed booking.id matching: mismatched booking id from extendedBookings is ignored
    vi.spyOn(managedAppAuth, 'fetchManagedWixJson').mockResolvedValueOnce({
      orders: [
        {
          number: '10077',
          status: 'APPROVED',
          paymentStatus: 'PAID',
          purchasedDate: '2026-12-01T10:00:00Z',
          buyerInfo: { email: 'secret@example.com' },
          balanceSummary: { paid: { amount: '690' }, refunded: { amount: '0' } },
          lineItems: [{ catalogReference: { catalogItemId: WIX_SERVICE_IDS['pkg-captain-60'] }, bookingId: 'bkg-expected' }],
        },
      ],
    });
    vi.spyOn(bookingsReader, 'queryWixExtendedBookings').mockResolvedValueOnce({
      extendedBookings: [{ booking: { id: 'bkg-other', startDate: '2026-12-17T08:00:00Z' } }],
    });
    expect(await lookupWixOrderForRefund('10077', '2026-12-01', 'secret@example.com')).toMatchObject({
      status: 'matched',
      sessionDate: null,
      sessionTime: null,
    });

    // Voucher order with partial/full refund & canceled status
    vi.spyOn(managedAppAuth, 'fetchManagedWixJson').mockResolvedValueOnce({
      orders: [
        {
          number: '10099',
          status: 'CANCELED',
          paymentStatus: 'FULLY_REFUNDED',
          createdDate: '2026-12-01T12:00:00Z',
          buyerInfo: { email: 'secret@example.com' },
          balanceSummary: { paid: { amount: '500' }, refunded: { amount: '500' } },
          lineItems: [{ catalogReference: { appId: WIX_GIFT_CARDS_APP_ID, catalogItemId: WIX_GIFT_CARD_PRODUCT_ID } }],
        },
      ],
    });
    expect(await lookupWixOrderForRefund('10099', '2026-12-01', 'secret@example.com')).toEqual({
      status: 'matched',
      orderNumber: '10099',
      orderDate: '2026-12-01',
      paidIls: 0,
      alreadyRefundedIls: 500,
      alreadyCanceled: true,
      detectedProductKind: 'voucher',
      sessionDate: null,
      sessionTime: null,
    });
  });
});

describe('7-locale refund copy hygiene, script purity, and placeholder parity', () => {
  const CODES: Language[] = ['he', 'en', 'ru', 'fr', 'ar', 'es', 'de'];
  const HEBREW = /[\u0590-\u05FF]/;
  const ARABIC = /[\u0600-\u06FF]/;
  const EASTERN_DIGITS = /[\u0660-\u0669]/;
  const WIX_WORD = /\bwix\b|וויקס|ויקס|викс|ويكس/i;
  const UNHYPHENATED_HE_PREFIX = /(?:^|[\s(«"׳״])([בלמהוכש])(?=[A-Z0-9₪])/g;
  const PLACEHOLDER = /\{[\w.]+\}/g;

  function leaves(value: unknown, prefix = ''): Array<[string, string]> {
    if (typeof value === 'string') return [[prefix, value]];
    if (Array.isArray(value)) return value.flatMap((v, i) => leaves(v, `${prefix}[${i}]`));
    if (value && typeof value === 'object') {
      return Object.entries(value).flatMap(([k, v]) => leaves(v, prefix ? `${prefix}.${k}` : k));
    }
    return [];
  }

  it.each(CODES)('keeps %s refund copy script-pure, Wix-free, and placeholder-matched with Hebrew', (lang) => {
    const heMap = new Map(leaves(REFUND_COPY.he));
    const current = leaves(REFUND_COPY[lang]);
    expect(current.map(([k]) => k).sort()).toEqual([...heMap.keys()].sort());

    for (const [key, text] of current) {
      expect(text.trim(), `${lang}.${key}`).not.toBe('');
      expect(WIX_WORD.test(text), `${lang}.${key} Wix leak`).toBe(false);
      expect(EASTERN_DIGITS.test(text), `${lang}.${key} Eastern Arabic digit`).toBe(false);
      expect(text.includes('\u00AD'), `${lang}.${key} soft hyphen`).toBe(false);
      if (lang !== 'he') expect(HEBREW.test(text), `${lang}.${key} Hebrew leak`).toBe(false);
      if (lang !== 'ar') expect(ARABIC.test(text), `${lang}.${key} Arabic leak`).toBe(false);
      if (lang === 'he') {
        expect([...text.matchAll(UNHYPHENATED_HE_PREFIX)].map((m) => m[0]), `he.${key}`).toEqual([]);
      }
      const expectedPlaceholders = (heMap.get(key)?.match(PLACEHOLDER) ?? []).sort();
      const actualPlaceholders = (text.match(PLACEHOLDER) ?? []).sort();
      expect(actualPlaceholders, `${lang}.${key} placeholders`).toEqual(expectedPlaceholders);
    }
  });
});
