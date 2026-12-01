import 'server-only';

import type { Booking, CorporateInquiry, DailyEfficiencyReport, FlightSlot } from '@/types';
import type { GiftVoucher, GroundSchoolInquiry, SimulatorPackage, UserProfile } from '@/types';
import { SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { requireSupabaseAdmin } from './supabase-admin';
import { generateBookingReference } from '@/lib/utils';
import { normalizeMemberEmail, type VerifiedMemberIdentity } from '@/lib/auth/member-ownership';
import {
  getReservedMinutesForFlight,
  minutesToTime,
  timeToMinutes,
} from '@/lib/scheduler/kantorovich-engine';
import {
  assertBookableStartOp,
  assertRescheduleAllowedOp,
  computeAvailableSlots,
  computeDailyEfficiencyReport,
  computeDurationAvailability,
} from './store-schedule';
import {
  claimConfirmationOp,
  completeConfirmationOp,
  releaseConfirmationOp,
  type ConfirmationClaim,
  type ConfirmationKind,
} from './store-confirmations';
import {
  assertPersistentWrite,
  BookingConflictError,
  bookingInsertRow,
  isPersistentStore,
  PersistenceError,
  RecordNotFoundError,
  toBooking,
  type DatabaseRow,
} from './store-mappers';
import {
  activateVoucherIfPendingOp,
  cancelPendingVoucherOp,
  createCorporateInquiryOp,
  createGroundSchoolInquiryOp,
  createPendingVoucherOp,
  getCorporateInquiriesOp,
  getGroundSchoolInquiriesOp,
  getVoucherByCodeOp,
  getVoucherByIdOp,
  getVouchersOp,
  recordPaymentForVoidedVoucherOp,
  redeemVoucherOp,
  updateGroundSchoolInquiryStatusOp,
  updateInquiryStatusOp,
  type VoucherInquiryMemory,
} from './store-vouchers-inquiries';

export { BookingConflictError, PersistenceError, RecordNotFoundError, type ConfirmationClaim, type ConfirmationKind };

interface StoreMemoryState extends VoucherInquiryMemory {
  bookings: Booking[];
  users: UserProfile[];
}

/**
 * Server-only repository. Development and tests lazily load the in-memory seed store.
 * Production requires Supabase and fails closed without it, so a misconfigured deployment
 * cannot take orders it would lose and never runs demo seed generation on Worker cold start.
 */
class SimDreamStore {
  private readonly packages: SimulatorPackage[] = [...SIMULATOR_PACKAGES];
  private memory: StoreMemoryState | null = null;
  private memoryLoad: Promise<StoreMemoryState> | null = null;

  private get production(): boolean {
    return isPersistentStore();
  }

  /** Lazily initializes dev/test seed arrays so production Workers never execute seed-data at cold start. */
  private async getMemory(): Promise<StoreMemoryState> {
    if (this.memory) return this.memory;
    if (!this.memoryLoad) {
      this.memoryLoad = import('./seed-data').then((seed) => {
        const state: StoreMemoryState = {
          bookings: [...seed.DEMO_BOOKINGS],
          vouchers: [...seed.DEMO_VOUCHERS],
          inquiries: [...seed.DEMO_CORPORATE_INQUIRIES],
          groundSchoolInquiries: [],
          users: [...seed.DEMO_USERS],
        };
        this.memory = state;
        return state;
      });
    }
    return this.memoryLoad;
  }

  async getPackages(): Promise<SimulatorPackage[]> {
    return this.packages;
  }

  async getPackageBySlug(slug: string): Promise<SimulatorPackage | undefined> {
    const packages = await this.getPackages();
    return packages.find((pkg) => pkg.slug === slug);
  }

  async getAvailableSlots(dateString: string, durationMinutes = 60, prefetchedBookings?: Booking[]): Promise<FlightSlot[]> {
    return computeAvailableSlots(dateString, durationMinutes, prefetchedBookings ?? (await this.getBookings(dateString)));
  }

  async getDurationAvailability(
    dateString: string,
    prefetchedBookings?: Booking[]
  ): Promise<Record<number, { availableCount: number; minPriceIls: number }>> {
    return computeDurationAvailability(dateString, prefetchedBookings ?? (await this.getBookings(dateString)));
  }

  async getDailyEfficiencyReport(dateString: string, prefetchedBookings?: Booking[]): Promise<DailyEfficiencyReport> {
    return computeDailyEfficiencyReport(dateString, prefetchedBookings ?? (await this.getBookings(dateString)));
  }

  async getBookings(bookingDate?: string): Promise<Booking[]> {
    if (!this.production) {
      const { bookings } = await this.getMemory();
      return bookingDate ? bookings.filter((b) => b.bookingDate === bookingDate) : bookings;
    }
    const rows = requireSupabaseAdmin().from('bookings').select('*');
    const scoped = bookingDate ? rows.eq('booking_date', bookingDate) : rows;
    const { data, error } = await scoped.order('created_at', { ascending: false });
    assertPersistentWrite(error);
    return (data as DatabaseRow[]).map(toBooking);
  }

  async getBookingsByEmail(email: string): Promise<Booking[]> {
    const normalized = normalizeMemberEmail(email);
    if (!this.production) {
      const { bookings } = await this.getMemory();
      return bookings.filter((booking) => normalizeMemberEmail(booking.pilotEmail) === normalized);
    }
    const { data, error } = await requireSupabaseAdmin()
      .from('bookings')
      .select('*')
      .eq('pilot_email', normalized)
      .order('created_at', { ascending: false });
    assertPersistentWrite(error);
    return (data as DatabaseRow[]).map(toBooking);
  }

  async getBookingsForMember(memberId: string): Promise<Booking[]> {
    if (!this.production) {
      const { bookings } = await this.getMemory();
      return bookings.filter((booking) => booking.userId === memberId);
    }
    const { data, error } = await requireSupabaseAdmin()
      .from('bookings')
      .select('*')
      .eq('user_id', memberId)
      .order('booking_date', { ascending: false })
      .order('start_time', { ascending: false });
    assertPersistentWrite(error);
    return (data as DatabaseRow[]).map(toBooking);
  }

  async ensureMemberProfile(member: VerifiedMemberIdentity): Promise<void> {
    const email = normalizeMemberEmail(member.email);
    const fullName = member.fullName?.trim().slice(0, 120) || email.split('@')[0] || 'Sim Dream Member';
    if (!this.production) {
      const { users } = await this.getMemory();
      if (!users.some((user) => user.id === member.id)) {
        users.push({ id: member.id, email, fullName, role: 'user', totalHours: 0, totalFlights: 0, createdAt: new Date().toISOString() });
      }
      return;
    }
    const { error } = await requireSupabaseAdmin()
      .from('profiles')
      .upsert({ id: member.id, email, full_name: fullName }, { onConflict: 'id', ignoreDuplicates: true });
    assertPersistentWrite(error);
  }

  async linkGuestBookingsToMember(member: VerifiedMemberIdentity): Promise<number> {
    const email = normalizeMemberEmail(member.email);
    if (!this.production) {
      const { bookings } = await this.getMemory();
      let linked = 0;
      for (const booking of bookings) {
        if (!booking.userId && booking.paymentStatus === 'paid' && normalizeMemberEmail(booking.pilotEmail) === email) {
          booking.userId = member.id;
          linked += 1;
        }
      }
      return linked;
    }
    const { data, error } = await requireSupabaseAdmin()
      .from('bookings')
      .update({ user_id: member.id })
      .is('user_id', null)
      .eq('payment_status', 'paid')
      .eq('pilot_email', email)
      .select('id');
    assertPersistentWrite(error);
    return Array.isArray(data) ? data.length : 0;
  }

  async getBookingByRef(ref: string): Promise<Booking | undefined> {
    if (!this.production) {
      const { bookings } = await this.getMemory();
      return bookings.find((booking) => booking.bookingReference.toLowerCase() === ref.toLowerCase());
    }
    const { data, error } = await requireSupabaseAdmin()
      .from('bookings')
      .select('*')
      .eq('booking_reference', ref.trim().toUpperCase())
      .maybeSingle();
    assertPersistentWrite(error);
    return data ? toBooking(data as DatabaseRow) : undefined;
  }

  async getBookingById(id: string): Promise<Booking | undefined> {
    if (!this.production) return (await this.getMemory()).bookings.find((booking) => booking.id === id);
    const { data, error } = await requireSupabaseAdmin().from('bookings').select('*').eq('id', id).maybeSingle();
    assertPersistentWrite(error);
    return data ? toBooking(data as DatabaseRow) : undefined;
  }

  async createBooking(data: Omit<Booking, 'id' | 'bookingReference' | 'createdAt'>): Promise<Booking> {
    const booking: Booking = {
      ...data,
      pilotEmail: normalizeMemberEmail(data.pilotEmail),
      id: crypto.randomUUID(),
      bookingReference: generateBookingReference(),
      createdAt: new Date().toISOString(),
    };
    if (!this.production) {
      const { bookings } = await this.getMemory();
      if (booking.status !== 'cancelled' && this.overlapsActiveBooking(bookings, booking)) {
        throw new BookingConflictError('The selected departure slot is no longer available.');
      }
      bookings.unshift(booking);
      return booking;
    }
    const { data: inserted, error } = await requireSupabaseAdmin()
      .from('bookings')
      .insert(bookingInsertRow(booking))
      .select('*')
      .single();
    assertPersistentWrite(error);
    return toBooking(inserted as DatabaseRow);
  }

  /** Atomically updates status and/or startTime in a single row write so concurrent conflicts never half-write. */
  async updateBooking(id: string, patch: { status?: Booking['status']; startTime?: string }): Promise<Booking | undefined> {
    if (!patch.status && !patch.startTime) return this.getBookingById(id);
    const current = patch.startTime ? await this.getBookingById(id) : undefined;
    if (patch.startTime && !current) return undefined;
    const endTime = patch.startTime && current ? minutesToTime(timeToMinutes(patch.startTime) + current.durationMinutes) : undefined;

    if (!this.production) {
      const { bookings } = await this.getMemory();
      const booking = bookings.find((item) => item.id === id);
      if (!booking) return undefined;
      const candidate: Booking = {
        ...booking,
        ...(patch.status ? { status: patch.status } : {}),
        ...(patch.startTime && endTime ? { startTime: patch.startTime, endTime } : {}),
      };
      if (candidate.status !== 'cancelled' && this.overlapsActiveBooking(bookings, candidate, id)) {
        throw new BookingConflictError('The selected departure slot is no longer available.');
      }
      if (patch.status) booking.status = patch.status;
      if (patch.startTime && endTime) {
        booking.startTime = patch.startTime;
        booking.endTime = endTime;
      }
      return booking;
    }
    const updateRow: DatabaseRow = {
      ...(patch.status ? { status: patch.status } : {}),
      ...(patch.startTime && endTime ? { start_time: patch.startTime, end_time: endTime } : {}),
    };
    const { data, error } = await requireSupabaseAdmin().from('bookings').update(updateRow).eq('id', id).select('*').maybeSingle();
    assertPersistentWrite(error);
    return data ? toBooking(data as DatabaseRow) : undefined;
  }

  async updateBookingStatus(id: string, status: Booking['status']): Promise<Booking | undefined> {
    return this.updateBooking(id, { status });
  }

  async updateBookingTime(id: string, startTime: string): Promise<Booking | undefined> {
    return this.updateBooking(id, { startTime });
  }

  async cancelPendingBooking(id: string): Promise<Booking | undefined> {
    if (!this.production) {
      const booking = (await this.getMemory()).bookings.find((item) => item.id === id);
      if (!booking || booking.status !== 'pending' || booking.paymentStatus !== 'pending') return undefined;
      booking.status = 'cancelled';
      return booking;
    }
    const { data, error } = await requireSupabaseAdmin()
      .from('bookings')
      .update({ status: 'cancelled' })
      .eq('id', id)
      .eq('status', 'pending')
      .eq('payment_status', 'pending')
      .select('*')
      .maybeSingle();
    assertPersistentWrite(error);
    return data ? toBooking(data as DatabaseRow) : undefined;
  }

  async markBookingPaidIfPending(id: string, paymentIntentId: string): Promise<Booking | undefined> {
    if (!this.production) {
      const booking = (await this.getMemory()).bookings.find((item) => item.id === id);
      if (!booking || booking.paymentStatus !== 'pending' || booking.status !== 'pending') return undefined;
      booking.paymentStatus = 'paid';
      booking.status = 'confirmed';
      booking.stripePaymentIntentId = paymentIntentId;
      return booking;
    }
    const { data, error } = await requireSupabaseAdmin()
      .from('bookings')
      .update({ payment_status: 'paid', status: 'confirmed', stripe_payment_intent: paymentIntentId })
      .eq('id', id)
      .eq('payment_status', 'pending')
      .eq('status', 'pending')
      .select('*')
      .maybeSingle();
    assertPersistentWrite(error);
    return data ? toBooking(data as DatabaseRow) : undefined;
  }

  async recordPaymentForCancelledBooking(id: string, paymentIntentId: string): Promise<Booking | undefined> {
    if (!this.production) {
      const booking = (await this.getMemory()).bookings.find((item) => item.id === id);
      if (!booking || booking.status !== 'cancelled' || booking.paymentStatus !== 'pending') return undefined;
      booking.paymentStatus = 'paid';
      booking.stripePaymentIntentId = paymentIntentId;
      return booking;
    }
    const { data, error } = await requireSupabaseAdmin()
      .from('bookings')
      .update({ payment_status: 'paid', stripe_payment_intent: paymentIntentId })
      .eq('id', id)
      .eq('status', 'cancelled')
      .eq('payment_status', 'pending')
      .select('*')
      .maybeSingle();
    assertPersistentWrite(error);
    return data ? toBooking(data as DatabaseRow) : undefined;
  }

  claimConfirmation = (kind: ConfirmationKind, id: string) => claimConfirmationOp(() => this.getMemory(), kind, id);
  completeConfirmation = (kind: ConfirmationKind, id: string) => completeConfirmationOp(() => this.getMemory(), kind, id);
  releaseConfirmation = (kind: ConfirmationKind, id: string) => releaseConfirmationOp(() => this.getMemory(), kind, id);

  private overlapsActiveBooking(bookings: Booking[], candidate: Booking, ignoreId?: string): boolean {
    const start = timeToMinutes(candidate.startTime);
    const end = start + getReservedMinutesForFlight(candidate.durationMinutes);
    return bookings.some((existing) => {
      if (existing.id === ignoreId || existing.bookingDate !== candidate.bookingDate || existing.status === 'cancelled') return false;
      const existingStart = timeToMinutes(existing.startTime);
      const existingEnd = existingStart + getReservedMinutesForFlight(existing.durationMinutes);
      return start < existingEnd && end > existingStart;
    });
  }

  recordPaymentForVoidedVoucher = (id: string, checkoutSessionId: string) => recordPaymentForVoidedVoucherOp(() => this.getMemory(), id, checkoutSessionId);
  getVouchers = () => getVouchersOp(() => this.getMemory());
  getVoucherByCode = (code: string) => getVoucherByCodeOp(() => this.getMemory(), code);
  getVoucherById = (id: string) => getVoucherByIdOp(() => this.getMemory(), id);
  createPendingVoucher = (data: Omit<GiftVoucher, 'id' | 'code' | 'createdAt' | 'isRedeemed' | 'currentBalanceIls' | 'paymentStatus'>) => createPendingVoucherOp(() => this.getMemory(), data);
  activateVoucherIfPending = (id: string, checkoutSessionId: string) => activateVoucherIfPendingOp(() => this.getMemory(), id, checkoutSessionId);
  cancelPendingVoucher = (id: string) => cancelPendingVoucherOp(() => this.getMemory(), id);
  redeemVoucher = (code: string, amountToDeduct: number) => redeemVoucherOp(() => this.getMemory(), code, amountToDeduct);
  getCorporateInquiries = () => getCorporateInquiriesOp(() => this.getMemory());
  createCorporateInquiry = (data: Omit<CorporateInquiry, 'id' | 'createdAt' | 'status'>) => createCorporateInquiryOp(() => this.getMemory(), data);
  updateInquiryStatus = (id: string, status: CorporateInquiry['status']) => updateInquiryStatusOp(() => this.getMemory(), id, status);
  getGroundSchoolInquiries = () => getGroundSchoolInquiriesOp(() => this.getMemory());
  createGroundSchoolInquiry = (data: Omit<GroundSchoolInquiry, 'id' | 'createdAt' | 'consentAt' | 'status'>) => createGroundSchoolInquiryOp(() => this.getMemory(), data);
  updateGroundSchoolInquiryStatus = (id: string, status: GroundSchoolInquiry['status']) => updateGroundSchoolInquiryStatusOp(() => this.getMemory(), id, status);
  getUser = async (email: string): Promise<UserProfile | undefined> => (await this.getMemory()).users.find((u) => u.email.toLowerCase() === email.toLowerCase());
  getAllUsers = async (): Promise<UserProfile[]> => (await this.getMemory()).users;
  assertBookableStart = (date: string, startTime: string, duration: number) => assertBookableStartOp((d, dur) => this.getAvailableSlots(d, dur), date, startTime, duration);
  assertRescheduleAllowed = (id: string, startTime: string) => assertRescheduleAllowedOp((bid) => this.getBookingById(bid), (d) => this.getBookings(d), id, startTime);
}

const globalStore = globalThis as typeof globalThis & { __simDreamStoreV10?: SimDreamStore };
export const store = globalStore.__simDreamStoreV10 || new SimDreamStore();
globalStore.__simDreamStoreV10 = store;
