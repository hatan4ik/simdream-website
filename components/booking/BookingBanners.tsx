'use client';

import { AlertCircle } from 'lucide-react';
import type { WixSubscriptionBookingCopy } from '@/lib/booking/client';
import { useLanguage } from '@/lib/i18n/language-context';

/** A booking failure announced to assistive technology. The storefront announces its own in the buy box. */
export function BookingErrorAlert({ message }: { message: string }) {
  return (
    <div
      role="alert"
      aria-live="assertive"
      className="max-w-4xl mx-auto p-4 rounded-xl bg-red-950/40 border border-red-500/30 text-red-300 text-sm flex items-center gap-3"
    >
      <AlertCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
}

/**
 * Reserves a viewport of height while the page hydrates or the storefront loads, so the content
 * replacing it does not shove the footer up the screen (cumulative layout shift).
 */
export function BookingLoadingFallback() {
  const { t } = useLanguage();
  return <div className="min-h-dvh py-24 text-center text-slate-400 font-mono text-sm">{t.booking.initializing}</div>;
}

/** Shown while redeeming an active Wix subscription: the flight is covered, add-ons and vouchers are not. */
export function WixSubscriptionBanner({
  copy,
}: {
  copy: Pick<WixSubscriptionBookingCopy, 'eyebrow' | 'title' | 'description'>;
}) {
  return (
    <section
      data-wix-subscription-redemption="true"
      className="max-w-4xl mx-auto rounded-2xl border border-sky-500/35 bg-sky-500/10 p-4 sm:p-5"
    >
      <p className="text-xs font-semibold text-sky-300">{copy.eyebrow}</p>
      <h2 className="mt-1 text-lg font-semibold text-white">{copy.title}</h2>
      <p className="mt-2 text-sm leading-relaxed text-slate-200">{copy.description}</p>
    </section>
  );
}
