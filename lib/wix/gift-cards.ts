import { z } from 'zod';
import { CheckoutError } from '@/lib/booking/checkout-error';
import { buildWixConsentNote } from '@/lib/booking/client/wix-consent-note';
import type { VoucherCheckoutConsent } from '@/lib/validation';
import {
  GIFT_CERTIFICATE_PACKAGE_IDS,
  giftCertificateAmount,
  giftCertificatePackageById,
} from '@/lib/catalog/gift-voucher-packages';
import { GIFT_CARD_DESIGNS, getGiftCardDesign, type GiftCardDesignId } from '@/lib/catalog/gift-card-designs';
import {
  WIX_CART_V2_URL,
  isHttpsCheckoutUrl,
  wixCartUrl,
  wixCatalogLineItem,
  wixCreateCartBody,
  type WixCartCreateResponse,
  type WixCheckoutUrlResponse,
} from './cart-v2-shared';
import { normalizeWixPhone, patchWixCartCustomerInfo, splitWixContactName } from './checkout-prefill';
import { cancelResponseBody, UPSTREAM_READ_TIMEOUT_MS } from '@/lib/http/timeouts';
import { createWixClient, wixPost } from './client';
import { getWixClientId, isWixConfigured } from './config';
import {
  WIX_GIFT_CARDS_APP_ID,
  WIX_GIFT_CARD_PRODUCT_ID,
  WIX_GIFT_CARD_VARIANT_IDS,
  wixGiftCardVariantIdFor,
} from './catalog';

export {
  WIX_GIFT_CARDS_APP_ID,
  WIX_GIFT_CARD_PRODUCT_ID,
  WIX_GIFT_CARD_VARIANT_IDS,
  wixGiftCardVariantIdFor,
};

const WIX_GIFT_CARD_PRODUCTS_QUERY_URL = 'https://www.wixapis.com/gift-cards/v1/gift-card-products/query';

const wixMoneySchema = z
  .object({
    amount: z.string(),
    formattedAmount: z.string().optional(),
  })
  .loose();

const wixImageSchema = z
  .object({
    id: z.string().optional(),
    url: z.string().optional(),
    width: z.number().optional(),
    height: z.number().optional(),
  })
  .loose();

export const wixGiftCardPresetVariantSchema = z
  .object({
    id: z.string(),
    price: wixMoneySchema,
    value: wixMoneySchema.optional(),
    image: wixImageSchema.optional(),
  })
  .loose();

export const wixGiftCardProductSchema = z
  .object({
    id: z.string(),
    revision: z.string().optional(),
    name: z.string(),
    description: z.string().optional(),
    image: wixImageSchema.optional(),
    presetVariants: z.array(wixGiftCardPresetVariantSchema).default([]),
    customVariant: z
      .object({
        minValue: wixMoneySchema.optional(),
        maxValue: wixMoneySchema.optional(),
        image: wixImageSchema.optional(),
      })
      .loose()
      .optional(),
  })
  .loose();

export type WixGiftCardProduct = z.infer<typeof wixGiftCardProductSchema>;
export type WixGiftCardPresetVariant = z.infer<typeof wixGiftCardPresetVariantSchema>;

const queryGiftCardProductsResponseSchema = z
  .object({
    giftCardProducts: z.array(wixGiftCardProductSchema).default([]),
  })
  .loose();

const GIFT_CARD_PRODUCTS_CACHE_TTL_MS = 5 * 60_000;
let giftCardProductsCache: { clientId: string; expiresAtMs: number; products: WixGiftCardProduct[] } | null = null;

/** Test seam: clears the 5-minute Wix gift card products cache. */
export function resetWixGiftCardProductsCacheForTests(): void {
  giftCardProductsCache = null;
}

/**
 * Queries the Wix Gift Card product configured on the headless site.
 * Caches non-empty responses for 5 minutes per client ID; returns empty array if
 * Wix is not configured or on network error.
 */
export async function listWixGiftCardProducts(): Promise<WixGiftCardProduct[]> {
  if (!isWixConfigured()) return [];
  const clientId = getWixClientId() ?? '';
  const now = Date.now();
  if (giftCardProductsCache && giftCardProductsCache.clientId === clientId && giftCardProductsCache.expiresAtMs > now) {
    return giftCardProductsCache.products;
  }
  try {
    const raw = await wixPost<unknown>(WIX_GIFT_CARD_PRODUCTS_QUERY_URL, {
      query: { cursorPaging: { limit: 10 } },
    }, { timeoutMs: UPSTREAM_READ_TIMEOUT_MS });
    const parsed = queryGiftCardProductsResponseSchema.safeParse(raw);
    const products = parsed.success ? parsed.data.giftCardProducts : [];
    if (products.length > 0) {
      giftCardProductsCache = { clientId, expiresAtMs: now + GIFT_CARD_PRODUCTS_CACHE_TTL_MS, products };
    }
    return products;
  } catch (err) {
    console.warn('[wix:gift-cards] Failed to query Wix gift card products:', err instanceof Error ? err.name : 'unknown');
    return [];
  }
}

export interface WixGiftCardCheckoutInput {
  amountIls: number;
  recipientName: string;
  recipientEmail?: string;
  senderName: string;
  senderEmail: string;
  senderPhone: string;
  senderBirthDate?: string;
  personalMessage?: string;
  packageId?: string;
  giftCardDesignId?: GiftCardDesignId;
  consent?: VoucherCheckoutConsent;
}

export interface WixGiftCardCheckoutResult {
  kind: 'wix';
  url: string;
  cartId: string;
  variantId: string | null;
  amountIls: number;
}

/**
 * Resolves the Wix Gift Card product ID and either the matching preset `variantId`
 * (which carries the tier's signature card design image in Wix's "Advanced images and prices")
 * or a `customAmount` when the buyer chooses an arbitrary custom amount.
 */
export async function resolveWixGiftCardVariant(options: {
  amountIls: number;
  giftCardDesignId?: GiftCardDesignId;
}): Promise<{ productId: string; variantId: string | null }> {
  const liveProducts = await listWixGiftCardProducts();
  const liveProduct =
    liveProducts.find((entry) => entry.id === WIX_GIFT_CARD_PRODUCT_ID) ?? liveProducts[0];
  const productId = liveProduct?.id || WIX_GIFT_CARD_PRODUCT_ID;

  // 1. Check live product preset variants for an exact amount match
  if (liveProduct && liveProduct.presetVariants.length > 0) {
    const liveMatch = liveProduct.presetVariants.find(
      (variant) => Number(variant.price.amount) === options.amountIls
    );
    if (liveMatch) {
      return { productId, variantId: liveMatch.id };
    }
  }

  // 2. Check static catalog map for the exact amount
  const staticVariantId = wixGiftCardVariantIdFor(options.amountIls);
  if (staticVariantId) {
    return { productId, variantId: staticVariantId };
  }

  // 3. If a signature design matches the requested amount, use its wixVariantId
  if (options.giftCardDesignId) {
    const design = getGiftCardDesign(options.giftCardDesignId);
    if (design.amountIls === options.amountIls) {
      return { productId, variantId: design.wixVariantId };
    }
  }

  // 4. Otherwise it is a custom amount (uses Wix's customVariant)
  return { productId, variantId: null };
}

/**
 * Creates a native Wix eCommerce Cart V2 containing the Gift Card product with
 * the customer's chosen tier/design `variantId` (or `customAmount`) and recipient
 * notification details, pre-fills buyer contact details, and returns the hosted
 * Wix Checkout URL.
 */
export async function createWixGiftCardCheckout(
  input: WixGiftCardCheckoutInput
): Promise<WixGiftCardCheckoutResult> {
  const matchedPkg = giftCertificatePackageById(input.packageId);
  if (input.packageId && !matchedPkg) {
    throw new CheckoutError('Select a valid flight package for this gift certificate.');
  }

  const senderPhone = normalizeWixPhone(input.senderPhone);
  if (!senderPhone) {
    throw new CheckoutError('Enter a phone number with a country code, for example +972…');
  }

  const resolvedAmountIls = matchedPkg ? giftCertificateAmount(matchedPkg) : input.amountIls;
  const { productId, variantId } = await resolveWixGiftCardVariant({
    amountIls: resolvedAmountIls,
    giftCardDesignId: matchedPkg ? undefined : input.giftCardDesignId,
  });

  const deliveryEmail = (input.recipientEmail || '').trim() || input.senderEmail.trim();
  const catalogOptions: Record<string, unknown> = {
    ...(variantId ? { variantId } : { customAmount: resolvedAmountIls }),
    recipientEmail: deliveryEmail,
    recipientName: input.recipientName.trim(),
    senderName: input.senderName.trim(),
  };
  if (input.personalMessage?.trim()) {
    catalogOptions.message = input.personalMessage.trim();
  }

  // Request-scoped visitor client: concurrent gift card buyers on the same isolate
  // must never share a Wix visitor context or leak customerInfo across carts.
  const client = createWixClient();
  const cartResponse = await wixPost<WixCartCreateResponse>(
    WIX_CART_V2_URL,
    wixCreateCartBody([wixCatalogLineItem(WIX_GIFT_CARDS_APP_ID, productId, catalogOptions)]),
    { client }
  );

  const cartId = cartResponse.cart?.id;
  if (!cartId) {
    throw new Error('Wix did not create a gift card checkout cart.');
  }

  const sender = splitWixContactName(input.senderName) ?? { firstName: 'SimDream', lastName: 'Guest' };
  const consentNote = input.consent
    ? buildWixConsentNote({
        language: input.consent.language,
        confirmedAtIso: input.consent.acceptedAt,
        birthday: null,
      })
    : undefined;
  try {
    const patchResponse = await patchWixCartCustomerInfo(
      (req, init) => client.fetchWithAuth(req, init),
      cartId,
      {
        firstName: sender.firstName,
        lastName: sender.lastName,
        email: input.senderEmail.trim(),
        phone: senderPhone,
        birthDate: input.senderBirthDate,
        note: consentNote,
      },
      UPSTREAM_READ_TIMEOUT_MS
    );
    const patchOk = patchResponse.ok;
    const patchStatus = patchResponse.status;
    await cancelResponseBody(patchResponse);
    if (!patchOk) {
      if (consentNote) {
        throw new CheckoutError('Unable to record checkout confirmation. Please try again.', 503);
      }
      console.warn('[wix:gift-cards] Non-fatal customerInfo prefill error:', patchStatus);
    }
  } catch (err) {
    if (err instanceof CheckoutError) throw err;
    if (consentNote) {
      throw new CheckoutError('Unable to record checkout confirmation. Please try again.', 503);
    }
    console.warn('[wix:gift-cards] Non-fatal customerInfo prefill error:', err instanceof Error ? err.name : 'unknown');
  }

  const checkoutResponse = await wixPost<WixCheckoutUrlResponse>(
    wixCartUrl(cartId, 'get-checkout-url'),
    {},
    { client, timeoutMs: UPSTREAM_READ_TIMEOUT_MS }
  );
  const checkoutUrl = checkoutResponse.checkoutUrl;
  let hasSecureCheckoutUrl = false;
  if (checkoutUrl) {
    try {
      hasSecureCheckoutUrl = isHttpsCheckoutUrl(checkoutUrl);
    } catch {
      hasSecureCheckoutUrl = false;
    }
  }
  if (!checkoutUrl || !hasSecureCheckoutUrl) {
    throw new Error('Wix did not return a secure checkout URL for the gift card.');
  }

  return {
    kind: 'wix',
    url: checkoutUrl,
    cartId,
    variantId,
    amountIls: resolvedAmountIls,
  };
}

export interface GiftCardVariantMismatch {
  designId: string;
  amountIls: number;
  field: 'product_missing' | 'variant_missing' | 'variant_id' | 'price';
  expected: string;
  actual: string;
}

/**
 * Verifies that the live Wix Gift Card product exists and carries all 7
 * signature design preset variants (50–1000 ILS) plus every public gift
 * certificate package amount (450, 690, 850, 1590 ILS).
 */
export function reconcileGiftCardProduct(
  products: readonly WixGiftCardProduct[]
): GiftCardVariantMismatch[] {
  const product =
    products.find((entry) => entry.id === WIX_GIFT_CARD_PRODUCT_ID) ?? products[0];

  if (!product) {
    return [
      {
        designId: 'product',
        amountIls: 0,
        field: 'product_missing',
        expected: WIX_GIFT_CARD_PRODUCT_ID,
        actual: 'no gift card product found',
      },
    ];
  }

  const mismatches: GiftCardVariantMismatch[] = [];
  const requiredVariants: Array<{ label: string; amountIls: number; expectedVariantId: string | null }> = [
    ...GIFT_CARD_DESIGNS.map((design) => ({
      label: design.id,
      amountIls: design.amountIls,
      expectedVariantId: design.wixVariantId,
    })),
    ...GIFT_CERTIFICATE_PACKAGE_IDS.flatMap((packageId) => {
      const pkg = giftCertificatePackageById(packageId);
      if (!pkg) return [];
      const amountIls = giftCertificateAmount(pkg);
      return [{ label: packageId, amountIls, expectedVariantId: wixGiftCardVariantIdFor(amountIls) }];
    }),
  ];

  for (const spec of requiredVariants) {
    const byId = spec.expectedVariantId
      ? product.presetVariants.find((variant) => variant.id === spec.expectedVariantId)
      : undefined;
    const byAmount = product.presetVariants.find(
      (variant) => Number(variant.price.amount) === spec.amountIls
    );
    const matched = byId ?? byAmount;

    if (!matched) {
      mismatches.push({
        designId: spec.label,
        amountIls: spec.amountIls,
        field: 'variant_missing',
        expected: spec.expectedVariantId ?? `preset:${spec.amountIls}`,
        actual: 'missing',
      });
      continue;
    }

    if (spec.expectedVariantId && matched.id !== spec.expectedVariantId) {
      mismatches.push({
        designId: spec.label,
        amountIls: spec.amountIls,
        field: 'variant_id',
        expected: spec.expectedVariantId,
        actual: matched.id,
      });
    }

    if (Number(matched.price.amount) !== spec.amountIls) {
      mismatches.push({
        designId: spec.label,
        amountIls: spec.amountIls,
        field: 'price',
        expected: String(spec.amountIls),
        actual: matched.price.amount,
      });
    }
  }

  return mismatches;
}


