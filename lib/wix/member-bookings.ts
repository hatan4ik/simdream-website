import 'server-only';

import { normalizeMemberEmail, type VerifiedMemberIdentity } from '@/lib/auth/member-ownership';
import { SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { cancelResponseBody, UPSTREAM_READ_TIMEOUT_MS } from '@/lib/http/timeouts';
import { ISRAEL_TIME_ZONE, israelTimeOf, israelToday, israelWallClock } from '@/lib/scheduler/israel-clock';
import type { Booking } from '@/types';
import { hasWixBookingsReaderCredentials, queryWixExtendedBookings, warmBookingsReaderAuth } from './bookings-reader';
import { wixServiceIdFor } from './catalog';
import { fetchWixRest } from './http';

const WIX_MEMBER_EVENTS_URL = 'https://www.wixapis.com/calendar/v3/events/memberId';
const WIX_TIME_ZONE = ISRAEL_TIME_ZONE;
const DAY_MS = 24 * 60 * 60 * 1000;
const pad2 = (value: number) => String(value).padStart(2, '0');

type WixMemberBookingScope = Pick<VerifiedMemberIdentity, 'id' | 'email' | 'emailVerified' | 'contactId'>;

interface WixCalendarEvent {
  id?: unknown;
  title?: unknown;
  scheduleName?: unknown;
  status?: unknown;
  start?: { localDate?: unknown; utcDate?: unknown };
  end?: { localDate?: unknown; utcDate?: unknown };
}

interface WixCalendarEventsResponse {
  events?: WixCalendarEvent[];
}

interface WixExtendedBookingItem {
  booking?: {
    id?: unknown;
    status?: unknown;
    startDate?: unknown;
    endDate?: unknown;
    createdDate?: unknown;
    createdBy?: { memberId?: unknown };
    contactDetails?: { contactId?: unknown; email?: unknown };
    bookedEntity?: {
      title?: unknown;
      slot?: { serviceId?: unknown; eventId?: unknown; startDate?: unknown; endDate?: unknown };
    };
  };
}

interface WixExtendedBookingsResponse {
  extendedBookings?: WixExtendedBookingItem[];
}

function localDateTimeInIsrael(date: Date): string {
  const c = israelWallClock(date);
  return `${String(c.year).padStart(4, '0')}-${pad2(c.month)}-${pad2(c.day)}T${pad2(c.hour)}:${pad2(c.minute)}:${pad2(c.second)}`;
}

function dateParts(value: unknown): { date: string; time: string; timestamp: number } | null {
  if (typeof value !== 'string') return null;
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})(?::\d{2}(?:\.\d+)?)?$/.exec(value);
  if (!match) return null;
  const [year, month, day] = match[1].split('-').map(Number);
  const [hour, minute] = match[2].split(':').map(Number);
  return { date: match[1], time: match[2], timestamp: Date.UTC(year, month - 1, day, hour, minute) };
}

function isoDatePartsInIsrael(value: unknown): { date: string; time: string; timestamp: number } | null {
  if (typeof value !== 'string' || !value.trim()) return null;
  const parsed = new Date(value);
  const timestamp = parsed.getTime();
  if (Number.isNaN(timestamp)) return null;
  return { date: israelToday(parsed), time: israelTimeOf(parsed), timestamp };
}

function packageByServiceId(): Map<string, { id: string; title: string }> {
  const map = new Map<string, { id: string; title: string }>();
  for (const pkg of SIMULATOR_PACKAGES) {
    const serviceId = wixServiceIdFor(pkg.id);
    if (serviceId) map.set(serviceId, { id: pkg.id, title: pkg.title });
  }
  return map;
}

function isOwnedByVerifiedMember(
  booking: NonNullable<WixExtendedBookingItem['booking']>,
  member: WixMemberBookingScope
): boolean {
  if (member.contactId && typeof booking.contactDetails?.contactId === 'string' && booking.contactDetails.contactId === member.contactId) {
    return true;
  }
  if (typeof booking.contactDetails?.email === 'string' && normalizeMemberEmail(booking.contactDetails.email) === normalizeMemberEmail(member.email)) {
    return true;
  }
  if (typeof booking.createdBy?.memberId === 'string' && booking.createdBy.memberId === member.id) {
    return true;
  }
  return false;
}

function normalizeWixBookingStatus(raw: unknown): Booking['status'] | null {
  const status = typeof raw === 'string' ? raw.trim().toUpperCase() : '';
  if (status === 'CANCELED' || status === 'CANCELLED' || status === 'DECLINED') return 'cancelled';
  if (status === 'PENDING' || status === 'TENTATIVE') return 'pending';
  if (status === 'CONFIRMED') return 'confirmed';
  return null;
}

interface ReaderBookingsResult {
  bookings: Booking[];
  activeEventIds: Set<string>;
  cancelledEventIds: Set<string>;
  cancelledSlotKeys: Set<string>;
  ok: boolean;
}

const slotKeyOf = (bookingDate: string, startTime: string, endTime: string): string =>
  `${bookingDate}|${startTime}|${endTime}`;

async function listMemberExtendedBookings(member: WixMemberBookingScope): Promise<ReaderBookingsResult> {
  const emptyResult = (ok: boolean): ReaderBookingsResult => ({
    bookings: [],
    activeEventIds: new Set(),
    cancelledEventIds: new Set(),
    cancelledSlotKeys: new Set(),
    ok,
  });
  const withNonDraftFilter = (predicate: Record<string, unknown>): Record<string, unknown> => ({
    $and: [predicate, { 'booking.status': { $ne: 'CREATED' } }],
  });
  const filters: Record<string, unknown>[] = [];
  if (member.contactId) {
    filters.push(withNonDraftFilter({ 'booking.contactDetails.contactId': { $eq: member.contactId } }));
  }
  const rawEmail = member.email.trim();
  const normalizedEmail = normalizeMemberEmail(rawEmail);
  if (normalizedEmail) {
    filters.push(withNonDraftFilter({ 'booking.contactDetails.email': { $eq: normalizedEmail } }));
    if (rawEmail !== normalizedEmail) {
      filters.push(withNonDraftFilter({ 'booking.contactDetails.email': { $eq: rawEmail } }));
    }
  }
  if (member.id) {
    filters.push(withNonDraftFilter({ 'booking.createdBy.memberId': { $eq: member.id } }));
  }
  if (filters.length === 0) return emptyResult(false);

  try {
    await warmBookingsReaderAuth();
  } catch (error) {
    console.warn('Wix member bookings reader auth warm-up failed', error instanceof Error ? error.name : 'unknown');
    return emptyResult(false);
  }
  const settled = await Promise.allSettled(filters.map((filter) => queryWixExtendedBookings(filter, 100)));
  const packages = packageByServiceId();
  const seen = new Set<string>();
  const activeEventIds = new Set<string>();
  const cancelledEventIds = new Set<string>();
  const cancelledSlotKeys = new Set<string>();
  const bookings: Booking[] = [];
  let allSucceeded = true;
  let anySucceeded = false;

  for (const result of settled) {
    if (result.status !== 'fulfilled') {
      allSucceeded = false;
      console.warn('Wix member bookings reader filter failed', result.reason instanceof Error ? result.reason.name : 'unknown');
      continue;
    }
    anySucceeded = true;
    const payload = result.value as WixExtendedBookingsResponse | null;
    const items = Array.isArray(payload?.extendedBookings) ? payload.extendedBookings : [];
    for (const item of items) {
      const booking = item?.booking;
      if (!booking || !isOwnedByVerifiedMember(booking, member)) continue;
      const id = typeof booking.id === 'string' ? booking.id : '';
      // Allowlist real booking statuses so unpaid CREATED drafts, WAITING_LIST entries,
      // and unknown states never appear as confirmed flights on /dashboard.
      const normalizedStatus = normalizeWixBookingStatus(booking.status);
      if (!id || seen.has(id) || !normalizedStatus) continue;
      const startIso = booking.startDate ?? booking.bookedEntity?.slot?.startDate;
      const endIso = booking.endDate ?? booking.bookedEntity?.slot?.endDate;
      const start = isoDatePartsInIsrael(startIso);
      const end = isoDatePartsInIsrael(endIso);
      if (!start || !end) continue;
      seen.add(id);

      const eventId = typeof booking.bookedEntity?.slot?.eventId === 'string' ? booking.bookedEntity.slot.eventId.trim() : '';
      // Track canceled bookings so a lagging Calendar V3 event can never resurrect them,
      // then omit canceled flights from the pilot dashboard projection.
      if (normalizedStatus === 'cancelled') {
        if (eventId) cancelledEventIds.add(eventId);
        cancelledSlotKeys.add(slotKeyOf(start.date, start.time, end.time));
        continue;
      }
      if (eventId) activeEventIds.add(eventId);

      const serviceId = typeof booking.bookedEntity?.slot?.serviceId === 'string' ? booking.bookedEntity.slot.serviceId : '';
      const mappedPkg = serviceId ? packages.get(serviceId) : undefined;
      const entityTitle = typeof booking.bookedEntity?.title === 'string' ? booking.bookedEntity.title.trim() : '';
      const durationMinutes = Math.max(0, Math.round((end.timestamp - start.timestamp) / 60_000));
      bookings.push({
        id,
        source: 'wix',
        bookingReference: `SD-${id.slice(0, 8).toUpperCase()}`,
        packageId: mappedPkg?.id ?? 'wix-booking',
        packageTitle: mappedPkg?.title ?? (entityTitle || 'Sim Dream flight session'),
        durationMinutes,
        bookingDate: start.date,
        startTime: start.time,
        endTime: end.time,
        pilotName: 'Sim Dream member',
        pilotEmail: '',
        pilotPhone: '',
        experienceLevel: 'beginner',
        addons: [],
        subtotalIls: 0,
        discountIls: 0,
        totalIls: 0,
        status: normalizedStatus,
        paymentStatus: 'pending',
        paymentMethod: 'desk',
        createdAt: typeof booking.createdDate === 'string' ? booking.createdDate : typeof startIso === 'string' ? startIso : `${start.date}T${start.time}:00`,
      });
    }
  }

  return {
    bookings,
    activeEventIds,
    cancelledEventIds,
    cancelledSlotKeys,
    ok: allSucceeded || anySucceeded,
  };
}

async function listEventsInRange(
  accessToken: string,
  from: Date,
  to: Date
): Promise<WixCalendarEvent[]> {
  // Wix documents `me` specifically for the currently authenticated member.
  // It prevents an application-side member ID from ever widening the result set.
  const url = new URL(`${WIX_MEMBER_EVENTS_URL}/me`);
  url.searchParams.set('fromLocalDate', localDateTimeInIsrael(from));
  url.searchParams.set('toLocalDate', localDateTimeInIsrael(to));
  url.searchParams.set('timeZone', WIX_TIME_ZONE);
  const response = await fetchWixRest(url, {
    headers: { Authorization: accessToken },
    cache: 'no-store',
    timeoutMs: UPSTREAM_READ_TIMEOUT_MS,
  });
  if (!response.ok) {
    await cancelResponseBody(response);
    throw new Error('Wix member calendar is unavailable.');
  }
  const payload = (await response.json()) as WixCalendarEventsResponse;
  return Array.isArray(payload.events) ? payload.events : [];
}

async function listCalendarMemberBookings(accessToken: string, now: Date): Promise<Booking[]> {
  const midFuture = new Date(now.getTime() + 185 * DAY_MS);
  const [past, futureNear, futureFar] = await Promise.all([
    listEventsInRange(accessToken, new Date(now.getTime() - 364 * DAY_MS), now),
    listEventsInRange(accessToken, now, midFuture),
    listEventsInRange(accessToken, midFuture, new Date(now.getTime() + 370 * DAY_MS)),
  ]);
  const seen = new Set<string>();
  const bookings: Booking[] = [];

  for (const event of [...past, ...futureNear, ...futureFar]) {
    const id = typeof event.id === 'string' ? event.id : '';
    const start = dateParts(event.start?.localDate);
    const end = dateParts(event.end?.localDate);
    const status = event.status === undefined ? 'confirmed' : normalizeWixBookingStatus(event.status);
    if (!id || seen.has(id) || !start || !end || !status || status === 'cancelled') continue;
    seen.add(id);
    const title = typeof event.scheduleName === 'string' && event.scheduleName.trim()
      ? event.scheduleName.trim()
      : typeof event.title === 'string' && event.title.trim()
      ? event.title.trim()
      : 'Sim Dream flight session';
    const durationMinutes = Math.max(0, Math.round((end.timestamp - start.timestamp) / 60_000));
    bookings.push({
      id,
      source: 'wix',
      bookingReference: `SD-${id.slice(0, 8).toUpperCase()}`,
      packageId: 'wix-booking',
      packageTitle: title,
      durationMinutes,
      bookingDate: start.date,
      startTime: start.time,
      endTime: end.time,
      pilotName: 'Sim Dream member',
      pilotEmail: '',
      pilotPhone: '',
      experienceLevel: 'beginner',
      addons: [],
      subtotalIls: 0,
      discountIls: 0,
      totalIls: 0,
      status,
      // Calendar confirms a session, not its payment. Keep finance and
      // receipts out of this projection until an order-specific Wix adapter
      // proves them from the authoritative order/payment record.
      paymentStatus: 'pending',
      paymentMethod: 'desk',
      createdAt: typeof event.start?.utcDate === 'string' ? event.start.utcDate : `${start.date}T${start.time}:00`,
    });
  }
  return bookings;
}

/**
 * Returns only the signed-in Wix member's appointments. Combines Wix Bookings
 * Reader V2 (for bookings linked by verified contactId, email, or createdBy.memberId)
 * with Wix Calendar V3 (`memberId/me`), deduplicating by ID and Israel slot window.
 */
export async function listWixMemberBookings(
  accessToken: string,
  now = new Date(),
  member?: WixMemberBookingScope
): Promise<Booking[]> {
  const canQueryReader = Boolean(member?.emailVerified && hasWixBookingsReaderCredentials());
  const emptyReader: ReaderBookingsResult = {
    bookings: [],
    activeEventIds: new Set(),
    cancelledEventIds: new Set(),
    cancelledSlotKeys: new Set(),
    ok: false,
  };
  const [readerResult, calendarResult] = await Promise.all([
    canQueryReader && member ? listMemberExtendedBookings(member) : Promise.resolve(emptyReader),
    listCalendarMemberBookings(accessToken, now).then(
      (bookings) => ({ bookings, ok: true as const }),
      (error: unknown) => ({ bookings: [] as Booking[], ok: false as const, error })
    ),
  ]);

  if (!calendarResult.ok && !readerResult.ok) {
    throw calendarResult.error instanceof Error ? calendarResult.error : new Error('Wix member calendar is unavailable.');
  }

  const seenIds = new Set<string>([...readerResult.activeEventIds, ...readerResult.cancelledEventIds]);
  const seenReaderSlots = new Set<string>(readerResult.cancelledSlotKeys);
  const merged: Booking[] = [];
  // Keep every distinct active booking ID from Bookings Reader V2 so a canceled
  // booking can never hide a later confirmed rebooking on the same date and time.
  for (const booking of readerResult.bookings) {
    if (seenIds.has(booking.id)) continue;
    seenIds.add(booking.id);
    seenReaderSlots.add(slotKeyOf(booking.bookingDate, booking.startTime, booking.endTime));
    merged.push(booking);
  }
  for (const booking of calendarResult.bookings) {
    const slotKey = slotKeyOf(booking.bookingDate, booking.startTime, booking.endTime);
    if (seenIds.has(booking.id) || seenReaderSlots.has(slotKey)) continue;
    seenIds.add(booking.id);
    merged.push(booking);
  }

  return merged.sort((a, b) => `${a.bookingDate}${a.startTime}`.localeCompare(`${b.bookingDate}${b.startTime}`));
}
