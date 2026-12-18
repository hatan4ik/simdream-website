'use client';

import { Check, Gift, Tag } from 'lucide-react';
import type { SimulatorPackage } from '@/types';
import { Button } from '@/components/ui/Button';
import type { Language } from '@/lib/i18n/languages';
import { formatCurrency } from '@/lib/utils';
import { useLanguage } from '@/lib/i18n/language-context';
import type { BookingVoucher } from './hooks';

interface VoucherRedeemProps {
  /** Unique prefix for element ids (the page's `useId()`). */
  formId: string;
  voucher: BookingVoucher;
  /** Codes go to the Wix cart: the coupon / gift-card selector is offered. */
  canUseWixNativeCheckout: boolean;
  /** Compact Express Shop styling and explicit input/error ids. */
  compact?: boolean;
  inputId?: string;
  /** Optional 1-click recovery when a Gift Certificate belongs to a different flight duration. */
  onSwitchPackage?: (pkg: SimulatorPackage) => void;
}

const GIFT_CERT_UI_COPY: Readonly<Record<Language, { readyNote: string; switchPrefix: string }>> = {
  he: { readyNote: 'שובר הטיסה טעון ויוחל אוטומטית בתשלום (₪0 לטיסה).', switchPrefix: 'עברו לחבילה התואמת:' },
  en: { readyNote: 'Gift certificate loaded — applies automatically at checkout (₪0 flight).', switchPrefix: 'Switch to' },
  ru: { readyNote: 'Сертификат загружен и применится автоматически при оплате (₪0 за полёт).', switchPrefix: 'Перейти на' },
  fr: { readyNote: 'Certificat cadeau chargé — appliqué automatiquement au paiement (vol à ₪0).', switchPrefix: 'Passer à' },
  ar: { readyNote: 'شهادة الهدية جاهزة وستُطبَّق تلقائياً عند الدفع (رحلة بـ ₪0).', switchPrefix: 'التبديل إلى' },
  es: { readyNote: 'Certificado cargado: se aplicará automáticamente al finalizar (vuelo ₪0).', switchPrefix: 'Cambiar a' },
  de: { readyNote: 'Geschenkzertifikat geladen — wird beim Checkout automatisch angewendet (Flug ₪0).', switchPrefix: 'Wechseln zu' },
};

const CODE_KIND_BASE =
  'inline-flex items-center justify-center gap-1 min-h-11 rounded-lg border px-3 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400';
const CODE_KIND_COMPACT =
  'inline-flex items-center justify-center gap-1 min-h-10 rounded-lg border px-2.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400';
const CODE_KIND_ACTIVE = 'border-sky-400 bg-sky-500 text-slate-950 hover:bg-sky-400';
const CODE_KIND_IDLE = 'border-transparent text-slate-300 hover:bg-slate-800 hover:text-white';

/**
 * The voucher, coupon and gift-card redeem box shared by the 3-step wizard and the Express Shop.
 * All state lives in `useBookingVoucher`.
 */
export function VoucherRedeem({
  formId,
  voucher,
  canUseWixNativeCheckout,
  compact = false,
  inputId,
  onSwitchPackage,
}: VoucherRedeemProps) {
  const { t, language, localizedPackages } = useLanguage();
  const {
    voucherCode,
    setVoucherCode,
    voucherDiscount,
    voucherError,
    voucherSuccess,
    mismatchPackageId,
    clearMismatch,
    isGiftCertificateReady,
    isVerifyingVoucher,
    wixCheckoutCodeKind,
    birthdayCouponBlocked,
    selectCodeKind,
    verifyVoucher,
    removeVoucher,
    isCouponApplied,
    appliedCouponCode,
    appliedCouponDiscountIls,
    appliedCouponPercentageOff,
    isNativeGiftCardApplied,
    appliedGiftCardCode,
    appliedGiftCardCreditIls,
    canAddAnotherCode,
  } = voucher;
  const giftCertCopy = GIFT_CERT_UI_COPY[language];
  const mismatchPackage = mismatchPackageId
    ? localizedPackages.find((pkg) => pkg.id === mismatchPackageId)
    : undefined;
  const isGiftCardEntry = canUseWixNativeCheckout && wixCheckoutCodeKind === 'gift-card';
  const couponTabDisabled = birthdayCouponBlocked || isCouponApplied;
  const resolvedInputId = inputId ?? `${formId}-voucher-code`;
  const errorId = `${formId}-voucher-error`;
  const kindBase = compact ? CODE_KIND_COMPACT : CODE_KIND_BASE;

  return (
    <div className={compact ? 'pt-2 space-y-2' : 'p-4 rounded-xl border border-sky-500/30 bg-slate-950/60 space-y-3'}>
      <div className="flex items-center justify-between gap-3">
        <label
          htmlFor={resolvedInputId}
          className={
            compact
              ? 'text-xs font-medium text-slate-300 flex items-center gap-1 min-w-0'
              : 'text-xs font-semibold text-slate-300 flex items-center gap-1.5 min-w-0'
          }
        >
          <Tag className={compact ? 'w-3.5 h-3.5 text-sky-400 shrink-0' : 'w-4 h-4 text-sky-400 shrink-0'} aria-hidden="true" />
          <span>{t.booking.voucherPromoTitle}</span>
        </label>
        {voucherDiscount > 0 && (
          <button
            type="button"
            disabled={isVerifyingVoucher}
            onClick={() => removeVoucher()}
            className="text-xs font-mono text-red-400 hover:text-red-300 underline font-bold shrink-0 disabled:opacity-50"
          >
            {t.booking.removeVoucher}
          </button>
        )}
      </div>

      {canUseWixNativeCheckout && (
        <>
          {isCouponApplied && (
            <div
              data-applied-code-kind="coupon"
              className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-1.5 text-xs font-mono font-semibold text-emerald-400">
                  <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    <bdi dir="ltr">{appliedCouponCode}</bdi>
                    {appliedCouponPercentageOff ? (
                      <>
                        {' '}(<bdi dir="ltr">-{appliedCouponPercentageOff}%</bdi>)
                      </>
                    ) : null}
                  </span>
                </p>
                <p className="text-xs font-mono tabular-nums text-emerald-300">
                  <bdi dir="ltr">-{formatCurrency(appliedCouponDiscountIls)}</bdi> ({t.booking.discountApplied})
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={isVerifyingVoucher}
                onClick={() => removeVoucher('coupon')}
                className="text-xs text-slate-400 hover:text-red-300 h-auto py-1 px-2"
              >
                {t.booking.resetVoucher}
              </Button>
            </div>
          )}
          {isNativeGiftCardApplied && (
            <div
              data-applied-code-kind="gift-card"
              className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 text-xs font-mono font-semibold text-emerald-400">
                  <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <bdi dir="ltr">{appliedGiftCardCode}</bdi>
                </p>
                <p className="text-xs font-mono tabular-nums text-emerald-300">
                  <bdi dir="ltr">-{formatCurrency(appliedGiftCardCreditIls)}</bdi> ({t.booking.wixGiftCardCredit})
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={isVerifyingVoucher}
                onClick={() => removeVoucher('gift-card')}
                className="text-xs text-slate-400 hover:text-red-300 h-auto py-1 px-2"
              >
                {t.booking.resetVoucher}
              </Button>
            </div>
          )}
        </>
      )}

      {canAddAnotherCode && (
        <div className="space-y-2">
          {canUseWixNativeCheckout && (
            <fieldset
              data-booking-code-type-selector
              className="grid grid-cols-2 rounded-xl border border-slate-700 bg-slate-950 p-1"
              aria-label={t.booking.wixCodeTypeLabel}
            >
              <button
                type="button"
                aria-pressed={wixCheckoutCodeKind === 'coupon'}
                aria-disabled={couponTabDisabled || undefined}
                disabled={isCouponApplied}
                onClick={() => selectCodeKind('coupon')}
                className={`${kindBase} ${couponTabDisabled ? 'cursor-not-allowed opacity-50' : wixCheckoutCodeKind === 'coupon' ? CODE_KIND_ACTIVE : CODE_KIND_IDLE}`}
              >
                {isCouponApplied && <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
                <span>{t.booking.wixCouponCodeType}</span>
              </button>
              <button
                type="button"
                aria-pressed={wixCheckoutCodeKind === 'gift-card'}
                aria-disabled={isNativeGiftCardApplied || undefined}
                disabled={isNativeGiftCardApplied}
                onClick={() => selectCodeKind('gift-card')}
                className={`${kindBase} ${isNativeGiftCardApplied ? 'cursor-not-allowed opacity-50' : wixCheckoutCodeKind === 'gift-card' ? CODE_KIND_ACTIVE : CODE_KIND_IDLE}`}
              >
                {isNativeGiftCardApplied && <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
                <span>{t.booking.wixGiftCardCodeType}</span>
              </button>
            </fieldset>
          )}
          <div className={compact ? 'flex gap-1.5' : 'flex gap-2'}>
            <input
              id={resolvedInputId}
              name="voucherCode"
              data-testid="booking-promo-input"
              type="text"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              aria-label={isGiftCardEntry ? t.booking.wixGiftCardCodeType : t.booking.voucherPromoTitle}
              aria-invalid={voucherError ? true : undefined}
              aria-describedby={voucherError ? errorId : undefined}
              placeholder={isGiftCardEntry ? t.booking.wixGiftCardPlaceholder : t.booking.voucherPlaceholder}
              value={voucherCode}
              onChange={(e) => setVoucherCode(e.target.value)}
              dir="ltr"
              className={
                compact
                  ? 'max-lg:scroll-mb-24 flex-1 min-w-0 rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-base sm:text-sm text-white text-left rtl:text-right uppercase font-mono focus:outline-none focus:border-sky-500'
                  : 'flex-1 min-w-0 rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-base sm:text-sm text-white text-left rtl:text-right uppercase font-mono focus:outline-none focus:border-sky-500'
              }
            />
            <Button
              type="button"
              variant="secondary"
              size="sm"
              data-testid="booking-promo-apply"
              isLoading={isVerifyingVoucher}
              onClick={() => verifyVoucher()}
            >
              {isVerifyingVoucher ? (compact ? '...' : t.booking.verifyingVoucher) : t.booking.applyCode}
            </Button>
          </div>
        </div>
      )}

      {isGiftCertificateReady && (
        <p
          data-gift-cert-ready
          className="flex items-center gap-1.5 text-xs text-sky-400 font-medium"
        >
          <Gift className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{giftCertCopy.readyNote}</span>
        </p>
      )}
      {voucherSuccess && (
        <p role="status" aria-live="polite" className="text-xs text-emerald-400 font-mono">
          {voucherSuccess}
        </p>
      )}
      {voucherError && (
        <div className="space-y-2">
          <p
            id={errorId}
            role="alert"
            className="text-xs text-red-400 font-mono"
          >
            {voucherError}
          </p>
          {mismatchPackage && onSwitchPackage && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              data-testid="gift-cert-switch-package"
              onClick={() => {
                clearMismatch();
                onSwitchPackage(mismatchPackage);
              }}
            >
              <span>
                {giftCertCopy.switchPrefix} {mismatchPackage.title} (<bdi dir="ltr">{formatCurrency(0)}</bdi>)
              </span>
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
