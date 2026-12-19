import React from 'react';
import { AlertCircle, CheckCircle2 } from 'lucide-react';

interface VoucherReturnBannerProps {
  returnBanner: 'processing' | 'cancelled' | null;
  purchaseSuccessTitle: string;
  purchaseSuccessDesc: string;
  purchaseCancelledTitle: string;
  purchaseCancelledDesc: string;
}

/** Post-checkout return status banner displayed on `/gifts`. */
export function VoucherReturnBanner({
  returnBanner,
  purchaseSuccessTitle,
  purchaseSuccessDesc,
  purchaseCancelledTitle,
  purchaseCancelledDesc,
}: VoucherReturnBannerProps) {
  if (returnBanner === 'processing') {
    return (
      <div
        role="status"
        aria-live="polite"
        className="mb-8 rounded-2xl bg-emerald-500/10 border border-emerald-500/40 p-5 flex items-start gap-4 text-emerald-200"
      >
        <CheckCircle2 className="w-6 h-6 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
        <div>
          <h2 className="text-base font-bold text-white">{purchaseSuccessTitle}</h2>
          <p className="text-sm text-emerald-200/90 mt-1">{purchaseSuccessDesc}</p>
        </div>
      </div>
    );
  }

  if (returnBanner === 'cancelled') {
    return (
      <div
        role="status"
        aria-live="polite"
        className="mb-8 rounded-2xl bg-amber-500/10 border border-amber-500/40 p-5 flex items-start gap-4 text-amber-200"
      >
        <AlertCircle className="w-6 h-6 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
        <div>
          <h2 className="text-base font-bold text-white">{purchaseCancelledTitle}</h2>
          <p className="text-sm text-amber-200/90 mt-1">{purchaseCancelledDesc}</p>
        </div>
      </div>
    );
  }

  return null;
}
