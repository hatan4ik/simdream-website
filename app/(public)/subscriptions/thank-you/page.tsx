'use client';

import React, { Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CheckCircle2, Calendar, ArrowRight, Award, Loader2, ShieldCheck } from 'lucide-react';
import { buttonClassName } from '@/components/ui/Button';
import { useLocalizedInternalHref } from '@/components/layout/navbar/use-localized-internal-href';
import { SUBSCRIPTION_THANK_YOU_COPY_HE } from '@/lib/data/subscription-thank-you-he';
import { useLanguage } from '@/lib/i18n/language-context';
import { useOptionalNamespaceCopy } from '@/lib/i18n/use-namespace-copy';

function ThankYouContent() {
  const searchParams = useSearchParams();
  const { language, isRTL } = useLanguage();
  const localHref = useLocalizedInternalHref();
  const subscriptionsCopy = useOptionalNamespaceCopy('subscriptions', language, language !== 'he');
  const copy = subscriptionsCopy?.thankYou ?? SUBSCRIPTION_THANK_YOU_COPY_HE;
  const planOrderId = searchParams.get('planOrderId') || searchParams.get('orderId');

  return (
    <div className="flex-1 w-full min-w-0 py-12 sm:py-20 px-4 sm:px-6 lg:px-8 max-w-3xl mx-auto space-y-8">
      <div className="text-center space-y-4">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-sky-500/10 border border-sky-500/20 text-sky-400">
          <CheckCircle2 className="h-8 w-8 text-sky-400" />
        </div>

        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-sky-500/30 bg-sky-500/10 text-sky-300 text-xs font-semibold">
          <Award className="w-3.5 h-3.5" />
          <span>{copy.badge}</span>
        </div>

        <h1 className="text-3xl sm:text-4xl font-bold text-white tracking-tight">
          {copy.title}
        </h1>

        <p className="text-sm sm:text-base text-slate-300 max-w-xl mx-auto leading-relaxed">
          {copy.subtitle}
        </p>
      </div>

      {planOrderId && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4 text-center">
          <span className="text-xs text-slate-400 block mb-1">{copy.orderRefLabel}</span>
          <span className="font-mono text-sm sm:text-base font-bold text-sky-400" dir="ltr">
            {planOrderId}
          </span>
        </div>
      )}

      {/* Next Steps Box */}
      <div className="rounded-2xl border border-slate-800/80 bg-slate-950 p-6 sm:p-8 space-y-6">
        <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-sky-400" />
          <span>{copy.nextStepsTitle}</span>
        </h2>

        <ul className="space-y-4 text-xs sm:text-sm text-slate-300">
          <li className="flex items-start gap-3">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-sky-500/10 text-sky-400 font-mono text-xs font-bold">
              1
            </span>
            <span className="leading-snug">{copy.step1}</span>
          </li>
          <li className="flex items-start gap-3">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-sky-500/10 text-sky-400 font-mono text-xs font-bold">
              2
            </span>
            <span className="leading-snug">{copy.step2}</span>
          </li>
          <li className="flex items-start gap-3">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-sky-500/10 text-sky-400 font-mono text-xs font-bold">
              3
            </span>
            <span className="leading-snug">{copy.step3}</span>
          </li>
        </ul>

        {/* Action Buttons */}
        <div className="pt-4 flex flex-col sm:flex-row gap-3">
          <Link
            href={localHref('/dashboard')}
            data-ui-control="button"
            data-button-variant="primary"
            className={buttonClassName('primary', 'md', 'flex-1 w-full')}
          >
            <span>{copy.dashboardButton}</span>
            <ArrowRight className={`w-4 h-4 ${isRTL ? 'rotate-180' : ''}`} />
          </Link>
          <Link
            href={localHref('/book')}
            data-ui-control="button"
            data-button-variant="outline"
            className={buttonClassName('outline', 'md', 'flex-1 w-full')}
          >
            <Calendar className="w-4 h-4" />
            <span>{copy.calendarButton}</span>
          </Link>
        </div>
      </div>

      <p className="text-center text-xs text-slate-400">
        {copy.dispatchNotice}{' '}
        <Link href={localHref('/contact')} className="text-sky-400 underline hover:text-sky-300">
          SimDream Dispatch
        </Link>
      </p>
    </div>
  );
}

export default function SubscriptionThankYouPage() {
  return (
    <Suspense
      fallback={
        <div role="status" aria-busy="true" className="flex items-center justify-center py-20">
          <Loader2 className="h-7 w-7 animate-spin text-sky-400" aria-hidden="true" />
        </div>
      }
    >
      <ThankYouContent />
    </Suspense>
  );
}
