'use client';

import React from 'react';
import { ArrowRight, Award, Cake, CheckCircle2, Compass, Crown, Shield } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { useLanguage } from '@/lib/i18n/language-context';
import { useNamespaceCopyForLanguage } from '@/lib/i18n/use-namespace-copy';
import type { CrewClubCopy } from '@/lib/loyalty/crew-club-copy';
import {
  CREW_RANKS,
  ENGAGEMENT_BIRTHDAY_POINTS_BY_RANK,
  FLIGHT_VOUCHER_BY_RANK,
  PLAN_VOUCHER_BY_RANK,
  type CrewRankId,
} from '@/lib/loyalty/loyalty-rules';
import { POINTS_GUIDE_COPY_HE, type PointsGuideCopy } from '@/lib/loyalty/points-guide-he';
import { BidiText } from '@/components/ui/BidiText';
import { formatCrewNumber } from './format-crew-date';

const RANK_ICONS: Record<CrewRankId, React.ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>> = {
  cadet: Compass,
  first_officer: Shield,
  captain: Award,
  fleet_captain: Crown,
};

function formatMultiplier(multiplier: number): string {
  return `${Number.isInteger(multiplier) ? multiplier.toFixed(1) : multiplier}×`;
}

/**
 * Unified 2×2 Crew Ranks & Unlocked Rewards grid (`#ranks`).
 * Consolidates the former overflowing 5-column rewards table directly into each mobile-safe
 * rank card so every pilot sees earn rate, qualification, Flight & Flight Track vouchers,
 * birthday bonus, and perks in one authoritative home.
 */
export function CrewClubRanksSection({ copy, guideCopy }: { copy: CrewClubCopy; guideCopy?: PointsGuideCopy }) {
  const { language, isRTL } = useLanguage();
  const arrowIcon = <ArrowRight className={`inline h-3 w-3 align-middle ${isRTL ? 'rotate-180' : ''}`} aria-hidden="true" />;
  const guide = useNamespaceCopyForLanguage(
    'points-guide',
    language,
    guideCopy ? undefined : 'he',
    guideCopy ?? POINTS_GUIDE_COPY_HE
  );

  return (
    <section id="ranks" aria-labelledby="crew-ranks-title" className="scroll-mt-28 space-y-6" data-crew-club-ranks>
      <div className="space-y-2 max-w-3xl">
        <p className="text-xs font-medium text-sky-400">
          <BidiText text={copy.ranksEyebrow} />
        </p>
        <h2 id="crew-ranks-title" className="text-2xl sm:text-3xl font-bold text-white">
          <BidiText text={copy.ranksTitle} />
        </h2>
        <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
          <BidiText text={copy.ranksLead} />
        </p>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        {copy.ranks.map((rankCopy) => {
          const spec = CREW_RANKS.find((item) => item.id === rankCopy.id) ?? CREW_RANKS[0];
          const Icon = RANK_ICONS[rankCopy.id];
          const isTopTier = rankCopy.id === 'fleet_captain';
          const flightVoucher = FLIGHT_VOUCHER_BY_RANK[rankCopy.id];
          const planVoucher = PLAN_VOUCHER_BY_RANK[rankCopy.id];
          const birthdayPts = ENGAGEMENT_BIRTHDAY_POINTS_BY_RANK[rankCopy.id];

          return (
            <article
              key={rankCopy.id}
              data-crew-rank={rankCopy.id}
              className={`rounded-2xl border p-6 flex flex-col justify-between gap-5 sd-card-lift ${
                isTopTier
                  ? 'border-sky-500/25 bg-slate-900/80'
                  : 'border-slate-800 bg-slate-900/60'
              }`}
            >
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${
                        isTopTier
                          ? 'border-orange-500/30 bg-orange-500/10 text-orange-500'
                          : 'border-sky-500/20 bg-sky-500/10 text-sky-400'
                      }`}
                    >
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div>
                      <h3 className="text-lg font-bold text-white leading-snug">
                        <BidiText text={rankCopy.name} />
                      </h3>
                      <p className="text-xs text-slate-400">{copy.ranksQualificationLabel}</p>
                    </div>
                  </div>
                  <span className="inline-flex shrink-0 items-center rounded-full border border-sky-500/30 bg-sky-500/10 px-3 py-1 text-sm font-bold text-sky-300 tabular-nums">
                    <bdi dir="ltr">{formatMultiplier(spec.multiplier)}</bdi>
                  </span>
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-950/60 px-4 py-3 space-y-1">
                  <p className="text-sm font-semibold text-white">
                    <BidiText text={rankCopy.qualification} />
                  </p>
                  <p className="text-xs text-slate-400">
                    {copy.ranksMultiplierLabel}: <BidiText text={rankCopy.multiplierNote} />
                  </p>
                </div>

                {/* Unlocked tier rewards mini-grid (registry-driven, zero horizontal overflow) */}
                <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5 space-y-2.5">
                  <dl className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                    <div className="space-y-0.5">
                      <dt className="text-slate-400">{guide.colFlightVoucher}</dt>
                      <dd className="font-mono font-semibold text-sky-400 tabular-nums whitespace-nowrap">
                        <bdi dir="ltr">{formatCrewNumber(flightVoucher.pointsCost, language)}</bdi> {guide.ptsUnit}{' '}
                        {arrowIcon} <bdi dir="ltr">₪{flightVoucher.amountIls}</bdi>
                      </dd>
                    </div>
                    <div className="space-y-0.5">
                      <dt className="flex flex-wrap items-center gap-1.5 text-slate-400">
                        <span>{guide.colPlanVoucher}</span>
                        {isTopTier && (
                          <Badge variant="orange" className="normal-case">
                            <BidiText text={guide.bestValueBadge} />
                          </Badge>
                        )}
                      </dt>
                      <dd className="font-mono font-bold text-orange-400 tabular-nums whitespace-nowrap">
                        <bdi dir="ltr">{formatCrewNumber(planVoucher.pointsCost, language)}</bdi> {guide.ptsUnit}{' '}
                        {arrowIcon} <bdi dir="ltr">₪{planVoucher.amountIls}</bdi>
                      </dd>
                    </div>
                    <div className="space-y-0.5">
                      <dt className="inline-flex items-center gap-1 text-slate-400">
                        <Cake className="h-3.5 w-3.5 text-sky-400 shrink-0" aria-hidden="true" />
                        <span>{guide.colBirthday}</span>
                      </dt>
                      <dd className="font-mono font-semibold text-emerald-400 tabular-nums whitespace-nowrap">
                        <bdi dir="ltr">+{formatCrewNumber(birthdayPts, language)}</bdi> {guide.ptsUnit}
                      </dd>
                    </div>
                  </dl>
                  {spec.minSpendIls24m > 0 && (
                    <p
                      data-crew-rank-voucher-unlock={rankCopy.id}
                      className="border-t border-slate-800 pt-2 text-xs text-slate-400"
                    >
                      <BidiText
                        text={guide.calculator.voucherUnlockNote.replace(
                          '{pts}',
                          formatCrewNumber(spec.minSpendIls24m, language)
                        )}
                      />
                    </p>
                  )}
                </div>

                <ul className="space-y-2.5">
                  {rankCopy.perks.map((perk) => (
                    <li key={perk} className="flex items-start gap-2.5 text-sm text-slate-300 leading-relaxed">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" aria-hidden="true" />
                      <span>
                        <BidiText text={perk} />
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </article>
          );
        })}
      </div>

      <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
        <BidiText text={guide.tableLead} />
      </p>
    </section>
  );
}
