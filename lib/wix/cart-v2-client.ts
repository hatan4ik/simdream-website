'use client';

import { WIX_STORES_APP_ID, wixAddonProductIdFor } from './catalog';
import {
  WIX_BOOKINGS_APP_ID,
  WIX_CART_V2_URL,
  formatWixErrorMessage,
  postWixJson,
  resolveWixPostFailureMessage,
  wixCartUrl,
  wixCatalogLineItem,
  wixCreateCartBody,
  type WixCartCalculationResponse,
  type WixCartCreateResponse,
} from './cart-v2-shared';

const FALLBACK_CART_CREATE_ERROR = 'We could not create a checkout cart. Please try again.';

export interface WixBrowserClient {
  fetchWithAuth(input: RequestInfo | URL, init?: RequestInit): Promise<Response>;
}

/** Opaque proof passed through the configured Wix Bookings custom form field. */
export interface WixBirthdayPricingClaimField {
  fieldId: string;
  token: string;
}

export class WixBookingCheckoutClientError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message);
    this.name = 'WixBookingCheckoutClientError';
  }
}

export interface WixCartPrice {
  /** Wix's calculated cart discount. React never derives this amount itself. */
  discountIls: number;
  /** Wix's calculated payable total, including any tax or fee configured in Wix. */
  totalIls: number;
  /** Amount of native Wix Gift Card credit allocated to this cart, if any. */
  giftCardAppliedIls?: number;
}

/**
 * Keeps custom-provider fields out of the generic browser booking client.
 * Wix Bookings V2 strips `booking.additionalFields` whenever `formSubmission` is present,
 * so when a claim is attached we also supply `contactDetails` directly.
 */
export function wixBirthdayPricingAdditionalFields(
  claim: WixBirthdayPricingClaimField | undefined,
  contactDetails?: { firstName: string; lastName: string; email: string; phone: string }
): Record<string, unknown> {
  return claim
    ? {
        ...(contactDetails ? { contactDetails } : {}),
        additionalFields: [{ id: claim.fieldId, value: claim.token, valueType: 'SHORT_TEXT' }],
      }
    : {};
}

/**
 * Sets the visitor-owned Wix cart's `note` through Cart V2 Update Cart
 * (`PATCH /ecom/v2/carts/{cart.id}`, body `{ cart: { id, note } }`, `note` <= 1000 chars).
 */
export async function setWixCartNote(
  client: WixBrowserClient,
  cartId: string,
  note: string,
  failureMessage: string
): Promise<void> {
  const response = await client.fetchWithAuth(wixCartUrl(cartId), {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ cart: { id: cartId, note } }),
  });
  if (!response.ok) throw new Error(failureMessage);
}

function nonEmptyString(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : null;
}

function blockingCheckoutViolations(violations: readonly unknown[] | undefined): unknown[] {
  if (!violations || violations.length === 0) return [];
  return violations.filter((entry) => {
    if (!entry || typeof entry !== 'object') return true;
    const { scope, code } = entry as { scope?: unknown; code?: unknown };
    return !(scope === 'DELIVERY' && code === 'MISSING_DELIVERY_METHOD');
  });
}

export function hasBlockingCheckoutViolations(violations: readonly unknown[] | undefined): boolean {
  return blockingCheckoutViolations(violations).length > 0;
}

/** Formats non-delivery Cart V2 calculate violations so checkout errors surface the real Wix reason. */
export function formatBlockingCheckoutViolations(violations: readonly unknown[] | undefined): string | null {
  const blocking = blockingCheckoutViolations(violations);
  if (blocking.length === 0) return null;
  const parts = blocking
    .map((entry) => {
      if (!entry || typeof entry !== 'object') return null;
      const { scope, code, description, message } = entry as Record<string, unknown>;
      const label = [nonEmptyString(scope), nonEmptyString(code)].filter(Boolean).join('/');
      const detail = nonEmptyString(description) ?? nonEmptyString(message);
      return [label, detail && detail !== label ? detail : null].filter(Boolean).join(': ') || null;
    })
    .filter((item): item is string => item !== null);
  return parts.length > 0 ? parts.join('; ') : null;
}

/** Returns the user-facing error message when Cart V2 calculate reports blocking violations, or null. */
function blockingCheckoutViolationMessage(violations: readonly unknown[] | undefined): string | null {
  if (!hasBlockingCheckoutViolations(violations)) return null;
  const details = formatBlockingCheckoutViolations(violations);
  console.error('Wix Cart calculate blocking violations', violations);
  return details
    ? `We could not validate this checkout (${details}). Please choose another option or time.`
    : 'We could not validate this checkout. Please choose another time.';
}

/**
 * Creates a Cart V2 cart containing the Wix Bookings reservation and any mapped
 * Wix Stores add-on products (`quantity: 1`, `appId: WIX_STORES_APP_ID`).
 */
export async function createWixCartForBooking(
  client: WixBrowserClient,
  bookingId: string,
  addonIds?: readonly string[]
): Promise<string> {
  const addonCatalogItems = (addonIds ?? []).flatMap((addonId) => {
    const productId = wixAddonProductIdFor(addonId);
    return productId ? [wixCatalogLineItem(WIX_STORES_APP_ID, productId)] : [];
  });
  const { response, payload } = await postWixJson(
    (input, init) => client.fetchWithAuth(input, init),
    WIX_CART_V2_URL,
    wixCreateCartBody([wixCatalogLineItem(WIX_BOOKINGS_APP_ID, bookingId), ...addonCatalogItems])
  );
  const cart = (payload as WixCartCreateResponse | null)?.cart;
  if (!response.ok || !cart?.id) {
    throw new Error(formatWixErrorMessage('We could not create a checkout cart', response.status, payload, FALLBACK_CART_CREATE_ERROR));
  }
  return cart.id;
}

export async function wixPost<T>(client: WixBrowserClient, url: string, body: unknown): Promise<T> {
  const { response, payload } = await postWixJson((input, init) => client.fetchWithAuth(input, init), url, body);
  if (!response.ok) {
    throw new WixBookingCheckoutClientError(resolveWixPostFailureMessage(url, response.status, payload), response.status);
  }
  return payload as T;
}

/** Calculate Cart with `refreshCart: true`: Wix's price for the cart as it now stands. */
export function calculateWixCart(client: WixBrowserClient, cartId: string): Promise<WixCartCalculationResponse> {
  return wixPost<WixCartCalculationResponse>(client, wixCartUrl(cartId, 'calculate'), { refreshCart: true });
}

function wixMoneyAmount(value: unknown): number | null {
  if (typeof value !== 'string') return null;
  const amount = Number(value);
  return Number.isFinite(amount) && amount >= 0 ? amount : null;
}

/**
 * The Calculate Cart response is the only price authority for an in-progress Wix booking.
 * Do not replace this with package math: Wix may add tax, fees or other promotions.
 */
export function priceFromCalculation(calculation: WixCartCalculationResponse): WixCartPrice {
  const violationMessage = blockingCheckoutViolationMessage(calculation.summary?.violations);
  if (violationMessage) throw new WixBookingCheckoutClientError(violationMessage);
  const discountIls = wixMoneyAmount(calculation.summary?.priceSummary?.discount?.amount) ?? 0;
  const totalIls = wixMoneyAmount(calculation.summary?.priceSummary?.total?.amount);
  if (totalIls === null) {
    throw new WixBookingCheckoutClientError('We could not retrieve a complete checkout total. Please try again.');
  }
  const payment = calculation.summary?.paymentSummary;
  const giftCards = payment?.giftCards ?? [];
  const giftCardAppliedIls = giftCards.reduce(
    (sum, giftCard) => sum + (wixMoneyAmount(giftCard.redeemAmount?.amount) ?? 0),
    0
  );
  if (giftCardAppliedIls <= 0) {
    return giftCards.length > 0 ? { discountIls, totalIls, giftCardAppliedIls: 0 } : { discountIls, totalIls };
  }
  const totalAfterGiftCards =
    wixMoneyAmount(payment?.totalAfterGiftCards?.amount) ??
    wixMoneyAmount(payment?.payNow?.amount) ??
    Math.max(0, Number((totalIls - giftCardAppliedIls).toFixed(3)));
  return { discountIls, totalIls: totalAfterGiftCards, giftCardAppliedIls };
}

/** Compares the same cart before and after applying a coupon so line-item discounts surface accurately. */
export function priceAfterCoupon(calculation: WixCartCalculationResponse, previousTotalIls?: number): WixCartPrice {
  const price = priceFromCalculation(calculation);
  const preGiftCardTotal = wixMoneyAmount(calculation.summary?.priceSummary?.total?.amount) ?? price.totalIls;
  if (previousTotalIls === undefined || !Number.isFinite(previousTotalIls)) return price;
  const effectiveDiscount = Math.max(0, Number((previousTotalIls - preGiftCardTotal).toFixed(3)));
  return { ...price, discountIls: Math.max(price.discountIls, effectiveDiscount) };
}
