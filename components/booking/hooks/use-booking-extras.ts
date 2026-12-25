'use client';

import type { FlightSlot, MissionUpgradePromo } from '@/types';
import { buildWixConsentNote, resolveBirthdayDiscountBaseIls } from '@/lib/booking/client';
import { useLanguage } from '@/lib/i18n/language-context';
import { useBookingBirthday } from './use-booking-birthday';
import { useBookingConsent } from './use-booking-form-state';
import { useBookingLoyalty } from './use-booking-loyalty';
import { useGuestLoyaltyBenefits } from './use-guest-loyalty-benefits';

/**
 * Returns only the add-on IDs sent to Wix as standalone paid line items.
 * When `resolveMissionUpgradePromo` bundles a mission module into the next
 * duration tier, that module is no longer billed separately on Wix, so Crew
 * Club Burn Path #3 must not offer `offpeak_module` against it (Audit #4).
 */
export function resolveWixPaidAddonIds(
  selectedAddons: readonly string[],
  upgradePromo?: Pick<MissionUpgradePromo, 'isPromoActive' | 'standalonePaidAddonIds'> | null
): readonly string[] {
  return upgradePromo?.isPromoActive ? upgradePromo.standalonePaidAddonIds : selectedAddons;
}

interface UseBookingExtrasArgs {
  packageId: string;
  /** The flight date of the chosen slot. */
  flightDate: string;
  /** Registry subtotal in whole shekels, before any voucher or discount. */
  subtotalIls: number;
  /** Base flight tier price in whole shekels (before add-ons). */
  basePriceIls: number;
  /** Effective upgraded flight tier price in whole shekels when a mission promo upgrade is active. */
  effectiveTierPriceIls?: number;
  wixAuthoritative: boolean;
  canUseWixNativeCheckout: boolean;
  isWixSubscriptionRedemption: boolean;
  /** Selected departure slot for off-peak Crew Club calculations. */
  selectedSlot?: FlightSlot | null;
  /** Suppresses earn-preview copy on PRO / Fear of Flying flows. */
  isNoiseFreeBooking?: boolean;
  /** True while a Wix coupon is active on the cart draft (No Double Discounts). */
  hasCouponApplied?: boolean;
  /** Standalone paid add-on IDs billed on Wix for Crew Club Burn Path #3 upgrade binding. */
  selectedAddonIds?: readonly string[];
  /** Pilot contact email entered during guest checkout for silent Crew Club benefit detection. */
  pilotEmail?: string;
  /** Pilot mobile phone entered during guest checkout for silent Crew Club benefit detection. */
  pilotPhone?: string;
  /** Auto-suppresses the birthday discount when a prepaid `SDGC-*` Flight Gift Certificate is active. */
  suppressBirthdayDiscount?: boolean;
}

/**
 * The mandatory extras of the booking checkout in one place: the checkout consent confirmation and the pilot's
 * birthday (with its discount preview). Both flows (the guided steps and the Express Shop) render the same
 * state, validate it on submit, and send it the same way:
 *  - local checkout: `payload` goes into `POST /api/checkout` (the server stamps and prices it);
 *  - Wix-hosted checkout: `wixCartNote()` records the stamp and the birthday day and month on the Wix cart;
 *  - Wix subscription redemption: required and checked here, nothing is stored (docs/modules/checkout-consent-birthday.md).
 */
export function useBookingExtras(args: UseBookingExtrasArgs) {
  const { language } = useLanguage();
  const tierPriceIls = resolveBirthdayDiscountBaseIls({
    canUseWixNativeCheckout: args.canUseWixNativeCheckout,
    subtotalIls: args.subtotalIls,
    basePriceIls: args.basePriceIls,
    effectiveTierPriceIls: args.effectiveTierPriceIls,
  });
  const birthday = useBookingBirthday({
    ...args,
    subtotalIls: tierPriceIls,
    suppressDiscount: args.suppressBirthdayDiscount,
  });
  const loyalty = useBookingLoyalty({
    packageId: args.packageId,
    flightDate: args.flightDate,
    selectedSlot: args.selectedSlot ?? null,
    tierPriceIls,
    canUseWixNativeCheckout: args.canUseWixNativeCheckout,
    isWixSubscriptionRedemption: args.isWixSubscriptionRedemption,
    birthdayDiscountApplied: birthday.discountIls > 0,
    hasCouponApplied: args.hasCouponApplied ?? false,
    isNoiseFreeBooking: args.isNoiseFreeBooking ?? false,
    selectedAddonIds: args.selectedAddonIds,
  });
  const guestBenefits = useGuestLoyaltyBenefits({
    enabled: loyalty.enabled,
    pilotEmail: args.pilotEmail,
    pilotPhone: args.pilotPhone,
  });
  const consent = useBookingConsent();

  /** The first thing missing, as a localized message; the first invalid control takes focus, every error shows. */
  const validate = (): string | null => {
    const birthdayError = birthday.validate(true);
    const consentError = consent.validate(!birthdayError);
    return birthdayError ?? consentError;
  };

  return {
    birthday,
    loyalty,
    guestBenefits,
    consent,
    validate,
    /** The Wix cart note for the hosted checkout (the booker has just confirmed, so "now" is the stamp). */
    wixCartNote: (): string =>
      buildWixConsentNote({
        language,
        confirmedAtIso: new Date().toISOString(),
        birthday: birthday.state.birthday,
        birthdayDiscountApplied: birthday.discountIls > 0,
        mediaReleaseAccepted: consent.mediaReleaseChecked,
      }),
  };
}

export type BookingExtras = ReturnType<typeof useBookingExtras>;
