'use client';

import { AlertCircle } from 'lucide-react';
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
