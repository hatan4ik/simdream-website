import { z } from 'zod';
import { createTtlCache } from '@/lib/cache/ttl-cache';
import { SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { WIX_TIME_ZONE } from './config';
import { AVAILABILITY_TOTAL_TIMEOUT_MS, UPSTREAM_READ_TIMEOUT_MS } from '@/lib/http/timeouts';
import { WixApiError, wixPost } from './client';
import { wixServiceIdFor } from './catalog';
import { paginateWixCursor } from './pagination';
import { cursorMetaSchema } from './schemas';

// Endpoints confirmed against the Wix REST reference:
// https://dev.wix.com/docs/api-reference/business-solutions/bookings/services/services-v2/query-services
// https://dev.wix.com/docs/api-reference/business-solutions/bookings/time-slots/time-slots-v2/list-availability-time-slots
const QUERY_SERVICES_URL = 'https://www.wixapis.com/_api/bookings/v2/services/query';
const LIST_TIME_SLOTS_URL = 'https://www.wixapis.com/_api/service-availability/v2/time-slots';

const priceSchema = z.object({ value: z.string(), currency: z.string().optional() });

/**
 * Query Services returns resource-type references for appointment services.
 * The resource type, rather than an individual staff member, is the capacity
 * that prevents a 60-minute service and a 90-minute service from double
 * booking the one physical Boeing simulator.
 */
const serviceResourceSchema = z
  .object({
    id: z.string().optional(),
    resourceTypeId: z.string().optional(),
    resourceType: z.object({ id: z.string().optional() }).optional(),
  })
  .loose();

export const wixServiceSchema = z
  .object({
    id: z.string(),
    name: z.string(),
    type: z.string(),
    hidden: z.boolean().optional(),
    schedule: z
      .object({
        availabilityConstraints: z
          .object({ sessionDurations: z.array(z.number()).optional() })
          .optional(),
      })
      .optional(),
    payment: z
      .object({
        rateType: z.string().optional(),
        fixed: z.object({ price: priceSchema.optional() }).optional(),
        varied: z
          .object({ minPrice: priceSchema.optional(), maxPrice: priceSchema.optional() })
          .optional(),
        options: z
          .object({
            online: z.boolean().optional(),
            inPerson: z.boolean().optional(),
          })
          .optional(),
      })
      .optional(),
    serviceResources: z.array(serviceResourceSchema).optional(),
    locations: z
      .array(
        z
          .object({
            id: z.string().optional(),
            type: z.string().optional(),
          })
          .loose()
      )
      .optional(),
    category: z.object({ id: z.string().optional(), name: z.string().optional() }).optional(),
  })
  .loose();

export type WixService = z.infer<typeof wixServiceSchema>;

/** Resource-type ids required by a Wix Bookings appointment service. */
export function wixResourceTypeIdsForService(service: WixService): string[] {
  const ids = new Set<string>();
  for (const resource of service.serviceResources ?? []) {
    // Different documented/read API shapes expose the same resource-type
    // reference under one of these fields. Never use a physical resource id:
    // services point at a resource *type* and Wix chooses its available item.
    const id = resource.resourceType?.id ?? resource.resourceTypeId ?? resource.id;
    if (id) ids.add(id);
  }
  return [...ids];
}

/**
 * Finds resource types common to every mapped service. No common type means
 * a booking for one duration could leave another duration's calendar unaware
 * of the physical simulator reservation.
 */
export function sharedWixResourceTypeIds(services: readonly WixService[], serviceIds: readonly string[]): string[] {
  const servicesById = new Map(services.map((service) => [service.id, service]));
  let shared: Set<string> | undefined;

  for (const serviceId of serviceIds) {
    const service = servicesById.get(serviceId);
    if (!service) return [];

    const resourceTypeIds = wixResourceTypeIdsForService(service);
    if (resourceTypeIds.length === 0) return [];

    if (!shared) {
      shared = new Set(resourceTypeIds);
      continue;
    }

    for (const id of shared) {
      if (!resourceTypeIds.includes(id)) shared.delete(id);
    }
    if (shared.size === 0) return [];
  }

  return [...(shared ?? [])];
}

const queryServicesResponse = z.object({ services: z.array(wixServiceSchema).default([]) }).loose();

export const wixTimeSlotSchema = z
  .object({
    serviceId: z.string().optional(),
    scheduleId: z.string().optional(),
    localStartDate: z.string(),
    localEndDate: z.string(),
    bookable: z.boolean().optional(),
    location: z
      .object({
        id: z.string().optional(),
        name: z.string().optional(),
        locationType: z.string().optional(),
      })
      .loose()
      .optional(),
    availableResources: z
      .array(
        z
          .object({
            resourceTypeId: z.string().optional(),
            resources: z
              .array(
                z
                  .object({
                    id: z.string().optional(),
                    name: z.string().optional(),
                  })
                  .loose()
              )
              .optional(),
          })
          .loose()
      )
      .optional(),
  })
  .loose();

export type WixTimeSlot = z.infer<typeof wixTimeSlotSchema>;

const listTimeSlotsResponse = z
  .object({
    timeSlots: z.array(wixTimeSlotSchema).default([]),
    timeZone: z.string().optional(),
    cursorPagingMetadata: cursorMetaSchema.optional(),
  })
  .loose();

const wixServicesCache = createTtlCache<string, WixService[]>({ maxEntries: 1, ttlMs: 5 * 60 * 1_000 });

/** Test seam: clears the per-isolate Wix services cache. */
export function resetWixServicesCacheForTests(): void {
  wixServicesCache.clear();
}

/** Every Bookings service on the headless site (one page; plain-value 5-minute TTL cache per isolate). */
export async function listWixServices(): Promise<WixService[]> {
  return wixServicesCache.getOrLoad(
    'default',
    async () => {
      const data = await wixPost(QUERY_SERVICES_URL, { query: { paging: { limit: 100 } } }, { timeoutMs: UPSTREAM_READ_TIMEOUT_MS });
      return queryServicesResponse.parse(data).services;
    },
    { shouldCache: (services) => services.length > 0 }
  );
}

export interface AvailabilityWindow {
  serviceId: string;
  /** Local wall-clock bounds in the business time zone, e.g. 2026-11-04T00:00:00. */
  fromLocalDate: string;
  toLocalDate: string;
  /** Asks Wix to return assignable physical resources for the selected service slot. */
  includeResourceTypeIds?: string[];
  /**
   * Native Wix Bookings add-on ids. Wix then returns each slot as long as the service
   * plus every add-on's duration, so the slot is the whole operational period.
   */
  addOnIds?: readonly string[];
}

/** Bookable appointment slots for one service, as Wix computes them from staff hours. */
export async function listWixAvailability(window: AvailabilityWindow): Promise<{
  timeSlots: WixTimeSlot[];
  timeZone: string;
}> {
  let timeZone = WIX_TIME_ZONE;
  const { items: timeSlots } = await paginateWixCursor<WixTimeSlot>({
    maxPages: 20,
    timeoutMs: AVAILABILITY_TOTAL_TIMEOUT_MS,
    strict: true,
    operation: 'Wix availability',
    onError: (status, message) => new WixApiError(status, LIST_TIME_SLOTS_URL, message),
    fetchPage: async ({ cursor, remainingMs }) => {
      const data = await wixPost(
        LIST_TIME_SLOTS_URL,
        {
          serviceId: window.serviceId,
          fromLocalDate: window.fromLocalDate,
          toLocalDate: window.toLocalDate,
          timeZone: WIX_TIME_ZONE,
          bookable: true,
          ...(window.includeResourceTypeIds?.length ? { includeResourceTypeIds: window.includeResourceTypeIds } : {}),
          // Wix advises passing only `addOnIds` and omitting `durationInMinutes`: it adds the durations itself.
          ...(window.addOnIds?.length ? { customerChoices: { addOnIds: window.addOnIds } } : {}),
          cursorPaging: { limit: 1000, ...(cursor ? { cursor } : {}) },
        },
        { timeoutMs: Math.min(UPSTREAM_READ_TIMEOUT_MS, remainingMs) }
      );
      const parsed = listTimeSlotsResponse.parse(data);
      timeZone = parsed.timeZone ?? timeZone;
      return {
        items: parsed.timeSlots,
        hasNext: Boolean(parsed.cursorPagingMetadata?.hasNext),
        nextCursor: parsed.cursorPagingMetadata?.cursors?.next,
      };
    },
  });
  return { timeSlots, timeZone };
}

export interface CatalogMismatch {
  packageId: string;
  serviceId: string;
  field: 'missing' | 'name' | 'duration' | 'price' | 'hidden' | 'type';
  expected: string;
  actual: string;
}

function servicePrice(service: WixService): string {
  const fixed = service.payment?.fixed?.price?.value;
  if (fixed) return fixed;
  const varied = service.payment?.varied;
  if (varied?.minPrice?.value) return `${varied.minPrice.value}-${varied.maxPrice?.value ?? '?'}`;
  return service.payment?.rateType ?? 'none';
}

/** Canonical Hebrew base service names on SimDream-Staging (primary locale `he`). */
export const WIX_SERVICE_HE_TITLES: Readonly<Record<string, string>> = {
  'pkg-discovery-30': 'טיסת טעימה — בואינג 737 MAX (30 דק׳)',
  'pkg-promo-45': 'טיסת יום א׳–ג׳ (45 דק׳)',
  'pkg-captain-60': 'קברניט לשעה (60 דק׳)',
  'pkg-ultimate-90': 'אתגר הקברניטים (90 דק׳)',
  'pkg-grand-120': 'אודיסיאת הקברניט הגדולה (120 דק׳)',
  'pkg-pro-60': 'הכנה למיוני חברות תעופה 60 PRO',
  'pkg-pro-90': 'הכנה למיוני חברות תעופה 90 PRO',
  'pkg-assessment-prep-120': 'הכנה למיוני חברות תעופה 120 PRO',
  'pkg-fear-of-flying-90': 'מפגש התמודדות עם פחד טיסה (60 דק׳)',
  'pkg-corporate-crm': 'סדנת מנהיגות ו-CRM לצוותי הנהלה',
};

/**
 * Compares the local catalog with the live Wix services it maps to (all 10 of 10 mapped).
 * SimDream operates flat fixed tariffs with no surcharge.
 * Accepts either the canonical English catalog title or the Hebrew primary-locale name.
 */
export function reconcileCatalog(services: WixService[]): CatalogMismatch[] {
  const byId = new Map(services.map((service) => [service.id, service]));
  const mismatches: CatalogMismatch[] = [];

  for (const pkg of SIMULATOR_PACKAGES) {
    const serviceId = wixServiceIdFor(pkg.id);
    if (!serviceId) continue;
    const service = byId.get(serviceId);
    const report = (field: CatalogMismatch['field'], expected: string, actual: string) =>
      mismatches.push({ packageId: pkg.id, serviceId, field, expected, actual });

    if (!service) {
      report('missing', pkg.title, 'no such service');
      continue;
    }
    if (service.type !== 'APPOINTMENT') report('type', 'APPOINTMENT', service.type);
    if (service.hidden) report('hidden', 'visible', 'hidden');
    const expectedHeTitle = WIX_SERVICE_HE_TITLES[pkg.id];
    if (service.name !== pkg.title && service.name !== expectedHeTitle) {
      report('name', pkg.title, service.name);
    }

    const durations = service.schedule?.availabilityConstraints?.sessionDurations ?? [];
    if (!durations.includes(pkg.durationMinutes)) {
      report('duration', String(pkg.durationMinutes), durations.join(',') || 'none');
    }

    const price = servicePrice(service);
    const expectedPrice = String(pkg.priceIls);
    const fixedNumber = Number(service.payment?.fixed?.price?.value ?? '');
    const variedMinNumber = Number(service.payment?.varied?.minPrice?.value ?? '');
    const priceMatches =
      price === expectedPrice ||
      price.startsWith(`${expectedPrice}-`) ||
      (Number.isFinite(fixedNumber) && Boolean(service.payment?.fixed?.price?.value) && fixedNumber === pkg.priceIls) ||
      (Number.isFinite(variedMinNumber) && Boolean(service.payment?.varied?.minPrice?.value) && variedMinNumber === pkg.priceIls);
    if (!priceMatches) report('price', expectedPrice, price);
  }

  return mismatches;
}
