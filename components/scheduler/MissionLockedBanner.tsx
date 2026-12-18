'use client';

import type React from 'react';
import { ChevronDown } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';

export interface MissionLockedSummary {
  title: string;
  minutes: number;
  priceIls: number;
}

interface MissionLockedBannerProps {
  summary: MissionLockedSummary;
  label: string;
  minutesText: string;
  changeLabel: string;
  onExpand: () => void;
  as?: 'div' | 'section';
  sectionRef?: React.RefObject<HTMLElement | null>;
  className?: string;
}

/** Focused single-row summary banner shown when a World Trio mission is locked in from `/experiences`. */
export function MissionLockedBanner({
  summary,
  label,
  minutesText,
  changeLabel,
  onExpand,
  as = 'div',
  sectionRef,
  className = 'rounded-2xl border border-slate-800 bg-slate-900/80 p-4 sm:p-5 shadow-lg flex flex-wrap items-center justify-between gap-3',
}: MissionLockedBannerProps) {
  const content = (
    <>
      <div className="min-w-0 space-y-1">
        <p className="text-xs font-medium text-sky-400">{label}</p>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm sm:text-base font-semibold text-white">{summary.title}</span>
          <bdi
            dir="ltr"
            className="text-xs font-mono font-bold text-emerald-400 tabular-nums px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/30"
          >
            {minutesText} · {formatCurrency(summary.priceIls)}
          </bdi>
        </div>
      </div>
      <button
        type="button"
        onClick={onExpand}
        className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950/70 px-3 text-xs font-semibold text-slate-300 hover:border-sky-400/60 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 transition-colors touch-manipulation cursor-pointer"
      >
        <span>{changeLabel}</span>
        <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
      </button>
    </>
  );

  if (as === 'section') {
    return (
      <section ref={sectionRef} data-mission-locked-selector className={className}>
        {content}
      </section>
    );
  }
  return (
    <div data-mission-locked-selector className={className}>
      {content}
    </div>
  );
}

/** Package highlight pill (`Most Popular`, `Best Value`, etc.) shared between Wizard and Express Shop selectors. */
export function PackageFlagPill({
  flag,
  isBestValue,
  className = 'text-xs font-medium px-1.5 py-0.5',
}: {
  flag: string;
  isBestValue: boolean;
  className?: string;
}) {
  return (
    <span
      className={`inline-block rounded border ${className} ${
        isBestValue
          ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
          : 'bg-sky-500/15 text-sky-300 border-sky-500/30'
      }`}
    >
      {flag}
    </span>
  );
}
