import 'server-only';

import { NextResponse } from 'next/server';
import { resolveRequestPublicSiteOrigin } from '@/lib/config/public-site-origin';
import { PRIVATE_NO_STORE } from '@/lib/http/api-route';
import { readTextBody } from '@/lib/http/read-json-body';
import { importHmacKey, verifyHmacSha256 } from '@/lib/security/web-crypto';
import { extractLineItemClaimToken } from './birthday-coupon-validation';
import { decodeBase64Url } from './birthday-pricing-claim';
import { verifyWixRs256Jwt } from './birthday-pricing-provider-auth';
import { packageIdForWixService, WIX_GIFT_CARD_PRODUCT_ID, WIX_GIFT_CARDS_APP_ID } from './catalog';
import { isWixConfigured } from './config';
import {
  getWixLoyaltyClaimFieldId,
  getWixLoyaltyCliWebhookSecret,
  getWixLoyaltyWebhookConfig,
  isWixLoyaltyFlagEnabled,
  type WixLoyaltyWebhookConfig,
} from './loyalty-config';
import { emptyToUndefined, isRecord, parseNonNegativeIls } from './schemas';

type WixOrderWebhookEventType = 'order_paid' | 'order_canceled' | 'order_refunded' | 'unknown';

export interface WixOrderWebhookLineItem {
  serviceId?: string;
  appId?: string;
  packageId?: string;
  quantity: number;
  priceIls?: number;
  claimToken?: string;
  imageUrl?: string;
  catalogOptions?: Record<string, unknown>;
}

export interface WixOrderWebhookAppliedCoupon {
  code: string;
  name?: string;
  amountIls?: number;
}

export interface WixOrderWebhookEvent {
  eventType: WixOrderWebhookEventType;
  orderId: string;
  orderNumber?: string;
  contactId: string | null;
  memberId?: string | null;
  customerEmail?: string;
  customerPhone?: string;
  customerName?: string;
  buyerNote?: string;
  orderTotalIls?: number | null;
  appliedCouponCodes: string[];
  appliedCoupons?: WixOrderWebhookAppliedCoupon[];
  hasAnyDiscount: boolean;
  lineItems: WixOrderWebhookLineItem[];
}

const nonEmpty = emptyToUndefined;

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

const parseAmount = (value: unknown): number => {
  const n = parseNonNegativeIls(value);
  return n !== undefined && n > 0 ? n : 0;
};

function extractOrderTotalIls(order: Record<string, unknown>): number | null {
  if (isRecord(order.priceSummary)) {
    const fromSummary = parseNonNegativeIls(order.priceSummary.total) ?? parseNonNegativeIls(order.priceSummary.totalPrice);
    if (fromSummary !== undefined) return fromSummary;
  }
  if (isRecord(order.totals)) {
    const fromTotals = parseNonNegativeIls(order.totals.total);
    if (fromTotals !== undefined) return fromTotals;
  }
  return null;
}

const NON_PAID_HINT_RE = /unpaid|not[_ -]?paid|partially[_ -]?paid|partial[_ -]?pay/i;
const PARTIAL_REFUND_HINT_RE = /partially[_ -]?refund|partial[_ -]?refund/i;
const FULL_REFUND_PAYMENT_STATUSES: ReadonlySet<string> = new Set(['FULLY_REFUNDED', 'REFUNDED']);

function resolveEventType(hints: unknown[], order: Record<string, unknown>): WixOrderWebhookEventType {
  const status = nonEmpty(order.status)?.toUpperCase();
  const payment = nonEmpty(order.paymentStatus)?.toUpperCase();

  for (const hint of hints) {
    const text = nonEmpty(hint)?.toLowerCase();
    if (!text) continue;
    if (text.includes('refund')) {
      if (status === 'CANCELED' || status === 'CANCELLED') return 'order_canceled';
      if (PARTIAL_REFUND_HINT_RE.test(text)) return 'unknown';
      if (payment && !FULL_REFUND_PAYMENT_STATUSES.has(payment)) return 'unknown';
      return 'order_refunded';
    }
    if (text.includes('cancel')) return 'order_canceled';
    if (text.includes('paid')) {
      if (NON_PAID_HINT_RE.test(text)) return 'unknown';
      if (payment && payment !== 'PAID') return 'unknown';
      return 'order_paid';
    }
  }
  if (payment && FULL_REFUND_PAYMENT_STATUSES.has(payment)) return 'order_refunded';
  if (status === 'CANCELED' || status === 'CANCELLED') return 'order_canceled';
  if (payment === 'PAID') return 'order_paid';
  return 'unknown';
}

function extractDiscounts(order: Record<string, unknown>): {
  appliedCouponCodes: string[];
  appliedCoupons: WixOrderWebhookAppliedCoupon[];
  hasAnyDiscount: boolean;
} {
  const byCode = new Map<string, WixOrderWebhookAppliedCoupon>();
  const recordCoupon = (code: string, name?: string, amountIls?: number) => {
    const existing = byCode.get(code);
    if (!existing) {
      byCode.set(code, {
        code,
        ...(name ? { name } : {}),
        ...(amountIls && amountIls > 0 ? { amountIls } : {}),
      });
      return;
    }
    if (!existing.name && name) existing.name = name;
    if (!existing.amountIls && amountIls && amountIls > 0) existing.amountIls = amountIls;
  };

  let hasAnyDiscount = false;
  if (Array.isArray(order.appliedDiscounts)) {
    for (const d of order.appliedDiscounts) {
      if (!isRecord(d)) continue;
      if (isRecord(d.coupon)) {
        const code = nonEmpty(d.coupon.code);
        const name = nonEmpty(d.coupon.name) ?? nonEmpty(d.name);
        const amountIls = parseAmount(d.coupon.amount) || parseAmount(d.discountAmount) || parseAmount(d.amount);
        if (code) recordCoupon(code, name, amountIls);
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
    const name = nonEmpty(order.coupon.name);
    const amountIls = parseAmount(order.coupon.amount);
    if (code) recordCoupon(code, name, amountIls);
    hasAnyDiscount = true;
  }
  if (isRecord(order.priceSummary) && parseAmount(order.priceSummary.discount) > 0) hasAnyDiscount = true;
  const appliedCoupons = [...byCode.values()];
  return { appliedCouponCodes: [...byCode.keys()], appliedCoupons, hasAnyDiscount };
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

function pickGiftCardOptions(options: unknown): Record<string, unknown> | undefined {
  if (!isRecord(options)) return undefined;
  const out: Record<string, unknown> = {};
  for (const key of ['variantId', 'recipientEmail', 'recipientName', 'senderName', 'message'] as const) {
    const val = nonEmpty(options[key]);
    if (val) out[key] = val.slice(0, key === 'message' ? 500 : 254);
  }
  const customAmount = parseNonNegativeIls(options.customAmount);
  if (customAmount && customAmount > 0) out.customAmount = customAmount;
  return Object.keys(out).length > 0 ? out : undefined;
}

const CLI_WEBHOOK_REPLAY_WINDOW_SECONDS = 300;
const MIN_HMAC_SECRET_BYTES = 32;

function normalizeWixOrderPayload(
  outer: Record<string, unknown>,
  payloadEventType: unknown,
  claimFieldId?: string
): WixOrderWebhookEvent | null {
  const inner = parseRecord(outer.data) ?? parseRecord(outer.entityAsJson) ?? parseRecord(outer.entity) ?? outer;
  const order = extractOrder(outer, inner);
  const orderId =
    nonEmpty(order.id) ??
    nonEmpty(order._id) ??
    nonEmpty(inner.orderId) ??
    nonEmpty(outer.entityId) ??
    nonEmpty(outer.orderId);
  if (!orderId) return null;

  const rawOrderNumber = order.number ?? inner.number;
  const orderNumber =
    typeof rawOrderNumber === 'number' && Number.isFinite(rawOrderNumber)
      ? String(rawOrderNumber)
      : nonEmpty(rawOrderNumber);

  const orderBuyer = isRecord(order.buyerInfo) ? order.buyerInfo : undefined;
  const innerBuyer = isRecord(inner.buyerInfo) ? inner.buyerInfo : undefined;
  const billingContact =
    isRecord(order.billingInfo) && isRecord(order.billingInfo.contactDetails)
      ? order.billingInfo.contactDetails
      : undefined;

  const contactId = nonEmpty(orderBuyer?.contactId) ?? nonEmpty(innerBuyer?.contactId) ?? nonEmpty(order.contactId) ?? null;
  const memberId = nonEmpty(orderBuyer?.memberId) ?? nonEmpty(innerBuyer?.memberId) ?? nonEmpty(order.memberId);
  const customerEmail = nonEmpty(orderBuyer?.email) ?? nonEmpty(innerBuyer?.email) ?? nonEmpty(billingContact?.email);
  const customerPhone = nonEmpty(billingContact?.phone) ?? nonEmpty(orderBuyer?.phone) ?? nonEmpty(innerBuyer?.phone);
  const firstName = nonEmpty(billingContact?.firstName) ?? nonEmpty(orderBuyer?.firstName);
  const lastName = nonEmpty(billingContact?.lastName) ?? nonEmpty(orderBuyer?.lastName);
  const customerName = [firstName, lastName].filter(Boolean).join(' ') || undefined;
  const buyerNote = nonEmpty(order.buyerNote) ?? nonEmpty(inner.buyerNote);
  const orderTotalIls = extractOrderTotalIls(order);
  const eventType = resolveEventType([outer.eventType, outer.slug, inner.eventType, inner.slug, payloadEventType], order);
  const { appliedCouponCodes, appliedCoupons, hasAnyDiscount } = extractDiscounts(order);

  const lineItems: WixOrderWebhookLineItem[] = [];
  for (const rawItem of Array.isArray(order.lineItems) ? order.lineItems : []) {
    if (!isRecord(rawItem)) continue;
    const catalogRef = isRecord(rawItem.catalogReference) ? rawItem.catalogReference : undefined;
    const serviceId = (catalogRef ? nonEmpty(catalogRef.catalogItemId) : undefined) ?? nonEmpty(rawItem.serviceId);
    const appId = catalogRef ? nonEmpty(catalogRef.appId) : undefined;
    const isGiftCardItem = appId === WIX_GIFT_CARDS_APP_ID || serviceId === WIX_GIFT_CARD_PRODUCT_ID;
    const packageId = serviceId ? (packageIdForWixService(serviceId) ?? undefined) : undefined;
    const rawQty = Number(rawItem.quantity ?? 1);
    const quantity = Number.isFinite(rawQty) && rawQty > 0 ? Math.max(1, Math.round(rawQty)) : 1;
    const priceIls =
      parseNonNegativeIls(rawItem.totalPriceAfterTax) ??
      parseNonNegativeIls(rawItem.lineItemPrice) ??
      parseNonNegativeIls(rawItem.price, quantity);
    const claimToken = extractLineItemClaimToken(rawItem, claimFieldId);
    const giftCardImageUrl = isGiftCardItem && isRecord(rawItem.image) ? nonEmpty(rawItem.image.url) : undefined;
    const giftCardOptions = isGiftCardItem ? pickGiftCardOptions(catalogRef?.options) : undefined;
    lineItems.push({
      ...(serviceId ? { serviceId } : {}), ...(isGiftCardItem && appId ? { appId } : {}),
      ...(packageId ? { packageId } : {}), quantity,
      ...(priceIls !== undefined ? { priceIls } : {}), ...(claimToken ? { claimToken } : {}),
      ...(giftCardImageUrl ? { imageUrl: giftCardImageUrl } : {}),
      ...(giftCardOptions ? { catalogOptions: giftCardOptions } : {}),
    });
  }

  return {
    eventType, orderId, ...(orderNumber ? { orderNumber } : {}), contactId,
    ...(memberId ? { memberId } : {}), ...(customerEmail ? { customerEmail } : {}),
    ...(customerPhone ? { customerPhone } : {}), ...(customerName ? { customerName } : {}),
    ...(buyerNote ? { buyerNote } : {}), ...(orderTotalIls !== null ? { orderTotalIls } : {}),
    appliedCouponCodes, ...(appliedCoupons.length > 0 ? { appliedCoupons } : {}), hasAnyDiscount, lineItems,
  };
}

/** Verifies a Wix Webhooks V2 RS256 compact JWT and normalizes the order payload. */
export async function verifyWixLoyaltyWebhookEvent(
  compactJwt: string,
  config: WixLoyaltyWebhookConfig,
  claimFieldId?: string,
  now: Date = new Date()
): Promise<WixOrderWebhookEvent | null> {
  const payload = await verifyWixRs256Jwt(compactJwt, { publicKey: config.publicKey, appId: config.appId }, now);
  if (!payload) return null;
  const outer = parseRecord(payload.data);
  if (!outer) return null;
  return normalizeWixOrderPayload(outer, payload.eventType, claimFieldId);
}

/**
 * Verifies an HMAC-SHA-256 signed order event forwarded by our Wix CLI Custom App
 * (`wix-apps/sim-dream-birthday-pricing`) using `WIX_BIRTHDAY_CLAIM_SECRET` and a ±5m timestamp replay guard.
 */
async function verifySignedCliOrderWebhookEvent(
  rawBody: string,
  headers: Headers,
  secret: string | undefined,
  claimFieldId?: string,
  now: Date = new Date()
): Promise<WixOrderWebhookEvent | null> {
  const timestampHeader = headers.get('x-simdream-webhook-timestamp')?.trim();
  const signatureHeader = headers.get('x-simdream-webhook-signature')?.trim();
  if (!timestampHeader || !signatureHeader || !secret) return null;

  if (new TextEncoder().encode(secret).byteLength < MIN_HMAC_SECRET_BYTES) return null;

  const timestampSec = Number(timestampHeader);
  if (!Number.isInteger(timestampSec)) return null;
  const nowSec = Math.floor(now.getTime() / 1_000);
  if (Math.abs(nowSec - timestampSec) > CLI_WEBHOOK_REPLAY_WINDOW_SECONDS) return null;

  const sigBytes = decodeBase64Url(signatureHeader);
  if (!sigBytes) return null;

  try {
    const key = await importHmacKey(secret, ['verify']);
    const valid = await verifyHmacSha256(key, sigBytes, `${timestampHeader}.${rawBody}`);
    if (!valid) return null;

    const outer = parseRecord(rawBody);
    if (!outer) return null;
    return normalizeWixOrderPayload(outer, outer.eventType, claimFieldId);
  } catch {
    return null;
  }
}

/**
 * Verifies either an HMAC-signed Wix CLI Custom App event forward or a Wix Webhooks V2 RS256 compact JWT.
 */
export async function verifyWixLoyaltyWebhookRequest(input: {
  rawBody: string; headers: Headers; webhookConfig: WixLoyaltyWebhookConfig | null;
  claimSecret?: string; claimFieldId?: string; now?: Date;
}): Promise<WixOrderWebhookEvent | null> {
  if (input.headers.get('x-simdream-webhook-signature')) {
    return verifySignedCliOrderWebhookEvent(
      input.rawBody,
      input.headers,
      input.claimSecret,
      input.claimFieldId,
      input.now
    );
  }
  if (!input.webhookConfig) return null;
  return verifyWixLoyaltyWebhookEvent(input.rawBody, input.webhookConfig, input.claimFieldId, input.now);
}

const WEBHOOK_MAX_BODY_BYTES = 64 * 1024;

interface LoyaltyOrderWebhookRouteConfig {
  expectedEventTypes: readonly WixOrderWebhookEventType[];
  ignoredBody: Record<string, unknown>;
  disabledError: string;
  unavailableError: string;
  failureLogLabel: string;
  handle: (
    event: WixOrderWebhookEvent,
    opts: { claimSecret?: string; claimFieldId?: string; loyaltyEnabled: boolean; requestOrigin: string }
  ) => Promise<unknown>;
}

/** Shared POST handler for Wix order-paid and order-reversed webhook routes. */
export async function handleLoyaltyOrderWebhook(
  request: Request,
  config: LoyaltyOrderWebhookRouteConfig
): Promise<NextResponse> {
  const read = await readTextBody(request, { maxBytes: WEBHOOK_MAX_BODY_BYTES });
  if (!read.ok) {
    read.response.headers.set('Cache-Control', 'private, no-store');
    return read.response;
  }

  const webhookConfig = getWixLoyaltyWebhookConfig();
  const claimSecret = getWixLoyaltyCliWebhookSecret() ?? undefined;
  const claimFieldId = getWixLoyaltyClaimFieldId();
  const loyaltyEnabled = isWixLoyaltyFlagEnabled();
  const wixConfigured = isWixConfigured();
  if ((!loyaltyEnabled && !wixConfigured) || (!webhookConfig && !claimSecret)) {
    return NextResponse.json({ error: config.disabledError }, { status: 503, headers: PRIVATE_NO_STORE });
  }

  const event = await verifyWixLoyaltyWebhookRequest({
    rawBody: read.text,
    headers: request.headers,
    webhookConfig,
    claimSecret,
    claimFieldId,
  });
  if (!event) {
    return NextResponse.json(
      { error: 'Invalid Wix loyalty webhook signature or payload.' },
      { status: 401, headers: PRIVATE_NO_STORE }
    );
  }
  if (!config.expectedEventTypes.includes(event.eventType)) {
    return NextResponse.json(config.ignoredBody, { status: 200, headers: PRIVATE_NO_STORE });
  }

  try {
    const requestOrigin = resolveRequestPublicSiteOrigin(request);
    const result = await config.handle(event, { claimSecret, claimFieldId, loyaltyEnabled, requestOrigin });
    return NextResponse.json(result, { status: 200, headers: PRIVATE_NO_STORE });
  } catch (error) {
    console.error(config.failureLogLabel, error instanceof Error ? error.name : 'unknown');
    return NextResponse.json({ error: config.unavailableError }, { status: 503, headers: PRIVATE_NO_STORE });
  }
}
