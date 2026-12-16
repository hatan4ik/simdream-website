'use client';

import React from 'react';
import { BookOpen, Brain, Compass, PauseCircle, ShieldCheck } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import type { FearCopy } from './fear-copy';

const PILLAR_ICONS = [BookOpen, Brain, Compass] as const;

interface ExposureLadderSectionProps {
  copy: FearCopy;
}

export function ExposureLadderSection({ copy }: ExposureLadderSectionProps) {
  return (
    <div className="space-y-16 sm:space-y-20">
      {/* THE 3-PILLAR METHOD */}
      <section id="method" className="space-y-8 scroll-mt-24">
        <div className="text-center max-w-3xl mx-auto space-y-3">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sky-500/15 border border-sky-500/40 text-xs font-mono text-sky-300 font-medium">
            <ShieldCheck className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" />
            <span>{copy.pillarsEyebrow}</span>
          </span>
          <h2 className="text-2xl sm:text-3xl font-bold text-white">{copy.pillarsTitle}</h2>
          <p className="text-slate-300 text-sm sm:text-base leading-relaxed">{copy.pillarsSubtitle}</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
          {copy.pillars.map((pillar, index) => {
            const Icon = PILLAR_ICONS[index] ?? ShieldCheck;
            return (
              <Card key={pillar.title} className="h-full p-5 sm:p-6 space-y-3.5 sd-card-lift">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-mono font-medium text-sky-300 px-2.5 py-1 rounded-full bg-sky-500/10 border border-sky-500/30">
                    {pillar.tag}
                  </span>
                  <Icon className="w-5 h-5 text-sky-400 shrink-0" aria-hidden="true" />
                </div>
                <h3 className="text-lg font-bold text-white leading-snug">{pillar.title}</h3>
                <p className="text-sm text-slate-300 leading-relaxed">{pillar.desc}</p>
              </Card>
            );
          })}
        </div>
      </section>

      {/* THE 5-LEVEL CONTROLLED EXPOSURE LADDER */}
      <section id="exposure-ladder" className="space-y-8 scroll-mt-24">
        <div className="text-center max-w-3xl mx-auto space-y-3">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-xs font-mono text-emerald-400 font-medium">
            <span>{copy.ladderEyebrow}</span>
          </span>
          <h2 className="text-2xl sm:text-3xl font-bold text-white">{copy.ladderTitle}</h2>
          <p className="text-slate-300 text-sm sm:text-base leading-relaxed">{copy.ladderSubtitle}</p>
        </div>

        <ol className="grid grid-cols-1 md:grid-cols-5 gap-3.5 sm:gap-4 list-none p-0 m-0">
          {copy.exposureLevels.map((level, index) => (
            <li key={level.levelLabel}>
              <Card className="h-full p-4 sm:p-5 flex flex-col justify-between gap-3.5 sd-card-lift">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="w-8 h-8 rounded-full bg-sky-500/15 border border-sky-500/40 text-sky-300 font-mono font-bold flex items-center justify-center text-xs tabular-nums">
                      {index}
                    </span>
                    <span className="text-xs font-mono text-slate-400">{level.levelLabel}</span>
                  </div>
                  <h3 className="text-base font-bold text-white leading-snug">{level.title}</h3>
                  <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">{level.desc}</p>
                </div>
                <div className="pt-2.5 border-t border-slate-800/80">
                  <span className="inline-block text-xs font-mono font-medium text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-2.5 py-1 rounded-md">
                    {level.motionTag}
                  </span>
                </div>
              </Card>
            </li>
          ))}
        </ol>

        <div className="p-4 sm:p-5 rounded-2xl border border-emerald-500/30 bg-slate-900/60 flex items-start gap-3">
          <PauseCircle className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
          <p className="text-sm text-slate-200 leading-relaxed font-medium">{copy.ladderPauseNote}</p>
        </div>
      </section>
    </div>
  );
}
