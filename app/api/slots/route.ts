import { NextResponse } from 'next/server';
import { FLIGHT_ADDONS, SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { isProduction } from '@/lib/config/server-env';
import { BOOKING_HORIZON_MESSAGE, isBeyondBookingHorizon } from '@/lib/scheduler/booking-horizon';
import { israelToday } from '@/lib/scheduler/israel-clock';
import { closeDepartedSlots, generateKantorovichSlots } from '@/lib/scheduler/kantorovich-engine';
import { CBT_THERAPIST_ADDON_ID, isAddonAllowedForPackage } from '@/lib/scheduler/mission-calculator';
import { isWithinCbtTherapistWindow } from '@/lib/scheduler/cbt-therapist-window';
import { countSelectedMissionAddons, MAX_MISSION_ADDONS } from '@/lib/scheduler/mission-upgrade-promo';
import { isoDate } from '@/lib/validation';
import {
  getWixCapacityPreservingSlots,
  getWixCapacityPreservingSlotsWithSummary,
  summarizeSlots,
} from '@/lib/wix/availability-adapter';
import { isWixAvailabilityAdapterEnabled } from '@/lib/wix/config';
import { wixServiceIdFor } from '@/lib/wix/catalog';
import { throttleRequest } from '@/lib/security/throttle';
import { wixAvailabilityAddOnIds } from '@/lib/wix/native-addons';
import type { FlightSlot } from '@/types';

const VALID_DURATIONS = new Set([30, 45, 60, 90, 120]);
const SELLABLE_DURATIONS = [30, 45, 60, 90, 120] as const;
const WIX_SLOTS_CACHE_HEADERS = { 'Cache-Control': 'public, max-age=15, stale-while-revalidate=15' };
const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' };

function errorJson(error: string, status: 400 | 503) {
  return NextResponse.json({ error }, { status, headers: NO_STORE_HEADERS });
}

function selectedAddonIds(raw: string | null): string[] | null {
  if (!raw) return [];
  const ids = raw.split(',').map((id) => id.trim());
  if (ids.length === 0 || ids.length > 20 || ids.some((id) => !id) || new Set(ids).size !== ids.length) return null;
  return ids.every((id) => FLIGHT_ADDONS.some((addon) => addon.id === id)) ? ids : null;
}

function sanitizeForLog(value: unknown): string {
  return String(value).replace(/[\r\n\x00-\x1F\x7F]/g, ' ');
}

function offlineSlots(date: string, duration: number, requiresCbtWindow = false): FlightSlot[] {
  const slots = closeDepartedSlots(generateKantorovichSlots(date, duration, []), new Date());
  return requiresCbtWindow
    ? slots.filter((slot) => isWithinCbtTherapistWindow(date, slot.startTime))
    : slots;
}

function offlineDurationAvailability(date: string, requiresCbtWindow = false) {
  const summary: Record<number, { availableCount: number; minPriceIls: number }> = {};
  for (const duration of SELLABLE_DURATIONS) {
    summary[duration] = summarizeSlots(offlineSlots(date, duration, requiresCbtWindow));
  }
  return summary;
}

function parseStrictDuration(raw: string | null): number | null {
  if (raw === null || raw === '') return 60;
  if (!/^\d+$/.test(raw)) return null;
  const parsed = Number(raw);
  return VALID_DURATIONS.has(parsed) ? parsed : null;
}

async function getWixAdaptedResponse(
  date: string,
  packageId: string,
  baseDurationMinutes: number,
  addonIds: readonly string[],
  explicitDuration: number | null,
  includeEfficiency: boolean
) {
  const availabilityAddOnIds = wixAvailabilityAddOnIds(packageId, addonIds);
  const queryOptions =
    availabilityAddOnIds.length > 0
      ? { selectedAvailabilityAddOnIds: availabilityAddOnIds, useCache: true }
      : { useCache: true };

  const requiresCbtWindow = addonIds.includes(CBT_THERAPIST_ADDON_ID);
  const filterCbtSlots = <T extends { startTime: string }>(entries: T[]): T[] =>
    requiresCbtWindow ? entries.filter((slot) => isWithinCbtTherapistWindow(date, slot.startTime)) : entries;

  if (!includeEfficiency) {
    const slots = filterCbtSlots(await getWixCapacityPreservingSlots(date, packageId, queryOptions));
    return NextResponse.json(slots, { headers: WIX_SLOTS_CACHE_HEADERS });
  }

  const { slots: rawSlots, durationAvailability } = await getWixCapacityPreservingSlotsWithSummary(
    date,
    packageId,
    queryOptions
  );
  const slots = filterCbtSlots(rawSlots);

  // Only key add-on availability under an explicitly requested upgraded duration (never overwrite baseDurationMinutes).
  // When CBT therapist co-lead is selected (non-duration add-on), reflect the filtered CBT window in baseDurationMinutes.
  const summaryByDuration =
    availabilityAddOnIds.length > 0
      ? explicitDuration !== null && explicitDuration !== baseDurationMinutes
        ? { ...durationAvailability, [explicitDuration]: summarizeSlots(slots) }
        : durationAvailability
      : requiresCbtWindow
        ? { ...durationAvailability, [baseDurationMinutes]: summarizeSlots(slots) }
        : { ...durationAvailability, [baseDurationMinutes]: durationAvailability[baseDurationMinutes] ?? summarizeSlots(slots) };

  return NextResponse.json(
    {
      slots,
      durationAvailability: summaryByDuration,
      wixBookingsAuthoritative: true,
    },
    { headers: WIX_SLOTS_CACHE_HEADERS }
  );
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const date = searchParams.get('date');
  const packageId = searchParams.get('packageId');
  const addonIds = selectedAddonIds(searchParams.get('addonIds'));
  const rawDuration = searchParams.get('duration');
  const duration = parseStrictDuration(rawDuration);
  const includeEfficiency = searchParams.get('includeEfficiency') === 'true';

  if (!date || !isoDate.safeParse(date).success || duration === null || addonIds === null) {
    return errorJson('Use a valid YYYY-MM-DD date and supported duration.', 400);
  }
  if (addonIds.length > 0 && countSelectedMissionAddons(addonIds, FLIGHT_ADDONS) > MAX_MISSION_ADDONS) {
    return errorJson(`Select at most ${MAX_MISSION_ADDONS} mission add-ons.`, 400);
  }
  const today = israelToday();
  if (isBeyondBookingHorizon(date, today)) {
    return errorJson(BOOKING_HORIZON_MESSAGE, 400);
  }

  try {
    const selectedPkg = packageId ? SIMULATOR_PACKAGES.find((pkg) => pkg.id === packageId) : undefined;
    if (selectedPkg?.category === 'corporate') {
      return errorJson('Corporate workshops are scheduled through Dispatch.', 400);
    }

    if (isWixAvailabilityAdapterEnabled()) {
      if (date < today) {
        return errorJson('Past dates cannot be booked.', 400);
      }
      if (!selectedPkg || !wixServiceIdFor(selectedPkg.id)) {
        return errorJson('Use a valid packageId to load live departure slots.', 400);
      }
      if (addonIds.some((id) => !isAddonAllowedForPackage(id, selectedPkg))) {
        return errorJson('Add-ons are not available for this package.', 400);
      }
      if (rawDuration !== null && addonIds.length === 0 && duration !== selectedPkg.durationMinutes) {
        return errorJson('Duration must match the selected package.', 400);
      }
      const limited = await throttleRequest(request, 'wix-slots-read-ip', {
        tooManyMessage: 'Too many availability requests. Please wait and try again.',
      });
      if (limited) return limited;
      return await getWixAdaptedResponse(
        date,
        selectedPkg.id,
        selectedPkg.durationMinutes,
        addonIds,
        rawDuration !== null ? duration : null,
        includeEfficiency
      );
    }

    // Fail closed in production when Wix availability is not enabled (no synthetic prod schedule).
    if (isProduction && process.env.ALLOW_IN_MEMORY_STORE !== 'true') {
      return errorJson('Availability is temporarily unavailable.', 503);
    }

    // Deterministic pure-scheduler calendar for local dev and offline CI browser suites.
    const requiresCbtWindow = addonIds.includes(CBT_THERAPIST_ADDON_ID);
    const slots = offlineSlots(date, duration, requiresCbtWindow);
    if (includeEfficiency) {
      return NextResponse.json({
        slots,
        durationAvailability: offlineDurationAvailability(date, requiresCbtWindow),
        wixBookingsAuthoritative: false,
      });
    }

    return NextResponse.json(slots);
  } catch (error) {
    const safeErrorMessage = sanitizeForLog(error instanceof Error ? error.message : 'unknown error');
    console.error('Slot availability lookup failed', safeErrorMessage);
    return errorJson('Availability is temporarily unavailable.', 503);
  }
}
