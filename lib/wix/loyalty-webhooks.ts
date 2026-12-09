import 'server-only';

import { importSPKI, jwtVerify, type JWTPayload } from 'jose';
import { packageIdForWixService } from './catalog';
import type { WixLoyaltyWebhookConfig } from './loyalty-config';

const CLOCK_SKEW_SECONDS = 30;

export type WixOrderWebhookEventType = 'order_paid' | 'order_canceled' | 'order_refunded' | 'unknown';

export interface WixOrderWebhookLineItem {
  serviceId?: string;
  packageId?: string;
  quantity: number;
  priceIls: number;
  claimToken?: string;
}

export interface WixOrderWebhookEvent {
  eventType: WixOrderWebhookEventType;
  orderId: string;
  contactId: string | null;
  memberId?: string | null;
  orderTotalIls?: number | null;
  appliedCouponCodes: string[];
  hasAnyDiscount: boolean;
  lineItems: WixOrderWebhookLineItem[];
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const nonEmpty = (v: unknown): string | undefined => (typeof v === 'string' && v.trim() ? v.trim() : undefined);

function parseRecord(value: unknown): Record<string, unknown> | null {
  if (isRecord(value)) return value;
  if (typeof value !== 'string' || !value.trim().startsWith('{')) return null;
  try {
    const parsed: unknown = JSON.parse(value);
    return isRecord(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function parseAmount(value: unknown): number {
  const raw = isRecord(value) ? value.amount : value;
  const num = typeof raw === 'number' ? raw : typeof raw === 'string' && raw.trim() ? Number(raw) : NaN;
  return Number.isFinite(num) && num > 0 ? Math.round(num) : 0;
}

function parseNonNegativeAmountOrNull(value: unknown): number | null {
  if (value === undefined || value === null) return null;
  const raw = isRecord(value) ? value.amount : value;
  const num = typeof raw === 'number' ? raw : typeof raw === 'string' && raw.trim() ? Number(raw) : NaN;
  return Number.isFinite(num) && num >= 0 ? Math.round(num) : null;
}

function extractOrderTotalIls(order: Record<string, unknown>): number | null {
  if (isRecord(order.priceSummary)) {
    const fromTotal = parseNonNegativeAmountOrNull(order.priceSummary.total);
    if (fromTotal !== null) return fromTotal;
    const fromTotalPrice = parseNonNegativeAmountOrNull(order.priceSummary.totalPrice);
    if (fromTotalPrice !== null) return fromTotalPrice;
  }
  if (isRecord(order.totals)) {
    const fromTotals = parseNonNegativeAmountOrNull(order.totals.total);
    if (fromTotals !== null) return fromTotals;
  }
  return null;
}

function isCurrentJwt(payload: JWTPayload, now: Date): boolean {
  const nowSec = Math.floor(now.getTime() / 1_000);
  return (
    typeof payload.iat === 'number' &&
    Number.isFinite(payload.iat) &&
    payload.iat <= nowSec + CLOCK_SKEW_SECONDS &&
    typeof payload.exp === 'number' &&
    Number.isFinite(payload.exp) &&
    payload.exp > nowSec - CLOCK_SKEW_SECONDS
  );
}

function findFieldToken(collection: unknown, fieldId: string): string | undefined {
  if (Array.isArray(collection)) {
    for (const entry of collection) {
      if (isRecord(entry) && (entry.id ?? entry._id ?? entry.fieldId ?? entry.key) === fieldId) {
        const val = nonEmpty(entry.value);
        if (val) return val;
      }
    }
    return undefined;
  }
  if (!isRecord(collection)) return undefined;
  const direct = collection[fieldId];
  return nonEmpty(direct) ?? (isRecord(direct) ? nonEmpty(direct.value) : undefined);
}

function extractClaimToken(item: Record<string, unknown>, fieldId: string | undefined): string | undefined {
  if (!fieldId) return undefined;
  const top =
    findFieldToken(item.additionalFields, fieldId) ??
    findFieldToken(item.bookingAdditionalFields, fieldId) ??
    findFieldToken(item.customFields, fieldId);
  if (top) return top;
  const opts = isRecord(item.catalogReference) && isRecord(item.catalogReference.options) ? item.catalogReference.options : null;
  if (!opts) return undefined;
  return (
    findFieldToken(opts.customFields, fieldId) ??
    findFieldToken(opts.additionalFields, fieldId) ??
    findFieldToken(opts.bookingAdditionalFields, fieldId) ??
    findFieldToken(opts, fieldId) ??
    (isRecord(opts.booking) ? findFieldToken(opts.booking.additionalFields, fieldId) : undefined)
  );
}

function resolveEventType(hints: unknown[], order: Record<string, unknown>): WixOrderWebhookEventType {
  for (const hint of hints) {
    const text = nonEmpty(hint)?.toLowerCase();
    if (!text) continue;
    if (text.includes('refund')) return 'order_refunded';
    if (text.includes('cancel')) return 'order_canceled';
    if (text.includes('paid')) return 'order_paid';
  }
  const status = nonEmpty(order.status)?.toUpperCase();
  const payment = nonEmpty(order.paymentStatus)?.toUpperCase();
  if (payment?.includes('REFUND')) return 'order_refunded';
  if (status === 'CANCELED' || status === 'CANCELLED') return 'order_canceled';
  if (payment === 'PAID') return 'order_paid';
  return 'unknown';
}

function extractDiscounts(order: Record<string, unknown>): { appliedCouponCodes: string[]; hasAnyDiscount: boolean } {
  const codes = new Set<string>();
  let hasAnyDiscount = false;
  if (Array.isArray(order.appliedDiscounts)) {
    for (const d of order.appliedDiscounts) {
      if (!isRecord(d)) continue;
      if (isRecord(d.coupon)) {
        const code = nonEmpty(d.coupon.code);
        if (code) codes.add(code);
        hasAnyDiscount = true;
      }
      const dtype = nonEmpty(d.discountType)?.toUpperCase();
      if (dtype === 'COUPON' || dtype === 'AUTOMATIC' || parseAmount(d.discountAmount) > 0 || parseAmount(d.amount) > 0) {
        hasAnyDiscount = true;
      }
    }
  }
  if (isRecord(order.coupon)) {
    const code = nonEmpty(order.coupon.code);
    if (code) codes.add(code);
    hasAnyDiscount = true;
  }
  if (isRecord(order.priceSummary) && parseAmount(order.priceSummary.discount) > 0) hasAnyDiscount = true;
  return { appliedCouponCodes: [...codes], hasAnyDiscount };
}

function extractOrder(outer: Record<string, unknown>, inner: Record<string, unknown>): Record<string, unknown> {
  if (isRecord(inner.order)) return inner.order;
  if (isRecord(inner.entity)) return inner.entity;
  if (isRecord(inner.updatedEvent) && isRecord(inner.updatedEvent.currentEntity)) return inner.updatedEvent.currentEntity;
  if (isRecord(inner.actionEvent) && isRecord(inner.actionEvent.body) && isRecord(inner.actionEvent.body.order)) {
    return inner.actionEvent.body.order;
  }
  return isRecord(outer.order) ? outer.order : inner;
}

/** Verifies a Wix Webhooks V2 RS256 compact JWT and normalizes the order payload. */
export async function verifyWixLoyaltyWebhookEvent(
  compactJwt: string,
  config: WixLoyaltyWebhookConfig,
  claimFieldId?: string,
  now: Date = new Date()
): Promise<WixOrderWebhookEvent | null> {
  const trimmed = compactJwt.trim();
  if (!trimmed) return null;

  try {
    const publicKey = await importSPKI(config.publicKey, 'RS256');
    const { payload } = await jwtVerify(trimmed, publicKey, {
      algorithms: ['RS256'],
      audience: config.appId,
      issuer: 'wix.com',
      currentDate: now,
      clockTolerance: CLOCK_SKEW_SECONDS,
    });
    if (!isCurrentJwt(payload, now)) return null;

    const outer = parseRecord(payload.data);
    if (!outer) return null;
    const inner = parseRecord(outer.data) ?? parseRecord(outer.entityAsJson) ?? parseRecord(outer.entity) ?? outer;
    const order = extractOrder(outer, inner);
    const orderId = nonEmpty(order.id) ?? nonEmpty(order._id) ?? nonEmpty(inner.orderId) ?? nonEmpty(outer.entityId) ?? nonEmpty(outer.orderId);
    if (!orderId) return null;

    const contactId =
      (isRecord(order.buyerInfo) ? nonEmpty(order.buyerInfo.contactId) : undefined) ??
      (isRecord(inner.buyerInfo) ? nonEmpty(inner.buyerInfo.contactId) : undefined) ??
      nonEmpty(order.contactId) ??
      null;
    const memberId =
      (isRecord(order.buyerInfo) ? nonEmpty(order.buyerInfo.memberId) : undefined) ??
      (isRecord(inner.buyerInfo) ? nonEmpty(inner.buyerInfo.memberId) : undefined) ??
      nonEmpty(order.memberId);
    const orderTotalIls = extractOrderTotalIls(order);
    const eventType = resolveEventType([outer.eventType, outer.slug, inner.eventType, inner.slug, payload.eventType], order);
    const { appliedCouponCodes, hasAnyDiscount } = extractDiscounts(order);

    const lineItems: WixOrderWebhookLineItem[] = [];
    for (const rawItem of Array.isArray(order.lineItems) ? order.lineItems : []) {
      if (!isRecord(rawItem)) continue;
      const serviceId =
        (isRecord(rawItem.catalogReference) ? nonEmpty(rawItem.catalogReference.catalogItemId) : undefined) ??
        nonEmpty(rawItem.serviceId);
      const packageId = serviceId ? (packageIdForWixService(serviceId) ?? undefined) : undefined;
      const rawQty = Number(rawItem.quantity ?? 1);
      const quantity = Number.isFinite(rawQty) && rawQty > 0 ? Math.max(1, Math.round(rawQty)) : 1;
      const priceIls = parseAmount(rawItem.totalPriceAfterTax) || parseAmount(rawItem.lineItemPrice) || parseAmount(rawItem.price);
      const claimToken = extractClaimToken(rawItem, claimFieldId);
      lineItems.push({ ...(serviceId ? { serviceId } : {}), ...(packageId ? { packageId } : {}), quantity, priceIls, ...(claimToken ? { claimToken } : {}) });
    }

    return {
      eventType,
      orderId,
      contactId,
      ...(memberId ? { memberId } : {}),
      ...(orderTotalIls !== null ? { orderTotalIls } : {}),
      appliedCouponCodes,
      hasAnyDiscount,
      lineItems,
    };
  } catch {
    return null;
  }
}
