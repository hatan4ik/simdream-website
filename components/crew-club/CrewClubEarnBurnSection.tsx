'use client';

import React from 'react';
import { Award, Gift, Ticket, Zap } from 'lucide-react';
import { useLanguage } from '@/lib/i18n/language-context';
import type { CrewClubCopy, RedeemPathCopy } from '@/lib/loyalty/crew-club-copy';
import type { PointsGuideCopy } from '@/lib/loyalty/points-guide-copy';
import {
  CURRENCY_BONUS_MULTIPLIER,
  OFFPEAK_UPGRADES,
  WINGMAN_ANNUAL_CAP,
} from '@/lib/loyalty/loyalty-rules';
import { getPtsUnit } from '@/lib/loyalty/points-unit';
import { BidiText } from '@/components/ui/BidiText';
import { CrewClubPointsGuideSection } from './CrewClubPointsGuideSection';

const REDEEM_ICONS: Record<
  RedeemPathCopy['id'],
  React.ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>
> = {
  checkout_offset: Zap,
  shareable_voucher: Ticket,
  offpeak_upgrades: Award,
};

/**
 * Sections #earn and #redeem on `/crew-club`:
 * - #earn combines the 6 trigger cards (including the welcome jumpseat perk & social links),
 *   4 compact flight earn examples, and a sleek 90-day 2× callout bar.
 * - #redeem presents the 3 clean burn paths, embedding the 3 Cockpit Perks directly inside
 *   Card #3 so mobile and desktop visitors see every number once with zero table overflow.
 */
export function CrewClubEarnBurnSection({ copy, guideCopy }: { copy: CrewClubCopy; guideCopy?: PointsGuideCopy }) {
  const { language } = useLanguage();
  const ptsUnit = getPtsUnit(language);

  return (
    <div className="space-y-16">
      {/* 1. HOW YOU EARN */}
      <section id="earn" aria-labelledby="crew-earn-title" className="scroll-mt-28 space-y-6" data-crew-club-earn>
        <div className="space-y-2 max-w-3xl">
          <p className="text-xs font-medium text-sky-400">
            <BidiText text={copy.earnEyebrow} />
          </p>
          <h2 id="crew-earn-title" className="text-2xl sm:text-3xl font-bold text-white">
            <BidiText text={copy.earnTitle} />
          </h2>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            <BidiText text={copy.earnLead} />
          </p>
        </div>

        <CrewClubPointsGuideSection guideCopy={guideCopy} />

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {copy.earnExamples.map((item) => (
            <article
              key={item.durationLabel}
              className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-3 sd-card-lift"
              data-crew-earn-card
            >
              <p className="text-xs font-medium text-slate-400">
                <BidiText text={item.durationLabel} />
              </p>
              <div className="flex items-baseline justify-between gap-2 border-b border-slate-800 pb-3">
                <span className="text-xs text-slate-400">
                  <BidiText text={copy.earnBaseColumnLabel} />
                </span>
                <span className="text-2xl font-bold text-white tabular-nums">
                  <BidiText text={item.creditsLabel} />
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xs text-slate-400">
                  <BidiText text={copy.earnCurrencyColumnLabel} />
                </span>
                <span className="text-lg font-bold text-sky-400 tabular-nums">
                  <BidiText text={item.currencyCreditsLabel} />
                </span>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed pt-1">
                <BidiText text={item.packageHint} />
              </p>
            </article>
          ))}
        </div>

        <div className="rounded-2xl border border-sky-500/25 bg-slate-900/80 p-5 sm:p-6 sd-panel-lift">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-6">
            <p
              aria-hidden="true"
              dir="ltr"
              className="text-4xl sm:text-5xl font-bold leading-none tracking-tight text-orange-400 tabular-nums shrink-0"
            >
              {CURRENCY_BONUS_MULTIPLIER}×
            </p>
            <div className="space-y-1">
              <h3 className="text-lg sm:text-xl font-bold text-white">
                <BidiText text={copy.currencyBonusTitle} />
              </h3>
              <p className="text-sm text-slate-300 leading-relaxed">
                <BidiText text={copy.currencyBonusBody} />
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 2. THREE WAYS TO REDEEM */}
      <section id="redeem" aria-labelledby="crew-redeem-title" className="scroll-mt-28 space-y-6" data-crew-club-redeem>
        <div className="space-y-2 max-w-3xl">
          <p className="text-xs font-medium text-sky-400">
            <BidiText text={copy.redeemEyebrow} />
          </p>
          <h2 id="crew-redeem-title" className="text-2xl sm:text-3xl font-bold text-white">
            <BidiText text={copy.redeemTitle} />
          </h2>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            <BidiText text={copy.redeemLead} />
          </p>
        </div>

        <div className="grid gap-5 lg:grid-cols-3">
          {copy.redeemPaths.map((pathItem) => {
            const Icon = REDEEM_ICONS[pathItem.id];
            const isPerksCard = pathItem.id === 'offpeak_upgrades';
            return (
              <article
                key={pathItem.id}
                data-crew-redeem-path={pathItem.id}
                className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 flex flex-col gap-4 sd-card-lift"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-sky-500/20 bg-sky-500/10 text-sky-400">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <p className="inline-flex rounded-lg border border-sky-500/30 bg-sky-500/10 px-2.5 py-1 text-xs font-semibold text-sky-300">
                    <BidiText text={pathItem.badge} />
                  </p>
                </div>

                <div className="space-y-2">
                  <h3 className="text-lg font-bold text-white leading-snug">
                    <BidiText text={pathItem.title} />
                  </h3>
                  <p className="text-sm text-slate-300 leading-relaxed">
                    <BidiText text={pathItem.summary} />
                  </p>
                </div>

                {isPerksCard ? (
                  <ul className="space-y-2.5 border-t border-slate-800 pt-3">
                    {copy.upgrades.map((upgradeCopy) => {
                      const spec = OFFPEAK_UPGRADES.find((item) => item.id === upgradeCopy.id) ?? OFFPEAK_UPGRADES[0];
                      return (
                        <li
                          key={upgradeCopy.id}
                          data-crew-upgrade={upgradeCopy.id}
                          className="rounded-xl border border-slate-800 bg-slate-950/60 px-3.5 py-2.5 space-y-1"
                        >
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="text-xs sm:text-sm font-semibold text-white">
                              <BidiText text={upgradeCopy.title} />
                            </span>
                            <span className="text-xs font-bold text-sky-400 tabular-nums shrink-0">
                              <bdi dir="ltr">
                                {spec.creditsCostIls.toLocaleString('en-US')} {ptsUnit}
                              </bdi>
                            </span>
                          </div>
                          <p className="text-xs text-slate-400 leading-snug">
                            <bdi dir="ltr">{upgradeCopy.valueLabel}</bdi> · <BidiText text={upgradeCopy.windowLabel} />
                          </p>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <ul className="space-y-2 border-t border-slate-800 pt-3">
                    {pathItem.highlights.map((bullet) => (
                      <li key={bullet} className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-300 leading-relaxed">
                        <span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-sky-400" />
                        <span>
                          <BidiText text={bullet} />
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}

/** Focused #wingman referral section rendered after #ranks so jump links match DOM order 1:1. */
export function CrewClubWingmanSection({ copy }: { copy: CrewClubCopy }) {
  return (
    <section id="wingman" aria-labelledby="crew-wingman-title" className="scroll-mt-28 space-y-6" data-crew-club-wingman>
      <div className="space-y-2 max-w-3xl">
        <p className="text-xs font-medium text-sky-400">
          <BidiText text={copy.wingmanEyebrow} />
        </p>
        <h2 id="crew-wingman-title" className="text-2xl sm:text-3xl font-bold text-white">
          <BidiText text={copy.wingmanTitle} />
        </h2>
        <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
          <BidiText text={copy.wingmanLead} />
        </p>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <article className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 space-y-3 sd-card-lift">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-sky-500/20 bg-sky-500/10 text-sky-400">
            <Ticket className="h-5 w-5" aria-hidden="true" />
          </div>
          <p className="text-xs font-medium text-slate-400">
            <BidiText text={copy.wingmanFriendTitle} />
          </p>
          <h3 className="text-2xl font-bold text-white">
            <BidiText text={copy.wingmanFriendAmount} />
          </h3>
          <p className="text-sm text-slate-300 leading-relaxed">
            <BidiText text={copy.wingmanFriendBody} />
          </p>
        </article>

        <article className="rounded-2xl border border-sky-500/25 bg-slate-900/80 p-6 space-y-3 sd-card-lift">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-orange-500/30 bg-orange-500/10 text-orange-500">
            <Gift className="h-5 w-5" aria-hidden="true" />
          </div>
          <p className="text-xs font-medium text-orange-400">
            <BidiText text={copy.wingmanReferrerTitle} />
          </p>
          <h3 className="text-2xl font-bold text-white">
            <BidiText text={copy.wingmanReferrerAmount} />
          </h3>
          <p className="text-sm text-slate-300 leading-relaxed">
            <BidiText text={copy.wingmanReferrerBody} />
          </p>
        </article>
      </div>

      <p className="text-xs sm:text-sm text-slate-400" data-wingman-cap={WINGMAN_ANNUAL_CAP}>
        <BidiText text={copy.wingmanCapNote} />
      </p>
    </section>
  );
}
