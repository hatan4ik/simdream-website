import 'server-only';

import { z } from 'zod';
import { SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { UPSTREAM_READ_TIMEOUT_MS } from '@/lib/http/timeouts';
import { isoDate } from '@/lib/validation';
import { wixServiceIdFor } from './catalog';
import { getWixSiteId } from './config';
import {
  getManagedWixAppCredentials,
  getManagedWixAppToken,
  invalidateManagedWixAppToken,
  resetManagedWixAppAuthForTests,
  WixManagedAppAuthError,
} from './managed-app-auth';

const QUERY_EXTENDED_BOOKINGS_URL = 'https://www.wixapis.com/_api/bookings-reader/v2/extended-bookings/query';
const PAGE_LIMIT = 100;
const MAX_PAGES = 20;
const ISRAEL_TIME_ZONE = 'Asia/Jerusalem';

const bookingReaderResponseSchema = z
  .object({
    extendedBookings: z
      .array(
        z
          .object({
            booking: z
              .object({
                id: z.string(),
                status: z.string(),
                startDate: z.string().optional(),
                endDate: z.string().optional(),
                bookedEntity: z
                  .object({
                    slot: z
                      .object({
                        serviceId: z.string().optional(),
                        resource: z.object({ id: z.string().optional() }).loose().optional(),
                      })
                      .loose()
                      .optional(),
                  })
                  .loose()
                  .optional(),
              })
              .loose(),
          })
          .loose()
      )
      .default([]),
    pagingMetadata: z
      .object({
        hasNext: z.boolean().optional(),
        cursors: z.object({ next: z.string().optional() }).loose().optional(),
      })
      .loose()
      .optional(),
  })
  .loose();

/** A capacity-only projection. Contact, order, payment, and form fields never leave the reader. */
export interface WixConfirmedBookingInterval {
  bookingId: string;
  serviceId: string;
  resourceId: string | null;
  startDate: string;
  endDate: string;
}

export class WixBookingsReaderError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message);
    this.name = 'WixBookingsReaderError';
  }
}

/** Test seam: clears the cached Wix managed-app OAuth token. */
export function resetWixBookingsReaderAuthForTests(): void {
  resetManagedWixAppAuthForTests();
}

async function resolveBookingsReaderAuth(forceRefresh = false): Promise<{
  headers: Record<string, string>;
  canRetryOn401: boolean;
}> {
  const apiKey = process.env.WIX_BOOKINGS_READ_API_KEY?.trim();
  if (apiKey) {
    const siteId = getWixSiteId();
    if (!siteId) throw new WixBookingsReaderError('WIX_SITE_ID is required for Wix-authoritative capacity reads.');
    return {
      headers: {
        Authorization: apiKey,
        'wix-site-id': siteId,
        'Content-Type': 'application/json',
      },
      canRetryOn401: false,
    };
  }
  const appCreds = getManagedWixAppCredentials();
  if (appCreds) {
    let accessToken: string;
    try {
      accessToken = await getManagedWixAppToken(appCreds, forceRefresh);
    } catch (error) {
      if (error instanceof WixManagedAppAuthError) {
        throw new WixBookingsReaderError(error.message, error.status);
      }
      throw error;
    }
    return {
      headers: {
        Authorization: accessToken,
        'Content-Type': 'application/json',
      },
      canRetryOn401: !forceRefresh,
    };
  }
  throw new WixBookingsReaderError(
    'WIX_BOOKINGS_READ_API_KEY (or Wix managed app credentials WIX_CLIENT_ID/WIX_CLIENT_SECRET/WIX_CLIENT_INSTANCE_ID) is required for Wix-authoritative capacity reads.'
  );
}

function israelOffsetMs(instantMs: number): number {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: ISRAEL_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(instantMs));
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  const asUtc = Date.UTC(
    Number(values.year),
    Number(values.month) - 1,
    Number(values.day),
    Number(values.hour),
    Number(values.minute),
    Number(values.second)
  );
  return asUtc - instantMs;
}

function israelMidnightUtc(date: string): string {
  const [year, month, day] = date.split('-').map(Number);
  const wallClockUtc = Date.UTC(year, month - 1, day);
  const firstGuess = wallClockUtc - israelOffsetMs(wallClockUtc);
  return new Date(wallClockUtc - israelOffsetMs(firstGuess)).toISOString();
}

function previousCalendarDate(date: string): string {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day - 1)).toISOString().slice(0, 10);
}

function nextCalendarDate(date: string): string {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day + 1)).toISOString().slice(0, 10);
}

function dayStartFilter(date: string, includePreviousDay = false) {
  const startDate = includePreviousDay ? previousCalendarDate(date) : date;
  // Wix Bookings Reader V2 rejects multiple operators inside one field object
  // (HTTP 400 INVALID_FILTER). Combine range bounds and status via `$and`.
  return {
    $and: [
      { 'booking.startDate': { $gte: israelMidnightUtc(startDate) } },
      { 'booking.startDate': { $lt: israelMidnightUtc(nextCalendarDate(date)) } },
      { 'booking.status': { $eq: 'CONFIRMED' } },
    ],
  };
}

function mappedSimulatorServiceIds(): Set<string> {
  return new Set(SIMULATOR_PACKAGES.map((pkg) => wixServiceIdFor(pkg.id)).filter((serviceId): serviceId is string => Boolean(serviceId)));
}

function capacityProjection(response: z.infer<typeof bookingReaderResponseSchema>): WixConfirmedBookingInterval[] {
  const mappedServiceIds = mappedSimulatorServiceIds();
  const intervals: WixConfirmedBookingInterval[] = [];
  for (const { booking } of response.extendedBookings) {
    const slot = booking.bookedEntity?.slot;
    if (
      booking.status !== 'CONFIRMED' ||
      !booking.startDate ||
      !booking.endDate ||
      !slot?.serviceId ||
      !mappedServiceIds.has(slot.serviceId)
    ) {
      continue;
    }
    intervals.push({
      bookingId: booking.id,
      serviceId: slot.serviceId,
      resourceId: slot.resource?.id ?? null,
      startDate: booking.startDate,
      endDate: booking.endDate,
    });
  }
  return intervals;
}

async function postBookingsReaderPage(body: unknown, forceRefresh = false): Promise<Response> {
  const { headers, canRetryOn401 } = await resolveBookingsReaderAuth(forceRefresh);
  let response: Response;
  try {
    response = await fetch(QUERY_EXTENDED_BOOKINGS_URL, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(UPSTREAM_READ_TIMEOUT_MS),
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'TimeoutError') {
      throw new WixBookingsReaderError('Wix Bookings Reader did not respond before its read deadline.', 504);
    }
    throw error;
  }
  if (response.status === 401 && canRetryOn401) {
    invalidateManagedWixAppToken();
    return postBookingsReaderPage(body, true);
  }
  return response;
}

export interface ListConfirmedWixBookingIntervalsOptions {
  /** Also include bookings starting on the prior Israel date in one range query (for midnight spillovers). */
  includePreviousDay?: boolean;
}

/**
 * Reads the real Wix-confirmed appointment intervals that begin on one Israel
 * date (or the 48-hour window covering the previous date too). The Bookings Reader
 * response contains customer data, but this module immediately narrows it to the
 * capacity fields above and never logs it.
 */
export async function listConfirmedWixBookingIntervals(
  date: string,
  options: ListConfirmedWixBookingIntervalsOptions = {}
): Promise<WixConfirmedBookingInterval[]> {
  isoDate.parse(date);
  // Fail closed before issuing any paging loop when no valid server credentials exist.
  await resolveBookingsReaderAuth();

  const intervals: WixConfirmedBookingInterval[] = [];
  let cursor: string | undefined;

  for (let page = 0; page < MAX_PAGES; page += 1) {
    const body = cursor
      ? { query: { cursorPaging: { limit: PAGE_LIMIT, cursor } } }
      : {
          query: {
            filter: dayStartFilter(date, options.includePreviousDay === true),
            cursorPaging: { limit: PAGE_LIMIT },
          },
        };
    const response = await postBookingsReaderPage(body);
    if (!response.ok) throw new WixBookingsReaderError(`Wix Bookings Reader returned HTTP ${response.status}.`, response.status);

    const parsed = bookingReaderResponseSchema.parse(await response.json());
    intervals.push(...capacityProjection(parsed));
    if (!parsed.pagingMetadata?.hasNext) return intervals;
    cursor = parsed.pagingMetadata.cursors?.next;
    if (!cursor) {
      throw new WixBookingsReaderError('Wix Bookings Reader reported another page without a cursor.', 502);
    }
  }

  throw new WixBookingsReaderError(`Wix Bookings Reader exceeded the safe ${MAX_PAGES}-page capacity-read limit.`, 502);
}
