import {
  giftCertificatePackageIdForDuration,
  isGiftCertificateCode,
  parseGiftCertificateCodeDuration,
} from '@/lib/catalog/gift-voucher-packages';
import { formatCurrency } from '@/lib/utils';
import { WixBookingCheckoutClientError } from '@/lib/wix/cart-v2-client';
import type { translations } from '@/lib/i18n/translations';
import {
  formatBookingTemplate,
  WixBirthdayClaimContactError,
  WixDraftPrepareError,
  type WixCheckoutCodeKind,
  type WixCheckoutDraftState,
} from './index';

type BookingCopy = (typeof translations)['en']['booking'];

/**
 * Flight Gift Certificates (`SDGC-*`) are package-scoped Wix Coupons V2; auto-route them
 * to `'coupon'` even if the buyer left the Gift Card tab active so redemption never dead-ends.
 */
export function resolveEffectiveCodeKind(code: string, selectedKind: WixCheckoutCodeKind): WixCheckoutCodeKind {
  return isGiftCertificateCode(code) ? 'coupon' : selectedKind;
}

/** Resolves package-mismatch recovery state and localized error text when a coupon is ineligible. */
export function resolveCouponNotEligibleResult(
  code: string,
  activePackageId: string | undefined,
  notEligibleMessage: string,
  minutesShort = 'm'
): { mismatchPackageId: string | null; errorMessage: string } {
  const certDuration = parseGiftCertificateCodeDuration(code);
  const targetPackageId = certDuration ? giftCertificatePackageIdForDuration(certDuration) : null;
  const trimmedUnit = minutesShort.trim();
  const durationSuffix = !trimmedUnit || trimmedUnit === 'm'
    ? `${certDuration}m`
    : `${certDuration} ${trimmedUnit}`;
  return {
    mismatchPackageId: targetPackageId && targetPackageId !== activePackageId ? targetPackageId : null,
    errorMessage: certDuration ? `${notEligibleMessage} (${durationSuffix})` : notEligibleMessage,
  };
}

/** Sum of currently applied coupon discount and native Gift Card credit on a Wix checkout draft. */
export function computeDraftTotalDeduction(
  draft: Pick<WixCheckoutDraftState, 'couponDiscountIls' | 'giftCardCreditIls'> | null | undefined,
  fallbackCouponIls = 0,
  fallbackGiftCardIls = 0
): number {
  return (draft?.couponDiscountIls ?? fallbackCouponIls) + (draft?.giftCardCreditIls ?? fallbackGiftCardIls);
}

/** Formats the success message after a Wix coupon is applied to the booking draft. */
export function formatCouponAppliedMessage(
  copy: Pick<BookingCopy, 'wixCouponApplied'>,
  discountIls: number,
  totalIls: number,
  percentageOff?: number
): string {
  return formatBookingTemplate(copy.wixCouponApplied, {
    amount: percentageOff ? `${percentageOff}% (${formatCurrency(discountIls)})` : formatCurrency(discountIls),
    total: formatCurrency(totalIls),
  });
}

/** Formats the success message after a native Gift Card is applied to the booking draft. */
export function formatGiftCardAppliedMessage(
  copy: Pick<BookingCopy, 'wixGiftCardApplied'>,
  appliedCreditIls: number,
  totalIls: number
): string {
  return formatBookingTemplate(copy.wixGiftCardApplied, {
    amount: formatCurrency(appliedCreditIls),
    total: formatCurrency(totalIls),
  });
}

/**
 * Maps voucher verification exceptions to localized messages. A birthday claim contact failure or
 * departure/manifest refusal (`WixDraftPrepareError`) is surfaced honestly rather than disguised as
 * an invalid voucher code.
 */
export function resolveVoucherVerifyError(
  err: unknown,
  effectiveKind: WixCheckoutCodeKind,
  copy: Pick<
    BookingCopy,
    'wixGiftCardNeedsPilotDetails' | 'wixGiftCardVerifyFailed' | 'wixCouponNeedsPilotDetails' | 'wixCouponVerifyFailed'
  >
): string {
  if (err instanceof WixDraftPrepareError && err.message) return err.message;
  if (err instanceof WixBookingCheckoutClientError && err.status === 428 && err.message) return err.message;
  const needsPilotDetails = err instanceof WixBirthdayClaimContactError;
  if (effectiveKind === 'gift-card') {
    return needsPilotDetails ? copy.wixGiftCardNeedsPilotDetails : copy.wixGiftCardVerifyFailed;
  }
  return needsPilotDetails ? copy.wixCouponNeedsPilotDetails : copy.wixCouponVerifyFailed;
}

/** Derives applied-code flags and display strings shown in the checkout summary. */
export function resolveAppliedCodeSummary(
  activeDraft: WixCheckoutDraftState | null,
  voucherCode: string,
  copy: Pick<BookingCopy, 'voucherDiscount' | 'wixGiftCardCredit'>
) {
  const isCouponApplied = Boolean(activeDraft?.couponId);
  const isNativeGiftCardApplied = Boolean(activeDraft?.giftCardId);
  return {
    isCouponApplied,
    isNativeGiftCardApplied,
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
