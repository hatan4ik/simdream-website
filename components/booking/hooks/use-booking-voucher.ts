'use client';

import { useEffect, useRef, useState } from 'react';
import {
  giftCertificatePackageIdForDuration,
  isGiftCertificateCode,
  parseGiftCertificateCodeDuration,
} from '@/lib/catalog/gift-voucher-packages';
import { formatCurrency } from '@/lib/utils';
import { useNamespaceCopy } from '@/lib/i18n/use-namespace-copy';
import { CREW_CLUB_MEMBER_COPY_HE } from '@/lib/loyalty/member-copy/he';
import type { translations } from '@/lib/i18n/translations';
import {
  applyCouponToDraft,
  applyGiftCardToDraft,
  formatBookingTemplate,
  removeAppliedCodeFromDraft,
  WixBirthdayClaimContactError,
  WixDraftPrepareError,
  type WixCheckoutCodeKind,
  type WixCheckoutDraftState,
} from '@/lib/booking/client';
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
    initialVoucherCode,
    activePackageId,
    isWixSubscriptionRedemption,
    canUseWixNativeCheckout,
    birthdayDiscountApplied,
    loyaltyDiscountApplied = false,
    pilotName,
    pilotEmail,
    pilotPhone,
    draft: { activeDraft, draft, setDraft, ensureDraft },
    copy,
  } = args;

  const loyaltyBlockedMessage = useNamespaceCopy(
    'crew-club-member',
    'he',
    CREW_CLUB_MEMBER_COPY_HE
  ).booking.blockedByOtherOffer;
  const couponBlockedByOffer = birthdayDiscountApplied || loyaltyDiscountApplied;
  const couponBlockedMessage = birthdayDiscountApplied
    ? copy.wixBirthdayCouponNotCombinable
    : loyaltyBlockedMessage;

  const [voucherCode, setVoucherCodeState] = useState<string>(initialVoucherCode);
  const [voucherDiscount, setVoucherDiscount] = useState<number>(0);
  const [voucherError, setVoucherError] = useState<string>('');
  const [voucherSuccess, setVoucherSuccess] = useState<string>('');
  const [mismatchPackageId, setMismatchPackageId] = useState<string | null>(null);
  const [isVerifyingVoucher, setIsVerifyingVoucher] = useState<boolean>(false);
  const [wixCheckoutCodeKind, setWixCheckoutCodeKind] = useState<WixCheckoutCodeKind>('coupon');
  const inFlightRef = useRef<boolean>(false);

  const setVoucherCode = (next: string) => {
    setVoucherCodeState(next);
    setMismatchPackageId(null);
  };
  const clearMismatch = () => {
    setMismatchPackageId(null);
    setVoucherError('');
  };

  useEffect(() => {
    if (!isWixSubscriptionRedemption) return;
    setVoucherCode('');
    setVoucherDiscount(0);
    setVoucherError('');
    setVoucherSuccess('');
    setDraft(null);
    setWixCheckoutCodeKind('coupon');
  }, [isWixSubscriptionRedemption]);

  // Never leave a coupon applied or selected once a birthday or Crew Club pricing offer applies.
  // A changed offer invalidates the draft as well, so any former coupon is
  // not carried into the newly-priced cart.
  useEffect(() => {
    if (!canUseWixNativeCheckout || !couponBlockedByOffer) return;
    if (wixCheckoutCodeKind !== 'coupon' && !activeDraft?.couponId) return;
    const hadCouponInputOrApplied = Boolean(voucherCode.trim()) || Boolean(activeDraft?.couponId);
    setWixCheckoutCodeKind('gift-card');
    setVoucherCode('');
    setVoucherSuccess('');
    if (hadCouponInputOrApplied) {
      setVoucherError(couponBlockedMessage);
    }
  }, [
    canUseWixNativeCheckout,
    couponBlockedByOffer,
    wixCheckoutCodeKind,
    voucherCode,
    activeDraft?.couponId,
    couponBlockedMessage,
  ]);

  // A changed flight, departure or pilot detail invalidates the Wix cart, and any code applied to it.
  useEffect(() => {
    if (!draft || activeDraft) return;
    setDraft(null);
    setVoucherDiscount(0);
    setVoucherError('');
    setVoucherSuccess('');
    setMismatchPackageId(null);
  }, [activeDraft, draft]);

  const applyCouponOnDraft = async (current: WixCheckoutDraftState, code: string): Promise<WixCheckoutDraftState | null> => {
    const application = await applyCouponToDraft(current, code);
    if (application.kind === 'not-eligible') {
      setDraft(application.draft);
      setVoucherDiscount(application.draft.giftCardCreditIls ?? 0);
      const certDuration = parseGiftCertificateCodeDuration(code);
      const targetPackageId = certDuration ? giftCertificatePackageIdForDuration(certDuration) : null;
      setMismatchPackageId(targetPackageId && targetPackageId !== activePackageId ? targetPackageId : null);
      setVoucherError(
        certDuration
          ? `${copy.wixCouponNotEligible} (${certDuration}m)`
          : copy.wixCouponNotEligible
      );
      return null;
    }

    setMismatchPackageId(null);
    setDraft(application.draft);
    const totalDeduction =
      (application.draft.couponDiscountIls ?? application.discountIls) +
      (application.draft.giftCardCreditIls ?? 0);
    setVoucherDiscount(totalDeduction);
    // Clear the input and switch to Gift Card when the Gift Card slot is still open so the second option never disappears.
    setVoucherCodeState('');
    if (!application.draft.giftCardId) {
      setWixCheckoutCodeKind('gift-card');
    }
    setVoucherSuccess(
      formatBookingTemplate(copy.wixCouponApplied, {
        amount: application.percentageOff
          ? `${application.percentageOff}% (${formatCurrency(application.discountIls)})`
          : formatCurrency(application.discountIls),
        total: formatCurrency(application.totalIls),
      })
    );
    return application.draft;
  };

  const applyCouponToCurrentCheckout = async (code: string): Promise<void> => {
    const current = await ensureDraft();
    await applyCouponOnDraft(current, code);
  };

  /** Auto-applies a prefilled `SDGC-*` Gift Certificate code right on checkout submit so QR recipients never need a second click. */
  const applyGiftCertificateForCheckout = async (
    current: WixCheckoutDraftState,
    rawCode: string
  ): Promise<WixCheckoutDraftState | null> => {
    if (couponBlockedByOffer) {
      setVoucherError(couponBlockedMessage);
      return null;
    }
    const code = rawCode.trim();
    if (!isGiftCertificateCode(code)) return null;
    setVoucherError('');
    setVoucherSuccess('');
    return applyCouponOnDraft(current, code);
  };

  const applyGiftCardToCurrentCheckout = async (code: string): Promise<void> => {
    const current = await ensureDraft();
    const application = await applyGiftCardToDraft(current, code);
    setDraft(application.draft);
    // A native Gift Card is a bearer credential. It must not remain in state,
    // browser storage, a URL, or any rendered booking summary after Wix applies it.
    setVoucherCode('');
    const totalDeduction =
      (application.draft.couponDiscountIls ?? 0) +
      (application.draft.giftCardCreditIls ?? application.appliedCreditIls);
    setVoucherDiscount(totalDeduction);
    // Switch to Coupon Code when no coupon is applied yet and no non-stackable offer is active so both can be used.
    if (!application.draft.couponId && !couponBlockedByOffer) {
      setWixCheckoutCodeKind('coupon');
    }
    setVoucherSuccess(
      formatBookingTemplate(copy.wixGiftCardApplied, {
        amount: formatCurrency(application.appliedCreditIls),
        total: formatCurrency(application.totalIls),
      })
    );
  };

  // Voucher verification handler with 1-click reapply and session storage persistence.
  // Wix coupons are validated inside the visitor-owned cart, rather than by React.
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
      if (canUseWixNativeCheckout) {
        // Flight Gift Certificates (`SDGC-*`) are package-scoped Wix Coupons V2; auto-route
        // even if the buyer left the Gift Card tab active so redemption never dead-ends.
        effectiveKind = isGiftCertificateCode(code) ? 'coupon' : wixCheckoutCodeKind;
        if (effectiveKind !== wixCheckoutCodeKind) {
          setWixCheckoutCodeKind(effectiveKind);
        }
        if (couponBlockedByOffer && effectiveKind === 'coupon') {
          setVoucherError(couponBlockedMessage);
          return;
        }
        if (!pilotName.trim() || !pilotEmail.trim() || !pilotPhone.trim()) {
          setVoucherError(
            effectiveKind === 'gift-card'
              ? copy.wixGiftCardNeedsPilotDetails
              : copy.wixCouponNeedsPilotDetails
          );
          return;
        }
        if (effectiveKind === 'gift-card') {
          await applyGiftCardToCurrentCheckout(code);
        } else {
          await applyCouponToCurrentCheckout(code);
        }
        return;
      }

      setVoucherError(copy.wixBookingAuthorityRequired);
    } catch (err: unknown) {
      // A birthday price needs a usable pilot email before the Wix cart exists, and a slot/draft
      // refusal (409/503 from /api/wix/bookings/checkout or 400/409 pilot/slot validation from Wix
      // booking/cart creation) is a departure or manifest error—never disguise it as "code failed".
      const needsPilotDetails = err instanceof WixBirthdayClaimContactError;
      const draftPrepareFailure = err instanceof WixDraftPrepareError;
      setVoucherError(
        draftPrepareFailure && err.message
          ? err.message
          : effectiveKind === 'gift-card'
            ? needsPilotDetails
              ? copy.wixGiftCardNeedsPilotDetails
              : copy.wixGiftCardVerifyFailed
            : needsPilotDetails
              ? copy.wixCouponNeedsPilotDetails
              : copy.wixCouponVerifyFailed
      );
      // Preserve any already-applied coupon or gift-card credit on the active Wix draft when a second code fails.
      setVoucherDiscount((activeDraft?.couponDiscountIls ?? 0) + (activeDraft?.giftCardCreditIls ?? 0));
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
        setDraft(updated);
        setVoucherCode('');
        setVoucherDiscount((updated.couponDiscountIls ?? 0) + (updated.giftCardCreditIls ?? 0));
        setVoucherSuccess('');
        if (targetKind === 'gift-card') setWixCheckoutCodeKind('gift-card');
        else if (!couponBlockedByOffer) setWixCheckoutCodeKind('coupon');
        return;
      } catch {
        setVoucherError(targetKind === 'gift-card' ? copy.wixGiftCardVerifyFailed : copy.wixCouponVerifyFailed);
        return;
      } finally {
        inFlightRef.current = false;
        setIsVerifyingVoucher(false);
      }
    }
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
    setWixCheckoutCodeKind(kind);
    setVoucherCode('');
    setVoucherError('');
    setVoucherSuccess('');
  };

  const isCouponApplied = Boolean(activeDraft?.couponId);
  const isNativeGiftCardApplied = Boolean(activeDraft?.giftCardId);
  const isGiftCertificateReady =
    canUseWixNativeCheckout &&
    !isCouponApplied &&
    !couponBlockedByOffer &&
    !voucherError &&
    isGiftCertificateCode(voucherCode);
  const canAddAnotherCode = canUseWixNativeCheckout
    ? !isNativeGiftCardApplied || (!isCouponApplied && !couponBlockedByOffer)
    : voucherDiscount <= 0;

  return {
    canUseWixNativeCheckout,
    voucherCode,
    setVoucherCode,
    voucherDiscount,
    voucherError,
    setVoucherError,
    voucherSuccess,
    mismatchPackageId,
    clearMismatch,
    isGiftCertificateReady,
    applyGiftCertificateForCheckout,
    isVerifyingVoucher,
    wixCheckoutCodeKind,
    birthdayCouponBlocked: canUseWixNativeCheckout && couponBlockedByOffer,
    selectCodeKind,
    verifyVoucher: handleVerifyVoucher,
    removeVoucher: handleRemoveVoucher,
    isCouponApplied,
    appliedCouponCode: activeDraft?.couponCode,
    appliedCouponDiscountIls: activeDraft?.couponDiscountIls ?? 0,
    appliedCouponPercentageOff: activeDraft?.couponPercentageOff,
    isNativeGiftCardApplied,
    appliedGiftCardCode: activeDraft?.giftCardObfuscatedCode,
    appliedGiftCardCreditIls: activeDraft?.giftCardCreditIls ?? 0,
    canAddAnotherCode,
    /** The code shown next to the applied discount; Wix masks a Gift Card's bearer code. */
    appliedCodeDisplay:
      isCouponApplied && isNativeGiftCardApplied
        ? `${activeDraft?.couponCode} + ${activeDraft?.giftCardObfuscatedCode}`
        : isNativeGiftCardApplied
          ? activeDraft?.giftCardObfuscatedCode
          : activeDraft?.couponCode || voucherCode,
    appliedCodeLabel:
      isCouponApplied && isNativeGiftCardApplied
        ? `${copy.voucherDiscount} + ${copy.wixGiftCardCredit}`
        : isNativeGiftCardApplied
          ? copy.wixGiftCardCredit
          : copy.voucherDiscount,
  };
}

export type BookingVoucher = ReturnType<typeof useBookingVoucher>;
