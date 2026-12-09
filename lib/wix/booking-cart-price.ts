'use client';

import { blockingCheckoutViolationMessage } from './booking-cart-create';
import {
  postWixJson,
  resolveWixPostFailureMessage,
  wixCartUrl,
  type WixCartCalculationResponse,
} from './cart-v2-shared';

export interface WixBrowserClient {
  fetchWithAuth(input: RequestInfo | URL, init?: RequestInit): Promise<Response>;
}

export class WixBookingCheckoutClientError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message);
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
 * The Calculate Cart response is the only price authority for an in-progress
 * Wix booking. Do not replace this with package math: Wix may add tax, fees or
 * other promotions before the hosted checkout opens.
 */
export function priceFromCalculation(calculation: WixCartCalculationResponse): WixCartPrice {
  const violationMessage = blockingCheckoutViolationMessage(calculation.summary?.violations);
  if (violationMessage) throw new WixBookingCheckoutClientError(violationMessage);
  // Wix represents a zero cart-level discount either as `0` or, for some
  // booking configurations, by omitting the optional field entirely.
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

/**
 * Wix Bookings coupons may be applied as a line-item discount. In that case
 * `summary.priceSummary.discount` remains zero even though the authoritative
 * calculated total has decreased. Compare the same cart before and after the
 * coupon so the customer sees the actual payable total in either shape.
 */
export function priceAfterCoupon(calculation: WixCartCalculationResponse, previousTotalIls?: number): WixCartPrice {
  const price = priceFromCalculation(calculation);
  const preGiftCardTotal = wixMoneyAmount(calculation.summary?.priceSummary?.total?.amount) ?? price.totalIls;
  if (previousTotalIls === undefined || !Number.isFinite(previousTotalIls)) return price;
  const effectiveDiscount = Math.max(0, Number((previousTotalIls - preGiftCardTotal).toFixed(3)));
  return { ...price, discountIls: Math.max(price.discountIls, effectiveDiscount) };
}
