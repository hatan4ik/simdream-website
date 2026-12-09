'use client';

import React from 'react';
import { Badge } from '@/components/ui/Badge';
import type { SubscriptionPageCopy } from '@/lib/data/subscription-page-copy';

interface SubscriptionRoadmapAndComparisonProps {
  pageCopy: SubscriptionPageCopy;
}

export function SubscriptionRoadmapAndComparison({ pageCopy }: SubscriptionRoadmapAndComparisonProps) {
  return (
    <>
      {/* 4. THE 5-STAGE FLIGHT DECK LEARNING ROADMAP (Visual Stepper) */}
      <section className="space-y-8 pt-6">
        <div className="text-center max-w-2xl mx-auto space-y-2">
          <Badge variant="sky">{pageCopy.roadmapTitle}</Badge>
          <h2 className="text-2xl sm:text-3xl font-bold text-white">
            {pageCopy.roadmapSubtitle}
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
          {pageCopy.stages.map((stage, idx) => (
            <div
              key={idx}
              className="relative rounded-2xl border border-slate-800 bg-slate-900/50 p-5 flex flex-col justify-between space-y-3 hover:border-slate-700 sd-card-lift"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono font-bold tracking-wider text-sky-400 uppercase">
                  {stage.stage}
                </span>
                <span className="text-xs font-mono text-slate-400">0{idx + 1}/05</span>
              </div>
              <h3 className="text-sm font-bold text-white leading-snug">{stage.title}</h3>
              <p className="text-xs text-slate-300 leading-relaxed flex-1">
                {stage.description}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* 5. COMPARISON MATRIX (Single Flight vs 5-Flight vs 10-Flight) */}
      <section className="space-y-8 pt-4">
        <div className="text-center max-w-2xl mx-auto space-y-2">
          <h2 className="text-2xl sm:text-3xl font-bold text-white">
            {pageCopy.comparisonTitle}
          </h2>
          <p className="text-sm text-slate-400">
            {pageCopy.comparisonSubtitle}
          </p>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-950">
          <table className="w-full text-left rtl:text-right border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-900/80 text-xs font-semibold uppercase tracking-wider text-slate-300">
                <th className="py-4 px-6">{pageCopy.comparisonHeaders.feature}</th>
                <th className="py-4 px-6 text-slate-400">{pageCopy.comparisonHeaders.singleFlight}</th>
                <th className="py-4 px-6 text-sky-400 font-bold">{pageCopy.comparisonHeaders.sub5}</th>
                <th className="py-4 px-6 text-emerald-400 font-bold">{pageCopy.comparisonHeaders.sub10}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80 text-xs sm:text-sm">
              {pageCopy.comparisonRows.map((row, i) => (
                <tr key={i} className="hover:bg-slate-900/40 transition-colors">
                  <td className="py-4 px-6 font-semibold text-white">{row.feature}</td>
                  <td className="py-4 px-6 text-slate-400">{row.single}</td>
                  <td className="py-4 px-6 text-sky-300 font-medium">{row.sub5}</td>
                  <td className="py-4 px-6 text-emerald-300 font-medium">{row.sub10}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
