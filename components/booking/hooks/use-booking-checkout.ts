'use client';

import { useRef, useState, type FormEvent } from 'react';
import type { FlightAddon, FlightSlot, MissionUpgradePromo, SimulatorPackage } from '@/types';
import type { WorldRouteMeta } from '@/lib/data/experience-routes-meta';
import type { BookingAdventureIntent } from './use-booking-url-intent';
import type { translations } from '@/lib/i18n/translations';
import type { Language } from '@/lib/i18n/languages';
import { useNamespaceCopyForLanguage } from '@/lib/i18n/use-namespace-copy';
import { useBookingSchedulerCopyForLanguage } from '@/lib/i18n/use-booking-scheduler-copy';
import { CREW_CLUB_MEMBER_COPY_HE } from '@/lib/loyalty/member-copy/he';
import { extractErrorMessage } from '@/lib/utils';
import { useBfcacheReset } from '@/lib/ui/use-bfcache-reset';
import { useAuth } from '@/lib/auth/auth-context';
import { isGiftCertificateCode } from '@/lib/catalog/gift-voucher-packages';
import { WixBookingCheckoutClientError } from '@/lib/wix/booking-checkout-client';
import { clearUnauthorizedWixSession } from '@/lib/wix/member-client-config';
import { savePendingFlightCalendar } from '@/lib/booking/calendar-ics';
import {
  appendWixMissionSummaryToNote,
  findBookingBlocker,
  getWixCheckoutUrl,
  recordNoteOnWixDraft,
  startWixSubscriptionCheckout,
  WixBirthdayClaimContactError,
  type WixCheckoutDraftState,
  type WixSubscriptionBookingCopy,
} from '@/lib/booking/client';
import type { PilotDetails } from './use-booking-form-state';
import type { BookingVoucher } from './use-booking-voucher';
import type { WixCheckoutDraftHandle } from './use-wix-checkout-draft';

type BookingCopy = (typeof translations)['en']['booking'];

interface UseBookingCheckoutArgs {
  activePackage: SimulatorPackage;
  selectedDate: string;
  selectedSlot: FlightSlot | null;
  pilot: PilotDetails;
  selectedAddons: string[];
  addons?: readonly FlightAddon[];
  upgradePromo?: MissionUpgradePromo;
  activeRequestedRoute: WorldRouteMeta | undefined;
  activeAdventure?: BookingAdventureIntent;
  isWixSubscriptionRedemption: boolean;
  canUseWixNativeCheckout: boolean;
  requiresUnsupportedLocalCheckout: boolean;
  voucher: BookingVoucher;
  wixDraft: WixCheckoutDraftHandle;
  wixSubscriptionCopy: WixSubscriptionBookingCopy;
  /** The public locale forwarded to Wix's documented redirect-session preference. */
  language: Language;
  /** A Wix birthday price and a native coupon must never stack. */
  birthdayDiscountApplied?: boolean;
  /** Crew Club Flight Points / off-peak upgrade and a native coupon must never stack. */
  loyaltyDiscountApplied?: boolean;
  copy: BookingCopy;
  /** Called when the visitor submits without a departure: return to the date and slot step. */
  onSlotMissing: () => void;
  /**
   * SEAM for feature modules (consent, birthday): return a localized message while the feature's own
   * requirement is unmet, or null. Runs after the pilot fields check; the message is shown as the
   * booking error and nothing is submitted.
   */
  extraValidation?: () => string | null;
  /**
   * SEAM for feature modules on the Wix-hosted checkout: returns the note (consent stamp,
   * birthday month and day) to record on the Wix cart right before the hosted payment page
   * opens, or null for none. A failure to record it stops the checkout.
   */
  wixCartNote?: () => string | null;
}

/**
 * Complete Booking & Payment. One submit handler, two Wix-hosted destinations:
 *  - Wix subscription redemption: Wix member sign-in, then the Wix-hosted Bookings checkout;
 *  - Wix native checkout: the prepared Wix cart's hosted payment page.
 * On success the page navigates away, so `isSubmitting` stays set.
 */
export function useBookingCheckout(args: UseBookingCheckoutArgs) {
  const {
    activePackage,
    selectedDate,
    selectedSlot,
    pilot,
    selectedAddons,
    addons,
    upgradePromo,
    activeRequestedRoute,
    activeAdventure,
    isWixSubscriptionRedemption,
    canUseWixNativeCheckout,
    requiresUnsupportedLocalCheckout,
    voucher,
    wixDraft,
    wixSubscriptionCopy,
    language,
    birthdayDiscountApplied = false,
    loyaltyDiscountApplied = false,
    copy,
    onSlotMissing,
    extraValidation,
    wixCartNote,
  } = args;
  const { startWixMemberSignIn } = useAuth();
  const { pilotName, pilotEmail, pilotPhone, notes } = pilot;
  const loyaltyBlockedMessage = useNamespaceCopyForLanguage(
    'crew-club-member',
    language,
    'he',
    CREW_CLUB_MEMBER_COPY_HE
  ).booking.blockedByOtherOffer;
  const { getPackageIdentity } = useBookingSchedulerCopyForLanguage(language);

  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const inFlightRef = useRef<boolean>(false);
  const [bookingError, setBookingError] = useState<string>('');

  // Reset pending submit state if mobile browsers restore this page from bfcache after Back from Wix checkout.
  useBfcacheReset(() => {
    inFlightRef.current = false;
    setIsSubmitting(false);
  });

  const handleCompleteBooking = async (e: FormEvent) => {
    e.preventDefault();
    if (inFlightRef.current || voucher.isVerifyingVoucher) return;
    const blocker = findBookingBlocker({
      hasAvailableSlot: Boolean(selectedSlot),
      isWixSubscriptionRedemption,
      pilotName,
      pilotEmail,
      pilotPhone,
      requiresUnsupportedLocalCheckout,
      extraValidation,
    });
    if (blocker) {
      if (blocker.kind === 'select-slot') {
        setBookingError(copy.errorSelectSlot);
        onSlotMissing();
      } else if (blocker.kind === 'fill-fields') {
        setBookingError(copy.errorFillFields);
      } else if (blocker.kind === 'wix-authority-required') {
        setBookingError(copy.wixBookingAuthorityRequired);
      } else {
        setBookingError(blocker.message);
      }
      return;
    }
    if (!selectedSlot) return;

    inFlightRef.current = true;
    setIsSubmitting(true);
    setBookingError('');
    let resolvedDraft = false;
    let activeCheckoutDraft: WixCheckoutDraftState | null = null;

    try {
      if (isWixSubscriptionRedemption) {
        if (selectedAddons.length > 0 || voucher.voucherDiscount > 0) {
          throw new Error(wixSubscriptionCopy.description);
        }
        savePendingFlightCalendar({
          date: selectedDate,
          startTime: selectedSlot.startTime,
          durationMinutes: activePackage.durationMinutes,
          title: activePackage.title,
        });
        await startWixSubscriptionCheckout({
          packageId: activePackage.id,
          bookingDate: selectedDate,
          startTime: selectedSlot.startTime,
          copy: wixSubscriptionCopy,
          language,
          signIn: startWixMemberSignIn,
        });
        return;
      }

      if (canUseWixNativeCheckout) {
        const hasPricingProviderOffer = birthdayDiscountApplied || loyaltyDiscountApplied;
        const enteredCode = voucher.voucherCode.trim();
        const { activeDraft } = wixDraft;
        const alreadyAppliedThisCoupon = Boolean(activeDraft?.couponId && activeDraft.couponCode === enteredCode);
        const isUnappliedGiftCertificate =
          Boolean(enteredCode) && isGiftCertificateCode(enteredCode) && !alreadyAppliedThisCoupon;
        const isPreservedCoupon =
          Boolean(enteredCode) && enteredCode === voucher.preservedCouponCode && !alreadyAppliedThisCoupon;
        const shouldAutoApplyCoupon = isUnappliedGiftCertificate || isPreservedCoupon;
        if (
          hasPricingProviderOffer &&
          (Boolean(activeDraft?.couponId) || voucher.wixCheckoutCodeKind === 'coupon' || shouldAutoApplyCoupon)
        ) {
          voucher.setVoucherError(
            birthdayDiscountApplied ? copy.wixBirthdayCouponNotCombinable : loyaltyBlockedMessage
          );
          inFlightRef.current = false;
          setIsSubmitting(false);
          return;
        }
        const hasAppliedCode = voucher.wixCheckoutCodeKind === 'gift-card'
          ? Boolean(activeDraft?.giftCardId)
          : alreadyAppliedThisCoupon;
        if (enteredCode && !hasAppliedCode && !shouldAutoApplyCoupon) {
          voucher.setVoucherError(
            voucher.wixCheckoutCodeKind === 'gift-card' ? copy.wixGiftCardApplyFirst : copy.wixCouponApplyFirst
          );
          inFlightRef.current = false;
          setIsSubmitting(false);
          return;
        }
        let draft = await wixDraft.ensureDraft();
        resolvedDraft = true;
        activeCheckoutDraft = draft;
        if (shouldAutoApplyCoupon) {
          const appliedDraft = isUnappliedGiftCertificate
            ? await voucher.applyGiftCertificateForCheckout(draft, enteredCode)
            : await voucher.reapplyCouponForCheckout(draft, enteredCode);
          if (!appliedDraft) {
            inFlightRef.current = false;
            setIsSubmitting(false);
            return;
          }
          draft = appliedDraft;
          activeCheckoutDraft = draft;
        }
        const adventureSummary = activeAdventure
          ? { id: activeAdventure.id, title: activeAdventure.title }
          : undefined;
        const note = appendWixMissionSummaryToNote(
          wixCartNote?.(),
          selectedAddons,
          activeRequestedRoute,
          addons,
          upgradePromo?.isPromoActive ? upgradePromo.effectiveDurationMinutes : undefined,
          // Pricing-provider checkouts (birthday or Crew Club) omit `formSubmission` in favor of `additionalFields`,
          // so preserve custom pilot notes inside the Cart V2 note instead.
          hasPricingProviderOffer ? notes : undefined,
          adventureSummary
        );
        if (note) await recordNoteOnWixDraft(draft, note, copy.paymentStartFailed);
        savePendingFlightCalendar({
          date: selectedDate,
          startTime: selectedSlot.startTime,
          durationMinutes: upgradePromo?.isPromoActive
            ? upgradePromo.effectiveDurationMinutes
            : activePackage.durationMinutes,
          title: upgradePromo?.isPromoActive
            ? getPackageIdentity(upgradePromo.effectivePackageId, activePackage.title).name
            : activePackage.title,
        });
        window.location.assign(await getWixCheckoutUrl(draft, language));
        return;
      }

      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        setBookingError(copy.offlineError);
        inFlightRef.current = false;
        setIsSubmitting(false);
        return;
      }
      setBookingError(copy.wixBookingAuthorityRequired);
      inFlightRef.current = false;
      setIsSubmitting(false);
    } catch (err: unknown) {
      // fetch rejects with a TypeError on network loss; never show the raw "Failed to fetch".
      const offline = err instanceof TypeError || (typeof navigator !== 'undefined' && navigator.onLine === false);
      if (resolvedDraft && !offline) {
        // Preserve any applied promo coupon before discarding an expired/rejected cart so retry keeps it.
        if (activeCheckoutDraft?.couponCode) {
          voucher.preserveCouponForRetry(activeCheckoutDraft.couponCode);
        }
        // Invalidate the cached draft so the next retry builds a fresh Wix cart instead of
        // deadlocking on an expired, consumed, or rejected cart.
        wixDraft.setDraft(null);
      }
      if (
        !offline &&
        err instanceof WixBookingCheckoutClientError &&
        (err.status === 401 || err.status === 403)
      ) {
        try {
          await clearUnauthorizedWixSession();
        } catch {
          // Ignore storage/session clear failures so the checkout error is still displayed.
        }
      }
      setBookingError(
        offline
          ? copy.offlineError
          : // A birthday price needs a usable pilot email: point at the contact fields.
            err instanceof WixBirthdayClaimContactError
            ? copy.errorFillFields
            : extractErrorMessage(err, copy.reservationCreateFailed)
      );
      inFlightRef.current = false;
      setIsSubmitting(false);
    }
  };

  return { isSubmitting, bookingError, setBookingError, handleCompleteBooking };
}

export type BookingCheckout = ReturnType<typeof useBookingCheckout>;
