import { cancelResponseBody, UPSTREAM_READ_TIMEOUT_MS } from '@/lib/http/timeouts';
import {
  WIX_CART_V2_URL,
  isHttpsCheckoutUrl,
  withCheckoutLanguage,
  wixCartUrl,
  wixCreateCartBody,
  type wixCatalogLineItem,
  type WixCartCreateResponse,
  type WixCheckoutUrlResponse,
} from './cart-v2-shared';
import {
  normalizeWixPhone,
  patchWixCartCustomerInfo,
  patchWixCheckoutShippingContact,
  splitWixContactName,
} from './checkout-prefill';
import { createWixClient, wixPost } from './client';

/** Validation or business-rule error mapped to an HTTP client error status in Cart V2 checkout routes. */
export class CheckoutError extends Error {
  constructor(
    message: string,
    public readonly status = 400,
    public readonly code?: string
  ) {
    super(message);
    this.name = 'CheckoutError';
  }
}

/** Normalizes a customer phone to E.164 or throws a structured 400 `CheckoutError` (`invalid_phone`). */
export function requireWixCheckoutPhone(phone: string): string {
  const normalized = normalizeWixPhone(phone);
  if (!normalized) {
    throw new CheckoutError('Enter a phone number with a country code, for example +972…', 400, 'invalid_phone');
  }
  return normalized;
}

interface CreateWixCartHostedCheckoutOptions {
  catalogItems: readonly ReturnType<typeof wixCatalogLineItem>[];
  customer: {
    fullName: string;
    email: string;
    phone: string;
    birthDate?: string;
    note?: string;
  };
  /** Optional visitor locale (`he|en|ru|fr|ar|es|de`) appended to the hosted checkout URL via `lang`. */
  language?: string;
  /** When true (Wix Stores items), also patches Checkout V1 shipping/billing contact details (best-effort). */
  prefillShippingContact?: boolean;
  /** When true, fails closed with HTTP 503 if customer/consent PATCH fails (required whenever consent note is attached). */
  requireCustomerPatch: boolean;
  /** Log prefix for non-fatal prefill warnings when `requireCustomerPatch` is false. */
  logTag: string;
  cartCreateErrorMessage: string;
  insecureUrlErrorMessage: string;
}

/**
 * Shared server-side Wix eCommerce Cart V2 hosted checkout flow:
 * validates E.164 phone -> creates a request-scoped visitor Cart V2 ->
 * patches customer details & optional consent note -> retrieves and validates HTTPS checkout URL.
 */
export async function createWixCartHostedCheckout(
  options: CreateWixCartHostedCheckoutOptions
): Promise<{ cartId: string; url: string }> {
  const normalizedPhone = requireWixCheckoutPhone(options.customer.phone);

  // Request-scoped visitor client: concurrent buyers on the same isolate must never share visitor context.
  const client = createWixClient();
  const cartResponse = await wixPost<WixCartCreateResponse>(
    WIX_CART_V2_URL,
    wixCreateCartBody(options.catalogItems),
    { client, timeoutMs: 15_000 }
  );

  const cartId = cartResponse.cart?.id;
  if (!cartId) {
    throw new Error(options.cartCreateErrorMessage);
  }

  const contactName = splitWixContactName(options.customer.fullName)!;
  try {
    const patchResponse = await patchWixCartCustomerInfo(
      (req, init) => client.fetchWithAuth(req, init),
      cartId,
      {
        firstName: contactName.firstName,
        lastName: contactName.lastName,
        email: options.customer.email.trim(),
        phone: normalizedPhone,
        birthDate: options.customer.birthDate,
        note: options.customer.note,
      },
      UPSTREAM_READ_TIMEOUT_MS
    );
    const patchOk = patchResponse.ok;
    const patchStatus = patchResponse.status;
    await cancelResponseBody(patchResponse);
    if (!patchOk) {
      if (options.requireCustomerPatch) {
        throw new CheckoutError('Unable to record checkout confirmation. Please try again.', 503);
      }
      console.warn(`${options.logTag} Non-fatal customerInfo prefill error:`, patchStatus);
    }
  } catch (error) {
    if (error instanceof CheckoutError) throw error;
    if (options.requireCustomerPatch) {
      throw new CheckoutError('Unable to record checkout confirmation. Please try again.', 503);
    }
    console.warn(`${options.logTag} Non-fatal customerInfo prefill error:`, error instanceof Error ? error.name : 'unknown');
  }

  if (options.prefillShippingContact) {
    await patchWixCheckoutShippingContact(
      (req, init) => client.fetchWithAuth(req, init),
      cartId,
      {
        firstName: contactName.firstName,
        lastName: contactName.lastName,
        phone: normalizedPhone,
      },
      UPSTREAM_READ_TIMEOUT_MS
    );
  }

  const checkoutResponse = await wixPost<WixCheckoutUrlResponse>(
    wixCartUrl(cartId, 'get-checkout-url'),
    {},
    { client, timeoutMs: UPSTREAM_READ_TIMEOUT_MS }
  );
  const checkoutUrl = checkoutResponse.checkoutUrl;
  if (!isHttpsCheckoutUrl(checkoutUrl)) {
    throw new Error(options.insecureUrlErrorMessage);
  }

  return { cartId, url: withCheckoutLanguage(checkoutUrl, options.language) };
}
