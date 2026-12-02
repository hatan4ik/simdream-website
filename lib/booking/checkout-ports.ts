import type { VerifiedMemberIdentity } from '@/lib/auth/member-ownership';
import type { Booking, FlightSlot, GiftVoucher } from '@/types';

/** A repository declined a requested departure because it is no longer bookable. */
export class SlotReservationConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SlotReservationConflictError';
  }
}

export type BookingDraft = Omit<Booking, 'id' | 'bookingReference' | 'createdAt'>;
export type PendingVoucherDraft = Omit<
  GiftVoucher,
  'id' | 'code' | 'createdAt' | 'isRedeemed' | 'currentBalanceIls' | 'paymentStatus'
>;

export interface VoucherRedemption {
  success: boolean;
  newBalance: number;
  message: string;
}

/**
 * Persistence operations required by checkout only. This deliberately excludes
 * admin, CRM and reporting operations from the checkout dependency surface.
 */
export interface CheckoutRepository {
  assertBookableStart(date: string, startTime: string, durationMinutes: number): Promise<FlightSlot>;
  getVoucherByCode(code: string): Promise<GiftVoucher | undefined>;
  ensureMemberProfile(member: VerifiedMemberIdentity): Promise<void>;
  createBooking(draft: BookingDraft): Promise<Booking>;
  /** Single-transaction voucher debit + booking insert when persistent DB supports migration 014. */
  createVoucherBookingAtomic?(draft: BookingDraft, voucherCode: string, debitAmountIls: number): Promise<Booking | null>;
  /** Advisory-locked hold-cap check + pending card booking insert when persistent DB supports migration 014. */
  createPendingCardHoldAtomic?(draft: BookingDraft, maxHolds: number, now: Date): Promise<Booking | null>;
  /** Global sweep for orphaned unattached Stripe pending holds across all emails. */
  sweepStaleUnattachedHolds?(now?: Date): Promise<number>;
  updateBookingStatus(id: string, status: Booking['status']): Promise<Booking | undefined>;
  cancelPendingBooking(id: string): Promise<Booking | undefined>;
  /** Removes a just-inserted voucher booking when voucher redemption throws or fails. */
  deleteUnredeemedVoucherBooking?(id: string): Promise<void>;
  /**
   * Unpaid card holds (`status` and `paymentStatus` both `pending`, `paymentMethod` `stripe`) of one
   * pilot email, compared normalized.
   */
  listUnpaidPendingBookings(pilotEmail: string): Promise<Booking[]>;
  /** Remembers the hosted checkout of a still-unpaid pending booking, so a retry can resume it. */
  attachHostedCheckout(bookingId: string, session: CardCheckoutSession): Promise<void>;
  createPendingVoucher(draft: PendingVoucherDraft): Promise<GiftVoucher>;
  cancelPendingVoucher(id: string): Promise<void>;
  redeemVoucher(code: string, amountIls: number): Promise<VoucherRedemption>;
}

/** Provider-neutral command for a hosted card-payment redirect. */
export interface CardCheckoutCommand {
  bookingId?: string;
  voucherId?: string;
  title: string;
  description: string;
  amountIls: number;
  customerEmail: string;
  successUrl: string;
  cancelUrl: string;
}

export interface CardCheckoutSession {
  url: string;
  sessionId: string;
  /** When the provider stops accepting payment on this session (ISO time). */
  expiresAt: string;
}

/** How a hosted checkout ended: `expired` can no longer be paid, `complete` was paid. */
export type HostedCheckoutFinalState = 'expired' | 'complete';

export interface CardCheckoutGateway {
  createHostedCheckout(command: CardCheckoutCommand): Promise<CardCheckoutSession>;
  /**
   * Closes an open hosted checkout so it can no longer be paid, and reports its final state. One that
   * already expired or completed is left as it is and reported as such; any other failure throws.
   */
  expireHostedCheckout(sessionId: string): Promise<HostedCheckoutFinalState>;
}

export interface CheckoutIdentityGateway {
  getAuthenticatedMember(request: Request): Promise<VerifiedMemberIdentity | null>;
}

export interface BookingConfirmationGateway {
  sendBookingConfirmation(booking: Booking): Promise<unknown>;
}

export interface CheckoutOriginResolver {
  resolve(request: Request): string;
}

export interface CheckoutClock {
  now(): Date;
}

/**
 * A deliberately non-identifying checkout observation. Providers may use this
 * to compare a selected, locally-authoritative departure with a shadow system
 * after the customer has received the checkout response. It never contains a
 * name, email address, telephone number, voucher code, or payment data.
 */
export interface CheckoutShadowCandidate {
  packageId: string;
  bookingDate: string;
  startTime: string;
  durationMinutes: number;
}

/** Optional, non-blocking observer. It must not write or influence checkout. */
export interface CheckoutShadowObserver {
  observeBookingCandidate(candidate: CheckoutShadowCandidate): Promise<void>;
}

/**
 * Infrastructure boundary for checkout. Stripe/Supabase/SendGrid/Wix adapters
 * implement these ports outside the business orchestration module.
 */
export interface CheckoutDependencies {
  repository: CheckoutRepository;
  cardCheckout: CardCheckoutGateway;
  identity: CheckoutIdentityGateway;
  confirmations: BookingConfirmationGateway;
  origin: CheckoutOriginResolver;
  clock: CheckoutClock;
}
