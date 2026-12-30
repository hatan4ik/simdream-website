'use client';

import React from 'react';
import { Brain, Compass, DoorClosed, Ear, HeartHandshake, ShieldCheck } from 'lucide-react';
import { BidiText } from '@/components/ui/BidiText';
import { Card } from '@/components/ui/Card';
import type { FearCopy } from './fear-copy';

const WHY_ICONS = [Compass, Ear, DoorClosed, Brain] as const;

interface WhyFearSectionProps {
  copy: FearCopy;
}

export function WhyFearSection({ copy }: WhyFearSectionProps) {
  return (
    <section id="why-fear-of-flying" className="space-y-8 scroll-mt-24">
      <div className="text-center max-w-3xl mx-auto space-y-3">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sky-500/15 border border-sky-500/40 text-xs font-mono text-sky-300 font-medium">
          <HeartHandshake className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" />
          <span>{copy.whyEyebrow}</span>
        </span>
        <h2 className="text-2xl sm:text-3xl font-bold text-white">{copy.whyTitle}</h2>
        <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
          <BidiText text={copy.whySubtitle} />
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
        {copy.whyItems.map((item, index) => {
          const Icon = WHY_ICONS[index] ?? Compass;
          return (
            <Card key={item.title} className="h-full p-5 sm:p-6 space-y-2.5 sd-card-lift">
              <div className="flex items-center gap-3">
                <span className="w-9 h-9 rounded-xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center shrink-0">
                  <Icon className="w-4 h-4 text-sky-400" aria-hidden="true" />
                </span>
                <h3 className="text-base sm:text-lg font-bold text-white leading-snug">{item.title}</h3>
              </div>
              <p className="text-sm text-slate-300 leading-relaxed">{item.desc}</p>
            </Card>
          );
        })}
      </div>

      <div
        data-accent-callout=""
        className="p-4 sm:p-5 rounded-2xl border border-sky-500/30 bg-slate-900/60 flex items-start gap-3"
      >
        <ShieldCheck className="w-5 h-5 text-sky-400 shrink-0 mt-0.5" aria-hidden="true" />
        <p className="text-sm text-slate-200 leading-relaxed">
          <BidiText text={copy.whyBridge} />
        </p>
      </div>
    </section>
  );
}
