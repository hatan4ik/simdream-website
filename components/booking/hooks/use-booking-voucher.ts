'use client';

import { useEffect, useState } from 'react';
import { extractErrorMessage, formatCurrency } from '@/lib/utils';
import type { translations } from '@/lib/i18n/translations';
import {
  applyCouponToDraft,
  applyGiftCardToDraft,
  formatBookingTemplate,
  removeAppliedCodeFromDraft,
  WixBirthdayClaimContactError,
  WixDraftPrepareError,
  type WixCheckoutCodeKind,
} from '@/lib/booking/client';
import type { WixCheckoutDraftHandle } from './use-wix-checkout-draft';

type BookingCopy = (typeof translations)['en']['booking'];

const CACHED_VOUCHER_STORAGE_KEY = 'simdream_cached_voucher';

interface UseBookingVoucherArgs {
  initialVoucherCode: string;
  isWixSubscriptionRedemption: boolean;
  /** Codes are applied to the Wix cart (coupon or native Gift Card) instead of the local voucher API. */
  canUseWixNativeCheckout: boolean;
  /** Wix pricing-provider birthday reduction and a coupon are deliberately non-stackable. */
  birthdayDiscountApplied: boolean;
  /** What a local voucher balance must cover: the subtotal less the birthday discount. Independent of the voucher itself. */
  subtotalIls: number;
  pilotName: string;
  pilotEmail: string;
  pilotPhone: string;
  draft: WixCheckoutDraftHandle;
  copy: BookingCopy;
}

/**
 * The voucher, coupon and gift-card redeem area: code entry, the 1-click saved-code reapply, and
 * verification. Locally funded vouchers are verified through `POST /api/vouchers`; in the Wix
 * checkout, coupons and native Gift Cards are validated inside the visitor-owned Wix cart (the
 * shared draft), never by React. The discount is a presentation figure; the server recomputes it.
 */
export function useBookingVoucher(args: UseBookingVoucherArgs) {
  const {
    initialVoucherCode,
    isWixSubscriptionRedemption,
    canUseWixNativeCheckout,
    birthdayDiscountApplied,
    subtotalIls,
    pilotName,
    pilotEmail,
    pilotPhone,
    draft: { activeDraft, draft, setDraft, ensureDraft },
    copy,
  } = args;

  // Voucher Code & Session Cache
  const [voucherCode, setVoucherCode] = useState<string>(initialVoucherCode);
  const [cachedVoucherCode, setCachedVoucherCode] = useState<string>('');
  const [voucherDiscount, setVoucherDiscount] = useState<number>(0);
  /** Balance of the verified local voucher, to re-check it when the amount it must cover changes. */
  const [voucherBalanceIls, setVoucherBalanceIls] = useState<number>(0);
  const [voucherError, setVoucherError] = useState<string>('');
  const [voucherSuccess, setVoucherSuccess] = useState<string>('');
  const [isVerifyingVoucher, setIsVerifyingVoucher] = useState<boolean>(false);
  const [wixCheckoutCodeKind, setWixCheckoutCodeKind] = useState<WixCheckoutCodeKind>('coupon');

  useEffect(() => {
    if (!isWixSubscriptionRedemption) return;
    setVoucherCode('');
    setVoucherDiscount(0);
    setVoucherError('');
    setVoucherSuccess('');
    setDraft(null);
    setWixCheckoutCodeKind('coupon');
  }, [isWixSubscriptionRedemption]);

  // Never leave the selector on a coupon once a Wix birthday price applies.
  // A changed birthday invalidates the draft as well, so any former coupon is
  // not carried into the newly-priced cart.
  useEffect(() => {
    if (!canUseWixNativeCheckout || !birthdayDiscountApplied || wixCheckoutCodeKind !== 'coupon') return;
    const hadCouponInputOrApplied = Boolean(voucherCode.trim()) || Boolean(activeDraft?.couponId);
    setWixCheckoutCodeKind('gift-card');
    setVoucherCode('');
    setVoucherSuccess('');
    if (hadCouponInputOrApplied) {
      setVoucherError(copy.wixBirthdayCouponNotCombinable);
    }
  }, [
    canUseWixNativeCheckout,
    birthdayDiscountApplied,
    wixCheckoutCodeKind,
    voucherCode,
    activeDraft?.couponId,
    copy.wixBirthdayCouponNotCombinable,
  ]);

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(CACHED_VOUCHER_STORAGE_KEY);
      if (saved) {
        setCachedVoucherCode(saved);
        if (!voucherCode) setVoucherCode(saved);
      }
    } catch {}
  }, []);

  // The amount a local voucher must cover changes with the add-ons and the birthday discount: keep the
  // applied amount equal to it, or drop the voucher when its balance no longer reaches.
  useEffect(() => {
    if (canUseWixNativeCheckout || voucherDiscount <= 0 || voucherDiscount === subtotalIls) return;
    if (voucherBalanceIls >= subtotalIls) {
      setVoucherDiscount(subtotalIls);
      return;
    }
    setVoucherDiscount(0);
    setVoucherSuccess('');
    setVoucherError(copy.voucherInsufficientBalance);
  }, [subtotalIls]);

  // A changed flight, departure or pilot detail invalidates the Wix cart, and any code applied to it.
  useEffect(() => {
    if (!draft || activeDraft) return;
    setDraft(null);
    setVoucherDiscount(0);
    setVoucherError('');
    setVoucherSuccess('');
  }, [activeDraft, draft]);

  const applyCouponToCurrentCheckout = async (code: string): Promise<void> => {
    const current = await ensureDraft();
    const application = await applyCouponToDraft(current, code);
    if (application.kind === 'not-eligible') {
      setDraft(application.draft);
      setVoucherDiscount(application.draft.giftCardCreditIls ?? 0);
      setVoucherError(copy.wixCouponNotEligible);
      return;
    }

    setDraft(application.draft);
    const totalDeduction =
      (application.draft.couponDiscountIls ?? application.discountIls) +
      (application.draft.giftCardCreditIls ?? 0);
    setVoucherDiscount(totalDeduction);
    // Clear the input and switch to Gift Card when the Gift Card slot is still open so the second option never disappears.
    setVoucherCode('');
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
    // Switch to Coupon Code when no coupon is applied yet and Birthday 15% is not active so both can be used.
    if (!application.draft.couponId && !birthdayDiscountApplied) {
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
    const enteredCode = (codeOverride ?? voucherCode).trim();
    if (!enteredCode) return;
    const code = canUseWixNativeCheckout ? enteredCode : enteredCode.toUpperCase();

    setIsVerifyingVoucher(true);
    setVoucherError('');
    setVoucherSuccess('');

    try {
      if (canUseWixNativeCheckout) {
        if (birthdayDiscountApplied && wixCheckoutCodeKind === 'coupon') {
          setVoucherError(copy.wixBirthdayCouponNotCombinable);
          return;
        }
        if (!pilotName.trim() || !pilotEmail.trim() || !pilotPhone.trim()) {
          setVoucherError(
            wixCheckoutCodeKind === 'gift-card'
              ? copy.wixGiftCardNeedsPilotDetails
              : copy.wixCouponNeedsPilotDetails
          );
          return;
        }
        if (wixCheckoutCodeKind === 'gift-card') {
          await applyGiftCardToCurrentCheckout(code);
        } else {
          await applyCouponToCurrentCheckout(code);
        }
        return;
      }

      const res = await fetch('/api/vouchers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'verify', code }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(data.error || copy.voucherInvalid);
      }

      if (data.currentBalanceIls < subtotalIls) {
        throw new Error(copy.voucherInsufficientBalance);
      }
      const applicableDiscount = subtotalIls;
      setVoucherBalanceIls(data.currentBalanceIls);
      setVoucherCode(code);
      setVoucherDiscount(applicableDiscount);
      setVoucherSuccess(
        formatBookingTemplate(copy.voucherApplied, { amount: formatCurrency(applicableDiscount) })
      );
      setCachedVoucherCode(code);
      try {
        sessionStorage.setItem(CACHED_VOUCHER_STORAGE_KEY, code);
      } catch {}
    } catch (err: unknown) {
      // A birthday price needs a usable pilot email before the Wix cart exists, and a slot/draft
      // refusal (409/503 from /api/wix/bookings/checkout) is a departure error—never disguise it as "code failed".
      const needsPilotDetails = err instanceof WixBirthdayClaimContactError;
      const draftPrepareFailure = err instanceof WixDraftPrepareError;
      setVoucherError(
        draftPrepareFailure
          ? err.message
          : canUseWixNativeCheckout
            ? wixCheckoutCodeKind === 'gift-card'
              ? needsPilotDetails
                ? copy.wixGiftCardNeedsPilotDetails
                : copy.wixGiftCardVerifyFailed
              : needsPilotDetails
                ? copy.wixCouponNeedsPilotDetails
                : copy.wixCouponVerifyFailed
            : extractErrorMessage(err, copy.voucherVerifyFailed)
      );
      // Preserve any already-applied coupon or gift-card credit on the active Wix draft when a second code fails.
      setVoucherDiscount((activeDraft?.couponDiscountIls ?? 0) + (activeDraft?.giftCardCreditIls ?? 0));
    } finally {
      setIsVerifyingVoucher(false);
    }
  };

  const handleRemoveVoucher = async (kind?: WixCheckoutCodeKind) => {
    if (activeDraft?.couponId || activeDraft?.giftCardId) {
      const targetKind: WixCheckoutCodeKind = kind ?? (activeDraft.giftCardId ? 'gift-card' : 'coupon');
      setIsVerifyingVoucher(true);
      setVoucherError('');
      try {
        const updated = await removeAppliedCodeFromDraft(activeDraft, targetKind);
        setDraft(updated);
        setVoucherCode('');
        setVoucherDiscount((updated.couponDiscountIls ?? 0) + (updated.giftCardCreditIls ?? 0));
        setVoucherSuccess('');
        if (targetKind === 'gift-card') setWixCheckoutCodeKind('gift-card');
        else if (!birthdayDiscountApplied) setWixCheckoutCodeKind('coupon');
        return;
      } catch {
        setVoucherError(targetKind === 'gift-card' ? copy.wixGiftCardVerifyFailed : copy.wixCouponVerifyFailed);
        return;
      } finally {
        setIsVerifyingVoucher(false);
      }
    }
    setVoucherDiscount(0);
    setVoucherSuccess('');
    setVoucherError('');
  };

  /** Switches between a Wix coupon and a native Gift Card, clearing the entry and its messages. */
  const selectCodeKind = (kind: WixCheckoutCodeKind) => {
    if (birthdayDiscountApplied && kind === 'coupon') {
      setVoucherError(copy.wixBirthdayCouponNotCombinable);
      return;
    }
    setWixCheckoutCodeKind(kind);
    setVoucherCode('');
    setVoucherError('');
    setVoucherSuccess('');
  };

  const isCouponApplied = Boolean(activeDraft?.couponId);
  const isNativeGiftCardApplied = Boolean(activeDraft?.giftCardId);
  const canAddAnotherCode = canUseWixNativeCheckout
    ? !isNativeGiftCardApplied || (!isCouponApplied && !birthdayDiscountApplied)
    : voucherDiscount <= 0;

  return {
    canUseWixNativeCheckout,
    voucherCode,
    setVoucherCode,
    cachedVoucherCode,
    voucherDiscount,
    voucherError,
    setVoucherError,
    voucherSuccess,
    isVerifyingVoucher,
    wixCheckoutCodeKind,
    birthdayCouponBlocked: canUseWixNativeCheckout && birthdayDiscountApplied,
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
