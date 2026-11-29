import 'server-only';

import type { FlightSlot } from '@/types';
import { SIMULATOR_PACKAGES } from '@/lib/db/seed-data';
import { generateKantorovichSlots } from '@/lib/scheduler/kantorovich-engine';
import { getWixBackedKantorovichSlots } from './availability-adapter';
import { listWixAvailability, type WixTimeSlot } from './bookings';

/**
 * Which departures a Wix-created booking may sit on (AGENTS.md §4).
 *
 * The browser creates Wix bookings itself, so a caller can ask Wix for any start Wix offers, and the
 * Wix Bookings Pricing provider refuses to price an unconfirmed booking on a start the calendar would
 * not show (`offeredWixDepartureFor`, which also names the two cases judged by the empty-day grid). The calendar, the checkout resolver and the provider all take their
 * list from `getWixBackedKantorovichSlots`, so they cannot drift. On an empty day that list is the
 * strict grid below; with bookings it re-anchors on them.
 */

// The simulator runs on the Israel wall clock (lib/scheduler/israel-clock.ts).
const ISRAEL_TIME_ZONE = 'Asia/Jerusalem';
// RFC 3339 with an explicit offset: without one an instant cannot be placed on the Israel clock.
const RFC3339_INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/i;

/** Every departure the zero-waste engine plans for the package on an empty Israel day; none for an unknown package. */
export function strictWixGridSlots(packageId: string, flightDate: string): FlightSlot[] {
  const pkg = SIMULATOR_PACKAGES.find((candidate) => candidate.id === packageId);
  return pkg ? generateKantorovichSlots(flightDate, pkg.durationMinutes, []) : [];
}

function openStrictGridSlot(packageId: string, flightDate: string, startTime: string): FlightSlot | undefined {
  return strictWixGridSlots(packageId, flightDate).find((slot) => slot.available && slot.startTime === startTime);
}

/** True when `startTime` (HH:MM, Israel wall clock) is an open departure of that grid on `flightDate`. */
export function isOnStrictWixGrid(packageId: string, flightDate: string, startTime: string): boolean {
  return openStrictGridSlot(packageId, flightDate, startTime) !== undefined;
}

/** The Israel flight date and HH:MM of an RFC 3339 instant; null without an explicit offset or off a whole minute. */
function israelDepartureOf(instant: string): { flightDate: string; startTime: string } | null {
  if (!RFC3339_INSTANT.test(instant)) return null;
  const time = new Date(instant);
  if (!Number.isFinite(time.getTime()) || time.getTime() % 60_000 !== 0) return null;
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: ISRAEL_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(time);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((candidate) => candidate.type === type)?.value;
  return {
    flightDate: `${part('year')}-${part('month')}-${part('day')}`,
    startTime: `${part('hour')}:${part('minute')}`,
  };
}

/** An open departure of the strict grid, placed on the Israel wall clock. */
export interface StrictWixGridDeparture {
  flightDate: string;
  startTime: string;
  /** The scheduler's own tariff decision for this departure: Saturday, or 18:00 onward. */
  isPrimeTime: boolean;
}

/**
 * The pricing provider's reading of a Wix slot `startDate` (an RFC 3339 instant): the open grid
 * departure it lands on, or null when it lands on none. The Israel date and time, and so the flight
 * date and the tariff, come from the instant itself, never from the booking's `timezone` label,
 * which the browser sets.
 */
export function strictWixGridDepartureFor(packageId: string, startDate: string | undefined): StrictWixGridDeparture | null {
  const departure = startDate ? israelDepartureOf(startDate) : null;
  const slot = departure ? openStrictGridSlot(packageId, departure.flightDate, departure.startTime) : undefined;
  return departure && slot ? { ...departure, isPrimeTime: slot.isPrimeTime } : null;
}

/**
 * The departure the provider may price: a start the calendar offers now, re-anchored on the bookings
 * Wix holds. Null for any other start, including an empty-day grid start the bookings have moved.
 *
 * Two cases read the empty-day grid instead, never anything looser than it:
 * - a booking Wix reports as `CONFIRMED` already occupies its own start, so Wix no longer lists it;
 * - Wix availability cannot be read. A grid start is then priced (and logged); any other start throws,
 *   so the route answers 503, never "off the grid".
 */
export async function offeredWixDepartureFor(
  packageId: string,
  serviceId: string,
  startDate: string | undefined,
  bookingStatus: string | undefined
): Promise<StrictWixGridDeparture | null> {
  const gridDeparture = strictWixGridDepartureFor(packageId, startDate);
  if (bookingStatus === 'CONFIRMED') return gridDeparture;

  const departure = startDate ? israelDepartureOf(startDate) : null;
  const pkg = SIMULATOR_PACKAGES.find((candidate) => candidate.id === packageId);
  if (!departure || !pkg) return null;
  const { flightDate, startTime } = departure;

  let timeSlots: WixTimeSlot[];
  try {
    ({ timeSlots } = await listWixAvailability({
      serviceId,
      fromLocalDate: `${flightDate}T00:00:00`,
      toLocalDate: `${flightDate}T23:59:59`,
    }));
  } catch (error) {
    if (!gridDeparture) throw error;
    console.warn(
      'Wix availability unavailable; pricing an empty-day grid start',
      error instanceof Error ? error.message : 'unknown error'
    );
    return gridDeparture;
  }
  const offered = await getWixBackedKantorovichSlots(flightDate, pkg.durationMinutes, timeSlots);
  const slot = offered.find((candidate) => candidate.available && candidate.startTime === startTime);
  return slot ? { ...departure, isPrimeTime: slot.isPrimeTime } : null;
}
