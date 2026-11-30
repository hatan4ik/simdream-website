import 'server-only';

import type { FlightSlot } from '@/types';
import { SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { hasDeparted } from '@/lib/scheduler/israel-clock';
import {
  filterCapacityPreservingStarts,
  normalizeWixAvailability,
  type WixCapacityInterval,
  type WixNormalizedAvailability,
} from './capacity-preserving-availability';
import { wixServiceIdFor } from './catalog';
import { listWixAvailability, type WixTimeSlot } from './bookings';
import { listConfirmedWixBookingIntervals, type WixConfirmedBookingInterval } from './bookings-reader';

const AVAILABILITY_PACKAGE_BY_DURATION: Readonly<Record<number, string>> = {
  30: 'pkg-discovery-30',
  45: 'pkg-promo-45',
  60: 'pkg-captain-60',
  90: 'pkg-ultimate-90',
  120: 'pkg-assessment-prep-120',
};

const ISRAEL_TIME_ZONE = 'Asia/Jerusalem';

function localDateTimeParts(instant: string): { date: string; minutes: number } | null {
  const parsed = new Date(instant);
  if (!Number.isFinite(parsed.getTime())) return null;
  const values = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: ISRAEL_TIME_ZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(parsed)
      .map((part) => [part.type, part.value])
  );
  const year = Number(values.year);
  const month = Number(values.month);
  const day = Number(values.day);
  const hour = Number(values.hour);
  const minute = Number(values.minute);
  if (![year, month, day, hour, minute].every(Number.isFinite)) return null;
  return {
    date: `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
    minutes: hour * 60 + minute,
  };
}

function calendarDayDistance(fromDate: string, toDate: string): number {
  return Math.round((Date.parse(`${toDate}T00:00:00Z`) - Date.parse(`${fromDate}T00:00:00Z`)) / 86_400_000);
}

function previousCalendarDate(date: string): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
}

function wixIntervalsOnIsraelDate(
  date: string,
  intervals: readonly WixConfirmedBookingInterval[]
): WixCapacityInterval[] {
  return intervals.flatMap((interval) => {
    const start = localDateTimeParts(interval.startDate);
    const end = localDateTimeParts(interval.endDate);
    if (!start || !end) return [];
    const startMinutes = start.minutes + calendarDayDistance(date, start.date) * 24 * 60;
    const endMinutes = end.minutes + calendarDayDistance(date, end.date) * 24 * 60;
    // Keep only intervals touching the requested Israel day. A prior-day
    // appointment can cross midnight and still needs its local clearance.
    return endMinutes > startMinutes && endMinutes > 0 && startMinutes < 24 * 60
      ? [{ startMinutes, endMinutes }]
      : [];
  });
}

function packageForId(packageId: string) {
  return SIMULATOR_PACKAGES.find((candidate) => candidate.id === packageId) ?? null;
}

function wixCapacityFlightSlot(date: string, packageId: string, candidate: WixNormalizedAvailability): FlightSlot {
  const pkg = packageForId(packageId);
  if (!pkg) throw new Error(`No SimDream package maps to Wix booking package ${packageId}.`);
  const isSaturday = new Date(`${date}T12:00:00Z`).getUTCDay() === 6;
  const isPrimeTime = isSaturday || candidate.startMinutes >= 18 * 60;
  const blockPeriod: FlightSlot['blockPeriod'] =
    candidate.startMinutes < 15 * 60 ? 'morning' : candidate.startMinutes < 18 * 60 ? 'afternoon' : 'evening';
  const available = !hasDeparted(date, candidate.startTime);

  return {
    id: `wix-slot-${date}-${packageId}-${candidate.startTime}`,
    date,
    startTime: candidate.startTime,
    endTime: candidate.endTime,
    // Wix owns the capacity duration. Do not append this app's historical 15m
    // buffer to a native availability interval.
    reservedEndTime: candidate.endTime,
    durationMinutes: candidate.durationMinutes,
    totalReservedMinutes: candidate.durationMinutes,
    available,
    blockPeriod,
    blockLabel: 'Wix availability',
    isPrimeTime,
    dynamicPriceIls: pkg.priceIls,
    basePriceIls: pkg.priceIls,
    yieldPerMinIls: Number((pkg.priceIls / candidate.durationMinutes).toFixed(2)),
    disabledReason: available ? null : 'departed',
    maxAvailableMinutes: candidate.durationMinutes,
  };
}

/**
 * Reads every mapped Wix appointment service and the direct Booking Reader
 * interval projection for one day, then returns the selected package's raw Wix
 * starts after applying the shared capacity-preserving policy. Neither a local
 * booking table nor an inferred availability hole participates in this path.
 */
export interface WixCapacityPreservingSlotsOptions {
  /** Native duration add-ons selected for this package's Time Slots query. */
  selectedAvailabilityAddOnIds?: readonly string[];
  /**
   * The slot Wix signed for a pricing-provider recalculation. Its exact
   * interval is authoritative for that one booking, including native add-ons.
   */
  selectedTimeSlot?: WixTimeSlot;
}

export async function getWixCapacityPreservingSlots(
  date: string,
  packageId: string,
  options: WixCapacityPreservingSlotsOptions = {}
): Promise<FlightSlot[]> {
  const selectedPackage = packageForId(packageId);
  const selectedServiceId = selectedPackage ? wixServiceIdFor(packageId) : null;
  if (!selectedPackage || !selectedServiceId) throw new Error('No Wix availability service maps to the requested package.');
  if (options.selectedTimeSlot && options.selectedAvailabilityAddOnIds?.length) {
    throw new Error('A Wix signed pricing slot cannot be combined with an availability add-on query.');
  }

  const mappedPackages = SIMULATOR_PACKAGES.flatMap((pkg) => {
    const serviceId = wixServiceIdFor(pkg.id);
    return serviceId ? [{ packageId: pkg.id, serviceId }] : [];
  });
  const window = { fromLocalDate: `${date}T00:00:00`, toLocalDate: `${date}T23:59:59` };
  const [availabilityByPackage, confirmedBookings] = await Promise.all([
    Promise.all(
      mappedPackages.map(async ({ packageId: mappedPackageId, serviceId }) => ({
        packageId: mappedPackageId,
        timeSlots: (
          await listWixAvailability({
            serviceId,
            ...window,
            ...(mappedPackageId === packageId && options.selectedAvailabilityAddOnIds?.length
              ? { addOnIds: [...options.selectedAvailabilityAddOnIds] }
              : {}),
          })
        ).timeSlots,
      }))
    ),
    Promise.all([listConfirmedWixBookingIntervals(date), listConfirmedWixBookingIntervals(previousCalendarDate(date))]).then(
      ([today, previousDay]) => [...today, ...previousDay]
    ),
  ]);
  const availability = availabilityByPackage.flatMap(({ packageId: mappedPackageId, timeSlots }) =>
    normalizeWixAvailability(mappedPackageId, timeSlots)
  );
  const selectedCandidates = options.selectedTimeSlot
    ? normalizeWixAvailability(packageId, [options.selectedTimeSlot])
    : undefined;
  if (options.selectedTimeSlot && selectedCandidates?.length !== 1) {
    throw new Error('Wix pricing provider supplied an invalid signed slot interval.');
  }
  const capacityPreserving = filterCapacityPreservingStarts({
    selectedPackageId: packageId,
    date,
    availability,
    selectedCandidates,
    confirmedBookings: wixIntervalsOnIsraelDate(date, confirmedBookings),
  });
  return capacityPreserving.map((candidate) => wixCapacityFlightSlot(date, packageId, candidate));
}

function localDayBounds(date: string): { fromLocalDate: string; toLocalDate: string } {
  return {
    fromLocalDate: `${date}T00:00:00`,
    toLocalDate: `${date}T23:59:59`,
  };
}

export async function listWixBookableSlotsForDuration(date: string, durationMinutes: number): Promise<WixTimeSlot[]> {
  const packageId = AVAILABILITY_PACKAGE_BY_DURATION[durationMinutes];
  const serviceId = packageId ? wixServiceIdFor(packageId) : null;
  if (!serviceId) {
    throw new Error(`No Wix availability service maps to ${durationMinutes} minutes.`);
  }

  const response = await listWixAvailability({ serviceId, ...localDayBounds(date) });
  return response.timeSlots;
}
