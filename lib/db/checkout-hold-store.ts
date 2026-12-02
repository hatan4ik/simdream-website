import 'server-only';

import { normalizeMemberEmail } from '@/lib/auth/member-ownership';
import type { Booking } from '@/types';
import { BookingConflictError, PersistenceError, store } from './store';
import { bookingInsertRow, isPersistentStore, toBooking, type DatabaseRow } from './store-mappers';
import { requireSupabaseAdmin } from './supabase-admin';
import { generateBookingReference } from '@/lib/utils';

/**
 * Unpaid card holds: pending bookings whose payment has not completed, with the hosted checkout
 * stored on them (migration 013) so a pilot who returns from Stripe can resume it. The same storage
 * rules as the order store (AGENTS.md section 6): Supabase in production, the process memory in
 * development and tests, and production without Supabase fails closed unless
 * ALLOW_IN_MEMORY_STORE=true opts a demo or test server in.
 */

export interface StoredHostedCheckout {
  sessionId: string;
  url: string;
  /** ISO time after which the session can no longer be paid. */
  expiresAt: string;
}

function isUnpaidHold(booking: Booking): boolean {
  return booking.status === 'pending' && booking.paymentStatus === 'pending';
}

/**
 * A card checkout's hold. The card checkout records every booking it creates as `stripe` (a voucher
 * booking is `voucher` and paid at once), so a pending booking entered another way, such as `desk`,
 * never counts toward a pilot's unpaid holds.
 */
function isUnpaidCardHold(booking: Booking): boolean {
  return isUnpaidHold(booking) && booking.paymentMethod === 'stripe';
}

/** True when bookings live in Supabase; throws when production has no storage (mirrors the order store). */
const persistent = isPersistentStore;

/**
 * The unpaid card holds of one pilot email; the store compares the email normalized. The lookup selects
 * every column, so on a database without migration 013 it still reads, with no stored checkout.
 */
export async function listUnpaidPendingBookings(pilotEmail: string): Promise<Booking[]> {
  return (await store.getBookingsByEmail(pilotEmail)).filter(isUnpaidCardHold);
}

/** Stores the hosted checkout on a booking that is still an unpaid hold; any other booking is left untouched. */
export async function attachHostedCheckout(bookingId: string, checkout: StoredHostedCheckout): Promise<void> {
  if (!persistent()) {
    // In memory the store hands out its own records, so the change is made on the record itself.
    const booking = await store.getBookingById(bookingId);
    if (!booking || !isUnpaidHold(booking)) return;
    booking.stripeCheckoutSessionId = checkout.sessionId;
    booking.stripeCheckoutUrl = checkout.url;
    booking.stripeCheckoutExpiresAt = checkout.expiresAt;
    return;
  }
  const { error } = await requireSupabaseAdmin()
    .from('bookings')
    .update({
      stripe_checkout_session_id: checkout.sessionId,
      stripe_checkout_url: checkout.url,
      stripe_checkout_expires_at: checkout.expiresAt,
    })
    .eq('id', bookingId)
    .eq('status', 'pending')
    .eq('payment_status', 'pending');
  if (error) {
    console.error('Hosted checkout could not be stored', error.code);
    throw new PersistenceError('Persistent storage operation failed.');
  }
}

/**
 * Deletes a just-inserted voucher booking whose voucher debit threw or lost a concurrent race.
 * Deleting instead of cancelling avoids leaving a fake "cancelled + paid / refund owed" row
 * (bookings CHECK constraint enforces payment_status = 'paid' whenever payment_method = 'voucher').
 */
export async function deleteUnredeemedVoucherBooking(bookingId: string): Promise<void> {
  if (!persistent()) {
    const bookings = await store.getBookings();
    const index = bookings.findIndex((item) => item.id === bookingId && item.paymentMethod === 'voucher');
    if (index !== -1) bookings.splice(index, 1);
    return;
  }
  const { error } = await requireSupabaseAdmin()
    .from('bookings')
    .delete()
    .eq('id', bookingId)
    .eq('payment_method', 'voucher');
  if (error) {
    console.error('Unredeemed voucher booking could not be removed', error.code);
    throw new PersistenceError('Persistent storage operation failed.');
  }
}

/** Raised by `create_voucher_booking_atomic` when a voucher is no longer redeemable at commit time. */
export class VoucherUnavailableConflictError extends Error {
  constructor(message = 'Gift voucher is no longer available or has insufficient balance.') {
    super(message);
    this.name = 'VoucherUnavailableConflictError';
  }
}

/** Raised by `create_pending_card_hold_atomic` when a concurrent checkout exhausts the per-email hold cap. */
export class UnpaidHoldCapExceededError extends Error {
  constructor(message = 'Unpaid card hold limit reached for this email.') {
    super(message);
    this.name = 'UnpaidHoldCapExceededError';
  }
}

function newBookingRecord(draft: Omit<Booking, 'id' | 'bookingReference' | 'createdAt'>): Booking {
  return {
    ...draft,
    pilotEmail: normalizeMemberEmail(draft.pilotEmail),
    id: crypto.randomUUID(),
    bookingReference: generateBookingReference(),
    createdAt: new Date().toISOString(),
  };
}

const STALE_UNATTACHED_HOLD_MS = 35 * 60 * 1_000;
const SWEEP_THROTTLE_MS = 60_000;
let lastGlobalSweepMs = 0;

/**
 * Cancels orphaned unattached Stripe pending holds (no Checkout Session ID, older than 35 minutes)
 * across ALL emails so a crashed checkout cannot lock a simulator departure slot indefinitely.
 * Rate-limited to once per 60s per isolate unless `force` is set.
 */
export async function sweepStaleUnattachedHolds(
  now = new Date(),
  options?: { force?: boolean }
): Promise<number> {
  const nowMs = now.getTime();
  if (!options?.force && nowMs - lastGlobalSweepMs < SWEEP_THROTTLE_MS) return 0;
  lastGlobalSweepMs = nowMs;
  const cutoffMs = nowMs - STALE_UNATTACHED_HOLD_MS;
  const cutoffIso = new Date(cutoffMs).toISOString();

  if (!persistent()) {
    const bookings = await store.getBookings();
    let swept = 0;
    for (const booking of bookings) {
      if (!isUnpaidCardHold(booking)) continue;
      if (booking.stripeCheckoutSessionId && booking.stripeCheckoutExpiresAt) continue;
      const createdAtMs = Date.parse(booking.createdAt);
      if (Number.isFinite(createdAtMs) && createdAtMs < cutoffMs) {
        booking.status = 'cancelled';
        swept += 1;
      }
    }
    return swept;
  }

  const supabase = requireSupabaseAdmin();
  const rpc = await supabase.rpc('sweep_stale_unattached_holds', { p_cutoff: cutoffIso });
  if (!rpc.error) return typeof rpc.data === 'number' ? rpc.data : 0;
  // Graceful fallback on databases that have not applied migration 014 yet.
  if (rpc.error.code === '42883' || rpc.error.code === 'PGRST202') {
    const { data, error } = await supabase
      .from('bookings')
      .update({ status: 'cancelled' })
      .eq('status', 'pending')
      .eq('payment_status', 'pending')
      .eq('payment_method', 'stripe')
      .is('stripe_checkout_session_id', null)
      .lt('created_at', cutoffIso)
      .select('id');
    if (error) return 0;
    return Array.isArray(data) ? data.length : 0;
  }
  return 0;
}

/**
 * Atomically locks & debits a gift voucher and inserts its confirmed booking inside one Postgres
 * transaction (migration 014). Returns `null` in non-persistent mode or before migration 014 is
 * applied so callers cleanly fall back to the two-step rollback flow.
 */
export async function createVoucherBookingAtomic(
  draft: Omit<Booking, 'id' | 'bookingReference' | 'createdAt'>,
  voucherCode: string,
  debitAmountIls: number
): Promise<Booking | null> {
  if (!persistent()) return null;
  const booking = newBookingRecord(draft);
  const { data, error } = await requireSupabaseAdmin().rpc('create_voucher_booking_atomic', {
    p_booking: bookingInsertRow(booking),
    p_voucher_code: voucherCode.trim().toUpperCase(),
    p_debit_amount: debitAmountIls,
  });
  if (error) {
    if (error.code === '42883' || error.code === 'PGRST202') return null;
    if (error.code === '23P01') {
      throw new BookingConflictError('The selected departure slot is no longer available.');
    }
    if (error.message?.includes('voucher_unavailable')) {
      throw new VoucherUnavailableConflictError();
    }
    console.error('Atomic voucher checkout failed', error.code);
    throw new PersistenceError('Persistent storage operation failed.');
  }
  const row = Array.isArray(data) ? data[0] : data;
  if (!row) throw new VoucherUnavailableConflictError();
  return toBooking(row as DatabaseRow);
}

/**
 * Advisory-locks by pilot email, sweeps stale unattached holds, checks the per-email unpaid hold
 * cap, and inserts a pending card booking in one Postgres transaction (migration 014). Returns
 * `null` in non-persistent mode or before migration 014 is applied so callers fall back cleanly.
 */
export async function createPendingCardHoldAtomic(
  draft: Omit<Booking, 'id' | 'bookingReference' | 'createdAt'>,
  maxHolds: number,
  now = new Date()
): Promise<Booking | null> {
  if (!persistent()) return null;
  const booking = newBookingRecord(draft);
  const staleCutoffIso = new Date(now.getTime() - STALE_UNATTACHED_HOLD_MS).toISOString();
  const { data, error } = await requireSupabaseAdmin().rpc('create_pending_card_hold_atomic', {
    p_booking: bookingInsertRow(booking),
    p_max_holds: maxHolds,
    p_stale_cutoff: staleCutoffIso,
  });
  if (error) {
    if (error.code === '42883' || error.code === 'PGRST202') return null;
    if (error.code === '23P01') {
      throw new BookingConflictError('The selected departure slot is no longer available.');
    }
    if (error.message?.includes('unpaid_hold_cap_exceeded')) {
      throw new UnpaidHoldCapExceededError();
    }
    console.error('Atomic pending card hold failed', error.code);
    throw new PersistenceError('Persistent storage operation failed.');
  }
  const row = Array.isArray(data) ? data[0] : data;
  if (!row) throw new PersistenceError('Persistent storage operation failed.');
  return toBooking(row as DatabaseRow);
}
