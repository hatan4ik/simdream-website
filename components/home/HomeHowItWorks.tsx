'use client';

import React from 'react';
import { Compass, Gauge, MessageSquare } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { useLanguage } from '@/lib/i18n/language-context';
import type { Language } from '@/lib/i18n/languages';
import { useNamespaceCopy } from '@/lib/i18n/use-namespace-copy';
import { HOME_JOURNEY_TRIPTYCH } from '@/lib/media/home-editorial-media';
import {
  HOME_READOUTS_NAMESPACE_COPY_HE,
  HOME_TIMELINE_WAYPOINTS,
  type HomeReadoutsNamespaceCopy,
} from './home-readouts-he';

interface HomeHowItWorksProps {
  initialLanguage?: Language;
  initialHomeReadoutsCopy?: HomeReadoutsNamespaceCopy;
}

export function HomeHowItWorks({ initialLanguage, initialHomeReadoutsCopy }: HomeHowItWorksProps = {}) {
  const { t } = useLanguage();
  const hiw = t.howItWorks;
  // Step tags and phases are copy in the page language; the waypoint codes are the same everywhere.
  const timeline = useNamespaceCopy(
    'home-readouts',
    initialHomeReadoutsCopy ? (initialLanguage ?? 'he') : 'he',
    initialHomeReadoutsCopy ?? HOME_READOUTS_NAMESPACE_COPY_HE
  ).readouts.timeline;

  const steps = [
    {
      num: hiw.step1Number,
      title: hiw.step1Title,
      desc: hiw.step1Desc,
      icon: Compass,
      tag: timeline.steps[0].tag,
      wpt: HOME_TIMELINE_WAYPOINTS[0],
      phase: timeline.steps[0].phase,
    },
    {
      num: hiw.step2Number,
      title: hiw.step2Title,
      desc: hiw.step2Desc,
      icon: Gauge,
      tag: timeline.steps[1].tag,
      wpt: HOME_TIMELINE_WAYPOINTS[1],
      phase: timeline.steps[1].phase,
    },
    {
      num: hiw.step3Number,
      title: hiw.step3Title,
      desc: hiw.step3Desc,
      icon: MessageSquare,
      tag: timeline.steps[2].tag,
      wpt: HOME_TIMELINE_WAYPOINTS[2],
      phase: timeline.steps[2].phase,
    },
  ];

  return (
    <section data-home-how-it-works className="py-16 sm:py-24 px-4 sm:px-6 lg:px-8 bg-slate-950 border-t border-slate-900 relative overflow-hidden">
      <div className="max-w-7xl mx-auto space-y-12 sm:space-y-16 relative z-10">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto space-y-4">
          <Badge variant="sky">{hiw.badge}</Badge>
          <h2 className="text-2xl sm:text-4xl font-bold tracking-tight text-white leading-[1.2]">
            {hiw.title}
          </h2>
          <p className="text-slate-400 text-base sm:text-lg leading-relaxed">
            {hiw.subtitle}
          </p>
        </div>

        {/* Connected Flight Plan Sequence — 3-Plate Editorial Triptych */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 lg:gap-10 relative">
          {steps.map((step, index) => {
            const Icon = step.icon;
            const media = HOME_JOURNEY_TRIPTYCH[index];
            return (
              <div
                key={step.num}
                className="flex flex-col items-center md:items-start text-center md:text-start space-y-5 relative group"
              >
                {/* Editorial Flight Phase Plate */}
                <div
                  data-journey-plate={index + 1}
                  className="w-full overflow-hidden rounded-xl border border-slate-800 aspect-[16/9]"
                >
                  <img
                    src={media.imageSrc}
                    alt=""
                    aria-hidden="true"
                    width={media.width}
                    height={media.height}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover object-center"
                  />
                </div>

                {/* Calm Waypoint Node */}
                <div className="flex items-center gap-3.5 relative z-10">
                    <div className="w-14 h-14 rounded-2xl bg-slate-900/90 border border-sky-500/30 group-hover:border-orange-500/70 flex items-center justify-center text-sky-400 group-hover:text-orange-400 transition-colors duration-200">
                      <Icon className="w-7 h-7" aria-hidden="true" />
                    </div>
                    <div className="flex flex-col items-start gap-0.5">
                      <span
                        className="text-2xl font-bold font-mono tabular-nums text-sky-400 group-hover:text-orange-400 tracking-tight leading-none transition-colors"
                        aria-hidden="true"
                      >
                        {step.num}
                      </span>
                      <span
                        data-step-tag
                        className="text-xs text-slate-400 font-medium"
                        aria-hidden="true"
                      >
                        {step.tag}
                      </span>
                    </div>
                  </div>

                  {/* Stepped Editorial Content Rail with crisp top divider */}
                  <div className="w-full flex-1 pt-4 border-t-2 border-slate-800 group-hover:border-sky-500/50 transition-colors space-y-3">
                    <div className="flex items-center justify-between gap-3 text-xs font-mono text-slate-400">
                      <div className="inline-flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-sky-400 group-hover:bg-orange-400 transition-colors shrink-0" aria-hidden="true" />
                        <span data-step-waypoint className="font-bold text-slate-300">
                          <bdi dir="ltr">{step.wpt}</bdi>
                        </span>
                      </div>
                      <div className="inline-flex items-center gap-1.5">
                        <span data-step-phase-label>{timeline.phaseLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span data-step-phase className="text-sky-400 font-bold">{step.phase}</span>
                      </div>
                    </div>
                    <h3 className="text-xl font-bold text-white group-hover:text-sky-300 transition-colors">
                      {step.title}
                    </h3>
                    <p className="text-slate-400 text-sm leading-relaxed">
                      {step.desc}
                    </p>
                  </div>
                </div>
              );
            })}
        </div>
      </div>
    </section>
  );
}
