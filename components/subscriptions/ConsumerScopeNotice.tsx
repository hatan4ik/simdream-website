'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight, ShieldAlert } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import type { Language } from '@/lib/i18n/languages';
import { TRACK_CHECKOUT_UI_COPY } from './track-checkout-copy';

interface ConsumerScopeNoticeProps {
  language: Language;
  isRTL: boolean;
  localHref: (path: string) => string;
}

/**
 * Pre-purchase scope notice displayed on consumer Flight Track pages (`/subscriptions` and
 * `/experiences?category=subscriptions`) so recreational vs. PRO boundaries are explicitly
 * presented before purchase (Rules Chapter 10/11).
 */
export function ConsumerScopeNotice({ language, isRTL, localHref }: ConsumerScopeNoticeProps) {
  const copy = TRACK_CHECKOUT_UI_COPY[language] ?? TRACK_CHECKOUT_UI_COPY.en;

  return (
    <div
      data-consumer-scope-notice
      className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
    >
      <div className="space-y-1.5 min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="amber">
            <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{copy.scopeBadge}</span>
          </Badge>
          <p className="text-sm font-bold text-white">{copy.scopeTitle}</p>
        </div>
        <p className="text-xs sm:text-sm leading-relaxed text-slate-300">{copy.scopeBody}</p>
      </div>

      <Link
        href={localHref('/pro#pro-tracks')}
        data-consumer-pro-redirect
        className="inline-flex items-center gap-1.5 min-h-11 sm:min-h-0 py-1.5 sm:py-0 text-xs sm:text-sm font-semibold text-amber-300 hover:opacity-85 transition-opacity underline underline-offset-4 shrink-0 lg:whitespace-nowrap"
      >
        <span>{copy.scopeProCta}</span>
        <ArrowRight className={`w-4 h-4 shrink-0 ${isRTL ? 'rotate-180' : ''}`} aria-hidden="true" />
      </Link>
    </div>
  );
}
