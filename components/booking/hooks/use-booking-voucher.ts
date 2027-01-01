'use client';

import { useEffect, useRef, useState } from 'react';
import { isGiftCertificateCode } from '@/lib/catalog/gift-voucher-packages';
import { useNamespaceCopy } from '@/lib/i18n/use-namespace-copy';
import { CREW_CLUB_MEMBER_COPY_HE } from '@/lib/loyalty/member-copy/he';
import type { translations } from '@/lib/i18n/translations';
import {
  applyCouponToDraft,
  applyGiftCardToDraft,
  removeAppliedCodeFromDraft,
  type WixCheckoutCodeKind,
  type WixCheckoutDraftState,
} from '@/lib/booking/client';
import {
  computeDraftTotalDeduction,
  formatCouponAppliedMessage,
  formatGiftCardAppliedMessage,
  resolveAppliedCodeSummary,
  resolveCouponNotEligibleResult,
  resolveEffectiveCodeKind,
  resolveVoucherVerifyError,
} from '@/lib/booking/client/voucher-routing';
import type { WixCheckoutDraftHandle } from './use-wix-checkout-draft';

type BookingCopy = (typeof translations)['en']['booking'];

interface UseBookingVoucherArgs {
  initialVoucherCode: string;
  activePackageId?: string;
  isWixSubscriptionRedemption: boolean;
  /** Codes are applied to the Wix cart (coupon or native Gift Card). */
  canUseWixNativeCheckout: boolean;
  /** Wix pricing-provider birthday reduction and a coupon are deliberately non-stackable. */
  birthdayDiscountApplied: boolean;
  /** Crew Club Flight Points / off-peak upgrade and a coupon are deliberately non-stackable. */
  loyaltyDiscountApplied?: boolean;
  pilotName: string;
  pilotEmail: string;
  pilotPhone: string;
  draft: WixCheckoutDraftHandle;
  copy: BookingCopy;
}

/**
 * The coupon and native Gift Card redeem area: validated inside the visitor-owned Wix cart (the
 * shared draft), never by React. The discount is a presentation figure; Wix recomputes it.
 */
export function useBookingVoucher(args: UseBookingVoucherArgs) {
  const {
    initialVoucherCode, activePackageId, isWixSubscriptionRedemption, canUseWixNativeCheckout,
    birthdayDiscountApplied, loyaltyDiscountApplied = false,
    pilotName, pilotEmail, pilotPhone, draft: { activeDraft, draft, setDraft, ensureDraft }, copy,
  } = args;

  const loyaltyBlockedMessage = useNamespaceCopy('crew-club-member', 'he', CREW_CLUB_MEMBER_COPY_HE).booking.blockedByOtherOffer;
  const isPromo45Package = activePackageId === 'pkg-promo-45';
  const couponBlockedByOffer = birthdayDiscountApplied || loyaltyDiscountApplied || isPromo45Package;
  const couponBlockedMessage = birthdayDiscountApplied
    ? copy.wixBirthdayCouponNotCombinable
    : loyaltyDiscountApplied
      ? loyaltyBlockedMessage
      : copy.wixCouponNotEligible;

  const trimmedInitialCode = initialVoucherCode.trim();
  const [voucherCode, setVoucherCodeState] = useState<string>(initialVoucherCode);
  const [preservedCouponCode, setPreservedCouponCode] = useState<string | null>(() =>
    trimmedInitialCode && !couponBlockedByOffer && !isWixSubscriptionRedemption ? trimmedInitialCode : null
  );
  const lastInitialCodeRef = useRef<string>(trimmedInitialCode);
  const [voucherDiscount, setVoucherDiscount] = useState<number>(0);
  const [voucherError, setVoucherError] = useState<string>('');
  const [voucherSuccess, setVoucherSuccess] = useState<string>('');
  const [mismatchPackageId, setMismatchPackageId] = useState<string | null>(null);
  const [isVerifyingVoucher, setIsVerifyingVoucher] = useState<boolean>(false);
  const [wixCheckoutCodeKind, setWixCheckoutCodeKind] = useState<WixCheckoutCodeKind>('coupon');
  const inFlightRef = useRef<boolean>(false);

  // Keep `?code=` / `?voucher=` query-param transitions in sync when `/book` stays mounted across links.
  useEffect(() => {
    if (lastInitialCodeRef.current === trimmedInitialCode) return;
    lastInitialCodeRef.current = trimmedInitialCode;
    if (!trimmedInitialCode || isWixSubscriptionRedemption) return;
    setMismatchPackageId(null);
    const preserveIncomingGiftCert =
      birthdayDiscountApplied && !loyaltyDiscountApplied && !isPromo45Package && isGiftCertificateCode(trimmedInitialCode);
    if (couponBlockedByOffer && !preserveIncomingGiftCert) {
      setPreservedCouponCode(null);
      setVoucherCodeState('');
      setVoucherError(couponBlockedMessage);
      return;
    }
    const appliedCode = activeDraft?.couponCode?.trim();
    if (!appliedCode || appliedCode.toLowerCase() !== trimmedInitialCode.toLowerCase()) {
      if (activeDraft?.couponId || draft?.couponId) setDraft(null);
      setVoucherDiscount(0);
      setVoucherSuccess('');
    }
    setWixCheckoutCodeKind('coupon');
    setVoucherCodeState(trimmedInitialCode);
    setPreservedCouponCode(trimmedInitialCode);
    setVoucherError('');
  }, [trimmedInitialCode, couponBlockedByOffer, birthdayDiscountApplied, loyaltyDiscountApplied, isPromo45Package, couponBlockedMessage, isWixSubscriptionRedemption, activeDraft?.couponId, activeDraft?.couponCode, draft?.couponId, setDraft]);

  const setVoucherCode = (next: string) => {
    setVoucherCodeState(next);
    setMismatchPackageId(null);
    if (preservedCouponCode && next.trim() !== preservedCouponCode) setPreservedCouponCode(null);
  };
  const clearMismatch = () => { setMismatchPackageId(null); setVoucherError(''); };

  useEffect(() => {
    if (!isWixSubscriptionRedemption) return;
    setPreservedCouponCode(null);
    setVoucherCodeState('');
    setVoucherDiscount(0);
    setVoucherError('');
    setVoucherSuccess('');
    setDraft(null);
    setWixCheckoutCodeKind('coupon');
  }, [isWixSubscriptionRedemption]);

  // Never leave a coupon applied, preserved, or selected once a birthday, Crew Club, or Daytime Promo offer applies.
  // Keep prepaid `SDGC-*` Flight Gift Certificate codes intact when a birthday DOB is entered so the
  // booking flow can auto-suppress the birthday discount without wiping the customer's certificate code.
  useEffect(() => {
    if (!canUseWixNativeCheckout || !couponBlockedByOffer) return;
    const preserveGiftCertOverBirthday =
      birthdayDiscountApplied && !loyaltyDiscountApplied && !isPromo45Package && isGiftCertificateCode(voucherCode);
    const hadCoupon =
      (!preserveGiftCertOverBirthday && wixCheckoutCodeKind === 'coupon' && Boolean(voucherCode.trim())) ||
      Boolean(activeDraft?.couponId) ||
      Boolean(draft?.couponId) ||
      (!preserveGiftCertOverBirthday && Boolean(preservedCouponCode));
    if (wixCheckoutCodeKind !== 'coupon' && !hadCoupon) return;
    if (!preserveGiftCertOverBirthday) {
      setPreservedCouponCode(null);
      setVoucherCodeState('');
    }
    setWixCheckoutCodeKind('gift-card');
    setVoucherSuccess('');
    if (hadCoupon) setVoucherError(couponBlockedMessage);
  }, [canUseWixNativeCheckout, couponBlockedByOffer, birthdayDiscountApplied, loyaltyDiscountApplied, isPromo45Package, wixCheckoutCodeKind, voucherCode, activeDraft?.couponId, draft?.couponId, preservedCouponCode, couponBlockedMessage]);

  // A changed flight, departure or pilot detail invalidates the Wix cart. Restore any previously
  // applied promo coupon (unless blocked by a Birthday/Crew Club offer) so editing Date of Birth,
  // notes, or contact fields after Apply never silently drops the coupon before checkout.
  useEffect(() => {
    if (!draft || activeDraft) return;
    const formerCoupon = draft.couponCode?.trim() || null;
    const hadGiftCard = Boolean(draft.giftCardId);
    setDraft(null);
    setVoucherDiscount(0);
    setVoucherSuccess('');
    setMismatchPackageId(null);
    if (formerCoupon && !couponBlockedByOffer && !isWixSubscriptionRedemption) {
      setPreservedCouponCode(formerCoupon);
      setWixCheckoutCodeKind('coupon');
      setVoucherCodeState(formerCoupon);
      setVoucherError(hadGiftCard ? copy.wixGiftCardApplyFirst : '');
    } else if (!couponBlockedByOffer) {
      setVoucherError(hadGiftCard ? copy.wixGiftCardApplyFirst : '');
    }
  }, [activeDraft, draft, couponBlockedByOffer, isWixSubscriptionRedemption, copy.wixGiftCardApplyFirst]);

  const applyCouponOnDraft = async (current: WixCheckoutDraftState, code: string): Promise<WixCheckoutDraftState | null> => {
    const application = await applyCouponToDraft(current, code);
    setPreservedCouponCode(null);
    setDraft(application.draft);
    if (application.kind === 'not-eligible') {
      setVoucherDiscount(application.draft.giftCardCreditIls ?? 0);
      const mismatch = resolveCouponNotEligibleResult(code, activePackageId, copy.wixCouponNotEligible, copy.minutesShort);
      setMismatchPackageId(mismatch.mismatchPackageId);
      setVoucherError(mismatch.errorMessage);
      return null;
    }

    setMismatchPackageId(null);
    setVoucherDiscount(computeDraftTotalDeduction(application.draft, application.discountIls, 0));
    // Clear the input and switch to Gift Card when the Gift Card slot is still open so the second option never disappears.
    setVoucherCodeState('');
    if (!application.draft.giftCardId) setWixCheckoutCodeKind('gift-card');
    setVoucherSuccess(formatCouponAppliedMessage(copy, application.discountIls, application.totalIls, application.percentageOff));
    return application.draft;
  };

  const applyCheckoutCoupon = async (
    current: WixCheckoutDraftState,
    rawCode: string,
    mode: 'gift-certificate' | 'preserved-coupon'
  ): Promise<WixCheckoutDraftState | null> => {
    if (couponBlockedByOffer) {
      setVoucherError(couponBlockedMessage);
      return null;
    }
    const code = rawCode.trim();
    if (!code) return null;
    if (mode === 'gift-certificate' && !isGiftCertificateCode(code)) return null;
    if (mode === 'preserved-coupon' && code !== preservedCouponCode) return null;
    setVoucherError('');
    setVoucherSuccess('');
    return applyCouponOnDraft(current, code);
  };

  /** Auto-applies a prefilled `SDGC-*` Gift Certificate code right on checkout submit. */
  const applyGiftCertificateForCheckout = (current: WixCheckoutDraftState, rawCode: string) =>
    applyCheckoutCoupon(current, rawCode, 'gift-certificate');

  /** Re-applies a coupon already applied before a draft reset (e.g., filling Date of Birth after Apply). */
  const reapplyCouponForCheckout = (current: WixCheckoutDraftState, rawCode: string) =>
    applyCheckoutCoupon(current, rawCode, 'preserved-coupon');

  /** Preserves an applied coupon code when checkout clears a stale/errored draft for retry. */
  const preserveCouponForRetry = (rawCode?: string) => {
    const code = rawCode?.trim();
    if (!code || couponBlockedByOffer || isWixSubscriptionRedemption) return;
    setPreservedCouponCode(code);
    setWixCheckoutCodeKind('coupon');
    setVoucherCodeState(code);
    setVoucherDiscount(0);
    setVoucherSuccess('');
  };

  const applyGiftCardToCurrentCheckout = async (code: string): Promise<void> => {
    const current = await ensureDraft();
    const application = await applyGiftCardToDraft(current, code);
    setDraft(application.draft);
    // A native Gift Card is a bearer credential: clear it immediately from client state.
    setVoucherCode('');
    setVoucherDiscount(computeDraftTotalDeduction(application.draft, 0, application.appliedCreditIls));
    if (!application.draft.couponId && !couponBlockedByOffer) setWixCheckoutCodeKind('coupon');
    setVoucherSuccess(formatGiftCardAppliedMessage(copy, application.appliedCreditIls, application.totalIls));
  };

  const handleVerifyVoucher = async (codeOverride?: string) => {
    if (inFlightRef.current) return;
    const enteredCode = (codeOverride ?? voucherCode).trim();
    if (!enteredCode) return;
    const code = canUseWixNativeCheckout ? enteredCode : enteredCode.toUpperCase();

    inFlightRef.current = true;
    setIsVerifyingVoucher(true);
    setVoucherError('');
    setVoucherSuccess('');

    let effectiveKind: WixCheckoutCodeKind = wixCheckoutCodeKind;
    try {
      if (!canUseWixNativeCheckout) {
        setVoucherError(copy.wixBookingAuthorityRequired);
        return;
      }
      effectiveKind = resolveEffectiveCodeKind(code, wixCheckoutCodeKind);
      if (effectiveKind !== wixCheckoutCodeKind) setWixCheckoutCodeKind(effectiveKind);
      if (couponBlockedByOffer && effectiveKind === 'coupon') {
        setVoucherError(couponBlockedMessage);
        return;
      }
      if (!pilotName.trim() || !pilotEmail.trim() || !pilotPhone.trim()) {
        setVoucherError(effectiveKind === 'gift-card' ? copy.wixGiftCardNeedsPilotDetails : copy.wixCouponNeedsPilotDetails);
        return;
      }
      if (effectiveKind === 'gift-card') {
        await applyGiftCardToCurrentCheckout(code);
      } else {
        const current = await ensureDraft();
        await applyCouponOnDraft(current, code);
      }
    } catch (err: unknown) {
      setVoucherError(resolveVoucherVerifyError(err, effectiveKind, copy));
      setVoucherDiscount(computeDraftTotalDeduction(activeDraft));
    } finally {
      inFlightRef.current = false;
      setIsVerifyingVoucher(false);
    }
  };

  const handleRemoveVoucher = async (kind?: WixCheckoutCodeKind) => {
    if (inFlightRef.current) return;
    if (activeDraft?.couponId || activeDraft?.giftCardId) {
      const targetKind: WixCheckoutCodeKind = kind ?? (activeDraft.giftCardId ? 'gift-card' : 'coupon');
      inFlightRef.current = true;
      setIsVerifyingVoucher(true);
      setVoucherError('');
      try {
        const updated = await removeAppliedCodeFromDraft(activeDraft, targetKind);
        if (targetKind === 'coupon') setPreservedCouponCode(null);
        setDraft(updated);
        setVoucherCodeState('');
        setVoucherDiscount(computeDraftTotalDeduction(updated));
        setVoucherSuccess('');
        if (targetKind === 'gift-card') setWixCheckoutCodeKind('gift-card');
        else if (!couponBlockedByOffer) setWixCheckoutCodeKind('coupon');
      } catch {
        setVoucherError(targetKind === 'gift-card' ? copy.wixGiftCardVerifyFailed : copy.wixCouponVerifyFailed);
      } finally {
        inFlightRef.current = false;
        setIsVerifyingVoucher(false);
      }
      return;
    }
    setPreservedCouponCode(null);
    setVoucherDiscount(0);
    setVoucherSuccess('');
    setVoucherError('');
  };

  /** Switches between a Wix coupon and a native Gift Card, clearing the entry and its messages. */
  const selectCodeKind = (kind: WixCheckoutCodeKind) => {
    if (couponBlockedByOffer && kind === 'coupon') {
      setVoucherError(couponBlockedMessage);
      return;
    }
    setPreservedCouponCode(null);
    setWixCheckoutCodeKind(kind);
    setVoucherCodeState('');
    setVoucherError('');
    setVoucherSuccess('');
  };

  const { isCouponApplied, isNativeGiftCardApplied, appliedCodeDisplay, appliedCodeLabel } =
    resolveAppliedCodeSummary(activeDraft, voucherCode, copy);
  const isGiftCertificateReady =
    canUseWixNativeCheckout && !isCouponApplied && !couponBlockedByOffer && !voucherError && isGiftCertificateCode(voucherCode);
  const canAddAnotherCode = canUseWixNativeCheckout
    ? !isNativeGiftCardApplied || (!isCouponApplied && !couponBlockedByOffer)
    : voucherDiscount <= 0;

  return {
    canUseWixNativeCheckout, voucherCode, setVoucherCode, voucherDiscount, voucherError, setVoucherError,
    voucherSuccess, mismatchPackageId, clearMismatch, isGiftCertificateReady,
    applyGiftCertificateForCheckout, preservedCouponCode, reapplyCouponForCheckout, preserveCouponForRetry,
    isVerifyingVoucher, wixCheckoutCodeKind,
    birthdayCouponBlocked: canUseWixNativeCheckout && couponBlockedByOffer,
    selectCodeKind, verifyVoucher: handleVerifyVoucher, removeVoucher: handleRemoveVoucher,
    isCouponApplied,
    appliedCouponCode: activeDraft?.couponCode,
    appliedCouponDiscountIls: activeDraft?.couponDiscountIls ?? 0,
    appliedCouponPercentageOff: activeDraft?.couponPercentageOff,
    isNativeGiftCardApplied,
    appliedGiftCardCode: activeDraft?.giftCardObfuscatedCode,
    appliedGiftCardCreditIls: activeDraft?.giftCardCreditIls ?? 0,
    canAddAnotherCode,
    /** The code shown next to the applied discount; Wix masks a Gift Card's bearer code. */
    appliedCodeDisplay,
    appliedCodeLabel,
  };
}

export type BookingVoucher = ReturnType<typeof useBookingVoucher>;
