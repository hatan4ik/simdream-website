import 'server-only';

import { z } from 'zod';
import { SIMULATOR_PACKAGES } from '@/lib/db/seed-data';
import { UPSTREAM_READ_TIMEOUT_MS } from '@/lib/http/timeouts';
import { isoDate } from '@/lib/validation';
import { wixServiceIdFor } from './catalog';
import { getWixSiteId } from './config';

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
                startDate: z.string(),
                endDate: z.string(),
                bookedEntity: z
                  .object({
                    slot: z
                      .object({
                        serviceId: z.string(),
                        resource: z.object({ id: z.string().optional() }).loose().optional(),
                      })
                      .loose()
                      .optional(),
                  })
                  .loose(),
              })
              .loose(),
          })
          .loose()
      )
      .default([]),
    pagingMetadata: z
      .object({ cursors: z.object({ next: z.string().optional() }).loose().optional() })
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

function requiredReadApiKey(): string {
  const apiKey = process.env.WIX_BOOKINGS_READ_API_KEY?.trim();
  if (!apiKey) throw new WixBookingsReaderError('WIX_BOOKINGS_READ_API_KEY is required for Wix-authoritative capacity reads.');
  return apiKey;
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

function nextCalendarDate(date: string): string {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day + 1)).toISOString().slice(0, 10);
}

function dayStartFilter(date: string) {
  return {
    'booking.startDate': {
      $gte: israelMidnightUtc(date),
      $lt: israelMidnightUtc(nextCalendarDate(date)),
    },
  };
}

function mappedSimulatorServiceIds(): Set<string> {
  return new Set(SIMULATOR_PACKAGES.map((pkg) => wixServiceIdFor(pkg.id)).filter((serviceId): serviceId is string => Boolean(serviceId)));
}

function capacityProjection(response: z.infer<typeof bookingReaderResponseSchema>): WixConfirmedBookingInterval[] {
  const mappedServiceIds = mappedSimulatorServiceIds();
  const intervals: WixConfirmedBookingInterval[] = [];
  for (const { booking } of response.extendedBookings) {
    const slot = booking.bookedEntity.slot;
    if (booking.status !== 'CONFIRMED' || !slot || !mappedServiceIds.has(slot.serviceId)) continue;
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

/**
 * Reads the real Wix-confirmed appointment intervals that begin on one Israel
 * date. The Bookings Reader response contains customer data, but this module
 * immediately narrows it to the capacity fields above and never logs it.
 */
export async function listConfirmedWixBookingIntervals(date: string): Promise<WixConfirmedBookingInterval[]> {
  isoDate.parse(date);
  const apiKey = requiredReadApiKey();
  const siteId = getWixSiteId();
  if (!siteId) throw new WixBookingsReaderError('WIX_SITE_ID is required for Wix-authoritative capacity reads.');

  const intervals: WixConfirmedBookingInterval[] = [];
  let cursor: string | undefined;

  for (let page = 0; page < MAX_PAGES; page += 1) {
    const body = cursor
      ? { query: { cursorPaging: { limit: PAGE_LIMIT, cursor } } }
      : { query: { filter: dayStartFilter(date), cursorPaging: { limit: PAGE_LIMIT } } };
    let response: Response;
    try {
      response = await fetch(QUERY_EXTENDED_BOOKINGS_URL, {
        method: 'POST',
        headers: {
          Authorization: apiKey,
          'wix-site-id': siteId,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(UPSTREAM_READ_TIMEOUT_MS),
      });
    } catch (error) {
      if (error instanceof DOMException && error.name === 'TimeoutError') {
        throw new WixBookingsReaderError('Wix Bookings Reader did not respond before its read deadline.', 504);
      }
      throw error;
    }
    if (!response.ok) throw new WixBookingsReaderError(`Wix Bookings Reader returned HTTP ${response.status}.`, response.status);

    const parsed = bookingReaderResponseSchema.parse(await response.json());
    intervals.push(...capacityProjection(parsed));
    cursor = parsed.pagingMetadata?.cursors?.next;
    if (!cursor) return intervals;
  }

  throw new WixBookingsReaderError(`Wix Bookings Reader exceeded the safe ${MAX_PAGES}-page capacity-read limit.`, 502);
}
