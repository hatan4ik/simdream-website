import 'server-only';

import { israelWallClock } from '@/lib/scheduler/israel-clock';
import { getWixCapacityPreservingSlots } from './availability-adapter';

// RFC 3339 with an explicit offset: without one an instant cannot be placed on the Israel clock.
const RFC3339_INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/i;
const pad2 = (value: number) => String(value).padStart(2, '0');

/** A Wix departure projected onto SimDream's Israel business clock. */
export interface WixCapacityDeparture {
  flightDate: string;
  startTime: string;
  /** The registry tariff decision: Saturday, or 18:00 onward. */
  isPrimeTime: boolean;
}

/** The Israel flight date and HH:MM of an RFC 3339 instant; null without an explicit offset or off a whole minute. */
export function wixDepartureFromStartDate(startDate: string | undefined): WixCapacityDeparture | null {
  if (!startDate || !RFC3339_INSTANT.test(startDate)) return null;
  const time = new Date(startDate);
  if (!Number.isFinite(time.getTime()) || time.getTime() % 60_000 !== 0) return null;
  const c = israelWallClock(time);
  if (![c.year, c.month, c.day, c.hour, c.minute].every(Number.isFinite)) return null;
  const flightDate = `${String(c.year).padStart(4, '0')}-${pad2(c.month)}-${pad2(c.day)}`;
  const isSaturday = new Date(Date.UTC(c.year, c.month - 1, c.day)).getUTCDay() === 6;
  return {
    flightDate,
    startTime: `${pad2(c.hour)}:${pad2(c.minute)}`,
    isPrimeTime: isSaturday || c.hour >= 18,
  };
}

/**
 * Projects Wix's signed start/end instants onto the Israel appointment clock.
 * The provider owns this interval, so we must not substitute a base service
 * duration when native add-ons extend the booking.
 */
function signedWixTimeSlot(startDate: string | undefined, endDate: string | undefined) {
  const start = wixDepartureFromStartDate(startDate);
  const end = wixDepartureFromStartDate(endDate);
  if (!start || !end || !startDate || !endDate || Date.parse(endDate) <= Date.parse(startDate)) return null;
  return {
    localStartDate: `${start.flightDate}T${start.startTime}:00`,
    localEndDate: `${end.flightDate}T${end.startTime}:00`,
    bookable: true,
  };
}

/**
 * The pricing provider accepts a new unconfirmed (`CREATED`) booking only if
 * the live shared capacity policy offers that exact start. It never
 * reconstructs bookings from holes in Time Slots and never falls back to a
 * fixed timetable. Both `CONFIRMED` and `PENDING` native bookings already hold
 * the single simulator resource in Wix Bookings, so they are priced from their
 * Wix start rather than treated as a new availability request.
 */
export async function offeredWixDepartureFor(
  packageId: string,
  startDate: string | undefined,
  bookingStatus: string | undefined,
  endDate?: string
): Promise<WixCapacityDeparture | null> {
  const departure = wixDepartureFromStartDate(startDate);
  if (!departure) return null;
  const normalizedStatus = bookingStatus?.trim().toUpperCase();
  if (normalizedStatus === 'CONFIRMED' || normalizedStatus === 'PENDING') return departure;

  const selectedTimeSlot = endDate === undefined ? undefined : signedWixTimeSlot(startDate, endDate);
  // An end date is part of the provider's signed slot. Reject malformed data
  // rather than silently repricing a native 90/120-minute booking as its base.
  if (endDate !== undefined && !selectedTimeSlot) return null;
  const offered = selectedTimeSlot
    ? await getWixCapacityPreservingSlots(departure.flightDate, packageId, { selectedTimeSlot })
    : await getWixCapacityPreservingSlots(departure.flightDate, packageId);
  const slot = offered.find((candidate) => candidate.available && candidate.startTime === departure.startTime);
  return slot ? { ...departure, isPrimeTime: slot.isPrimeTime } : null;
}
