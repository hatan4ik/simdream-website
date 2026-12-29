import 'server-only';

import { z } from 'zod';
import { UPSTREAM_READ_TIMEOUT_MS } from '@/lib/http/timeouts';
import { israelTimeOf, israelToday } from '@/lib/scheduler/israel-clock';
import { queryWixExtendedBookings } from '@/lib/wix/bookings-reader';
import { WIX_BOOKINGS_APP_ID } from '@/lib/wix/cart-v2-shared';
import {
  giftCertificatePackageIdForWixProduct,
  isWixGroundSchoolProductId,
  packageIdForWixService,
  subscriptionPassIdForWixPlan,
  WIX_ADDON_PRODUCT_IDS,
  WIX_GIFT_CARD_PRODUCT_ID,
  WIX_GIFT_CARDS_APP_ID,
} from '@/lib/wix/catalog';
import { fetchManagedWixJson, getManagedWixAppCredentials } from '@/lib/wix/managed-app-auth';
import { parseMoneyNumber } from '@/lib/wix/schemas';
import type { RefundProductKind, SubscriptionAudience, SubscriptionSessionMinutes } from './policy';

const WIX_ORDERS_SEARCH_URL = 'https://www.wixapis.com/ecom/v1/orders/search';
const ORDER_NUMBER_PATTERN = /^#?\s*(\d{3,12})$/;
const PRO_PACKAGE_IDS = new Set(['pkg-pro-60', 'pkg-pro-90', 'pkg-assessment-prep-120']);
const CORPORATE_PACKAGE_IDS = new Set(['pkg-corporate-crm']);
const ADDON_PRODUCT_IDS = new Set(Object.values(WIX_ADDON_PRODUCT_IDS));

const amountField = z.object({ amount: z.union([z.string(), z.number()]).optional() }).loose();
const lineItemSchema = z
  .object({
    productName: z.object({ original: z.string().optional(), translated: z.string().optional() }).loose().optional(),
    catalogReference: z
      .object({
        catalogItemId: z.string().optional(),
        appId: z.string().optional(),
        options: z.record(z.string(), z.unknown()).optional(),
      })
      .loose()
      .optional(),
    bookingId: z.string().optional(),
    subscriptionInfo: z.unknown().optional(),
  })
  .loose();

/**
 * Minimal order projection: only `buyerInfo.email` is parsed for server-side verification
 * and is NEVER returned in the lookup result.
 */
const orderProjectionSchema = z
  .object({
    number: z.union([z.string(), z.number()]).optional(),
    status: z.string().optional(),
    paymentStatus: z.string().optional(),
    purchasedDate: z.string().optional(),
    createdDate: z.string().optional(),
    buyerInfo: z.object({ email: z.string().optional() }).loose().optional(),
    balanceSummary: z.object({ paid: amountField.optional(), refunded: amountField.optional() }).loose().optional(),
    priceSummary: z.object({ total: amountField.optional() }).loose().optional(),
    lineItems: z.array(lineItemSchema).default([]),
  })
  .loose();

const ordersSearchResponseSchema = z.object({ orders: z.array(orderProjectionSchema).default([]) }).loose();

type WixOrderProjection = z.infer<typeof orderProjectionSchema>;
type WixLineItem = z.infer<typeof lineItemSchema>;

export type DetectedLookupProductKind = Extract<
  RefundProductKind,
  'flight' | 'pro_flight' | 'ground_school' | 'corporate_b2b' | 'voucher' | 'subscription'
>;

export type WixRefundOrderLookupResult =
  | { status: 'unavailable' }
  | { status: 'not_found' }
  | {
      status: 'matched';
      orderNumber: string;
      orderDate: string;
      paidIls: number;
      alreadyRefundedIls: number;
      alreadyCanceled: boolean;
      detectedProductKind: DetectedLookupProductKind | null;
      detectedSubscriptionAudience?: SubscriptionAudience | null;
      detectedSubscriptionMinutes?: SubscriptionSessionMinutes | null;
      sessionDate: string | null;
      sessionTime: string | null;
    };

/** Strips leading `#` and whitespace; returns numeric Wix order number or null if non-numeric. */
export function parseWixOrderNumber(orderReference: string): string | null {
  const match = ORDER_NUMBER_PATTERN.exec(orderReference.trim());
  return match ? match[1] : null;
}

function resolveOrderIsraelDate(order: WixOrderProjection): string | null {
  const raw = order.purchasedDate ?? order.createdDate;
  if (!raw) return null;
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? null : israelToday(parsed);
}

function kindFromServiceId(serviceId: string | undefined): 'flight' | 'pro_flight' | 'corporate_b2b' | null {
  const packageId = serviceId ? packageIdForWixService(serviceId.trim()) : null;
  if (!packageId) return null;
  if (CORPORATE_PACKAGE_IDS.has(packageId)) return 'corporate_b2b';
  return PRO_PACKAGE_IDS.has(packageId) ? 'pro_flight' : 'flight';
}

function detectProductKind(
  lineItems: WixLineItem[],
  resolvedBookingServiceId?: string | null
): DetectedLookupProductKind | null {
  const found = new Set<DetectedLookupProductKind>();

  for (const item of lineItems) {
    const ref = item.catalogReference;
    const itemId = ref?.catalogItemId?.trim() ?? '';
    const appId = ref?.appId?.trim() ?? '';
    const name = `${item.productName?.original ?? ''} ${item.productName?.translated ?? ''}`;
    if (itemId && ADDON_PRODUCT_IDS.has(itemId)) continue;

    if (
      appId === WIX_GIFT_CARDS_APP_ID ||
      itemId === WIX_GIFT_CARD_PRODUCT_ID ||
      (itemId && giftCertificatePackageIdForWixProduct(itemId) !== null) ||
      /gift\s*(?:card|cert)|voucher|שובר/i.test(name)
    ) {
      found.add('voucher');
    } else if (
      Boolean(item.subscriptionInfo) ||
      (itemId && subscriptionPassIdForWixPlan(itemId) !== null) ||
      /subscription|flight\s*track|מסלול|pricing\s*plan/i.test(name)
    ) {
      found.add('subscription');
    } else if (isWixGroundSchoolProductId(itemId)) {
      found.add('ground_school');
    } else {
      const optService = typeof ref?.options?.serviceId === 'string' ? ref.options.serviceId : undefined;
      const serviceKind = kindFromServiceId(itemId) ?? kindFromServiceId(optService);
      if (serviceKind) found.add(serviceKind);
    }
  }
  const resolvedBookingKind = kindFromServiceId(resolvedBookingServiceId ?? undefined);
  if (resolvedBookingKind) found.add(resolvedBookingKind);
  return found.size === 1 ? [...found][0] : null;
}

function detectSubscriptionSpec(
  lineItems: WixLineItem[]
): { audience: SubscriptionAudience; minutes: SubscriptionSessionMinutes } | null {
  for (const item of lineItems) {
    const itemId = item.catalogReference?.catalogItemId?.trim() ?? '';
    const passId = itemId ? subscriptionPassIdForWixPlan(itemId) : null;
    if (passId) {
      return {
        audience: passId.startsWith('pro-') ? 'pro' : 'consumer',
        minutes: passId.endsWith('x90') ? 90 : 60,
      };
    }
  }
  return null;
}

function extractBookingId(item: WixLineItem): string {
  if (item.bookingId?.trim()) return item.bookingId.trim();
  const ref = item.catalogReference;
  if (typeof ref?.options?.bookingId === 'string' && ref.options.bookingId.trim()) {
    return ref.options.bookingId.trim();
  }
  const itemId = ref?.catalogItemId?.trim() ?? '';
  const appId = ref?.appId?.trim() ?? '';
  if (appId === WIX_BOOKINGS_APP_ID && itemId && !packageIdForWixService(itemId)) {
    return itemId;
  }
  return '';
}

async function resolveSessionFromOrder(
  lineItems: WixLineItem[]
): Promise<{ sessionDate: string | null; sessionTime: string | null; serviceId: string | null }> {
  let inlineSessionDate: string | null = null;
  let inlineSessionTime: string | null = null;
  for (const item of lineItems) {
    const slot = item.catalogReference?.options?.slot;
    if (slot && typeof slot === 'object') {
      const slotServiceId =
        'serviceId' in slot && typeof slot.serviceId === 'string' && slot.serviceId.trim() !== ''
          ? slot.serviceId.trim()
          : null;
      const instant =
        'startDate' in slot && typeof slot.startDate === 'string' ? new Date(slot.startDate) : null;
      if (instant && !Number.isNaN(instant.getTime())) {
        inlineSessionDate = israelToday(instant);
        inlineSessionTime = israelTimeOf(instant);
        if (slotServiceId) {
          return { sessionDate: inlineSessionDate, sessionTime: inlineSessionTime, serviceId: slotServiceId };
        }
        break;
      }
    }
  }
  const bookingId = lineItems.map(extractBookingId).find((id) => id !== '');
  if (!bookingId) return { sessionDate: inlineSessionDate, sessionTime: inlineSessionTime, serviceId: null };

  try {
    const { extendedBookings } = await queryWixExtendedBookings(
      { 'booking.id': { $eq: bookingId } },
      5,
      1,
      { allowTruncated: true }
    );
    const matched = extendedBookings.find(
      (entry) => (entry as { booking?: { id?: string } })?.booking?.id === bookingId
    ) as
      | {
          booking?: {
            id?: string;
            startDate?: string;
            bookedEntity?: { slot?: { serviceId?: string; startDate?: string } };
          };
        }
      | undefined;
    const startRaw = matched?.booking?.startDate ?? matched?.booking?.bookedEntity?.slot?.startDate;
    const serviceId = matched?.booking?.bookedEntity?.slot?.serviceId?.trim() || null;
    const instant = startRaw ? new Date(startRaw) : null;
    if (instant && !Number.isNaN(instant.getTime())) {
      return { sessionDate: israelToday(instant), sessionTime: israelTimeOf(instant), serviceId };
    }
    return { sessionDate: inlineSessionDate, sessionTime: inlineSessionTime, serviceId };
  } catch {
    return { sessionDate: inlineSessionDate, sessionTime: inlineSessionTime, serviceId: null };
  }
}

/**
 * Looks up a Wix eCom order strictly by order number, Israel-calendar purchase date (`YYYY-MM-DD`),
 * AND buyer email. Returns ZERO PII and collapses unknown order / wrong date / wrong email / unpaid
 * orders into `{ status: 'not_found' }`.
 */
export async function lookupWixOrderForRefund(
  orderReference: string,
  expectedOrderDate: string,
  expectedEmail: string
): Promise<WixRefundOrderLookupResult> {
  if (!getManagedWixAppCredentials()) return { status: 'unavailable' };
  const orderNumber = parseWixOrderNumber(orderReference);
  const normalizedEmail = expectedEmail.trim().toLowerCase();
  if (!orderNumber || !normalizedEmail) return { status: 'not_found' };

  try {
    const parsed = await fetchManagedWixJson(WIX_ORDERS_SEARCH_URL, {
      method: 'POST',
      body: { search: { filter: { number: { $eq: orderNumber } }, cursorPaging: { limit: 5 } } },
      readOnly: true,
      timeoutMs: UPSTREAM_READ_TIMEOUT_MS,
      operation: 'Wix refund order lookup',
      parse: ordersSearchResponseSchema,
    });

    const match = parsed.orders.find(
      (order) =>
        String(order.number ?? '').trim() === orderNumber &&
        resolveOrderIsraelDate(order) === expectedOrderDate &&
        order.buyerInfo?.email?.trim().toLowerCase() === normalizedEmail
    );
    if (!match) return { status: 'not_found' };

    const paymentStatus = match.paymentStatus?.trim().toUpperCase() ?? '';
    const orderStatus = match.status?.trim().toUpperCase() ?? '';
    const paidFromBalance = parseMoneyNumber(match.balanceSummary?.paid?.amount);
    const fallbackTotal =
      paymentStatus === 'PAID' || paymentStatus === 'PARTIALLY_REFUNDED' || paymentStatus === 'FULLY_REFUNDED'
        ? parseMoneyNumber(match.priceSummary?.total?.amount)
        : undefined;
    const grossPaid = paidFromBalance ?? fallbackTotal ?? 0;
    const refunded = Math.max(0, parseMoneyNumber(match.balanceSummary?.refunded?.amount) ?? 0);
    const alreadyRefundedIls = Math.round(refunded * 100) / 100;
    const paidIls = Math.max(0, Math.round((grossPaid - refunded) * 100) / 100);
    const alreadyCanceled = orderStatus === 'CANCELED' || orderStatus === 'CANCELLED' || paymentStatus === 'FULLY_REFUNDED';
    if (grossPaid <= 0 && paymentStatus !== 'PAID' && !alreadyCanceled) return { status: 'not_found' };

    const sessionInfo = await resolveSessionFromOrder(match.lineItems);
    const detectedProductKind = detectProductKind(match.lineItems, sessionInfo.serviceId);
    const detectedSubscription = detectedProductKind === 'subscription' ? detectSubscriptionSpec(match.lineItems) : null;

    return {
      status: 'matched',
      orderNumber,
      orderDate: expectedOrderDate,
      paidIls,
      alreadyRefundedIls,
      alreadyCanceled,
      detectedProductKind,
      ...(detectedSubscription
        ? {
            detectedSubscriptionAudience: detectedSubscription.audience,
            detectedSubscriptionMinutes: detectedSubscription.minutes,
          }
        : {}),
      sessionDate: sessionInfo.sessionDate,
      sessionTime: sessionInfo.sessionTime,
    };
  } catch {
    return { status: 'unavailable' };
  }
}
