import {
  WixBookingCheckoutClientError,
  applyWixCoupon,
  applyWixGiftCard,
  getWixBookingCheckoutUrl,
  prepareWixBookingCheckout,
  removeWixCoupon,
  removeWixGiftCard,
  type WixNativeCheckoutCandidate,
} from '@/lib/wix/booking-checkout-client';
import { setWixCartNote } from '@/lib/wix/cart-v2-client';
import type { WixCheckoutCodeKind, WixCheckoutDraftState } from './wix-checkout-draft';

const loadWixMemberClient = () => import('@/lib/wix/member-client');

/** Browser-side operations on the visitor-owned, unpaid Wix cart ("draft") behind a native checkout. */

/** Raised when `/api/wix/bookings/checkout` refuses the departure (e.g. 409 unavailable) before a cart exists. */
export class WixDraftPrepareError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message);
    this.name = 'WixDraftPrepareError';
  }
}

interface PrepareWixDraftInput {
  inputKey: string;
  packageId: string;
  bookingDate: string;
  startTime: string;
  pilotName: string;
  pilotEmail: string;
  pilotPhone: string;
  pilotBirthDate?: string;
  notes: string;
  addonIds?: readonly string[];
  /** A short-lived server-signed birthday proof, never a birth date. */
  birthdayPricingClaim?: { fieldId: string; token: string } | null;
  /** Message when the app endpoint does not return a complete Wix slot. */
  paymentStartFailed: string;
}

/** Resolves the live Wix slot through the app endpoint, then creates and calculates the Wix cart. */
export async function prepareWixCheckoutDraft(input: PrepareWixDraftInput): Promise<WixCheckoutDraftState> {
  // Download the dynamic `@wix/sdk` member-client chunk in parallel with the server slot lookup
  // so checkout does not wait serially for both roundtrips.
  const [wixSlotResponse, memberClient] = await Promise.all([
    fetch('/api/wix/bookings/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        packageId: input.packageId,
        bookingDate: input.bookingDate,
        startTime: input.startTime,
        ...(input.addonIds && input.addonIds.length > 0 ? { addonIds: input.addonIds } : {}),
      }),
    }),
    loadWixMemberClient(),
  ]);
  const wixSlot = (await wixSlotResponse.json().catch(() => ({}))) as Partial<WixNativeCheckoutCandidate> & { error?: string };
  if (!wixSlotResponse.ok || !wixSlot.slotAvailability || !wixSlot.timeZone || !wixSlot.location || !wixSlot.paymentOptions) {
    throw new WixDraftPrepareError(wixSlot.error || input.paymentStartFailed, wixSlotResponse.status);
  }

  const checkoutInput = {
    slotAvailability: wixSlot.slotAvailability,
    timeZone: wixSlot.timeZone,
    location: wixSlot.location,
    paymentOptions: wixSlot.paymentOptions,
    bookedAddOns: wixSlot.bookedAddOns,
    availabilityAddOnIds: wixSlot.availabilityAddOnIds,
    nativeAddonIds: wixSlot.nativeAddonIds,
    pilotName: input.pilotName,
    pilotEmail: input.pilotEmail,
    pilotPhone: input.pilotPhone,
    pilotBirthDate: input.pilotBirthDate,
    notes: input.notes,
    addonIds: input.addonIds,
    birthdayPricingClaim: input.birthdayPricingClaim ?? undefined,
  };
  const runPrepare = async () => {
    try {
      return await prepareWixBookingCheckout(memberClient.getWixMemberClient(), checkoutInput);
    } catch (err) {
      if (err instanceof WixBookingCheckoutClientError) {
        throw new WixDraftPrepareError(err.message, err.status);
      }
      throw err;
    }
  };
  let prepared;
  try {
    prepared = await runPrepare();
  } catch (err) {
    // Recover once when stale/revoked tab-scoped Wix tokens trigger 401/403 before checkout.
    if (err instanceof WixDraftPrepareError && (err.status === 401 || err.status === 403)) {
      memberClient.clearWixMemberSession();
      memberClient.notifyWixMemberSessionChanged();
      prepared = await runPrepare();
    } else {
      throw err;
    }
  }
  return {
    inputKey: input.inputKey,
    cartId: prepared.cartId,
    totalIls: prepared.price.totalIls,
  };
}

type CouponApplication =
  /** Wix accepted the code but calculated no discount (service outside the coupon's scope or minimum). */
  | { kind: 'not-eligible'; draft: WixCheckoutDraftState }
  | { kind: 'applied'; draft: WixCheckoutDraftState; discountIls: number; totalIls: number; percentageOff?: number };

function nextGiftCardCredit(
  draft: WixCheckoutDraftState,
  price: { totalIls: number; giftCardAppliedIls?: number }
): number | undefined {
  if (!draft.giftCardId) return undefined;
  if (price.giftCardAppliedIls !== undefined) return price.giftCardAppliedIls;
  return price.totalIls === 0 ? 0 : draft.giftCardCreditIls;
}

/** Applies a native Wix coupon to the draft cart; Wix, not React, calculates the discount. */
export async function applyCouponToDraft(draft: WixCheckoutDraftState, code: string): Promise<CouponApplication> {
  const { getWixMemberClient } = await loadWixMemberClient();
  const preGiftCardTotalIls = draft.totalIls + (draft.giftCardCreditIls ?? 0);
  const applied = await applyWixCoupon(getWixMemberClient(), draft.cartId, code, preGiftCardTotalIls);
  if (applied.price.discountIls <= 0) {
    // Wix accepts some codes syntactically but calculates a zero discount when
    // the selected service does not meet the coupon's scope/minimum rules.
    const originalPrice = await removeWixCoupon(getWixMemberClient(), draft.cartId, applied.couponId);
    return {
      kind: 'not-eligible',
      draft: {
        ...draft,
        totalIls: originalPrice.totalIls,
        giftCardCreditIls: nextGiftCardCredit(draft, originalPrice),
      },
    };
  }

  return {
    kind: 'applied',
    draft: {
      ...draft,
      codeKind: 'coupon',
      couponId: applied.couponId,
      couponCode: code,
      couponDiscountIls: applied.price.discountIls,
      couponPercentageOff: applied.percentageOff,
      giftCardCreditIls: nextGiftCardCredit(draft, applied.price),
      totalIls: applied.price.totalIls,
    },
    discountIls: applied.price.discountIls,
    totalIls: applied.price.totalIls,
    percentageOff: applied.percentageOff,
  };
}

interface GiftCardApplication {
  draft: WixCheckoutDraftState;
  appliedCreditIls: number;
  totalIls: number;
}

/** Applies a native Wix Gift Card to the draft cart. The bearer code is never kept in the draft. */
export async function applyGiftCardToDraft(draft: WixCheckoutDraftState, code: string): Promise<GiftCardApplication> {
  const { getWixMemberClient } = await loadWixMemberClient();
  const applied = await applyWixGiftCard(getWixMemberClient(), draft.cartId, code);
  const appliedCreditIls = applied.price.giftCardAppliedIls ?? 0;
  return {
    draft: {
      ...draft,
      codeKind: 'gift-card',
      giftCardId: applied.giftCardId,
      giftCardObfuscatedCode: applied.obfuscatedCode,
      giftCardCreditIls: appliedCreditIls,
      totalIls: applied.price.totalIls,
    },
    appliedCreditIls,
    totalIls: applied.price.totalIls,
  };
}

/** Removes the applied coupon or Gift Card from the draft cart and returns the draft at Wix's recalculated total. */
export async function removeAppliedCodeFromDraft(
  draft: WixCheckoutDraftState,
  kind?: WixCheckoutCodeKind
): Promise<WixCheckoutDraftState> {
  const { getWixMemberClient } = await loadWixMemberClient();
  const targetKind: WixCheckoutCodeKind = kind ?? (draft.giftCardId ? 'gift-card' : 'coupon');
  if (targetKind === 'gift-card' && draft.giftCardId) {
    const price = await removeWixGiftCard(getWixMemberClient(), draft.cartId, draft.giftCardId);
    return {
      ...draft,
      totalIls: price.totalIls,
      codeKind: draft.couponId ? 'coupon' : undefined,
      giftCardId: undefined,
      giftCardObfuscatedCode: undefined,
      giftCardCreditIls: undefined,
    };
  }
  const price = await removeWixCoupon(getWixMemberClient(), draft.cartId, draft.couponId as string);
  return {
    ...draft,
    totalIls: price.totalIls,
    codeKind: draft.giftCardId ? 'gift-card' : undefined,
    couponId: undefined,
    couponCode: undefined,
    couponDiscountIls: undefined,
    couponPercentageOff: undefined,
    giftCardCreditIls: nextGiftCardCredit(draft, price),
  };
}

/** The Wix-hosted payment URL for an already calculated draft cart, inheriting the page locale when given. */
export async function getWixCheckoutUrl(draft: WixCheckoutDraftState, language?: string): Promise<string> {
  const { getWixMemberClient } = await loadWixMemberClient();
  const { checkoutUrl } = language
    ? await getWixBookingCheckoutUrl(getWixMemberClient(), draft.cartId, language)
    : await getWixBookingCheckoutUrl(getWixMemberClient(), draft.cartId);
  return checkoutUrl;
}

/**
 * Records the consent stamp (and the birthday month and day) on the draft's Wix cart before the hosted
 * payment page opens. See `buildWixConsentNote`. Throws the given localized message when Wix refuses.
 */
export async function recordNoteOnWixDraft(draft: WixCheckoutDraftState, note: string, failureMessage: string): Promise<void> {
  const { getWixMemberClient } = await loadWixMemberClient();
  await setWixCartNote(getWixMemberClient(), draft.cartId, note, failureMessage);
}
