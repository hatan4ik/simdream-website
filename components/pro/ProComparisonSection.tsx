'use client';

import Link from 'next/link';
import { ArrowRight, Compass, ShieldCheck } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { BidiText } from '@/components/ui/BidiText';
import { buttonClassName } from '@/components/ui/Button';
import { fillTemplate } from '@/lib/utils';
import type { ProComparisonCopy } from './pro-comparison-copy';

interface ProComparisonSectionProps {
  copy: ProComparisonCopy;
  experienceRange: string;
  proRange: string;
  trackHourlyRate: string;
  isRTL: boolean;
  localHref: (path: string) => string;
}

/**
 * Side-by-side operational matrix contrasting guided Experience Flights vs. PRO Training
 * on `/pro#experience-vs-pro`. All price ranges come from the package & track registries.
 */
export function ProComparisonSection({
  copy,
  experienceRange,
  proRange,
  trackHourlyRate,
  isRTL,
  localHref,
}: ProComparisonSectionProps) {
  const experienceHeading = fillTemplate(copy.experienceHeader, { experienceRange });
  const proHeading = fillTemplate(copy.proHeader, { proRange });
  const upgradeNote = fillTemplate(copy.onSiteUpgradeNote, { trackHourlyRate });

  return (
    <section
      id="experience-vs-pro"
      data-pro-experience-comparison
      className="space-y-6 scroll-mt-24"
    >
      <div className="max-w-4xl space-y-3">
        <Badge variant="amber">{copy.badge}</Badge>
        <h2 className="text-2xl sm:text-4xl font-bold text-white leading-[1.2]">
          {copy.title}
        </h2>
        <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
          <BidiText text={copy.subtitle} />
        </p>
      </div>

      {/* Desktop table */}
      <div className="hidden md:block overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/60">
        <table className="w-full border-collapse text-start text-sm">
          <thead>
            <tr className="border-b border-slate-800 bg-slate-950/80">
              <th scope="col" className="w-1/5 px-5 py-4 font-semibold text-slate-300 text-start">
                {copy.dimensionHeader}
              </th>
              <th scope="col" className="w-2/5 px-5 py-4 font-bold text-sky-300 text-start">
                <span className="inline-flex items-center gap-2">
                  <Compass className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <BidiText text={experienceHeading} />
                </span>
              </th>
              <th scope="col" className="w-2/5 px-5 py-4 font-bold text-amber-300 text-start">
                <span className="inline-flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <BidiText text={proHeading} />
                </span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/80">
            {copy.rows.map((row) => (
              <tr key={row.dimension} className="align-top">
                <th scope="row" className="px-5 py-4 font-semibold text-white text-start">
                  <BidiText text={row.dimension} />
                </th>
                <td className="px-5 py-4 text-slate-300 leading-relaxed">
                  <BidiText text={row.experience} />
                </td>
                <td className="px-5 py-4 text-slate-200 leading-relaxed bg-amber-500/5">
                  <BidiText text={row.pro} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile stacked comparison cards */}
      <div className="md:hidden space-y-3">
        {copy.rows.map((row) => (
          <div
            key={row.dimension}
            className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4 space-y-3"
          >
            <h3 className="text-sm font-bold text-white">
              <BidiText text={row.dimension} />
            </h3>
            <div className="space-y-2.5 text-xs leading-relaxed">
              <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 space-y-1">
                <p className="font-semibold text-sky-300">
                  <BidiText text={experienceHeading} />
                </p>
                <p className="text-slate-300">
                  <BidiText text={row.experience} />
                </p>
              </div>
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 space-y-1">
                <p className="font-semibold text-amber-300">
                  <BidiText text={proHeading} />
                </p>
                <p className="text-slate-200">
                  <BidiText text={row.pro} />
                </p>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* On-site upgrade & PRO track hourly bridge note */}
      <div className="rounded-2xl border border-amber-500/30 bg-slate-900/80 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <p className="text-xs sm:text-sm text-slate-300 leading-relaxed min-w-0">
          <BidiText text={upgradeNote} />
        </p>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <a
            href="#pro-tracks"
            data-ui-control="button"
            data-button-variant="secondary"
            className={buttonClassName('secondary', 'sm')}
          >
            <span>{copy.proTracksCta}</span>
            <ArrowRight className={`w-4 h-4 ${isRTL ? 'rotate-180' : ''}`} aria-hidden="true" />
          </a>
          <Link
            href={localHref('/experiences')}
            data-ui-control="button"
            data-button-variant="outline"
            className={buttonClassName('outline', 'sm')}
          >
            <span>{copy.experiencesCta}</span>
          </Link>
        </div>
      </div>
    </section>
  );
}
