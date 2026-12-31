'use client';

import { CreditCard, ShieldCheck } from 'lucide-react';
import { BidiText } from '@/components/ui/BidiText';
import { Button } from '@/components/ui/Button';
import { CHECKOUT_OPS_REMINDER } from '@/lib/trust/micro-trust-copy';
import { formatCurrency } from '@/lib/utils';
import { useLanguage } from '@/lib/i18n/language-context';

interface CheckoutSubmitProps {
  isSubmitting: boolean;
  /** Disables submit while a duration-grid refresh is in flight so checkout never posts a stale slot. */
  disabled?: boolean;
  /** The payable total shown on the button. */
  totalIls: number;
  /** Payment completes on the Wix-hosted checkout instead of Stripe. */
  canUseWixNativeCheckout: boolean;
  /** Present while redeeming a Wix subscription: its call to action replaces the payment label. */
  subscriptionCheckout?: { cta: string };
}

/** The submit button of the booking form (it submits the surrounding `<form>`) and the secure-payment notice. */
export function CheckoutSubmit({
  isSubmitting,
  disabled = false,
  totalIls,
  canUseWixNativeCheckout,
  subscriptionCheckout,
}: CheckoutSubmitProps) {
  const { t, language } = useLanguage();
  const opsReminder = CHECKOUT_OPS_REMINDER[language] ?? CHECKOUT_OPS_REMINDER.he;
  return (
    <>
      <Button
        type="submit"
        variant="primary"
        size="lg"
        data-testid="booking-checkout-submit"
        isLoading={isSubmitting}
        disabled={disabled || isSubmitting}
        className="w-full"
      >
        <CreditCard className="w-5 h-5 shrink-0" aria-hidden="true" />
        <span className="tabular-nums">
          {isSubmitting ? (
            t.booking.processing
          ) : subscriptionCheckout?.cta ? (
            subscriptionCheckout.cta
          ) : (
            <span className="inline-flex flex-wrap items-center justify-center gap-x-1.5">
              <span>{t.booking.proceedToPayment}</span>
              <span className="whitespace-nowrap">· <bdi dir="ltr">{formatCurrency(totalIls)}</bdi></span>
            </span>
          )}
        </span>
      </Button>

      <div className="flex items-center justify-center gap-2 text-xs text-slate-400">
        <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
        <span className="text-center">
          {canUseWixNativeCheckout ? t.booking.wixCheckoutNotice : t.booking.secureNotice}
        </span>
      </div>

      <p
        data-testid="checkout-ops-reminder"
        className="text-center text-xs text-slate-400 leading-relaxed"
      >
        <BidiText text={opsReminder} />
      </p>
    </>
  );
}
