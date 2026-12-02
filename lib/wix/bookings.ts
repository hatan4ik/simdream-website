import { z } from 'zod';
import { SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { WIX_TIME_ZONE } from './config';
import { AVAILABILITY_TOTAL_TIMEOUT_MS, UPSTREAM_READ_TIMEOUT_MS } from '@/lib/http/timeouts';
import { WixApiError, wixPost } from './client';
import { WIX_SERVICE_IDS } from './catalog';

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
    cursorPagingMetadata: z
      .object({
        hasNext: z.boolean().optional(),
        cursors: z.object({ next: z.string().optional() }).loose().optional(),
      })
      .loose()
      .optional(),
  })
  .loose();

const WIX_SERVICES_CACHE_TTL_MS = 5 * 60 * 1_000;
let cachedWixServices: { expiresAtMs: number; services: WixService[] } | null = null;
let inFlightWixServices: Promise<WixService[]> | null = null;

/** Every Bookings service on the headless site (one page; cached 5 minutes per isolate with in-flight deduplication). */
export async function listWixServices(): Promise<WixService[]> {
  if (cachedWixServices && Date.now() < cachedWixServices.expiresAtMs) {
    return cachedWixServices.services;
  }
  if (inFlightWixServices) return inFlightWixServices;
  const load = (async () => {
    const data = await wixPost(QUERY_SERVICES_URL, { query: { paging: { limit: 100 } } }, { timeoutMs: UPSTREAM_READ_TIMEOUT_MS });
    const services = queryServicesResponse.parse(data).services;
    cachedWixServices = { expiresAtMs: Date.now() + WIX_SERVICES_CACHE_TTL_MS, services };
    return services;
  })();
  inFlightWixServices = load;
  try {
    return await load;
  } finally {
    if (inFlightWixServices === load) inFlightWixServices = null;
  }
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
  const timeSlots: WixTimeSlot[] = [];
  let timeZone = WIX_TIME_ZONE;
  let cursor: string | undefined;

  // The documented endpoint can return more than one cursor page. A shadow
  // comparison must be complete; silently comparing only the first page could
  // make a non-matching availability calendar look healthy.
  const startedAt = Date.now();
  for (let page = 0; page < 20; page += 1) {
    if (Date.now() - startedAt > AVAILABILITY_TOTAL_TIMEOUT_MS) {
      throw new WixApiError(504, LIST_TIME_SLOTS_URL, `Wix availability took longer than ${AVAILABILITY_TOTAL_TIMEOUT_MS} ms across its pages.`);
    }
    const data = await wixPost(LIST_TIME_SLOTS_URL, {
      serviceId: window.serviceId,
      fromLocalDate: window.fromLocalDate,
      toLocalDate: window.toLocalDate,
      timeZone: WIX_TIME_ZONE,
      bookable: true,
      ...(window.includeResourceTypeIds?.length
        ? { includeResourceTypeIds: window.includeResourceTypeIds }
        : {}),
      // Wix advises passing only `addOnIds` and omitting `durationInMinutes`: it adds the durations itself.
      ...(window.addOnIds?.length ? { customerChoices: { addOnIds: window.addOnIds } } : {}),
      cursorPaging: { limit: 1000, ...(cursor ? { cursor } : {}) },
    }, { timeoutMs: UPSTREAM_READ_TIMEOUT_MS });
    const parsed = listTimeSlotsResponse.parse(data);
    timeSlots.push(...parsed.timeSlots);
    timeZone = parsed.timeZone ?? timeZone;

    if (!parsed.cursorPagingMetadata?.hasNext) return { timeSlots, timeZone };
    cursor = parsed.cursorPagingMetadata.cursors?.next;
    if (!cursor) {
      throw new WixApiError(502, LIST_TIME_SLOTS_URL, 'Wix reported another availability page without a cursor.');
    }
  }

  throw new WixApiError(502, LIST_TIME_SLOTS_URL, 'Wix availability pagination exceeded the safe 20-page limit.');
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

/**
 * Compares the local catalog with the live Wix services it maps to (all 10 of 10 mapped).
 * SimDream operates flat fixed tariffs with no surcharge.
 */
export function reconcileCatalog(services: WixService[]): CatalogMismatch[] {
  const byId = new Map(services.map((service) => [service.id, service]));
  const mismatches: CatalogMismatch[] = [];

  for (const pkg of SIMULATOR_PACKAGES) {
    const serviceId = WIX_SERVICE_IDS[pkg.id];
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
    if (service.name !== pkg.title) report('name', pkg.title, service.name);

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
