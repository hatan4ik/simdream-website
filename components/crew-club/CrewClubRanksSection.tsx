'use client';

import React from 'react';
import { Award, CheckCircle2, Compass, Crown, Shield } from 'lucide-react';
import type { CrewClubCopy } from '@/lib/loyalty/crew-club-copy';
import { CREW_RANKS, type CrewRankId } from '@/lib/loyalty/loyalty-rules';
import { BidiText } from './BidiText';

const RANK_ICONS: Record<CrewRankId, React.ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>> = {
  cadet: Compass,
  first_officer: Shield,
  captain: Award,
  fleet_captain: Crown,
};

function formatMultiplier(multiplier: number): string {
  return `${Number.isInteger(multiplier) ? multiplier.toFixed(1) : multiplier}×`;
}

export function CrewClubRanksSection({ copy }: { copy: CrewClubCopy }) {
  return (
    <section id="ranks" aria-labelledby="crew-ranks-title" className="scroll-mt-28 space-y-6" data-crew-club-ranks>
      <div className="space-y-2 max-w-3xl">
        <p className="text-xs font-semibold uppercase tracking-widest text-sky-400">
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

          return (
            <article
              key={rankCopy.id}
              data-crew-rank={rankCopy.id}
              className={`rounded-2xl border p-6 flex flex-col justify-between gap-5 sd-card-lift ${
                isTopTier
                  ? 'border-orange-500/30 bg-gradient-to-br from-slate-900/80 to-slate-950'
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
    </section>
  );
}
