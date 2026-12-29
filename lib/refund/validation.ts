import { isCalendarDate } from '@/lib/utils';
import type {
  RefundProductKind,
  RefundReason,
  SubscriptionAudience,
  SubscriptionSessionMinutes,
} from './policy';

/**
 * Field rules shared by the browser form (inline validation) and the server schema.
 * Client-safe: zero I/O, zero Zod/server-only imports.
 */
export const REFUND_FIELD_LIMITS = {
  referenceMin: 3,
  referenceMax: 64,
  nameMax: 120,
  emailMax: 254,
  phoneMin: 6,
  phoneMax: 32,
  messageMax: 1_000,
  maxPaidIls: 100_000,
  maxUsedSessions: 20,
} as const;

export const SUBSCRIPTION_AUDIENCES = ['consumer', 'pro'] as const satisfies readonly SubscriptionAudience[];
export const SUBSCRIPTION_MINUTES_BY_AUDIENCE: Readonly<
  Record<SubscriptionAudience, readonly SubscriptionSessionMinutes[]>
> = {
  consumer: [30, 60, 90],
  pro: [60, 90],
};

const ORDER_REFERENCE_PATTERN = /^#?[A-Za-z0-9][A-Za-z0-9 _\-./#]*$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_PATTERN = /^[0-9+()\-.\s]+$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
const PAID_ILS_PATTERN = /^\d+(?:\.\d{1,2})?$/;

/** Which reasons make sense for which product, in display order. */
export const REFUND_REASONS_BY_KIND: Readonly<Record<RefundProductKind, readonly RefundReason[]>> = {
  flight: ['change_of_plans', 'illness', 'centre_fault', 'force_majeure', 'duplicate_payment', 'other'],
  pro_flight: ['change_of_plans', 'illness', 'centre_fault', 'force_majeure', 'duplicate_payment', 'other'],
  ground_school: ['change_of_plans', 'illness', 'centre_fault', 'force_majeure', 'duplicate_payment', 'other'],
  corporate_b2b: ['change_of_plans', 'centre_fault', 'force_majeure', 'duplicate_payment', 'other'],
  voucher: ['gift_voucher', 'duplicate_payment', 'other'],
  voucher_booking: ['change_of_plans', 'illness', 'centre_fault', 'force_majeure', 'gift_voucher', 'other'],
  subscription: ['subscription', 'illness', 'centre_fault', 'force_majeure', 'duplicate_payment', 'other'],
};

export function reasonFitsProduct(kind: RefundProductKind, reason: RefundReason): boolean {
  return REFUND_REASONS_BY_KIND[kind].includes(reason);
}

/** True for product kinds that carry a scheduled session, course kickoff, or workshop date. */
export function hasSessionFields(kind: RefundProductKind): boolean {
  return (
    kind === 'flight' ||
    kind === 'pro_flight' ||
    kind === 'ground_school' ||
    kind === 'corporate_b2b' ||
    kind === 'voucher_booking'
  );
}

export type FieldErrorCode = 'required' | 'invalid';

export function normalizeOrderReference(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

/** Optional per Clause 4.21: blank is allowed so a missing order number never blocks cancellation. */
export function checkOrderReference(value: string): FieldErrorCode | null {
  const reference = normalizeOrderReference(value);
  if (!reference) return null;
  const { referenceMin, referenceMax } = REFUND_FIELD_LIMITS;
  if (reference.length < referenceMin || reference.length > referenceMax || !ORDER_REFERENCE_PATTERN.test(reference)) {
    return 'invalid';
  }
  return null;
}

export function checkEmail(value: string): FieldErrorCode | null {
  const email = value.trim();
  if (!email) return 'required';
  return email.length > REFUND_FIELD_LIMITS.emailMax || !EMAIL_PATTERN.test(email) ? 'invalid' : null;
}

export function checkPhone(value: string): FieldErrorCode | null {
  const phone = value.trim();
  if (!phone) return 'required';
  const digits = phone.replace(/\D/g, '').length;
  return phone.length > REFUND_FIELD_LIMITS.phoneMax || digits < 6 || !PHONE_PATTERN.test(phone) ? 'invalid' : null;
}

export function checkName(value: string): FieldErrorCode | null {
  const name = value.trim();
  if (!name) return 'required';
  return name.length > REFUND_FIELD_LIMITS.nameMax ? 'invalid' : null;
}

/** An optional calendar date: empty is fine, anything else must be a real `YYYY-MM-DD`. */
export function checkSessionDate(value: string): FieldErrorCode | null {
  const date = value.trim();
  if (!date) return null;
  return isCalendarDate(date) ? null : 'invalid';
}

export const checkOrderDate = checkSessionDate;

export function checkSessionTime(value: string): FieldErrorCode | null {
  const time = value.trim();
  if (!time) return null;
  return TIME_PATTERN.test(time) ? null : 'invalid';
}

/** Parses an optional ILS amount string (`"690"` or `"655.50"`) to a finite number or null. */
export function parsePaidIls(value: string): number | null {
  const cleaned = value.trim().replace(/[,₪\s]/g, '');
  if (!cleaned || !PAID_ILS_PATTERN.test(cleaned)) return null;
  const amount = Number(cleaned);
  if (!Number.isFinite(amount) || amount < 0 || amount > REFUND_FIELD_LIMITS.maxPaidIls) return null;
  return Math.round(amount * 100) / 100;
}

export function checkPaidIls(value: string): FieldErrorCode | null {
  if (!value.trim()) return null;
  return parsePaidIls(value) === null ? 'invalid' : null;
}

/** Parses an optional non-negative integer count of used subscription sessions (`0`..`20`). */
export function parseUsedSessionsCount(value: string): number | null {
  const cleaned = value.trim();
  if (!/^\d{1,2}$/.test(cleaned)) return null;
  const parsed = Number(cleaned);
  return Number.isInteger(parsed) && parsed >= 0 && parsed <= REFUND_FIELD_LIMITS.maxUsedSessions ? parsed : null;
}

export function checkUsedSessionsCount(value: string): FieldErrorCode | null {
  if (!value.trim()) return null;
  return parseUsedSessionsCount(value) === null ? 'invalid' : null;
}
