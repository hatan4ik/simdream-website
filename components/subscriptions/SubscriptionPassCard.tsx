'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight, Award, CheckCircle2, Loader2 } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { formatSavePercentPitch } from '@/lib/catalog/discount-pitch';
import type { Language } from '@/lib/i18n/languages';
import type { SubscriptionPageCopy } from '@/lib/data/subscription-page-copy';
import type {
  SubscriptionPassCopy,
  SubscriptionPassMeta,
  SubscriptionSectionCopy,
} from '@/lib/data/subscription-passes-meta';
import { formatCurrency } from '@/lib/utils';

interface ResolvedSubscriptionPass extends SubscriptionPassMeta {
  copy: SubscriptionPassCopy;
  financials: {
    standardValueIls: number;
    savingsIls: number;
    savingsPercent: number;
  };
  trainingAddons: Array<{ id: string; name: string } | undefined>;
}

interface SubscriptionPassCardProps {
  pass: ResolvedSubscriptionPass;
  sourcePass: SubscriptionPassMeta;
  pageCopy: Pick<SubscriptionPageCopy, 'minutesLabel' | 'totalMinutesLabel'> &
    Partial<Pick<SubscriptionPageCopy, 'recommendedBadge' | 'perSessionLabel'>>;
  sectionCopy: SubscriptionSectionCopy;
  language: Language;
  isRTL: boolean;
  isPending: boolean;
  onBuy: (pass: Pick<SubscriptionPassMeta, 'id' | 'audience'>) => void;
  consultHref: string;
  showTrainingModulesDescription?: boolean;
}

export function SubscriptionPassCard({
  pass,
  sourcePass,
  pageCopy,
  sectionCopy,
  language,
  isRTL,
  isPending,
  onBuy,
  consultHref,
  showTrainingModulesDescription = false,
}: SubscriptionPassCardProps) {
  const isRecommended = Boolean(pageCopy.recommendedBadge) && pass.id === 'advanced-captain-5x90';
  const perSessionPrice = Math.round(pass.priceIls / pass.sessions);

  return (
    <Card
      id={pass.id}
      borderAccent={isRecommended ? 'sky' : 'none'}
      className={`scroll-mt-28 flex flex-col gap-6 relative sd-card-lift ${
        isRecommended
          ? 'border-sky-500/25 bg-slate-900/80'
          : 'border-slate-800 bg-slate-900/80'
      }`}
      data-subscription-pass={pass.id}
    >
      {/* Header & Badges */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Badge variant={pass.sessions === 10 ? 'sky' : 'slate'}>
              <bdi dir="ltr" className="tabular-nums">{pass.sessions} × {pass.sessionMinutes}</bdi> {pageCopy.minutesLabel}
            </Badge>
            {pass.financials.savingsPercent > 0 && (
              <Badge variant="emerald" className="tabular-nums font-semibold" data-track-discount-pitch>
                {formatSavePercentPitch(language, pass.financials.savingsPercent)}
              </Badge>
            )}
            {isRecommended && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-400 bg-amber-500/10 border border-amber-500/30 px-2 py-0.5 rounded-full">
                <Award className="w-3 h-3" />
                {pageCopy.recommendedBadge}
              </span>
            )}
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-400">
            <span dir="ltr">{pass.sessions * pass.sessionMinutes}</span>{' '}
            {pageCopy.totalMinutesLabel}
          </span>
        </div>

        <h3 className="text-xl sm:text-2xl font-bold text-white">{pass.copy.title}</h3>
        <p className="text-sm leading-relaxed text-slate-300">{pass.copy.summary}</p>
      </div>

      {/* Pricing Box with Breakdown */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 space-y-3">
        <div className="flex items-baseline justify-between gap-3 flex-wrap">
          <bdi dir="ltr" className="text-3xl sm:text-4xl font-bold tabular-nums text-white tracking-tight">
            {formatCurrency(pass.priceIls)}
          </bdi>
          {pageCopy.perSessionLabel ? (
            <span className="text-xs font-medium tabular-nums text-sky-400 bg-sky-500/10 border border-sky-500/20 px-2.5 py-1 rounded-full">
              <bdi dir="ltr">{formatCurrency(perSessionPrice)}</bdi> / {pageCopy.perSessionLabel}
            </span>
          ) : (
            <span className="text-xs text-slate-400">{sectionCopy.flexibilityLabel}</span>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80 text-xs text-slate-400">
          <span className="tabular-nums">
            {sectionCopy.standardValueLabel}: <bdi dir="ltr">{formatCurrency(pass.financials.standardValueIls)}</bdi>
          </span>
          <span className="text-emerald-400 font-semibold tabular-nums">
            {sectionCopy.savingsLabel}: <bdi dir="ltr">{formatCurrency(pass.financials.savingsIls)} ({pass.financials.savingsPercent}%)</bdi>
          </span>
        </div>

        <div className="text-xs text-slate-400 flex items-center gap-4">
          <span>{pass.sessions} {sectionCopy.sessionLabel}</span>
          <span>•</span>
          <span>{sectionCopy.flexibilityLabel}</span>
        </div>
      </div>

      {/* Curriculum Milestones */}
      <div className="space-y-3">
        <p className="text-sm font-semibold text-white">
          {sectionCopy.curriculumLabel}
        </p>
        <ul className="space-y-2.5 text-sm text-slate-200">
          {pass.copy.curriculum.map((item, i) => (
            <li key={i} className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
              <span className="leading-snug">{item}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* Training Themes */}
      <div className="space-y-3 rounded-xl border border-sky-500/20 bg-sky-500/5 p-4">
        <p className="text-sm sm:text-xs font-semibold text-white">
          {sectionCopy.trainingModulesLabel}
        </p>
        {showTrainingModulesDescription && (
          <p className="text-sm sm:text-xs leading-relaxed text-slate-300">
            {sectionCopy.trainingModulesDescription}
          </p>
        )}
        <ul className="space-y-2 text-xs text-slate-300">
          {pass.trainingAddons.map((addon) =>
            addon ? (
              <li key={addon.id} className="flex items-start gap-2">
                <Award className="w-3.5 h-3.5 text-sky-400 shrink-0 mt-0.5" />
                <span>{addon.name}</span>
              </li>
            ) : null
          )}
        </ul>
      </div>

      {/* Action CTA */}
      <div className="mt-auto pt-4 space-y-3">
        <p className="text-sm sm:text-xs leading-relaxed text-slate-400">
          {sectionCopy.educationalDisclosure}
        </p>
        <Button
          variant={isRecommended || pass.sessions === 10 ? 'primary' : 'outline'}
          className="w-full"
          onClick={() => onBuy(sourcePass)}
          disabled={isPending}
          data-action="buy-subscription"
        >
          {isPending ? (
            <span className="inline-flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>{sectionCopy.redirectingToPayment}</span>
            </span>
          ) : (
            <>
              <span>{sectionCopy.requestEnrollment}</span>
              <ArrowRight className={`w-4 h-4 ${isRTL ? 'rotate-180' : ''}`} />
            </>
          )}
        </Button>
        <Link
          href={consultHref}
          className="text-xs text-slate-400 hover:text-sky-400 text-center block pt-1 underline"
        >
          <span>{sectionCopy.consultDispatch}</span>
        </Link>
      </div>
    </Card>
  );
}
