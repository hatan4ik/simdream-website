'use client';

import React from 'react';
import {
  Award,
  Calendar,
  Clock,
  Compass,
  CreditCard,
  GraduationCap,
  Heart,
  Plane,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import type { SubscriptionPageCopy } from '@/lib/data/subscription-page-copy';

interface SubscriptionHeroAndReasonsProps {
  pageCopy: SubscriptionPageCopy;
  memberPanel: React.ReactNode;
}

const PILLAR_ICONS = [Compass, Clock, GraduationCap, Heart];

export function SubscriptionHeroAndReasons({ pageCopy, memberPanel }: SubscriptionHeroAndReasonsProps) {
  return (
    <>
      {/* 1. HERO SECTION (Google Cloud / Google Store style) */}
      <section className="text-center max-w-4xl mx-auto space-y-6">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-sky-500/30 bg-sky-500/10 text-sky-300 text-xs sm:text-sm font-semibold tracking-wide">
          <Plane className="w-3.5 h-3.5" />
          <span>{pageCopy.eyebrow}</span>
        </div>

        <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black text-white tracking-tight leading-[1.15]">
          {pageCopy.heroTitle}
        </h1>

        <p className="text-slate-300 text-base sm:text-lg lg:text-xl leading-relaxed max-w-3xl mx-auto font-normal">
          {pageCopy.heroSubtitle}
        </p>

        {/* Quick Stats Ribbon (4 metric pills) */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4 pt-4 max-w-4xl mx-auto">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4 text-center space-y-1 sd-card-lift">
            <CreditCard className="w-5 h-5 text-sky-400 mx-auto mb-1" />
            <p className="text-sm font-bold text-white">{pageCopy.stats.paymentValue}</p>
            <p className="text-xs text-slate-400">{pageCopy.stats.paymentLabel}</p>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4 text-center space-y-1 sd-card-lift">
            <Calendar className="w-5 h-5 text-orange-400 mx-auto mb-1" />
            <p className="text-sm font-bold text-white">{pageCopy.stats.paceValue}</p>
            <p className="text-xs text-slate-400">{pageCopy.stats.paceLabel}</p>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4 text-center space-y-1 sd-card-lift">
            <ShieldCheck className="w-5 h-5 text-sky-400 mx-auto mb-1" />
            <p className="text-sm font-bold text-white">{pageCopy.stats.mentorshipValue}</p>
            <p className="text-xs text-slate-400">{pageCopy.stats.mentorshipLabel}</p>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4 text-center space-y-1 sd-card-lift">
            <TrendingUp className="w-5 h-5 text-emerald-400 mx-auto mb-1" />
            <p className="text-sm font-bold text-white">{pageCopy.stats.savingsValue}</p>
            <p className="text-xs text-slate-400">{pageCopy.stats.savingsLabel}</p>
          </div>
        </div>
      </section>

      {memberPanel}

      {/* 2. "WHY WOULD I NEED THIS?" — four first-person reasons, each pointing at a track */}
      <section className="space-y-8" data-subscription-reasons>
        <div className="text-center max-w-2xl mx-auto space-y-2">
          <h2 className="text-2xl sm:text-3xl font-bold text-white">
            {pageCopy.reasonsTitle}
          </h2>
          <p className="text-sm sm:text-base text-slate-400 leading-relaxed">
            {pageCopy.reasonsSubtitle}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {pageCopy.pillars.map((pillar, idx) => {
            const Icon = PILLAR_ICONS[idx] || Award;
            return (
              <Card
                key={idx}
                className="p-6 flex flex-col justify-between border-slate-800/80 bg-gradient-to-b from-slate-900/60 to-slate-950 sd-card-lift"
              >
                <div className="space-y-3">
                  <div className="h-10 w-10 rounded-xl bg-sky-500/10 border border-sky-500/20 flex items-center justify-center text-sky-400">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="text-lg font-bold text-white leading-snug">{pillar.title}</h3>
                  <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                    {pillar.description}
                  </p>
                </div>
              </Card>
            );
          })}
        </div>
      </section>
    </>
  );
}
