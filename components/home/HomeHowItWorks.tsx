'use client';

import React from 'react';
import { Compass, Gauge, MessageSquare } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { useLanguage } from '@/lib/i18n/language-context';
import { HOME_READOUTS_COPY, HOME_TIMELINE_WAYPOINTS } from './home-readouts-copy';

export function HomeHowItWorks() {
  const { t, language } = useLanguage();
  const hiw = t.howItWorks;
  // Step tags and phases are copy in the page language; the waypoint codes are the same everywhere.
  const timeline = (HOME_READOUTS_COPY[language] ?? HOME_READOUTS_COPY.en).timeline;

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
      {/* Background radial atmosphere */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[300px] bg-sky-500/5 blur-[140px] rounded-full pointer-events-none" />

      <div className="max-w-7xl mx-auto space-y-12 sm:space-y-16 relative z-10">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto space-y-4">
          <Badge variant="sky">{hiw.badge}</Badge>
          <h2 className="text-3xl sm:text-5xl font-black tracking-tight text-white">
            {hiw.title}
          </h2>
          <p className="text-slate-400 text-base sm:text-lg leading-relaxed">
            {hiw.subtitle}
          </p>
        </div>

        {/* Connected Flight Plan Sequence */}
        <div className="relative">
          {/* Desktop connecting airway flight track line with cerulean/orange gradient */}
          <div
            className="hidden md:block absolute top-[30px] inset-x-[10%] h-[2px] bg-gradient-to-r from-sky-500/30 via-orange-500/40 to-sky-500/30 pointer-events-none"
            aria-hidden="true"
          />

          {/* Steps Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8 relative">
            {steps.map((step) => {
              const Icon = step.icon;
              return (
                <div
                  key={step.num}
                  className="flex flex-col items-center md:items-start text-center md:text-start space-y-4 relative group"
                >
                  {/* Calm Waypoint Node */}
                  <div className="flex items-center gap-3.5 relative z-10">
                    <div className="w-[60px] h-[60px] rounded-2xl bg-slate-900/90 border border-sky-500/30 group-hover:border-orange-500/70 flex items-center justify-center text-sky-400 group-hover:text-orange-400 transition-all duration-300 motion-safe:group-hover:scale-105">
                      <Icon className="w-7 h-7" />
                    </div>
                    <div className="flex flex-col items-start gap-0.5">
                      <span
                        className="text-2xl font-black font-mono tabular-nums text-sky-400 group-hover:text-orange-400 tracking-tight leading-none transition-colors"
                        aria-hidden="true"
                      >
                        {step.num}
                      </span>
                      <span
                        data-step-tag
                        className="text-[11px] font-mono tracking-wider rtl:tracking-normal text-slate-400 uppercase font-semibold"
                        aria-hidden="true"
                      >
                        {step.tag}
                      </span>
                    </div>
                  </div>

                  {/* Waypoint Content Card with quiet metadata strip */}
                  <div className="w-full flex-1 bg-slate-900/50 border border-slate-800/80 rounded-2xl p-6 space-y-3 transition-all duration-300 group-hover:border-slate-700/80 motion-safe:group-hover:-translate-y-1">
                    <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-800/80 text-[10px] font-mono text-slate-400 uppercase tracking-wider rtl:tracking-normal">
                      <div className="inline-flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-sky-400 group-hover:bg-orange-400 transition-colors shrink-0" aria-hidden="true" />
                        <span data-step-waypoint className="font-bold text-slate-300 tracking-wider">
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
      </div>
    </section>
  );
}
