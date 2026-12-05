import { NextResponse } from 'next/server';
import { FLIGHT_ADDONS, SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { isProduction } from '@/lib/config/server-env';
import { BOOKING_HORIZON_MESSAGE, isBeyondBookingHorizon } from '@/lib/scheduler/booking-horizon';
import { hasDeparted, israelToday } from '@/lib/scheduler/israel-clock';
import {
  evaluateDailyEfficiency,
  generateKantorovichSlots,
  toPublicCapacityReport,
} from '@/lib/scheduler/kantorovich-engine';
import { packageAllowsAddons } from '@/lib/scheduler/mission-calculator';
import { countSelectedMissionAddons, MAX_MISSION_ADDONS } from '@/lib/scheduler/mission-upgrade-promo';
import { isoDate } from '@/lib/validation';
import {
  getWixCapacityPreservingSlots,
  getWixCapacityPreservingSlotsWithSummary,
  isWixAvailabilityAdapterEnabled,
} from '@/lib/wix';
import { wixServiceIdFor } from '@/lib/wix/catalog';
import {
  throttleWixCheckoutStart,
  wixCheckoutThrottledResponse,
} from '@/lib/wix/checkout-start-throttle';
import { wixAvailabilityAddOnIds } from '@/lib/wix/native-addons';
import type { FlightSlot } from '@/types';

const VALID_DURATIONS = new Set([30, 45, 60, 90, 120]);
const SELLABLE_DURATIONS = [30, 45, 60, 90, 120] as const;
const WIX_SLOTS_CACHE_HEADERS = { 'Cache-Control': 'public, max-age=15, stale-while-revalidate=15' };

function selectedAddonIds(raw: string | null): string[] | null {
  if (!raw) return [];
  const ids = raw.split(',').map((id) => id.trim());
  if (ids.length === 0 || ids.length > 20 || ids.some((id) => !id) || new Set(ids).size !== ids.length) return null;
  return ids.every((id) => FLIGHT_ADDONS.some((addon) => addon.id === id)) ? ids : null;
}

function availabilitySummary(slots: readonly FlightSlot[]) {
  const available = slots.filter((slot) => slot.available);
  return {
    availableCount: available.length,
    minPriceIls: available.length ? Math.min(...available.map((slot) => slot.dynamicPriceIls || slot.basePriceIls)) : 0,
  };
}

function sanitizeForLog(value: unknown): string {
  return String(value).replace(/[\r\n\x00-\x1F\x7F]/g, ' ');
}

function offlineSlots(date: string, duration: number): FlightSlot[] {
  return generateKantorovichSlots(date, duration, []).map((slot) =>
    slot.available && hasDeparted(date, slot.startTime)
      ? {
          ...slot,
          available: false,
          disabledReason: 'departed' as const,
          disabledNote: 'Departure time has already passed.',
          maxAvailableMinutes: undefined,
        }
      : slot
  );
}

function offlineDurationAvailability(date: string) {
  const summary: Record<number, { availableCount: number; minPriceIls: number }> = {};
  for (const duration of SELLABLE_DURATIONS) {
    summary[duration] = availabilitySummary(offlineSlots(date, duration));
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

  if (!includeEfficiency) {
    const slots = await getWixCapacityPreservingSlots(date, packageId, queryOptions);
    return NextResponse.json(slots, { headers: WIX_SLOTS_CACHE_HEADERS });
  }

  const { slots, durationAvailability } = await getWixCapacityPreservingSlotsWithSummary(
    date,
    packageId,
    queryOptions
  );

  // Only key add-on availability under an explicitly requested upgraded duration (never overwrite baseDurationMinutes).
  const summaryByDuration =
    availabilityAddOnIds.length > 0
      ? explicitDuration !== null && explicitDuration !== baseDurationMinutes
        ? { ...durationAvailability, [explicitDuration]: availabilitySummary(slots) }
        : durationAvailability
      : { ...durationAvailability, [baseDurationMinutes]: durationAvailability[baseDurationMinutes] ?? availabilitySummary(slots) };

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
    return NextResponse.json({ error: 'Use a valid YYYY-MM-DD date and supported duration.' }, { status: 400 });
  }
  if (addonIds.length > 0 && countSelectedMissionAddons(addonIds, FLIGHT_ADDONS) > MAX_MISSION_ADDONS) {
    return NextResponse.json({ error: `Select at most ${MAX_MISSION_ADDONS} mission add-ons.` }, { status: 400 });
  }
  const today = israelToday();
  if (isBeyondBookingHorizon(date, today)) {
    return NextResponse.json({ error: BOOKING_HORIZON_MESSAGE }, { status: 400 });
  }

  try {
    const selectedPkg = packageId ? SIMULATOR_PACKAGES.find((pkg) => pkg.id === packageId) : undefined;
    if (selectedPkg?.category === 'corporate') {
      return NextResponse.json({ error: 'Corporate workshops are scheduled through Dispatch.' }, { status: 400 });
    }

    if (isWixAvailabilityAdapterEnabled()) {
      if (date < today) {
        return NextResponse.json({ error: 'Past dates cannot be booked.' }, { status: 400 });
      }
      if (!selectedPkg || !wixServiceIdFor(selectedPkg.id)) {
        return NextResponse.json({ error: 'Use a valid packageId when Wix Bookings is authoritative.' }, { status: 400 });
      }
      if (addonIds.length > 0 && !packageAllowsAddons(selectedPkg)) {
        return NextResponse.json({ error: 'Add-ons are not available for this package.' }, { status: 400 });
      }
      if (rawDuration !== null && addonIds.length === 0 && duration !== selectedPkg.durationMinutes) {
        return NextResponse.json({ error: 'Duration must match the selected package.' }, { status: 400 });
      }
      const decision = await throttleWixCheckoutStart(request, 'wix-slots-read-ip');
      if (!decision.allowed) {
        return wixCheckoutThrottledResponse(decision, 'Too many availability requests. Please wait and try again.');
      }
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
      return NextResponse.json({ error: 'Availability is temporarily unavailable.' }, { status: 503 });
    }

    // Deterministic pure-scheduler calendar for local dev and offline CI browser suites.
    const slots = offlineSlots(date, duration);
    if (includeEfficiency) {
      return NextResponse.json({
        slots,
        efficiency: toPublicCapacityReport(evaluateDailyEfficiency(date, [])),
        durationAvailability: offlineDurationAvailability(date),
        wixBookingsAuthoritative: false,
      });
    }

    return NextResponse.json(slots);
  } catch (error) {
    const safeErrorMessage = sanitizeForLog(error instanceof Error ? error.message : 'unknown error');
    console.error('Slot availability lookup failed', safeErrorMessage);
    return NextResponse.json({ error: 'Availability is temporarily unavailable.' }, { status: 503 });
  }
}
