import 'server-only';

import { z } from 'zod';
import { SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { UPSTREAM_READ_TIMEOUT_MS } from '@/lib/http/timeouts';
import { isoDate } from '@/lib/validation';
import { wixServiceIdFor } from './catalog';
import { getWixSiteId } from './config';

const QUERY_EXTENDED_BOOKINGS_URL = 'https://www.wixapis.com/_api/bookings-reader/v2/extended-bookings/query';
const OAUTH_TOKEN_URL = 'https://www.wixapis.com/oauth2/token';
const PAGE_LIMIT = 100;
const MAX_PAGES = 20;
const OAUTH_REFRESH_MARGIN_MS = 60_000;
const ISRAEL_TIME_ZONE = 'Asia/Jerusalem';

const oauthTokenResponseSchema = z
  .object({
    access_token: z.string().min(1),
    expires_in: z.number().positive().optional(),
  })
  .loose();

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

interface ManagedWixAppCredentials {
  clientId: string;
  clientSecret: string;
  instanceId: string;
}

let cachedAppToken: { cacheKey: string; accessToken: string; expiresAtMs: number } | null = null;

/** Test seam: clears the cached Wix managed-app OAuth token. */
export function resetWixBookingsReaderAuthForTests(): void {
  cachedAppToken = null;
}

function managedWixAppCredentials(): ManagedWixAppCredentials | null {
  const clientId = process.env.WIX_CLIENT_ID?.trim();
  const clientSecret = process.env.WIX_CLIENT_SECRET?.trim();
  const instanceId = process.env.WIX_CLIENT_INSTANCE_ID?.trim();
  return clientId && clientSecret && instanceId ? { clientId, clientSecret, instanceId } : null;
}

async function getManagedWixAppToken(creds: ManagedWixAppCredentials, forceRefresh = false): Promise<string> {
  const cacheKey = `${creds.clientId}\0${creds.instanceId}\0${creds.clientSecret}`;
  if (!forceRefresh && cachedAppToken && cachedAppToken.cacheKey === cacheKey && Date.now() < cachedAppToken.expiresAtMs) {
    return cachedAppToken.accessToken;
  }
  let response: Response;
  try {
    response = await fetch(OAUTH_TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        grant_type: 'client_credentials',
        client_id: creds.clientId,
        client_secret: creds.clientSecret,
        instance_id: creds.instanceId,
      }),
      signal: AbortSignal.timeout(UPSTREAM_READ_TIMEOUT_MS),
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'TimeoutError') {
      throw new WixBookingsReaderError('Wix OAuth token endpoint did not respond before its read deadline.', 504);
    }
    throw error;
  }
  if (!response.ok) {
    throw new WixBookingsReaderError(`Wix OAuth token endpoint returned HTTP ${response.status}.`, response.status);
  }
  const parsed = oauthTokenResponseSchema.parse(await response.json());
  const ttlMs = Math.max(0, (parsed.expires_in ?? 3600) * 1000 - OAUTH_REFRESH_MARGIN_MS);
  cachedAppToken = { cacheKey, accessToken: parsed.access_token, expiresAtMs: Date.now() + ttlMs };
  return parsed.access_token;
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
  const appCreds = managedWixAppCredentials();
  if (appCreds) {
    const accessToken = await getManagedWixAppToken(appCreds, forceRefresh);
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

function nextCalendarDate(date: string): string {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day + 1)).toISOString().slice(0, 10);
}

function dayStartFilter(date: string) {
  // Wix Bookings Reader V2 rejects multiple operators inside one field object
  // (HTTP 400 INVALID_FILTER). Combine range bounds and status via `$and`.
  return {
    $and: [
      { 'booking.startDate': { $gte: israelMidnightUtc(date) } },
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
    cachedAppToken = null;
    return postBookingsReaderPage(body, true);
  }
  return response;
}

/**
 * Reads the real Wix-confirmed appointment intervals that begin on one Israel
 * date. The Bookings Reader response contains customer data, but this module
 * immediately narrows it to the capacity fields above and never logs it.
 */
export async function listConfirmedWixBookingIntervals(date: string): Promise<WixConfirmedBookingInterval[]> {
  isoDate.parse(date);
  // Fail closed before issuing any paging loop when no valid server credentials exist.
  await resolveBookingsReaderAuth();

  const intervals: WixConfirmedBookingInterval[] = [];
  let cursor: string | undefined;

  for (let page = 0; page < MAX_PAGES; page += 1) {
    const body = cursor
      ? { query: { cursorPaging: { limit: PAGE_LIMIT, cursor } } }
      : { query: { filter: dayStartFilter(date), cursorPaging: { limit: PAGE_LIMIT } } };
    const response = await postBookingsReaderPage(body);
    if (!response.ok) throw new WixBookingsReaderError(`Wix Bookings Reader returned HTTP ${response.status}.`, response.status);

    const parsed = bookingReaderResponseSchema.parse(await response.json());
    intervals.push(...capacityProjection(parsed));
    if (parsed.pagingMetadata?.hasNext === false) return intervals;
    cursor = parsed.pagingMetadata?.cursors?.next;
    if (!cursor) return intervals;
  }

  throw new WixBookingsReaderError(`Wix Bookings Reader exceeded the safe ${MAX_PAGES}-page capacity-read limit.`, 502);
}
