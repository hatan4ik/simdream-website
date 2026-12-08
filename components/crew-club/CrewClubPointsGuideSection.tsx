'use client';

import React from 'react';
import Link from 'next/link';
import {
  Award, Cake, Compass, Crown, ExternalLink, Gift, Layers, Plane, Share2, Shield, Sparkles, Ticket, UserPlus, Zap,
} from 'lucide-react';
import { useLocalizedInternalHref } from '@/components/layout/navbar/use-localized-internal-href';
import { SOCIAL_CHANNELS } from '@/components/layout/social-channels';
import { Badge } from '@/components/ui/Badge';
import { buttonClassName } from '@/components/ui/Button';
import { useLanguage } from '@/lib/i18n/language-context';
import {
  CREW_RANKS,
  ENGAGEMENT_BIRTHDAY_POINTS_BY_RANK,
  FLIGHT_VOUCHER_BY_RANK,
  PLAN_VOUCHER_BY_RANK,
  type CrewRankId,
} from '@/lib/loyalty/loyalty-rules';
import {
  getPointsGuideCopy,
  type PointsGuideHighlightId,
  type PointsGuideTriggerId,
} from '@/lib/loyalty/points-guide-copy';
import { BidiText } from './BidiText';

type IconComponent = React.ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>;

const TRIGGER_ICONS: Record<PointsGuideTriggerId, IconComponent> = {
  signup: UserPlus,
  socials: Share2,
  single_flight: Plane,
  return_90d: Zap,
  flight_track: Layers,
  birthday_wingman: Gift,
};

const HIGHLIGHT_ICONS: Record<PointsGuideHighlightId, IconComponent> = {
  checkout: Zap,
  perks: Sparkles,
  giftcard: Ticket,
};

const RANK_ICONS: Record<CrewRankId, IconComponent> = {
  cadet: Compass,
  first_officer: Shield,
  captain: Award,
  fleet_captain: Crown,
};

const RANK_REWARD_ROWS = CREW_RANKS.map((rank) => ({
  rankId: rank.id,
  qualifyingPoints24m: rank.minSpendIls24m,
  flightVoucherPoints: FLIGHT_VOUCHER_BY_RANK[rank.id].pointsCost,
  flightVoucherIls: FLIGHT_VOUCHER_BY_RANK[rank.id].amountIls,
  planVoucherPoints: PLAN_VOUCHER_BY_RANK[rank.id].pointsCost,
  planVoucherIls: PLAN_VOUCHER_BY_RANK[rank.id].amountIls,
  birthdayBonusPoints: ENGAGEMENT_BIRTHDAY_POINTS_BY_RANK[rank.id],
}));

export function CrewClubPointsGuideSection() {
  const { language } = useLanguage();
  const localHref = useLocalizedInternalHref();
  const copy = getPointsGuideCopy(language);

  return (
    <section id="points-guide" aria-labelledby="crew-points-guide-title" className="scroll-mt-28 space-y-12" data-crew-points-guide>
      {/* BLOCK 1: 6 TRIGGER CARDS */}
      <div className="space-y-6">
        <div className="space-y-2 max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-widest text-sky-400"><BidiText text={copy.eyebrow} /></p>
          <h2 id="crew-points-guide-title" className="text-2xl sm:text-3xl font-bold text-white">
            <BidiText text={copy.triggersTitle} />
          </h2>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed"><BidiText text={copy.triggersLead} /></p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" data-crew-triggers-grid>
          {copy.triggers.map((trigger) => {
            const Icon = TRIGGER_ICONS[trigger.id];
            const isHighlight = trigger.id === 'return_90d' || trigger.id === 'flight_track';
            return (
              <article
                key={trigger.id}
                data-crew-trigger={trigger.id}
                className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 sd-card-lift ${
                  isHighlight ? 'border-orange-500/30 bg-slate-900/80' : 'border-slate-800 bg-slate-900/60'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${
                        isHighlight
                          ? 'border-orange-500/30 bg-orange-500/10 text-orange-400'
                          : 'border-sky-500/20 bg-sky-500/10 text-sky-400'
                      }`}
                    >
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <Badge variant={isHighlight ? 'orange' : 'sky'} className="tabular-nums normal-case">
                      <bdi dir="ltr">{trigger.reward}</bdi>
                    </Badge>
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="text-base sm:text-lg font-bold text-white leading-snug"><BidiText text={trigger.title} /></h3>
                    <p className="text-xs sm:text-sm text-slate-300 leading-relaxed"><BidiText text={trigger.detail} /></p>
                  </div>
                </div>

                {trigger.id === 'socials' && (
                  <ul className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-800" aria-label={copy.socialLinksLabel}>
                    {SOCIAL_CHANNELS.map(({ name, href, icon: SocialIcon, iconClassName, hoverClassName }) => (
                      <li key={name}>
                        <a
                          href={href}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`${name} — SimDream`}
                          className={`inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950/60 px-2.5 py-1.5 text-xs font-semibold text-slate-300 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${hoverClassName}`}
                        >
                          <SocialIcon className={`h-3.5 w-3.5 shrink-0 ${iconClassName}`} aria-hidden="true" />
                          <span>{name}</span>
                          <ExternalLink className="h-3 w-3 shrink-0 text-slate-400" aria-hidden="true" />
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </article>
            );
          })}
        </div>
      </div>

      {/* BLOCK 2: SIDE-BY-SIDE COMPARISON TABLE + QUICK HIGHLIGHTS + CTA */}
      <div className="space-y-6">
        <div className="space-y-2 max-w-3xl">
          <h3 className="text-xl sm:text-2xl font-bold text-white"><BidiText text={copy.tableTitle} /></h3>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed"><BidiText text={copy.tableLead} /></p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 overflow-hidden" data-crew-rewards-table>
          <div
            className="overflow-x-auto focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
            tabIndex={0}
            role="region"
            aria-label={copy.tableAriaLabel}
          >
            <table className="w-full text-start text-sm">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-950/60 text-xs uppercase tracking-wider text-slate-400">
                  <th scope="col" className="px-4 sm:px-5 py-3.5 text-start font-semibold whitespace-nowrap">{copy.colRank}</th>
                  <th scope="col" className="px-4 sm:px-5 py-3.5 text-start font-semibold whitespace-nowrap">{copy.colQualifying}</th>
                  <th scope="col" className="px-4 sm:px-5 py-3.5 text-start font-semibold whitespace-nowrap">
                    <span className="block">{copy.colFlightVoucher}</span>
                    <span className="block text-xs font-normal normal-case text-slate-400">{copy.colFlightVoucherSub}</span>
                  </th>
                  <th scope="col" className="px-4 sm:px-5 py-3.5 text-start font-semibold whitespace-nowrap bg-slate-900/80">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-white">{copy.colPlanVoucher}</span>
                      <Badge variant="orange" className="normal-case"><BidiText text={copy.bestValueBadge} /></Badge>
                    </div>
                  </th>
                  <th scope="col" className="px-4 sm:px-5 py-3.5 text-start font-semibold whitespace-nowrap">
                    <span className="inline-flex items-center gap-1.5">
                      <Cake className="h-3.5 w-3.5 text-sky-400 shrink-0" aria-hidden="true" />
                      <span>{copy.colBirthday}</span>
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 text-sm">
                {RANK_REWARD_ROWS.map((row) => {
                  const RankIcon = RANK_ICONS[row.rankId];
                  const isTop = row.rankId === 'fleet_captain';
                  return (
                    <tr key={row.rankId} data-crew-reward-row={row.rankId}>
                      <th scope="row" className="px-4 sm:px-5 py-3.5 text-start font-bold text-white whitespace-nowrap">
                        <span className="inline-flex items-center gap-2">
                          <RankIcon className={`h-4 w-4 shrink-0 ${isTop ? 'text-orange-400' : 'text-sky-400'}`} aria-hidden="true" />
                          <span><BidiText text={copy.rankNames[row.rankId]} /></span>
                        </span>
                      </th>
                      <td className="px-4 sm:px-5 py-3.5 font-mono text-slate-300 tabular-nums whitespace-nowrap">
                        <bdi dir="ltr">{row.qualifyingPoints24m.toLocaleString('en-US')} {copy.ptsUnit}</bdi>
                      </td>
                      <td className="px-4 sm:px-5 py-3.5 font-mono font-semibold text-sky-400 tabular-nums whitespace-nowrap">
                        <bdi dir="ltr">{row.flightVoucherPoints.toLocaleString('en-US')} {copy.ptsUnit} → ₪{row.flightVoucherIls}</bdi>
                      </td>
                      <td className="px-4 sm:px-5 py-3.5 font-mono font-bold text-orange-400 tabular-nums whitespace-nowrap bg-slate-900/80">
                        <bdi dir="ltr">{row.planVoucherPoints.toLocaleString('en-US')} {copy.ptsUnit} → ₪{row.planVoucherIls}</bdi>
                      </td>
                      <td className="px-4 sm:px-5 py-3.5 font-mono font-semibold text-emerald-400 tabular-nums whitespace-nowrap">
                        <bdi dir="ltr">+{row.birthdayBonusPoints.toLocaleString('en-US')} {copy.ptsUnit}</bdi>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* 3-CHIP QUICK REDEMPTION HIGHLIGHTS STRIP */}
        <div className="space-y-3">
          <p className="text-xs font-semibold uppercase tracking-widest text-slate-400">{copy.highlightsTitle}</p>
          <div className="grid gap-4 md:grid-cols-3">
            {copy.highlights.map((chip) => {
              const Icon = HIGHLIGHT_ICONS[chip.id];
              const isBest = chip.id === 'perks';
              return (
                <article key={chip.id} data-crew-highlight={chip.id} className="rounded-2xl border border-slate-800 bg-slate-950/60 p-4 space-y-2 sd-card-lift">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-sm font-bold text-white">
                      <Icon className={`h-4 w-4 shrink-0 ${isBest ? 'text-orange-400' : 'text-sky-400'}`} aria-hidden="true" />
                      <span><BidiText text={chip.title} /></span>
                    </span>
                    <Badge variant={isBest ? 'orange' : 'sky'} className="tabular-nums normal-case">
                      <bdi dir="ltr">{chip.badge}</bdi>
                    </Badge>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed"><BidiText text={chip.detail} /></p>
                </article>
              );
            })}
          </div>
        </div>

        {/* GUIDE CTAs */}
        <div className="flex flex-row flex-wrap items-center gap-3 pt-1">
          <Link href={localHref('/book')} data-ui-control="button" data-button-variant="primary" className={buttonClassName('primary', 'md')}>
            {copy.ctaBook}
          </Link>
          <Link href={localHref('/dashboard')} data-ui-control="button" data-button-variant="outline" className={buttonClassName('outline', 'md')}>
            {copy.ctaDashboard}
          </Link>
        </div>
      </div>
    </section>
  );
}
