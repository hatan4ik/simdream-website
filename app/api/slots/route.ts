import { NextResponse } from 'next/server';
import { store } from '@/lib/db/store';
import { FLIGHT_ADDONS, SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { BOOKING_HORIZON_MESSAGE, isBeyondBookingHorizon } from '@/lib/scheduler/booking-horizon';
import { israelToday } from '@/lib/scheduler/israel-clock';
import { toPublicCapacityReport } from '@/lib/scheduler/kantorovich-engine';
import { packageAllowsAddons } from '@/lib/scheduler/mission-calculator';
import { countSelectedMissionAddons, MAX_MISSION_ADDONS } from '@/lib/scheduler/mission-upgrade-promo';
import { sweepStaleUnattachedHolds } from '@/lib/db/checkout-hold-store';
import { isoDate } from '@/lib/validation';
import {
  getWixCapacityPreservingSlots,
  getWixCapacityPreservingSlotsWithSummary,
  isWixAvailabilityAdapterEnabled,
} from '@/lib/wix';
import {
  throttleWixCheckoutStart,
  wixCheckoutThrottledResponse,
} from '@/lib/wix/checkout-start-throttle';
import { wixAvailabilityAddOnIds } from '@/lib/wix/native-addons';

const VALID_DURATIONS = new Set([30, 45, 60, 90, 120]);
const WIX_SLOTS_CACHE_HEADERS = { 'Cache-Control': 'public, max-age=15, stale-while-revalidate=15' };

function selectedAddonIds(raw: string | null): string[] | null {
  if (!raw) return [];
  const ids = raw.split(',').map((id) => id.trim());
  if (ids.length === 0 || ids.length > 20 || ids.some((id) => !id) || new Set(ids).size !== ids.length) return null;
  return ids.every((id) => FLIGHT_ADDONS.some((addon) => addon.id === id)) ? ids : null;
}

function availabilitySummary(slots: Awaited<ReturnType<typeof store.getAvailableSlots>>) {
  const available = slots.filter((slot) => slot.available);
  return {
    availableCount: available.length,
    minPriceIls: available.length ? Math.min(...available.map((slot) => slot.dynamicPriceIls || slot.basePriceIls)) : 0,
  };
}

function sanitizeForLog(value: unknown): string {
  return String(value).replace(/[\r\n\x00-\x1F\x7F]/g, ' ');
}

async function getWixAdaptedResponse(
  date: string,
  packageId: string,
  addonIds: readonly string[],
  requestedDuration: number,
  includeEfficiency: boolean
) {
  // Wix owns both the raw bookability and the real booking intervals in this
  // mode. A missing/failed Wix read must not be replaced by the local calendar.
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

  // Include all 5 sellable durations so Step 2 knows whether upgraded tiers fit
  // and zero-slot quick-switches work; when native duration add-ons extend the
  // active grid, key that active duration by the extended slot list.
  const summaryByDuration =
    availabilityAddOnIds.length > 0
      ? { ...durationAvailability, [requestedDuration]: availabilitySummary(slots) }
      : { ...durationAvailability, [requestedDuration]: durationAvailability[requestedDuration] ?? availabilitySummary(slots) };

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
  const duration = Number.parseInt(searchParams.get('duration') || '60', 10);
  const includeEfficiency = searchParams.get('includeEfficiency') === 'true';

  if (!date || !isoDate.safeParse(date).success || !VALID_DURATIONS.has(duration) || addonIds === null) {
    return NextResponse.json({ error: 'Use a valid YYYY-MM-DD date and supported duration.' }, { status: 400 });
  }
  if (addonIds.length > 0 && countSelectedMissionAddons(addonIds, FLIGHT_ADDONS) > MAX_MISSION_ADDONS) {
    return NextResponse.json({ error: `Select at most ${MAX_MISSION_ADDONS} mission add-ons.` }, { status: 400 });
  }
  if (isBeyondBookingHorizon(date, israelToday())) {
    return NextResponse.json({ error: BOOKING_HORIZON_MESSAGE }, { status: 400 });
  }

  try {
    if (isWixAvailabilityAdapterEnabled()) {
      const selectedPkg = packageId ? SIMULATOR_PACKAGES.find((pkg) => pkg.id === packageId) : undefined;
      if (!selectedPkg) {
        return NextResponse.json({ error: 'Use a valid packageId when Wix Bookings is authoritative.' }, { status: 400 });
      }
      if (addonIds.length > 0 && !packageAllowsAddons(selectedPkg)) {
        return NextResponse.json({ error: 'Add-ons are not available for this package.' }, { status: 400 });
      }
      const decision = await throttleWixCheckoutStart(request, 'wix-slots-read-ip');
      if (!decision.allowed) {
        return wixCheckoutThrottledResponse(decision, 'Too many availability requests. Please wait and try again.');
      }
      return await getWixAdaptedResponse(date, selectedPkg.id, addonIds, duration, includeEfficiency);
    }

    await sweepStaleUnattachedHolds().catch(() => 0);

    if (includeEfficiency) {
      const bookings = await store.getBookings(date);
      const [slots, efficiency, durationAvailability] = await Promise.all([
        store.getAvailableSlots(date, duration, bookings),
        store.getDailyEfficiencyReport(date, bookings),
        store.getDurationAvailability(date, bookings),
      ]);
      // Public callers get capacity only. The full report (customer names, booking
      // references, revenue) is served by the admin-only /api/admin/schedule-efficiency.
      return NextResponse.json({
        slots,
        efficiency: toPublicCapacityReport(efficiency),
        durationAvailability,
        wixBookingsAuthoritative: false,
      });
    }

    const slots = await store.getAvailableSlots(date, duration);

    return NextResponse.json(slots);
  } catch (error) {
    const safeErrorMessage = sanitizeForLog(error instanceof Error ? error.message : 'unknown error');
    console.error('Slot availability lookup failed', safeErrorMessage);
    return NextResponse.json({ error: 'Availability is temporarily unavailable.' }, { status: 503 });
  }
}
