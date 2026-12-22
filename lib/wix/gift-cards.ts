import { z } from 'zod';
import { createTtlCache } from '@/lib/cache/ttl-cache';
import { buildWixConsentNote, WIX_CART_NOTE_MAX_LENGTH } from '@/lib/booking/client/wix-consent-note';
import type { VoucherCheckoutConsent } from '@/lib/validation';
import {
  giftCertificateAmount,
  giftCertificatePackageById,
} from '@/lib/catalog/gift-voucher-packages';
import { GIFT_CARD_DESIGNS, getGiftCardDesign, type GiftCardDesignId } from '@/lib/catalog/gift-card-designs';
import {
  CheckoutError,
  createWixCartHostedCheckout,
  requireWixCheckoutPhone,
} from './cart-v2-server';
import { wixCatalogLineItem } from './cart-v2-shared';
import { UPSTREAM_READ_TIMEOUT_MS } from '@/lib/http/timeouts';
import { wixPost } from './client';
import { getWixClientId, isWixConfigured } from './config';
import {
  WIX_GIFT_CARDS_APP_ID,
  WIX_GIFT_CARD_PRODUCT_ID,
  WIX_GIFT_CARD_VARIANT_IDS,
  WIX_STORES_APP_ID,
  wixGiftCardVariantIdFor,
  wixGiftCertificateProductIdFor,
} from './catalog';
import { encodeGiftCertificateOrderNote } from './gift-certificate-codec';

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

const giftCardProductsCache = createTtlCache<string, WixGiftCardProduct[]>({ maxEntries: 4, ttlMs: 5 * 60_000 });

/** Test seam: clears the 5-minute Wix gift card products cache. */
export function resetWixGiftCardProductsCacheForTests(): void {
  giftCardProductsCache.clear();
}

/**
 * Queries the Wix Gift Card product configured on the headless site.
 * Caches non-empty responses for 5 minutes per client ID; returns empty array if
 * Wix is not configured or on network error.
 */
export async function listWixGiftCardProducts(): Promise<WixGiftCardProduct[]> {
  if (!isWixConfigured()) return [];
  const clientId = getWixClientId() ?? '';
  try {
    return await giftCardProductsCache.getOrLoad(
      clientId,
      async () => {
        const raw = await wixPost<unknown>(
          WIX_GIFT_CARD_PRODUCTS_QUERY_URL,
          { query: { cursorPaging: { limit: 10 } } },
          { timeoutMs: UPSTREAM_READ_TIMEOUT_MS }
        );
        const parsed = queryGiftCardProductsResponseSchema.safeParse(raw);
        return parsed.success ? parsed.data.giftCardProducts : [];
      },
      { shouldCache: (products) => products.length > 0 }
    );
  } catch (err) {
    console.warn('[wix:gift-cards] Failed to query Wix gift card products:', err instanceof Error ? err.name : 'unknown');
    return [];
  }
}

export interface WixGiftCardCheckoutInput {
  amountIls: number;
  deliveryMethod?: 'direct' | 'print';
  recipientName: string;
  recipientEmail?: string;
  senderName: string;
  senderEmail: string;
  senderPhone: string;
  senderBirthDate?: string;
  personalMessage?: string;
  packageId?: string;
  giftCardDesignId?: GiftCardDesignId;
  certificateDesignId?: GiftCardDesignId;
  hidePrice?: boolean;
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
  const liveMatch = liveProduct?.presetVariants.find((variant) => Number(variant.price.amount) === options.amountIls);
  if (liveMatch) return { productId, variantId: liveMatch.id };

  // 2. Check static catalog map for the exact amount
  const staticVariantId = wixGiftCardVariantIdFor(options.amountIls);
  if (staticVariantId) return { productId, variantId: staticVariantId };

  // 3. If a signature design matches the requested amount, use its wixVariantId
  if (options.giftCardDesignId) {
    const design = getGiftCardDesign(options.giftCardDesignId);
    if (design.amountIls === options.amountIls) return { productId, variantId: design.wixVariantId };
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

  const senderPhone = requireWixCheckoutPhone(input.senderPhone);
  const trimmedCertRecipient = (input.recipientEmail ?? '').trim();
  if (input.deliveryMethod === 'direct') {
    if (!trimmedCertRecipient || !z.email().max(254).safeParse(trimmedCertRecipient).success) {
      throw new CheckoutError(
        'Enter a valid recipient email for direct delivery.',
        400,
        'invalid_recipient_email'
      );
    }
  }

  const resolvedAmountIls = matchedPkg ? giftCertificateAmount(matchedPkg) : input.amountIls;

  const baseConsentNote = input.consent
    ? buildWixConsentNote({
        language: input.consent.language,
        confirmedAtIso: input.consent.acceptedAt,
        birthday: null,
      })
    : undefined;

  // Product 1 — Flight Gift Certificate (30/60/90/120m): sold via dedicated Wix Stores V1 product;
  // ORDER_PAID mints a single-use, 2-year, 100%-off package-scoped Wix Coupon V2 (SDGC-<DUR>-<8-CHAR>).
  if (matchedPkg) {
    const certProductId = wixGiftCertificateProductIdFor(matchedPkg.id);
    if (!certProductId) {
      throw new CheckoutError('This flight gift certificate is temporarily unavailable.');
    }
    const noteSeparator = ' | ';
    const giftMetaBudget = baseConsentNote
      ? Math.max(0, WIX_CART_NOTE_MAX_LENGTH - baseConsentNote.length - noteSeparator.length)
      : WIX_CART_NOTE_MAX_LENGTH;
    const encodedGiftMeta = encodeGiftCertificateOrderNote(
      {
        packageId: matchedPkg.id as 'pkg-discovery-30' | 'pkg-captain-60' | 'pkg-ultimate-90' | 'pkg-grand-120',
        designId: input.certificateDesignId ?? 'skyline',
        hidePrice: Boolean(input.hidePrice),
        language: input.consent?.language,
        recipientName: input.recipientName,
        recipientEmail: input.recipientEmail,
        senderName: input.senderName,
        senderEmail: input.senderEmail,
        personalMessage: input.personalMessage,
      },
      giftMetaBudget
    );
    const combinedNote = baseConsentNote
      ? `${baseConsentNote}${noteSeparator}${encodedGiftMeta}`
      : encodedGiftMeta;

    const { cartId, url } = await createWixCartHostedCheckout({
      catalogItems: [wixCatalogLineItem(WIX_STORES_APP_ID, certProductId)],
      customer: {
        fullName: input.senderName,
        email: input.senderEmail,
        phone: senderPhone,
        birthDate: input.senderBirthDate,
        note: combinedNote,
      },
      language: input.consent?.language,
      prefillShippingContact: true,
      requireCustomerPatch: true,
      logTag: '[wix:gift-certificates]',
      cartCreateErrorMessage: 'Wix did not create a gift certificate checkout cart.',
      insecureUrlErrorMessage: 'Wix did not return a secure checkout URL for the gift certificate.',
    });

    return { kind: 'wix', url, cartId, variantId: null, amountIls: resolvedAmountIls };
  }

  // Product 2 — Digital Gift Card (open NIS balance, ₪50–₪1,000): native Wix Gift Cards V1.
  const trimmedRecipientEmail = (input.recipientEmail ?? '').trim();
  const isSenderOnly = input.deliveryMethod === 'print';
  if (!isSenderOnly) {
    if (!trimmedRecipientEmail || !z.email().max(254).safeParse(trimmedRecipientEmail).success) {
      throw new CheckoutError(
        'Enter a valid recipient email for direct delivery.',
        400,
        'invalid_recipient_email'
      );
    }
  }

  const { productId, variantId } = await resolveWixGiftCardVariant({
    amountIls: resolvedAmountIls,
    giftCardDesignId: input.giftCardDesignId,
  });

  const deliveryEmail = isSenderOnly ? input.senderEmail.trim() : trimmedRecipientEmail;
  const catalogOptions: Record<string, unknown> = {
    ...(variantId ? { variantId } : { customAmount: resolvedAmountIls }),
    recipientEmail: deliveryEmail,
    recipientName: input.recipientName.trim(),
    senderName: input.senderName.trim(),
  };
  if (input.personalMessage?.trim()) {
    catalogOptions.message = input.personalMessage.trim();
  }

  const { cartId, url } = await createWixCartHostedCheckout({
    catalogItems: [wixCatalogLineItem(WIX_GIFT_CARDS_APP_ID, productId, catalogOptions)],
    customer: {
      fullName: input.senderName,
      email: input.senderEmail,
      phone: senderPhone,
      birthDate: input.senderBirthDate,
      note: baseConsentNote,
    },
    language: input.consent?.language,
    requireCustomerPatch: Boolean(baseConsentNote),
    logTag: '[wix:gift-cards]',
    cartCreateErrorMessage: 'Wix did not create a gift card checkout cart.',
    insecureUrlErrorMessage: 'Wix did not return a secure checkout URL for the gift card.',
  });

  return { kind: 'wix', url, cartId, variantId, amountIls: resolvedAmountIls };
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
 * signature design preset variants (50–1000 ILS). Flight Gift Certificates
 * (30/60/90/120m) are sold via dedicated Wix Stores V1 products (`WIX_GIFT_CERTIFICATE_PRODUCT_IDS`).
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
  const requiredVariants: Array<{ label: string; amountIls: number; expectedVariantId: string | null }> =
    GIFT_CARD_DESIGNS.map((design) => ({
      label: design.id,
      amountIls: design.amountIls,
      expectedVariantId: design.wixVariantId,
    }));

  for (const spec of requiredVariants) {
    const byId = spec.expectedVariantId
      ? product.presetVariants.find((variant) => variant.id === spec.expectedVariantId)
      : undefined;
    const byAmount = product.presetVariants.find(
      (variant) => Number(variant.price.amount) === spec.amountIls
    );
    const matched = byId ?? byAmount;

    if (!matched) {
      mismatches.push({ designId: spec.label, amountIls: spec.amountIls, field: 'variant_missing', expected: spec.expectedVariantId ?? `preset:${spec.amountIls}`, actual: 'missing' });
      continue;
    }
    if (spec.expectedVariantId && matched.id !== spec.expectedVariantId) {
      mismatches.push({ designId: spec.label, amountIls: spec.amountIls, field: 'variant_id', expected: spec.expectedVariantId, actual: matched.id });
    }
    if (Number(matched.price.amount) !== spec.amountIls) {
      mismatches.push({ designId: spec.label, amountIls: spec.amountIls, field: 'price', expected: String(spec.amountIls), actual: matched.price.amount });
    }
  }

  return mismatches;
}
