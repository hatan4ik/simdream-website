'use client';

import React from 'react';
import { Gift, Plane, Sparkles, Ticket, Users, Zap } from 'lucide-react';
import { useLanguage } from '@/lib/i18n/language-context';
import type { CrewClubCopy, RedeemPathCopy } from '@/lib/loyalty/crew-club-copy';
import {
  CURRENCY_BONUS_MULTIPLIER,
  OFFPEAK_UPGRADES,
  WINGMAN_ANNUAL_CAP,
} from '@/lib/loyalty/loyalty-rules';
import { getPointsGuideCopy } from '@/lib/loyalty/points-guide-copy';
import { BidiText } from './BidiText';

const REDEEM_ICONS: Record<
  RedeemPathCopy['id'],
  React.ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>
> = {
  checkout_offset: Zap,
  shareable_voucher: Ticket,
  offpeak_upgrades: Sparkles,
};

export function CrewClubEarnBurnSection({ copy }: { copy: CrewClubCopy }) {
  const { language } = useLanguage();
  const { ptsUnit } = getPointsGuideCopy(language);
  return (
    <div className="space-y-16">
      {/* 1. HOW EARN WORKS */}
      <section id="earn" aria-labelledby="crew-earn-title" className="scroll-mt-28 space-y-6" data-crew-club-earn>
        <div className="space-y-2 max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-widest text-sky-400">{copy.earnEyebrow}</p>
          <h2 id="crew-earn-title" className="text-2xl sm:text-3xl font-bold text-white">
            <BidiText text={copy.earnTitle} />
          </h2>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            <BidiText text={copy.earnLead} />
          </p>
        </div>

        <div className="inline-flex items-center gap-2 rounded-full border border-sky-500/30 bg-sky-500/10 px-4 py-1.5 text-xs sm:text-sm font-semibold text-sky-300">
          <Plane className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            <BidiText text={copy.earnEquationLabel} />
          </span>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {copy.earnExamples.map((item) => (
            <article
              key={item.durationLabel}
              className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-3 sd-card-lift"
              data-crew-earn-card
            >
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                <BidiText text={item.durationLabel} />
              </p>
              <div className="flex items-baseline justify-between gap-2 border-b border-slate-800 pb-3">
                <span className="text-xs text-slate-400">
                  <BidiText text={copy.earnBaseColumnLabel} />
                </span>
                <span className="text-2xl font-black text-white tabular-nums">
                  <bdi dir="ltr">{item.creditsLabel}</bdi>
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xs text-slate-400">
                  <BidiText text={copy.earnCurrencyColumnLabel} />
                </span>
                <span className="text-lg font-bold text-sky-400 tabular-nums">
                  <bdi dir="ltr">{item.currencyCreditsLabel}</bdi>
                </span>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed pt-1">
                <BidiText text={item.packageHint} />
              </p>
            </article>
          ))}
        </div>

        <div className="rounded-3xl border border-orange-500/30 bg-gradient-to-br from-slate-900/80 to-slate-950 p-6 sm:p-8 sd-panel-lift">
          <div className="grid gap-5 lg:grid-cols-[auto_1fr] lg:items-center lg:gap-8">
            <p
              aria-hidden="true"
              dir="ltr"
              className="text-center text-6xl sm:text-7xl font-black leading-none tracking-tight text-orange-400 tabular-nums"
            >
              {CURRENCY_BONUS_MULTIPLIER}×
            </p>
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-widest text-orange-400">
                <BidiText text={copy.currencyBonusBadge} />
              </p>
              <h3 className="text-xl sm:text-2xl font-bold text-white">
                <BidiText text={copy.currencyBonusTitle} />
              </h3>
              <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                <BidiText text={copy.currencyBonusBody} />
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 2. THREE WAYS TO REDEEM */}
      <section id="redeem" aria-labelledby="crew-redeem-title" className="scroll-mt-28 space-y-6" data-crew-club-redeem>
        <div className="space-y-2 max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-widest text-sky-400">{copy.redeemEyebrow}</p>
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
            return (
              <article
                key={pathItem.id}
                data-crew-redeem-path={pathItem.id}
                className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 flex flex-col gap-4 sd-card-lift"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-sky-500/20 bg-sky-500/10 text-sky-400">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="space-y-2">
                  <h3 className="text-lg font-bold text-white leading-snug">
                    <BidiText text={pathItem.title} />
                  </h3>
                  <p className="inline-flex rounded-full border border-sky-500/30 bg-sky-500/10 px-2.5 py-0.5 text-xs font-semibold text-sky-300">
                    <BidiText text={pathItem.badge} />
                  </p>
                  <p className="text-sm text-slate-300 leading-relaxed">
                    <BidiText text={pathItem.summary} />
                  </p>
                </div>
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
              </article>
            );
          })}
        </div>

        {/* Off-Peak Upgrades Redemption Chart */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 overflow-hidden">
          <div className="border-b border-slate-800 px-5 py-4">
            <h3 className="text-base sm:text-lg font-bold text-white">{copy.upgradesTableTitle}</h3>
          </div>
          <div
            className="overflow-x-auto focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
            tabIndex={0}
            role="region"
            aria-label={copy.upgradesTableTitle}
          >
            <table className="w-full text-start text-sm">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-950/60 text-xs uppercase tracking-wider text-slate-400">
                  <th scope="col" className="px-4 sm:px-5 py-3.5 text-start font-semibold">
                    {copy.upgradesColReward}
                  </th>
                  <th scope="col" className="px-4 sm:px-5 py-3.5 text-start font-semibold whitespace-nowrap">
                    {copy.upgradesColCredits}
                  </th>
                  <th scope="col" className="px-4 sm:px-5 py-3.5 text-start font-semibold whitespace-nowrap">
                    {copy.upgradesColValue}
                  </th>
                  <th scope="col" className="px-4 sm:px-5 py-3.5 text-start font-semibold">
                    {copy.upgradesColWindow}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 text-sm">
                {copy.upgrades.map((upgradeCopy) => {
                  const spec = OFFPEAK_UPGRADES.find((item) => item.id === upgradeCopy.id) ?? OFFPEAK_UPGRADES[0];
                  return (
                    <tr key={upgradeCopy.id} data-crew-upgrade={upgradeCopy.id}>
                      <td className="px-4 sm:px-5 py-3.5 sm:py-4 font-semibold text-white">
                        <BidiText text={upgradeCopy.title} />
                      </td>
                      <td className="px-4 sm:px-5 py-3.5 sm:py-4 font-bold text-sky-400 tabular-nums whitespace-nowrap">
                        <bdi dir="ltr">
                          {spec.creditsCostIls.toLocaleString('en-US')} {ptsUnit}
                        </bdi>
                      </td>
                      <td className="px-4 sm:px-5 py-3.5 sm:py-4 text-slate-300 tabular-nums whitespace-nowrap">
                        <bdi dir="ltr">{upgradeCopy.valueLabel}</bdi>
                      </td>
                      <td className="px-4 sm:px-5 py-3.5 sm:py-4 text-slate-300">
                        <BidiText text={upgradeCopy.windowLabel} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* 3. WINGMAN REFERRAL & WELCOME PERK */}
      <section id="wingman" aria-labelledby="crew-wingman-title" className="scroll-mt-28 space-y-6" data-crew-club-wingman>
        <div className="space-y-2 max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-widest text-sky-400">{copy.wingmanEyebrow}</p>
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
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">{copy.wingmanFriendTitle}</p>
            <h3 className="text-2xl font-black text-white">
              <BidiText text={copy.wingmanFriendAmount} />
            </h3>
            <p className="text-sm text-slate-300 leading-relaxed">
              <BidiText text={copy.wingmanFriendBody} />
            </p>
          </article>

          <article className="rounded-2xl border border-orange-500/30 bg-gradient-to-br from-slate-900/80 to-slate-950 p-6 space-y-3 sd-card-lift">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-orange-500/30 bg-orange-500/10 text-orange-500">
              <Gift className="h-5 w-5" aria-hidden="true" />
            </div>
            <p className="text-xs font-semibold uppercase tracking-wider text-orange-400">{copy.wingmanReferrerTitle}</p>
            <h3 className="text-2xl font-black text-white">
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

        <div className="rounded-2xl border border-sky-500/20 bg-slate-900/60 p-6 flex items-start gap-4 sd-panel-lift">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-sky-500/20 bg-sky-500/10 text-sky-400">
            <Users className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-widest text-sky-400">{copy.welcomePerkEyebrow}</p>
            <h3 className="text-lg font-bold text-white">
              <BidiText text={copy.welcomePerkTitle} />
            </h3>
            <p className="text-sm text-slate-300 leading-relaxed">
              <BidiText text={copy.welcomePerkBody} />
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
