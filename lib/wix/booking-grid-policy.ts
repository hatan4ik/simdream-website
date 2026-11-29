import 'server-only';

import { getWixCapacityPreservingSlots } from './availability-adapter';

// The simulator runs on the Israel wall clock (lib/scheduler/israel-clock.ts).
const ISRAEL_TIME_ZONE = 'Asia/Jerusalem';
// RFC 3339 with an explicit offset: without one an instant cannot be placed on the Israel clock.
const RFC3339_INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/i;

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
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: ISRAEL_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    weekday: 'short',
    hourCycle: 'h23',
  }).formatToParts(time);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((candidate) => candidate.type === type)?.value;
  const year = part('year');
  const month = part('month');
  const day = part('day');
  const hour = part('hour');
  const minute = part('minute');
  if (!year || !month || !day || !hour || !minute) return null;
  return {
    flightDate: `${year}-${month}-${day}`,
    startTime: `${hour}:${minute}`,
    isPrimeTime: part('weekday') === 'Sat' || Number(hour) >= 18,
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
 * The pricing provider accepts an unconfirmed booking only if the live shared
 * capacity policy offers that exact start. It never reconstructs bookings from
 * holes in Time Slots and never falls back to a fixed timetable. A confirmed
 * native booking is already a final Wix state, so it is priced from its Wix
 * start rather than treated as a new availability request.
 */
export async function offeredWixDepartureFor(
  packageId: string,
  startDate: string | undefined,
  bookingStatus: string | undefined,
  endDate?: string
): Promise<WixCapacityDeparture | null> {
  const departure = wixDepartureFromStartDate(startDate);
  if (!departure) return null;
  if (bookingStatus === 'CONFIRMED') return departure;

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
