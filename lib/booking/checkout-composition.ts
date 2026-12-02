import 'server-only';

import { requireAuthenticatedUser } from '@/lib/auth/request-auth';
import { getApplicationOrigin } from '@/lib/config/server-env';
import {
  attachHostedCheckout,
  createPendingCardHoldAtomic,
  createVoucherBookingAtomic,
  deleteUnredeemedVoucherBooking,
  listUnpaidPendingBookings,
  sweepStaleUnattachedHolds,
  UnpaidHoldCapExceededError,
  VoucherUnavailableConflictError,
} from '@/lib/db/checkout-hold-store';
import { BookingConflictError, store } from '@/lib/db/store';
import { CheckoutError } from './checkout-error';
import { UNPAID_HOLD_CAP_MESSAGE } from './checkout-hold-policy';
import { sendBookingConfirmationEmail } from '@/lib/sendgrid';
import { createCheckoutSession, expireCheckoutSession } from '@/lib/stripe';
import { runBoundedBestEffort } from './after-response';
import {
  CheckoutDependencies,
  SlotReservationConflictError,
  type BookingDraft,
  type PendingVoucherDraft,
} from './checkout-ports';

async function translateReservationConflict<T>(operation: Promise<T>): Promise<T> {
  try {
    return await operation;
  } catch (error) {
    if (error instanceof BookingConflictError) throw new SlotReservationConflictError(error.message);
    throw error;
  }
}

/**
 * Production composition root. It is the only checkout module that knows the
 * current Supabase store, Stripe gateway, SendGrid transport, and Supabase Auth.
 * A future Wix adapter can implement the same ports without changing checkout rules.
 */
export function createRuntimeCheckoutDependencies(): CheckoutDependencies {
  return {
    repository: {
      assertBookableStart: (date, startTime, durationMinutes) =>
        translateReservationConflict(store.assertBookableStart(date, startTime, durationMinutes)),
      getVoucherByCode: (code) => store.getVoucherByCode(code),
      ensureMemberProfile: (member) => store.ensureMemberProfile(member),
      createBooking: (draft: BookingDraft) => translateReservationConflict(store.createBooking(draft)),
      createVoucherBookingAtomic: async (draft: BookingDraft, voucherCode: string, debitAmountIls: number) => {
        try {
          return await translateReservationConflict(createVoucherBookingAtomic(draft, voucherCode, debitAmountIls));
        } catch (error) {
          if (error instanceof VoucherUnavailableConflictError) throw new CheckoutError(error.message, 409);
          throw error;
        }
      },
      createPendingCardHoldAtomic: async (draft: BookingDraft, maxHolds: number, now: Date) => {
        try {
          return await translateReservationConflict(createPendingCardHoldAtomic(draft, maxHolds, now));
        } catch (error) {
          if (error instanceof UnpaidHoldCapExceededError) throw new CheckoutError(UNPAID_HOLD_CAP_MESSAGE, 429);
          throw error;
        }
      },
      sweepStaleUnattachedHolds: (now) => sweepStaleUnattachedHolds(now),
      updateBookingStatus: (id, status) => store.updateBookingStatus(id, status),
      cancelPendingBooking: (id) => store.cancelPendingBooking(id),
      deleteUnredeemedVoucherBooking: (id) => deleteUnredeemedVoucherBooking(id),
      listUnpaidPendingBookings: (pilotEmail) => listUnpaidPendingBookings(pilotEmail),
      attachHostedCheckout: (bookingId, session) => attachHostedCheckout(bookingId, session),
      createPendingVoucher: (draft: PendingVoucherDraft) => store.createPendingVoucher(draft),
      cancelPendingVoucher: (id) => store.cancelPendingVoucher(id),
      redeemVoucher: (code, amountIls) => store.redeemVoucher(code, amountIls),
    },
    cardCheckout: {
      createHostedCheckout: (command) => createCheckoutSession(command),
      expireHostedCheckout: (sessionId) => expireCheckoutSession(sessionId),
    },
    identity: {
      getAuthenticatedMember: (request) => requireAuthenticatedUser(request),
    },
    confirmations: {
      // Only the voucher-funded booking uses this port (a card booking is confirmed by the Stripe webhook, which
      // awaits its own email). Bounded best-effort await ensures Wix Workers (whose fallback waitUntil cannot keep
      // the isolate alive after the response flushes) still complete confirmation delivery before exit.
      sendBookingConfirmation: (booking) =>
        runBoundedBestEffort(() => sendBookingConfirmationEmail(booking), 'voucher booking confirmation email'),
    },
    origin: {
      resolve: (request) => getApplicationOrigin(request),
    },
    clock: {
      now: () => new Date(),
    },
  };
}
