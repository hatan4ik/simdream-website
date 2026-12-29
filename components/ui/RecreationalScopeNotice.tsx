'use client';

import Link from 'next/link';
import { ArrowRight, Info } from 'lucide-react';
import { BidiText } from '@/components/ui/BidiText';

interface RecreationalScopeNoticeProps {
  text: string;
  linkLabel: string;
  href: string;
  isRTL: boolean;
}

/**
 * Compact one-line pre-booking scope reminder displayed beside recreational single-session
 * packages on `/experiences` and `/book` so visitors see the Experience vs. PRO boundary
 * before checkout (mirroring Rules Chapter 8 Clause 8.9).
 */
export function RecreationalScopeNotice({
  text,
  linkLabel,
  href,
  isRTL,
}: RecreationalScopeNoticeProps) {
  return (
    <div
      data-recreational-scope-notice
      className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs sm:text-sm"
    >
      <div className="flex items-start gap-2 text-slate-200 min-w-0">
        <Info className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" aria-hidden="true" />
        <p className="leading-relaxed">
          <BidiText text={text} />
        </p>
      </div>
      <Link
        href={href}
        data-recreational-pro-link
        className="inline-flex items-center gap-1 font-semibold text-amber-300 hover:opacity-85 transition-opacity underline underline-offset-4 shrink-0 sm:whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 rounded"
      >
        <span>{linkLabel}</span>
        <ArrowRight className={`w-3.5 h-3.5 shrink-0 ${isRTL ? 'rotate-180' : ''}`} aria-hidden="true" />
      </Link>
    </div>
  );
}
