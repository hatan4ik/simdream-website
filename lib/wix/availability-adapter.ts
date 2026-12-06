import 'server-only';

import type { FlightSlot } from '@/types';
import { SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { hasDeparted, israelDateMinutes } from '@/lib/scheduler/israel-clock';
import {
  getDayOperatingConfig,
  is45MinutePromoDay,
} from '@/lib/scheduler/kantorovich-engine';
import {
  filterCapacityPreservingStarts,
  mergeOpenIntervals,
  normalizeWixAvailability,
  type WixCapacityInterval,
  type WixNormalizedAvailability,
} from './capacity-preserving-availability';
export { mergeOpenIntervals };
import { UPSTREAM_READ_TIMEOUT_MS } from '@/lib/http/timeouts';
import { wixServiceIdFor } from './catalog';
import { warmWixVisitorAuth } from './client';
import { listWixAvailability, type WixTimeSlot } from './bookings';
import { listConfirmedWixBookingIntervals, type WixConfirmedBookingInterval } from './bookings-reader';

const SUMMARY_DURATIONS = [30, 45, 60, 90, 120] as const;

function calendarDayDistance(fromDate: string, toDate: string): number {
  return Math.round((Date.parse(`${toDate}T00:00:00Z`) - Date.parse(`${fromDate}T00:00:00Z`)) / 86_400_000);
}

function wixIntervalsOnIsraelDate(
  date: string,
  intervals: readonly WixConfirmedBookingInterval[]
): WixCapacityInterval[] {
  return intervals.flatMap((interval) => {
    const startMs = Date.parse(interval.startDate);
    const endMs = Date.parse(interval.endDate);
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) return [];
    const start = israelDateMinutes(interval.startDate);
    const end = israelDateMinutes(interval.endDate);
    if (!start || !end) return [];
    const startMinutes = start.minutes + calendarDayDistance(date, start.date) * 24 * 60;
    let endMinutes = end.minutes + calendarDayDistance(date, end.date) * 24 * 60;
    // Across Israel autumn DST fall-back (01:00–02:00 repeated), local wall-clock end can be <= start;
    // preserve the true UTC duration so confirmed overnight intervals are never dropped.
    if (endMinutes <= startMinutes) {
      endMinutes = startMinutes + Math.max(1, Math.round((endMs - startMs) / 60_000));
    }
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

const WIX_NEXT_BOOKING_CLEARANCE_MINUTES = 15;

export function computeWixMaxAvailableMinutes(
  date: string,
  candidate: Pick<WixNormalizedAvailability, 'startMinutes' | 'endMinutes' | 'durationMinutes'>,
  confirmedBookings: readonly WixCapacityInterval[],
  dayCloseMinutes?: number,
  openIntervals?: readonly WixCapacityInterval[]
): number {
  const configuredClose = getDayOperatingConfig(date).closeMinutes;
  let closeMinutes =
    typeof dayCloseMinutes === 'number' && dayCloseMinutes > 0
      ? Math.min(configuredClose, dayCloseMinutes)
      : configuredClose;
  if (openIntervals && openIntervals.length > 0) {
    const enclosing = openIntervals.find(
      (interval) => candidate.startMinutes >= interval.startMinutes && candidate.endMinutes <= interval.endMinutes
    );
    if (enclosing) {
      closeMinutes = Math.min(closeMinutes, enclosing.endMinutes);
    }
  }
  let nextBookingStart = Number.POSITIVE_INFINITY;
  for (const interval of confirmedBookings) {
    if (interval.startMinutes >= candidate.endMinutes && interval.startMinutes < nextBookingStart) {
      nextBookingStart = interval.startMinutes;
    }
  }
  const hardCeiling = Math.min(closeMinutes, nextBookingStart - WIX_NEXT_BOOKING_CLEARANCE_MINUTES);
  return Math.max(candidate.durationMinutes, hardCeiling - candidate.startMinutes);
}

function wixCapacityFlightSlot(
  date: string,
  packageId: string,
  candidate: WixNormalizedAvailability,
  confirmedBookings: readonly WixCapacityInterval[],
  dayCloseMinutes?: number,
  openIntervals?: readonly WixCapacityInterval[]
): FlightSlot {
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
    maxAvailableMinutes: computeWixMaxAvailableMinutes(date, candidate, confirmedBookings, dayCloseMinutes, openIntervals),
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
  /**
   * Pre-fetched Time Slots (or an in-flight Promise) for the selected package (with its active add-ons)
   * so checkout preflight does not re-query the exact same Wix service twice and can overlap reads.
   */
  preloadedSelectedTimeSlots?: readonly WixTimeSlot[] | Promise<readonly WixTimeSlot[]>;
  /**
   * Pre-fetched base (add-on-free) Time Slots (or an in-flight Promise) for the selected package so
   * add-on checkout preflight does not re-query the base service a second time.
   */
  preloadedBaseSelectedTimeSlots?: readonly WixTimeSlot[] | Promise<readonly WixTimeSlot[]>;
  /**
   * Enables short-lived (20s) in-process caching + concurrent request coalescing
   * for public calendar reads (`GET /api/slots`). Never enabled for checkout or
   * pricing-provider verification.
   */
  useCache?: boolean;
}

const SELLABLE_ONLINE_DURATIONS = new Set([30, 45, 60, 90, 120]);
const CAPACITY_CACHE_TTL_MS = 20_000;
const CAPACITY_CACHE_MAX_ENTRIES = 128;

interface CacheEntry<T> {
  expiresAtMs: number;
  value: T;
}

const confirmedBookingsCache = new Map<string, CacheEntry<WixConfirmedBookingInterval[]>>();
const serviceTimeSlotsCache = new Map<string, CacheEntry<WixTimeSlot[]>>();

/** Test seam: clears the short-TTL Wix availability caches. */
export function resetWixAvailabilityCacheForTests(): void {
  confirmedBookingsCache.clear();
  serviceTimeSlotsCache.clear();
}

function pruneCache<T>(cache: Map<string, CacheEntry<T>>, nowMs: number): void {
  for (const [key, entry] of cache) {
    if (entry.expiresAtMs <= nowMs) cache.delete(key);
  }
  while (cache.size >= CAPACITY_CACHE_MAX_ENTRIES) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey === undefined) break;
    cache.delete(oldestKey);
  }
}

/**
 * Plain-value TTL cache only (never shares in-flight `fetch()` Promises across requests,
 * which throws cross-request I/O errors in Cloudflare Workers `workerd`).
 */
async function readCached<T>(
  cache: Map<string, CacheEntry<T>>,
  key: string,
  loader: () => Promise<T>
): Promise<T> {
  const nowMs = Date.now();
  const cached = cache.get(key);
  if (cached && cached.expiresAtMs > nowMs) return cached.value;
  const value = await loader();
  const finishedMs = Date.now();
  pruneCache(cache, finishedMs);
  cache.set(key, { expiresAtMs: finishedMs + CAPACITY_CACHE_TTL_MS, value });
  return value;
}

function representativePackagesFor(
  date: string,
  selectedPackageId: string,
  selectedServiceId: string,
  selectedDurationMinutes: number
): Array<{ packageId: string; serviceId: string; durationMinutes: number }> {
  const promoDay = is45MinutePromoDay(date);
  const seenDurations = new Set<number>();
  const targets: Array<{ packageId: string; serviceId: string; durationMinutes: number }> = [];
  if (selectedPackageId !== 'pkg-promo-45' || promoDay) {
    seenDurations.add(selectedDurationMinutes);
    targets.push({ packageId: selectedPackageId, serviceId: selectedServiceId, durationMinutes: selectedDurationMinutes });
  }
  for (const pkg of SIMULATOR_PACKAGES) {
    if (!SELLABLE_ONLINE_DURATIONS.has(pkg.durationMinutes)) continue;
    if (pkg.id === 'pkg-promo-45' && !promoDay) continue;
    if (seenDurations.has(pkg.durationMinutes)) continue;
    const serviceId = wixServiceIdFor(pkg.id);
    if (!serviceId) continue;
    seenDurations.add(pkg.durationMinutes);
    targets.push({ packageId: pkg.id, serviceId, durationMinutes: pkg.durationMinutes });
  }
  return targets;
}

function summarizeSlots(slots: readonly FlightSlot[]): { availableCount: number; minPriceIls: number } {
  const available = slots.filter((slot) => slot.available);
  return {
    availableCount: available.length,
    minPriceIls: available.length ? Math.min(...available.map((slot) => slot.dynamicPriceIls || slot.basePriceIls)) : 0,
  };
}

export interface WixCapacitySlotsWithSummary {
  slots: FlightSlot[];
  durationAvailability: Record<number, { availableCount: number; minPriceIls: number }>;
}

async function computeWixCapacityBundle(
  date: string,
  packageId: string,
  selectedServiceId: string,
  selectedDurationMinutes: number,
  options: WixCapacityPreservingSlotsOptions,
  includeSummary: boolean
): Promise<WixCapacitySlotsWithSummary> {
  const canCache =
    options.useCache === true &&
    !options.selectedTimeSlot &&
    !options.preloadedSelectedTimeSlots &&
    !options.preloadedBaseSelectedTimeSlots;
  const targetPackages = representativePackagesFor(date, packageId, selectedServiceId, selectedDurationMinutes);
  const window = { fromLocalDate: `${date}T00:00:00`, toLocalDate: `${date}T23:59:59` };
  const activeAddOnIds = options.selectedAvailabilityAddOnIds?.length
    ? [...options.selectedAvailabilityAddOnIds]
    : [];
  const loadExtendedSelected = async (): Promise<readonly WixTimeSlot[] | null> => {
    if (activeAddOnIds.length === 0) return null;
    if (options.preloadedSelectedTimeSlots) return await options.preloadedSelectedTimeSlots;
    const load = async () =>
      (await listWixAvailability({ serviceId: selectedServiceId, ...window, addOnIds: activeAddOnIds })).timeSlots;
    return canCache
      ? readCached(
          serviceTimeSlotsCache,
          `${date}|${selectedServiceId}|${[...activeAddOnIds].sort().join(',')}`,
          load
        )
      : load();
  };
  await warmWixVisitorAuth(UPSTREAM_READ_TIMEOUT_MS);
  const [availabilityByPackage, extendedSelectedTimeSlots, confirmedBookings] = await Promise.all([
    Promise.all(
      targetPackages.map(async ({ packageId: mappedPackageId, serviceId }) => {
        if (mappedPackageId === packageId) {
          if (options.preloadedBaseSelectedTimeSlots) {
            return { packageId: mappedPackageId, timeSlots: await options.preloadedBaseSelectedTimeSlots };
          }
          if (activeAddOnIds.length === 0 && options.preloadedSelectedTimeSlots) {
            return { packageId: mappedPackageId, timeSlots: await options.preloadedSelectedTimeSlots };
          }
        }
        const load = async () => (await listWixAvailability({ serviceId, ...window })).timeSlots;
        const timeSlots = canCache
          ? await readCached(serviceTimeSlotsCache, `${date}|${serviceId}|`, load)
          : await load();
        return { packageId: mappedPackageId, timeSlots };
      })
    ),
    loadExtendedSelected(),
    canCache
      ? readCached(confirmedBookingsCache, date, () =>
          listConfirmedWixBookingIntervals(date, { includePreviousDay: true })
        )
      : listConfirmedWixBookingIntervals(date, { includePreviousDay: true }),
  ]);
  const availability = availabilityByPackage.flatMap(({ packageId: mappedPackageId, timeSlots }) =>
    normalizeWixAvailability(mappedPackageId, timeSlots)
  );
  const openIntervals = mergeOpenIntervals(availability);
  const dayCloseMinutes = openIntervals.at(-1)?.endMinutes;
  const extendedSelectedAvailability = extendedSelectedTimeSlots
    ? normalizeWixAvailability(packageId, extendedSelectedTimeSlots)
    : undefined;
  const selectedCandidates = options.selectedTimeSlot
    ? normalizeWixAvailability(packageId, [options.selectedTimeSlot])
    : undefined;
  if (options.selectedTimeSlot && selectedCandidates?.length !== 1) {
    throw new Error('Wix pricing provider supplied an invalid signed slot interval.');
  }
  const dayBookings = wixIntervalsOnIsraelDate(date, confirmedBookings);
  const capacityPreserving = filterCapacityPreservingStarts({
    selectedPackageId: packageId,
    date,
    availability,
    extendedSelectedAvailability,
    selectedCandidates,
    confirmedBookings: dayBookings,
  });
  const slots = capacityPreserving.map((candidate) =>
    wixCapacityFlightSlot(date, packageId, candidate, dayBookings, dayCloseMinutes, openIntervals)
  );

  const durationAvailability: Record<number, { availableCount: number; minPriceIls: number }> = {};
  if (includeSummary) {
    for (const duration of SUMMARY_DURATIONS) {
      const target = targetPackages.find((item) => item.durationMinutes === duration);
      if (!target) {
        durationAvailability[duration] = { availableCount: 0, minPriceIls: 0 };
        continue;
      }
      if (target.packageId === packageId && !options.selectedAvailabilityAddOnIds?.length) {
        durationAvailability[duration] = summarizeSlots(slots);
        continue;
      }
      const durationSlots = filterCapacityPreservingStarts({
        selectedPackageId: target.packageId,
        date,
        availability,
        confirmedBookings: dayBookings,
      }).map((candidate) =>
        wixCapacityFlightSlot(date, target.packageId, candidate, dayBookings, dayCloseMinutes, openIntervals)
      );
      durationAvailability[duration] = summarizeSlots(durationSlots);
    }
  }
  return { slots, durationAvailability };
}

export async function getWixCapacityPreservingSlotsWithSummary(
  date: string,
  packageId: string,
  options: WixCapacityPreservingSlotsOptions = {}
): Promise<WixCapacitySlotsWithSummary> {
  const selectedPackage = packageForId(packageId);
  const selectedServiceId = selectedPackage ? wixServiceIdFor(packageId) : null;
  if (!selectedPackage || !selectedServiceId) throw new Error('No Wix availability service maps to the requested package.');
  if (options.selectedTimeSlot && options.selectedAvailabilityAddOnIds?.length) {
    throw new Error('A Wix signed pricing slot cannot be combined with an availability add-on query.');
  }
  return computeWixCapacityBundle(date, packageId, selectedServiceId, selectedPackage.durationMinutes, options, true);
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
  if (packageId === 'pkg-promo-45' && !is45MinutePromoDay(date) && !options.selectedTimeSlot) {
    return [];
  }
  const { slots } = await computeWixCapacityBundle(
    date,
    packageId,
    selectedServiceId,
    selectedPackage.durationMinutes,
    options,
    false
  );
  return slots;
}
