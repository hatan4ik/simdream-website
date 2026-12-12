import 'server-only';

import { z } from 'zod';
import { SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { AVAILABILITY_TOTAL_TIMEOUT_MS, cancelResponseBody, UPSTREAM_READ_TIMEOUT_MS } from '@/lib/http/timeouts';
import { israelOffsetMs } from '@/lib/scheduler/israel-clock';
import { addDaysToYmd } from '@/lib/utils';
import { isoDate } from '@/lib/validation';
import { wixServiceIdFor } from './catalog';
import { getWixSiteId } from './config';
import { fetchWixRest, isWixTimeoutError } from './http';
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

/** True when server-side Wix Bookings Reader V2 credentials are configured in this runtime. */
export function hasWixBookingsReaderCredentials(): boolean {
  return Boolean((process.env.WIX_BOOKINGS_READ_API_KEY?.trim() && getWixSiteId()) || getManagedWixAppCredentials());
}

async function paginateBookingsReader<T>(
  filter: Record<string, unknown>,
  limit: number,
  maxPages: number,
  parsePage: (json: unknown) => { items: T[]; hasNext: boolean; nextCursor?: string },
  options: { allowTruncated?: boolean; withEcomOrder?: boolean } = {}
): Promise<T[]> {
  const allowTruncated = options.allowTruncated === true;
  const withEcomOrder = options.withEcomOrder === true;
  const results: T[] = [];
  let cursor: string | undefined;
  const startedAt = Date.now();

  for (let page = 0; page < maxPages; page += 1) {
    if (Date.now() - startedAt > AVAILABILITY_TOTAL_TIMEOUT_MS) {
      throw new WixBookingsReaderError(
        `Wix Bookings Reader took longer than ${AVAILABILITY_TOTAL_TIMEOUT_MS} ms across its pages.`,
        504
      );
    }
    const body = {
      query: cursor
        ? { cursorPaging: { limit, cursor } }
        : { filter, cursorPaging: { limit } },
      ...(withEcomOrder ? { withEcomOrder: true } : {}),
    };
    const response = await postBookingsReaderPage(body);
    if (!response.ok) {
      await cancelResponseBody(response);
      throw new WixBookingsReaderError(`Wix Bookings Reader returned HTTP ${response.status}.`, response.status);
    }
    let parsedPage: { items: T[]; hasNext: boolean; nextCursor?: string };
    try {
      const json: unknown = await response.json();
      parsedPage = parsePage(json);
    } catch (err) {
      if (err instanceof WixBookingsReaderError) throw err;
      throw new WixBookingsReaderError('Wix Bookings Reader returned a malformed JSON payload.', 502);
    }
    const { items, hasNext, nextCursor } = parsedPage;
    results.push(...items);
    if (!hasNext || (allowTruncated && page === maxPages - 1)) return results;
    if (!nextCursor) {
      throw new WixBookingsReaderError('Wix Bookings Reader reported another page without a cursor.', 502);
    }
    cursor = nextCursor;
  }

  if (allowTruncated) return results;
  throw new WixBookingsReaderError(`Wix Bookings Reader exceeded the safe ${maxPages}-page read limit.`, 502);
}

/**
 * Queries Wix Bookings Reader V2 `extended-bookings/query` across cursor pages
 * with total deadline, missing-cursor / page-limit fail-closed checks, and 401 refresh.
 */
export async function queryWixExtendedBookings(
  filter: Record<string, unknown>,
  limit = PAGE_LIMIT,
  maxPages = 10,
  options?: { allowTruncated?: boolean; withEcomOrder?: boolean }
): Promise<{ extendedBookings: unknown[] }> {
  const extendedBookings = await paginateBookingsReader<unknown>(
    filter,
    limit,
    maxPages,
    (json) => {
      const payload = json as {
        extendedBookings?: unknown[];
        pagingMetadata?: { hasNext?: boolean; cursors?: { next?: string } };
      };
      return {
        items: Array.isArray(payload.extendedBookings) ? payload.extendedBookings : [],
        hasNext: Boolean(payload.pagingMetadata?.hasNext),
        nextCursor: payload.pagingMetadata?.cursors?.next,
      };
    },
    options
  );
  return { extendedBookings };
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

/** Warms the server-side Bookings Reader auth token once before fanning out concurrent queries. */
export async function warmBookingsReaderAuth(): Promise<void> {
  await resolveBookingsReaderAuth();
}

function israelMidnightUtc(date: string): string {
  const [year, month, day] = date.split('-').map(Number);
  const wallClockUtc = Date.UTC(year, month - 1, day);
  const firstGuess = wallClockUtc - israelOffsetMs(wallClockUtc);
  return new Date(wallClockUtc - israelOffsetMs(firstGuess)).toISOString();
}

function dayStartFilter(date: string, includePreviousDay = false) {
  const startDate = includePreviousDay ? addDaysToYmd(date, -1) : date;
  // Wix Bookings Reader V2 rejects multiple operators inside one field object
  // (HTTP 400 INVALID_FILTER). Combine range bounds and status via `$and`;
  // `$ne: 'CREATED'` keeps both CONFIRMED and PENDING while excluding unpaid drafts.
  return {
    $and: [
      { 'booking.startDate': { $gte: israelMidnightUtc(startDate) } },
      { 'booking.startDate': { $lt: israelMidnightUtc(addDaysToYmd(date, 1)) } },
      { 'booking.status': { $ne: 'CREATED' } },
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
      (booking.status !== 'CONFIRMED' && booking.status !== 'PENDING') ||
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
    response = await fetchWixRest(QUERY_EXTENDED_BOOKINGS_URL, {
      method: 'POST',
      headers,
      body,
      timeoutMs: UPSTREAM_READ_TIMEOUT_MS,
    });
  } catch (error) {
    if (isWixTimeoutError(error)) {
      throw new WixBookingsReaderError('Wix Bookings Reader did not respond before its read deadline.', 504);
    }
    throw error;
  }
  if (response.status === 401 && canRetryOn401) {
    await cancelResponseBody(response);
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

  return paginateBookingsReader<WixConfirmedBookingInterval>(
    dayStartFilter(date, options.includePreviousDay === true),
    PAGE_LIMIT,
    MAX_PAGES,
    (json) => {
      const parsed = bookingReaderResponseSchema.parse(json);
      return {
        items: capacityProjection(parsed),
        hasNext: Boolean(parsed.pagingMetadata?.hasNext),
        nextCursor: parsed.pagingMetadata?.cursors?.next,
      };
    }
  );
}
