'use client';

import type { FlightSlot } from '@/types';
import { buildWixConsentNote, resolveBirthdayDiscountBaseIls } from '@/lib/booking/client';
import { useLanguage } from '@/lib/i18n/language-context';
import { useBookingBirthday } from './use-booking-birthday';
import { useBookingConsent } from './use-booking-consent';
import { useBookingLoyalty } from './use-booking-loyalty';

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
  /** Paid flight duration in minutes for Crew Club Flight Credits earn preview. */
  paidDurationMinutes?: number;
  /** Suppresses earn-preview copy on PRO / Fear of Flying flows. */
  isNoiseFreeBooking?: boolean;
  /** True while a Wix coupon is active on the cart draft (No Double Discounts). */
  hasCouponApplied?: boolean;
  /** Currently selected mission add-on IDs for Crew Club Burn Path #3 upgrade binding. */
  selectedAddonIds?: readonly string[];
}

/**
 * The mandatory extras of the booking checkout in one place: the two consent confirmations and the pilot's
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
  });
  const loyalty = useBookingLoyalty({
    packageId: args.packageId,
    flightDate: args.flightDate,
    selectedSlot: args.selectedSlot ?? null,
    tierPriceIls,
    paidDurationMinutes: args.paidDurationMinutes ?? 0,
    canUseWixNativeCheckout: args.canUseWixNativeCheckout,
    isWixSubscriptionRedemption: args.isWixSubscriptionRedemption,
    birthdayDiscountApplied: birthday.discountIls > 0,
    hasCouponApplied: args.hasCouponApplied ?? false,
    isNoiseFreeBooking: args.isNoiseFreeBooking ?? false,
    selectedAddonIds: args.selectedAddonIds,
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
    consent,
    validate,
    /** The Wix cart note for the hosted checkout (the booker has just confirmed, so "now" is the stamp). */
    wixCartNote: (): string =>
      buildWixConsentNote({
        language,
        confirmedAtIso: new Date().toISOString(),
        birthday: birthday.state.birthday,
        birthdayDiscountApplied: birthday.discountIls > 0,
      }),
  };
}

export type BookingExtras = ReturnType<typeof useBookingExtras>;
