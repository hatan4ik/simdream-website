import 'server-only';

import type { Booking, CorporateInquiry, GiftVoucher, GroundSchoolInquiry } from '@/types';
import { isProduction } from '@/lib/config/server-env';
import { getSupabaseAdmin } from './supabase-admin';

export type DatabaseRow = Record<string, unknown>;

/**
 * Storage is unreachable, misconfigured or failing. Its message is for server logs
 * only; routes answer with a generic 503 so clients retry and learn nothing internal.
 */
export class PersistenceError extends Error {
  constructor(message = 'Persistent storage is unavailable.') {
    super(message);
    this.name = 'PersistenceError';
  }
}

/** A scheduling rule refused the change (slot taken, outside hours). The message is user-safe; map to 409. */
export class BookingConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BookingConflictError';
  }
}

/** The requested record does not exist; map to 404. */
export class RecordNotFoundError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RecordNotFoundError';
  }
}

// Postgres exclusion_violation: the bookings overlap constraint from migration 001.
const EXCLUSION_VIOLATION = '23P01';

/** True when persisted reads and writes go to Supabase; throws when production has no storage. */
export function isPersistentStore(): boolean {
  if (!isProduction) return false;
  if (getSupabaseAdmin()) return true;
  if (process.env.ALLOW_IN_MEMORY_STORE === 'true') return false;
  throw new PersistenceError('Persistent storage is not configured.');
}

function databaseError(error: { message?: string; code?: string } | null): never {
  if (error?.code === EXCLUSION_VIOLATION) {
    throw new BookingConflictError('The selected departure slot is no longer available.');
  }
  console.error('Persistent storage operation failed', error?.message);
  throw new PersistenceError('Persistent storage operation failed.');
}

export function assertPersistentWrite(error: { message?: string; code?: string } | null): void {
  if (error) databaseError(error);
}

function getValue(row: DatabaseRow, key: string): unknown {
  return row[key];
}

function requiredString(row: DatabaseRow, key: string): string {
  const result = getValue(row, key);
  if (typeof result !== 'string') throw new PersistenceError(`Database row is missing ${key}.`);
  return result;
}

function optionalString(row: DatabaseRow, key: string): string | undefined {
  const result = getValue(row, key);
  return typeof result === 'string' ? result : undefined;
}

function asNumber(input: unknown, fallback = 0): number {
  const number = typeof input === 'number' ? input : Number(input);
  return Number.isFinite(number) ? number : fallback;
}

function asStringList(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  return input.filter((item): item is string => typeof item === 'string');
}

export function toBooking(row: DatabaseRow): Booking {
  const consent = getValue(row, 'consent_record');
  const optionalCount = (key: string) => (getValue(row, key) == null ? undefined : asNumber(getValue(row, key)));
  return {
    id: requiredString(row, 'id'),
    bookingReference: requiredString(row, 'booking_reference'),
    userId: optionalString(row, 'user_id'),
    packageId: requiredString(row, 'package_id'),
    packageTitle: requiredString(row, 'package_title'),
    durationMinutes: asNumber(getValue(row, 'duration_minutes')),
    bookingDate: requiredString(row, 'booking_date'),
    startTime: requiredString(row, 'start_time').slice(0, 5),
    endTime: requiredString(row, 'end_time').slice(0, 5),
    pilotName: requiredString(row, 'pilot_name'),
    pilotEmail: requiredString(row, 'pilot_email'),
    pilotPhone: requiredString(row, 'pilot_phone'),
    experienceLevel: requiredString(row, 'experience_level') as Booking['experienceLevel'],
    addons: asStringList(getValue(row, 'addons')),
    requestedRouteId: optionalString(row, 'requested_route_id'),
    subtotalIls: asNumber(getValue(row, 'subtotal_ils')),
    discountIls: asNumber(getValue(row, 'discount_ils')),
    totalIls: asNumber(getValue(row, 'total_ils')),
    voucherCode: optionalString(row, 'voucher_code'),
    pilotBirthdayMonth: optionalCount('pilot_birthday_month'),
    pilotBirthdayDay: optionalCount('pilot_birthday_day'),
    birthdayDiscountIls: asNumber(getValue(row, 'birthday_discount_ils')),
    consentRecord: consent && typeof consent === 'object' ? (consent as Booking['consentRecord']) : undefined,
    status: requiredString(row, 'status') as Booking['status'],
    paymentStatus: requiredString(row, 'payment_status') as Booking['paymentStatus'],
    paymentMethod: requiredString(row, 'payment_method') as Booking['paymentMethod'],
    stripePaymentIntentId: optionalString(row, 'stripe_payment_intent'),
    stripeCheckoutSessionId: optionalString(row, 'stripe_checkout_session_id'),
    stripeCheckoutUrl: optionalString(row, 'stripe_checkout_url'),
    stripeCheckoutExpiresAt: optionalString(row, 'stripe_checkout_expires_at'),
    notes: optionalString(row, 'notes'),
    createdAt: requiredString(row, 'created_at'),
    confirmationClaimedAt: optionalString(row, 'confirmation_claimed_at'),
    confirmationSentAt: optionalString(row, 'confirmation_sent_at'),
  };
}

export function bookingInsertRow(booking: Booking): DatabaseRow {
  return {
    booking_reference: booking.bookingReference,
    user_id: booking.userId || null,
    package_id: booking.packageId,
    package_title: booking.packageTitle,
    duration_minutes: booking.durationMinutes,
    booking_date: booking.bookingDate,
    start_time: booking.startTime,
    end_time: booking.endTime,
    pilot_name: booking.pilotName,
    pilot_email: booking.pilotEmail,
    pilot_phone: booking.pilotPhone,
    experience_level: booking.experienceLevel,
    addons: booking.addons,
    requested_route_id: booking.requestedRouteId || null,
    subtotal_ils: booking.subtotalIls,
    discount_ils: booking.discountIls,
    total_ils: booking.totalIls,
    voucher_code: booking.voucherCode || null,
    pilot_birthday_month: booking.pilotBirthdayMonth ?? null,
    pilot_birthday_day: booking.pilotBirthdayDay ?? null,
    birthday_discount_ils: booking.birthdayDiscountIls ?? 0,
    consent_record: booking.consentRecord ?? null,
    status: booking.status,
    payment_status: booking.paymentStatus,
    payment_method: booking.paymentMethod,
    stripe_payment_intent: booking.stripePaymentIntentId || null,
    notes: booking.notes || null,
  };
}

export function toVoucher(row: DatabaseRow): GiftVoucher {
  return {
    id: requiredString(row, 'id'),
    code: requiredString(row, 'code'),
    initialValueIls: asNumber(getValue(row, 'initial_value_ils')),
    currentBalanceIls: asNumber(getValue(row, 'current_balance_ils')),
    recipientName: requiredString(row, 'recipient_name'),
    recipientEmail: requiredString(row, 'recipient_email'),
    senderName: requiredString(row, 'sender_name'),
    senderEmail: requiredString(row, 'sender_email'),
    personalMessage: typeof getValue(row, 'personal_message') === 'string' ? String(getValue(row, 'personal_message')) : '',
    packageId: optionalString(row, 'package_id'),
    packageTitle: optionalString(row, 'package_title'),
    giftCardDesignId: optionalString(row, 'gift_card_design_id') as GiftVoucher['giftCardDesignId'],
    expiryDate: requiredString(row, 'expiry_date'),
    isRedeemed: Boolean(getValue(row, 'is_redeemed')),
    paymentStatus: (typeof getValue(row, 'payment_status') === 'string'
      ? getValue(row, 'payment_status')
      : 'paid') as GiftVoucher['paymentStatus'],
    stripeCheckoutSessionId: optionalString(row, 'stripe_checkout_session_id'),
    activatedAt: optionalString(row, 'activated_at'),
    createdAt: requiredString(row, 'created_at'),
    confirmationClaimedAt: optionalString(row, 'confirmation_claimed_at'),
    confirmationSentAt: optionalString(row, 'confirmation_sent_at'),
  };
}

export function voucherInsertRow(voucher: GiftVoucher): DatabaseRow {
  return {
    code: voucher.code,
    initial_value_ils: voucher.initialValueIls,
    current_balance_ils: voucher.currentBalanceIls,
    recipient_name: voucher.recipientName,
    recipient_email: voucher.recipientEmail,
    sender_name: voucher.senderName,
    sender_email: voucher.senderEmail,
    personal_message: voucher.personalMessage || null,
    package_id: voucher.packageId || null,
    package_title: voucher.packageTitle || null,
    gift_card_design_id: voucher.giftCardDesignId || null,
    expiry_date: voucher.expiryDate,
    is_redeemed: voucher.isRedeemed,
    payment_status: voucher.paymentStatus,
    stripe_checkout_session_id: voucher.stripeCheckoutSessionId || null,
    activated_at: voucher.activatedAt || null,
  };
}

export function toCorporateInquiry(row: DatabaseRow): CorporateInquiry {
  return {
    id: requiredString(row, 'id'),
    companyName: requiredString(row, 'company_name'),
    contactName: requiredString(row, 'contact_name'),
    email: requiredString(row, 'email'),
    phone: requiredString(row, 'phone'),
    teamSize: asNumber(getValue(row, 'team_size')),
    targetDate: typeof getValue(row, 'target_date') === 'string' ? String(getValue(row, 'target_date')) : undefined,
    primaryGoal: requiredString(row, 'primary_goal') as CorporateInquiry['primaryGoal'],
    message: typeof getValue(row, 'message') === 'string' ? String(getValue(row, 'message')) : undefined,
    status: requiredString(row, 'status') as CorporateInquiry['status'],
    createdAt: requiredString(row, 'created_at'),
  };
}

export function toGroundSchoolInquiry(row: DatabaseRow): GroundSchoolInquiry {
  return {
    id: requiredString(row, 'id'),
    fullName: requiredString(row, 'full_name'),
    email: requiredString(row, 'email'),
    phone: requiredString(row, 'phone'),
    pathway: requiredString(row, 'pathway') as GroundSchoolInquiry['pathway'],
    modality: requiredString(row, 'modality') as GroundSchoolInquiry['modality'],
    focusTopics: optionalString(row, 'focus_topics'),
    consentAt: requiredString(row, 'consent_at'),
    status: requiredString(row, 'status') as GroundSchoolInquiry['status'],
    createdAt: requiredString(row, 'created_at'),
  };
}
