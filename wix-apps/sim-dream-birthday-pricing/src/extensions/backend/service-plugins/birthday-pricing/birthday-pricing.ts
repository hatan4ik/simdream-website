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
const DAY_QUERY_DEADLINE_MS = 8_000;

function remainingDeadlineMs(deadlineAtMs: number, operation: string): number {
  const remainingMs = deadlineAtMs - Date.now();
  if (remainingMs <= 0) {
    throw new Error(`${operation} exceeded ${DAY_QUERY_DEADLINE_MS}ms deadline`);
  }
  return remainingMs;
}

async function withPageDeadline<T>(work: Promise<T>, deadlineAtMs: number, operation: string): Promise<T> {
  const remainingMs = remainingDeadlineMs(deadlineAtMs, operation);
  const signal = AbortSignal.timeout(remainingMs);
  let onAbort: (() => void) | undefined;
  try {
    return await Promise.race([
      work,
      new Promise<never>((_, reject) => {
        onAbort = () => reject(new Error(`${operation} exceeded ${DAY_QUERY_DEADLINE_MS}ms deadline`));
        signal.addEventListener('abort', onAbort, { once: true });
      }),
    ]);
  } finally {
    if (onAbort) signal.removeEventListener('abort', onAbort);
  }
}

interface CursorPagingMeta {
  hasNext?: boolean;
  cursors?: { next?: string };
}

async function fetchCursorPages<T, TRes>(options: {
  maxPages: number;
  deadlineAtMs: number;
  operation: string;
  fetchPage: (cursor: string | undefined) => Promise<TRes>;
  extractItems: (res: TRes) => T[];
  extractPaging: (res: TRes) => CursorPagingMeta | undefined;
}): Promise<T[]> {
  const items: T[] = [];
  let cursor: string | undefined;

  for (let page = 0; page < options.maxPages; page += 1) {
    const result = await withPageDeadline(
      options.fetchPage(cursor),
      options.deadlineAtMs,
      options.operation
    );
    items.push(...options.extractItems(result));
    const paging = options.extractPaging(result);
    if (!paging?.hasNext) return items;
    if (page + 1 >= options.maxPages) {
      throw new Error(`${options.operation} exceeded ${options.maxPages}-page limit`);
    }
    if (!paging.cursors?.next) {
      throw new Error(`${options.operation} reported another page without a cursor`);
    }
    cursor = paging.cursors.next;
  }

  throw new Error(`${options.operation} exceeded ${options.maxPages}-page limit`);
}

function fetchDayAvailabilityTimeSlots(
  serviceId: string,
  flightDate: string,
  deadlineAtMs: number = Date.now() + DAY_QUERY_DEADLINE_MS
): Promise<AvailabilityTimeSlotRecord[]> {
  const elevatedListTimeSlots = auth.elevate(availabilityTimeSlots.listAvailabilityTimeSlots);
  return fetchCursorPages({
    maxPages: TIME_SLOTS_MAX_PAGES,
    deadlineAtMs,
    operation: 'Wix availability time slots',
    fetchPage: (cursor) =>
      elevatedListTimeSlots(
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
      ),
    extractItems: (result) => (result.timeSlots ?? []) as AvailabilityTimeSlotRecord[],
    extractPaging: (result) => (result as { cursorPagingMetadata?: CursorPagingMeta }).cursorPagingMetadata,
  });
}

function fetchDayActiveBookings(
  flightDate: string,
  deadlineAtMs: number = Date.now() + DAY_QUERY_DEADLINE_MS
): Promise<DayBookingRecord[]> {
  const dayMs = Date.parse(`${flightDate}T00:00:00.000Z`);
  if (!Number.isFinite(dayMs)) return Promise.resolve([]);

  const elevatedQuery = auth.elevate(extendedBookings.queryExtendedBookings);
  const filter = {
    $and: [
      { 'booking.startDate': { $gte: new Date(dayMs - DAY_MS) } },
      { 'booking.startDate': { $lt: new Date(dayMs + 2 * DAY_MS) } },
      { 'booking.status': { $in: ['CONFIRMED' as const, 'PENDING' as const] } },
    ],
  };

  return fetchCursorPages({
    maxPages: DAY_BOOKINGS_MAX_PAGES,
    deadlineAtMs,
    operation: 'Wix extended bookings',
    fetchPage: (cursor) =>
      elevatedQuery(
        cursor
          ? { cursorPaging: { limit: DAY_BOOKINGS_PAGE_LIMIT, cursor } }
          : { filter, cursorPaging: { limit: DAY_BOOKINGS_PAGE_LIMIT } }
      ),
    extractItems: (result) => {
      const active: DayBookingRecord[] = [];
      for (const entry of result.extendedBookings ?? []) {
        const candidate = (entry as { booking?: DayBookingRecord } | undefined)?.booking;
        if (candidate && isActiveBookingStatus(candidate.status)) active.push(candidate);
      }
      return active;
    },
    extractPaging: (result) => (result as { pagingMetadata?: CursorPagingMeta }).pagingMetadata,
  });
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
    // and cross-booking loyalty holdId replay checks (#1) reuse the same fetch & deadline budget.
    const deadlineAtMs = Date.now() + DAY_QUERY_DEADLINE_MS;
    let dayActiveBookingsPromise: Promise<DayBookingRecord[]> | undefined;
    const loadDayActiveBookings = (): Promise<DayBookingRecord[]> => {
      if (!dayActiveBookingsPromise) {
        dayActiveBookingsPromise = fetchDayActiveBookings(slot.flightDate, deadlineAtMs);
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
        fetchDayAvailabilityTimeSlots(serviceId!, slot.flightDate, deadlineAtMs),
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
