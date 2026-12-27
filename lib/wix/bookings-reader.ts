import 'server-only';

import { z } from 'zod';
import { SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { AVAILABILITY_TOTAL_TIMEOUT_MS, UPSTREAM_READ_TIMEOUT_MS } from '@/lib/http/timeouts';
import { israelLocalToInstant } from '@/lib/scheduler/israel-clock';
import { addDaysToYmd } from '@/lib/utils';
import { isoDate } from '@/lib/validation';
import { wixServiceIdFor } from './catalog';
import { getWixSiteId } from './config';
import {
  fetchManagedWixJson,
  getManagedWixAppCredentials,
  getManagedWixAppToken,
  resetManagedWixAppAuthForTests,
  WixManagedAppAuthError,
  WixUpstreamError,
} from './managed-app-auth';
import { paginateWixCursor } from './pagination';
import { cursorMetaSchema } from './schemas';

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
    pagingMetadata: cursorMetaSchema.optional(),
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

export class WixBookingsReaderError extends WixUpstreamError {}

const onReaderError = (status: number, message: string) => new WixBookingsReaderError(message, status);

/** Test seam: clears the cached Wix managed-app OAuth token. */
export function resetWixBookingsReaderAuthForTests(): void {
  resetManagedWixAppAuthForTests();
}

/** True when server-side Wix Bookings Reader V2 credentials are configured in this runtime. */
export function hasWixBookingsReaderCredentials(): boolean {
  return Boolean((process.env.WIX_BOOKINGS_READ_API_KEY?.trim() && getWixSiteId()) || getManagedWixAppCredentials());
}

function resolveApiKeyOverride(): { key: string; siteId: string } | undefined {
  const key = process.env.WIX_BOOKINGS_READ_API_KEY?.trim();
  if (key) {
    const siteId = getWixSiteId();
    if (!siteId) throw new WixBookingsReaderError('WIX_SITE_ID is required for Wix-authoritative capacity reads.');
    return { key, siteId };
  }
  if (!getManagedWixAppCredentials()) {
    throw new WixBookingsReaderError(
      'WIX_BOOKINGS_READ_API_KEY (or Wix managed app credentials WIX_CLIENT_ID/WIX_CLIENT_SECRET/WIX_CLIENT_INSTANCE_ID) is required for Wix-authoritative capacity reads.'
    );
  }
  return undefined;
}

/** Warms the server-side Bookings Reader auth token once before fanning out concurrent queries. */
export async function warmBookingsReaderAuth(): Promise<void> {
  if (resolveApiKeyOverride()) return;
  const creds = getManagedWixAppCredentials();
  if (!creds) return;
  try {
    await getManagedWixAppToken(creds);
  } catch (error) {
    if (error instanceof WixManagedAppAuthError) throw new WixBookingsReaderError(error.message, error.status);
    throw error;
  }
}

async function paginateBookingsReader<T>(
  filter: Record<string, unknown>,
  limit: number,
  maxPages: number,
  parsePage: (json: unknown) => { items: T[]; hasNext: boolean; nextCursor?: string },
  options: { allowTruncated?: boolean; withEcomOrder?: boolean; deadlineAtMs?: number } = {}
): Promise<T[]> {
  const apiKey = resolveApiKeyOverride();
  const withEcomOrder = options.withEcomOrder === true;
  const { items } = await paginateWixCursor<T>({
    maxPages,
    deadlineAtMs: options.deadlineAtMs,
    timeoutMs: options.deadlineAtMs === undefined ? AVAILABILITY_TOTAL_TIMEOUT_MS : undefined,
    strict: options.allowTruncated !== true,
    operation: 'Wix Bookings Reader',
    onError: onReaderError,
    fetchPage: ({ cursor, remainingMs }) =>
      fetchManagedWixJson(QUERY_EXTENDED_BOOKINGS_URL, {
        method: 'POST',
        body: {
          query: cursor ? { cursorPaging: { limit, cursor } } : { filter, cursorPaging: { limit } },
          ...(withEcomOrder ? { withEcomOrder: true } : {}),
        },
        readOnly: true,
        timeoutMs: Math.min(UPSTREAM_READ_TIMEOUT_MS, remainingMs),
        ...(apiKey ? { apiKey } : {}),
        onError: onReaderError,
        operation: 'Wix Bookings Reader',
        parse: parsePage,
      }),
  });
  return items;
}

/**
 * Queries Wix Bookings Reader V2 `extended-bookings/query` across cursor pages
 * with total deadline, missing-cursor / page-limit fail-closed checks, and 401 refresh.
 */
export async function queryWixExtendedBookings(
  filter: Record<string, unknown>,
  limit = PAGE_LIMIT,
  maxPages = 10,
  options?: { allowTruncated?: boolean; withEcomOrder?: boolean; deadlineAtMs?: number }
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

const israelMidnightUtc = (date: string): string => israelLocalToInstant(date).toISOString();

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
  await warmBookingsReaderAuth();

  return paginateBookingsReader<WixConfirmedBookingInterval>(
    dayStartFilter(date, options.includePreviousDay === true),
    PAGE_LIMIT,
    MAX_PAGES,
    (json) => {
      const parsed = bookingReaderResponseSchema.parse(json);
      return {
        items: capacityProjection(parsed),
        hasNext: Boolean(parsed.pagingMetadata?.hasNext),
        nextCursor: parsed.pagingMetadata?.cursors?.next ?? undefined,
      };
    }
  );
}
