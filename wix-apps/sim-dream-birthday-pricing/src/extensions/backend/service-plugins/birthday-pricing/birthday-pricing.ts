import { availabilityTimeSlots, extendedBookings } from '@wix/bookings';
import { pricingProvider } from '@wix/bookings/service-plugins';
import { auth } from '@wix/essentials';
import {
  applyPercentDiscount,
  calculateLoyaltyDiscountIls,
  contactMatchesIdentityKeys,
  israelSlotContext,
  servicePricingFor,
  verifyClaimToken,
} from '../../shared/birthday-claim.ts';
import {
  bookingRecordId,
  isActiveBookingStatus,
  isOnCapacityPreservingGrid,
  type AvailabilityTimeSlotRecord,
  type DayBookingRecord,
} from '../../shared/schedule-grid.ts';

const DAY_MS = 86_400_000;
const ISRAEL_TIME_ZONE = 'Asia/Jerusalem';
const DAY_BOOKINGS_PAGE_LIMIT = 100;
const DAY_BOOKINGS_MAX_PAGES = 2;
const TIME_SLOTS_PAGE_LIMIT = 1000;
const TIME_SLOTS_MAX_PAGES = 5;

async function fetchDayAvailabilityTimeSlots(
  serviceId: string,
  flightDate: string
): Promise<AvailabilityTimeSlotRecord[]> {
  const elevatedListTimeSlots = auth.elevate(availabilityTimeSlots.listAvailabilityTimeSlots);
  const timeSlots: AvailabilityTimeSlotRecord[] = [];
  let cursor: string | undefined;

  for (let page = 0; page < TIME_SLOTS_MAX_PAGES; page += 1) {
    const result = await elevatedListTimeSlots(
      cursor
        ? { cursorPaging: { limit: TIME_SLOTS_PAGE_LIMIT, cursor } }
        : {
            serviceId,
            fromLocalDate: `${flightDate}T00:00:00`,
            toLocalDate: `${flightDate}T23:59:59`,
            timeZone: ISRAEL_TIME_ZONE,
            bookable: true,
            cursorPaging: { limit: TIME_SLOTS_PAGE_LIMIT },
          }
    );
    for (const entry of result.timeSlots ?? []) {
      timeSlots.push(entry as AvailabilityTimeSlotRecord);
    }
    const paging = (
      result as { cursorPagingMetadata?: { hasNext?: boolean; cursors?: { next?: string } } }
    ).cursorPagingMetadata;
    if (!paging?.hasNext) return timeSlots;
    if (!paging.cursors?.next) {
      throw new Error('Wix availability time slots reported another page without a cursor');
    }
    cursor = paging.cursors.next;
  }

  throw new Error(`Wix availability time slots exceeded ${TIME_SLOTS_MAX_PAGES}-page limit`);
}

async function fetchDayActiveBookings(flightDate: string): Promise<DayBookingRecord[]> {
  const dayMs = Date.parse(`${flightDate}T00:00:00.000Z`);
  if (!Number.isFinite(dayMs)) return [];

  const elevatedQuery = auth.elevate(extendedBookings.queryExtendedBookings);
  const filter = {
    $and: [
      { 'booking.startDate': { $gte: new Date(dayMs - DAY_MS) } },
      { 'booking.startDate': { $lt: new Date(dayMs + 2 * DAY_MS) } },
      { 'booking.status': { $in: ['CONFIRMED' as const, 'PENDING' as const] } },
    ],
  };

  const activeBookings: DayBookingRecord[] = [];
  let cursor: string | undefined;
  for (let page = 0; page < DAY_BOOKINGS_MAX_PAGES; page += 1) {
    const result = await elevatedQuery(
      cursor
        ? { cursorPaging: { limit: DAY_BOOKINGS_PAGE_LIMIT, cursor } }
        : { filter, cursorPaging: { limit: DAY_BOOKINGS_PAGE_LIMIT } }
    );
    for (const entry of result.extendedBookings ?? []) {
      const candidate = (entry as { booking?: DayBookingRecord } | undefined)?.booking;
      if (candidate && isActiveBookingStatus(candidate.status)) {
        activeBookings.push(candidate);
      }
    }
    const paging = (
      result as { pagingMetadata?: { hasNext?: boolean; cursors?: { next?: string } } }
    ).pagingMetadata;
    if (!paging?.hasNext) return activeBookings;
    if (page + 1 >= DAY_BOOKINGS_MAX_PAGES) {
      throw new Error(`Wix extended bookings exceeded ${DAY_BOOKINGS_MAX_PAGES}-page limit`);
    }
    if (!paging.cursors?.next) {
      throw new Error('Wix extended bookings reported another page without a cursor');
    }
    cursor = paging.cursors.next;
  }

  throw new Error(`Wix extended bookings exceeded ${DAY_BOOKINGS_MAX_PAGES}-page limit`);
}

async function isLoyaltyHoldUsedByPeerBooking(input: {
  holdId: string;
  currentBookingId: string | undefined;
  claimFieldId: string;
  claimSecret: string;
  activeBookings: readonly DayBookingRecord[];
}): Promise<boolean> {
  const targetHoldId = input.holdId.trim();
  if (!targetHoldId) return false;

  for (const peer of input.activeBookings) {
    // Only CONFIRMED and PENDING peer bookings consume a hold (never CREATED drafts or CANCELED/DECLINED).
    if (!isActiveBookingStatus(peer.status)) continue;
    const peerId = bookingRecordId(peer);
    if (input.currentBookingId && peerId && peerId === input.currentBookingId) continue;

    const peerToken = (peer.additionalFields ?? [])
      .find((field) => (field._id ?? field.id) === input.claimFieldId)
      ?.value?.trim();
    if (!peerToken) continue;

    // Peer bookings may be older than the 10-minute checkout claim TTL; verify HMAC without expiry.
    const verified = await verifyClaimToken(peerToken, input.claimSecret, { allowExpired: true });
    if (verified?.promoKind === 'loyalty' && verified.holdId?.trim() === targetHoldId) {
      return true;
    }
  }

  return false;
}

pricingProvider.provideHandlers({
  calculatePrice: async ({ request }) => {
    const booking = request.booking;
    const serviceId = booking?.bookedEntity?.slot?.serviceId;
    const spec = serviceId ? servicePricingFor(serviceId) : undefined;
    if (!spec) {
      throw new Error(`Unsupported SimDream service: ${serviceId ?? 'unknown'}`);
    }

    const startDate = booking?.bookedEntity?.slot?.startDate;
    const endDate = booking?.bookedEntity?.slot?.endDate;
    const slot = israelSlotContext(startDate);
    if (!slot || !startDate) {
      throw new Error('Invalid booking startDate');
    }

    const bookingStatus = String((booking as { status?: string } | undefined)?.status ?? '')
      .trim()
      .toUpperCase();
    const isAlreadyBooked = bookingStatus === 'CONFIRMED' || bookingStatus === 'PENDING';
    if (spec.packageId === 'pkg-promo-45' && !isAlreadyBooked && !slot.isPromo45Window) {
      throw new Error('Daytime Special 45m is only available Sunday–Tuesday 10:00–18:00 Israel time');
    }

    const currentBookingId = bookingRecordId(booking as { _id?: unknown; id?: unknown } | undefined);

    // Memoize the single elevated Bookings Reader query so schedule-grid validation (#3)
    // and cross-booking loyalty holdId replay checks (#1) reuse the same fetch.
    let dayActiveBookingsPromise: Promise<DayBookingRecord[]> | undefined;
    const loadDayActiveBookings = (): Promise<DayBookingRecord[]> => {
      if (!dayActiveBookingsPromise) {
        dayActiveBookingsPromise = fetchDayActiveBookings(slot.flightDate);
      }
      return dayActiveBookingsPromise;
    };

    // Once a booking is CONFIRMED or PENDING, Wix Bookings already holds the single simulator
    // resource for it, so listAvailabilityTimeSlots omits its own startDate. Exempt both from
    // the new-booking live availability grid gate while keeping loyalty holdId replay checks active.
    const requiresAvailabilityGridGate = !isAlreadyBooked;
    if (requiresAvailabilityGridGate) {
      const [activeBookings, availableTimeSlots] = await Promise.all([
        loadDayActiveBookings(),
        fetchDayAvailabilityTimeSlots(serviceId!, slot.flightDate),
      ]);
      const onGrid = isOnCapacityPreservingGrid({
        packageId: spec.packageId,
        startDate,
        endDate: endDate ?? undefined,
        flightDate: slot.flightDate,
        currentBookingId,
        activeBookings,
        availableTimeSlots,
      });
      if (!onGrid) {
        throw new Error(`Off-grid departure start time for ${spec.packageId}: ${slot.flightDate} ${slot.startTime}`);
      }
    }

    const basePriceIls = slot.isPrimeTime && spec.primeTimePriceIls ? spec.primeTimePriceIls : spec.priceIls;
    const claimFieldId = process.env.WIX_BIRTHDAY_CLAIM_FIELD_ID?.trim();
    const claimSecret = process.env.WIX_BIRTHDAY_CLAIM_SECRET?.trim();

    const additionalFields = (booking?.additionalFields ?? []) as Array<{
      _id?: string;
      id?: string;
      value?: string | null;
    }>;
    const claimEntry = claimFieldId
      ? additionalFields.find((f) => (f._id ?? f.id) === claimFieldId && f.value?.trim())
      : undefined;

    if (!claimEntry?.value) {
      return { calculatedPrice: basePriceIls };
    }

    if (!claimSecret) {
      throw new Error('Birthday claim secret is not configured');
    }

    const claim = await verifyClaimToken(claimEntry.value.trim(), claimSecret, { allowExpired: isAlreadyBooked });
    if (
      !claim ||
      claim.serviceId !== serviceId ||
      claim.packageId !== spec.packageId ||
      claim.flightDate !== slot.flightDate
    ) {
      throw new Error('Invalid or expired promotion claim');
    }

    // Contact-bound verification: legacy unbound or mismatched contacts receive standard price.
    const contactMatched = await contactMatchesIdentityKeys(
      booking?.contactDetails,
      claim.identityKeys,
      claimSecret
    );
    if (!contactMatched) {
      return { calculatedPrice: basePriceIls };
    }

    if (claim.promoKind === 'loyalty') {
      if (claim.startTime && claim.startTime !== slot.startTime) {
        return { calculatedPrice: basePriceIls };
      }
      if (claim.holdId && claimFieldId) {
        const activeBookings = await loadDayActiveBookings();
        const holdUsedByPeer = await isLoyaltyHoldUsedByPeerBooking({
          holdId: claim.holdId,
          currentBookingId,
          claimFieldId,
          claimSecret,
          activeBookings,
        });
        if (holdUsedByPeer) {
          return { calculatedPrice: basePriceIls };
        }
      }

      const bookedAddOns = (
        (booking as { bookedAddOns?: Array<{ id?: string; _id?: string }> } | undefined)?.bookedAddOns ?? []
      )
        .map((addon) => (addon.id ?? addon._id ?? '').trim())
        .filter(Boolean);
      const discountIls = calculateLoyaltyDiscountIls({
        spec,
        basePriceIls,
        isOffPeak: slot.isOffPeak,
        claim,
        bookedAddOnIds: bookedAddOns,
      });
      return { calculatedPrice: Math.max(0, basePriceIls - discountIls) };
    }

    if (!spec.birthdayEligible || spec.birthdayPercent <= 0) {
      return { calculatedPrice: basePriceIls };
    }

    const effectivePercent = Math.min(claim.discountPercent, spec.birthdayPercent);
    return {
      calculatedPrice: applyPercentDiscount(basePriceIls, effectivePercent),
    };
  },
});
