'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight, HeartHandshake, Radio, ShieldCheck, Users } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { buttonClassName } from '@/components/ui/Button';
import type { WorldTour80NamespaceCopy } from '@/lib/data/world-tour-80-meta';
import {
  WORLD_TOUR_CHARITY_BANNER_SRC,
  WORLD_TOUR_CHARITY_DIMENSIONS,
} from '@/lib/media/world-tour-media';

interface WorldTourFundraisingCardProps {
  copy: WorldTour80NamespaceCopy;
  isRTL: boolean;
  localHref: (href: string) => string;
}

const FORMAT_ICONS = [Users, Radio, HeartHandshake] as const;

export function WorldTourFundraisingCard({
  copy,
  isRTL,
  localHref,
}: WorldTourFundraisingCardProps) {
  return (
    <div
      id="world-tour-fundraising"
      data-world-tour-fundraising
      className="scroll-mt-28 rounded-3xl border border-emerald-500/25 bg-slate-900/80 p-6 sm:p-8 space-y-6 overflow-hidden sd-panel-lift"
    >
      <div
        data-world-tour-charity-banner
        className="-mx-6 -mt-6 sm:-mx-8 sm:-mt-8 overflow-hidden border-b border-slate-800 aspect-[16/5]"
      >
        <img
          src={WORLD_TOUR_CHARITY_BANNER_SRC}
          alt=""
          aria-hidden="true"
          width={WORLD_TOUR_CHARITY_DIMENSIONS.width}
          height={WORLD_TOUR_CHARITY_DIMENSIONS.height}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover"
        />
      </div>

      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-2 max-w-3xl">
          <Badge variant="emerald">{copy.fundraisingBadge}</Badge>
          <h3 className="text-xl sm:text-2xl font-bold text-white leading-snug">
            {copy.fundraisingTitle}
          </h3>
          <p className="text-sm text-slate-300 leading-relaxed">
            {copy.fundraisingSubtitle}
          </p>
        </div>
        <Link
          href={localHref('/contact?subject=fundraising')}
          data-ui-control="button"
          data-button-variant="outline"
          className={buttonClassName('outline', 'md', 'shrink-0 min-h-[44px]')}
        >
          <span>{copy.fundraisingCta}</span>
          <ArrowRight className={`w-4 h-4 ${isRTL ? 'rotate-180' : ''}`} aria-hidden="true" />
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {copy.fundraisingFormats.map((format, index) => {
          const Icon = FORMAT_ICONS[index] ?? HeartHandshake;
          return (
            <div
              key={format.title}
              className="rounded-2xl border border-slate-800 bg-slate-950/70 p-5 space-y-2.5 flex flex-col justify-between"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-400">
                    <Icon className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <span className="text-[11px] font-mono text-emerald-400 text-end">
                    {format.tag}
                  </span>
                </div>
                <h4 className="text-base font-bold text-white">{format.title}</h4>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  {format.description}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      <p className="flex items-start gap-2.5 text-xs text-slate-400 leading-relaxed border-t border-slate-800/80 pt-4">
        <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
        <span>{copy.fundraisingComplianceNote}</span>
      </p>
    </div>
  );
}
