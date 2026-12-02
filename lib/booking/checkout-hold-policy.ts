import 'server-only';

import { normalizeMemberEmail } from '@/lib/auth/member-ownership';
import { CheckoutError } from './checkout-error';
import type { CardCheckoutSession, CheckoutDependencies } from './checkout-ports';

/** One pilot email may hold at most this many unpaid card bookings at a time. */
export const MAX_UNPAID_HOLDS_PER_EMAIL = 2;
/** Stripe expires Checkout Sessions after 30 minutes; an unattached hold past 35 minutes cannot have a live session. */
export const STALE_UNATTACHED_HOLD_MS = 35 * 60 * 1_000;

/** A customer cannot cancel a hold, so the message names what they can do; Stripe closes a session after 30 minutes. */
export const UNPAID_HOLD_CAP_MESSAGE =
  'You already have unpaid reservations in progress. Complete one of those payments, or wait up to 30 minutes for one to expire.';
const HOLD_IN_PROGRESS_MESSAGE =
  'You already have an unpaid reservation for this departure. Complete that payment, or wait until it expires to change it.';
const ALREADY_PAID_MESSAGE = 'This departure is already paid. Your confirmation is on its way.';

/** A card checkout about to create a pending booking, as the server resolved it. */
export interface HoldCandidate {
  pilotEmail: string;
  packageId: string;
  bookingDate: string;
  startTime: string;
  addonIds: readonly string[];
  /**
   * What this checkout would charge. Computed only when the pilot already holds this departure, and
   * before anything is released, so a request the pricing refuses (400) never costs the pilot their hold.
   */
  payableIls: () => number;
  now: Date;
}

function sameAddonSet(held: readonly string[], requested: readonly string[]): boolean {
  const heldSet = new Set(held);
  const requestedSet = new Set(requested);
  return heldSet.size === requestedSet.size && [...requestedSet].every((id) => heldSet.has(id));
}

/** Whole agorot, so a total read back from a NUMERIC column compares equal to the one computed now. */
function sameAmount(left: number, right: number): boolean {
  return Math.round(left * 100) === Math.round(right * 100);
}

/**
 * The unpaid-hold rules, applied before a card checkout reserves a departure. The pilot email is not
 * verified, so a retry may resume a hold but never release a live one or expire its open payment page.
 *
 * When the same normalized email already holds this exact departure (same package, date and start):
 * 1. its stored hosted checkout is still open and the add-on set and payable total are the same:
 *    that checkout is resumed (returned);
 * 2. its stored checkout has passed its expiry time: the provider is asked to expire it.
 *    - `complete` (paid, webhook not yet processed): nothing is released, 409 "already paid";
 *    - exactly `expired`: the hold is dead, so it is cancelled and the caller continues with a new
 *      checkout (null), whatever the add-ons. This is the only way a retry releases a hold;
 *    - any other reported state: nothing is released, 409 "unpaid reservation in progress";
 *    - a provider failure propagates (503) and releases nothing;
 * 3. anything else (a differing retry while the checkout is open, no stored checkout to verify, or a
 *    stored expiry that is not a time): nothing is released or expired, 409 "unpaid reservation in progress".
 *
 * Any other departure is a new hold: refused with a 429 once the email already holds
 * MAX_UNPAID_HOLDS_PER_EMAIL unpaid card bookings. A retry of a held departure never reaches that cap.
 */
function isStaleUnattachedHold(hold: { stripeCheckoutSessionId?: string; stripeCheckoutExpiresAt?: string; createdAt: string }, nowMs: number): boolean {
  if (hold.stripeCheckoutSessionId && hold.stripeCheckoutExpiresAt) return false;
  const createdAtMs = Date.parse(hold.createdAt);
  return Number.isFinite(createdAtMs) && nowMs - createdAtMs >= STALE_UNATTACHED_HOLD_MS;
}

export async function resolveUnpaidHold(
  dependencies: Pick<CheckoutDependencies, 'repository' | 'cardCheckout'>,
  candidate: HoldCandidate
): Promise<CardCheckoutSession | null> {
  await dependencies.repository.sweepStaleUnattachedHolds?.(candidate.now).catch(() => 0);
  const allHolds = await dependencies.repository.listUnpaidPendingBookings(normalizeMemberEmail(candidate.pilotEmail));
  const nowMs = candidate.now.getTime();
  // Sweep any orphaned unattached holds older than 35 minutes across all departures so
  // two stale holds from earlier slots cannot permanently lock this pilot out with 429.
  const holds = [];
  for (const hold of allHolds) {
    if (isStaleUnattachedHold(hold, nowMs)) {
      await dependencies.repository.cancelPendingBooking(hold.id);
    } else {
      holds.push(hold);
    }
  }
  const held = holds.find(
    (hold) =>
      hold.packageId === candidate.packageId &&
      hold.bookingDate === candidate.bookingDate &&
      hold.startTime === candidate.startTime
  );

  if (!held) {
    if (holds.length >= MAX_UNPAID_HOLDS_PER_EMAIL) throw new CheckoutError(UNPAID_HOLD_CAP_MESSAGE, 429);
    return null;
  }

  const payableIls = candidate.payableIls();
  const { stripeCheckoutSessionId: sessionId, stripeCheckoutUrl: url, stripeCheckoutExpiresAt: expiresAt } = held;
  // Fresh unattached hold (under 35m): nothing can be verified yet, so keep it protected.
  if (!sessionId || !expiresAt) {
    throw new CheckoutError(HOLD_IN_PROGRESS_MESSAGE, 409);
  }

  const expiresAtMs = Date.parse(expiresAt);
  // An expiry that is not a time proves nothing, so the checkout is never treated as past it.
  if (!Number.isFinite(expiresAtMs)) throw new CheckoutError(HOLD_IN_PROGRESS_MESSAGE, 409);

  if (expiresAtMs > candidate.now.getTime()) {
    if (url && sameAddonSet(held.addons, candidate.addonIds) && sameAmount(held.totalIls, payableIls)) {
      return { sessionId, url, expiresAt };
    }
    throw new CheckoutError(HOLD_IN_PROGRESS_MESSAGE, 409);
  }

  // Past its expiry time: only the provider's word that the checkout can no longer be paid frees the hold.
  const finalState = await dependencies.cardCheckout.expireHostedCheckout(sessionId);
  if (finalState === 'complete') throw new CheckoutError(ALREADY_PAID_MESSAGE, 409);
  // Any state other than exactly `expired` (a provider state this code does not know) keeps the hold.
  if (finalState !== 'expired') throw new CheckoutError(HOLD_IN_PROGRESS_MESSAGE, 409);
  await dependencies.repository.cancelPendingBooking(held.id);
  return null;
}

/**
 * Debits a voucher after inserting its voucher-funded booking, rolling back the booking on
 * either an unexpected persistence throw or a concurrent-spend refusal so neither a free
 * flight nor a false "cancelled + paid" refund obligation can remain.
 */
export async function redeemVoucherOrRollback(
  repository: Pick<
    CheckoutDependencies['repository'],
    'redeemVoucher' | 'deleteUnredeemedVoucherBooking' | 'updateBookingStatus'
  >,
  bookingId: string,
  voucherCode: string,
  payableIls: number
): Promise<void> {
  const rollback = async () => {
    if (repository.deleteUnredeemedVoucherBooking) {
      await repository.deleteUnredeemedVoucherBooking(bookingId);
    } else {
      await repository.updateBookingStatus(bookingId, 'cancelled');
    }
  };
  let redemption: { success: boolean; newBalance: number; message: string };
  try {
    redemption = await repository.redeemVoucher(voucherCode, payableIls);
  } catch (error) {
    try {
      await rollback();
    } catch (rollbackError) {
      console.error('Failed to roll back unredeemed voucher booking', rollbackError);
    }
    throw error;
  }
  if (!redemption.success) {
    await rollback();
    throw new CheckoutError(redemption.message, 409);
  }
}
