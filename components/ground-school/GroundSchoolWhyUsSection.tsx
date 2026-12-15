'use client';

import { Home, Languages, Lightbulb, MonitorCheck, Target } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { BidiText } from '@/components/ui/BidiText';
import { Card } from '@/components/ui/Card';
import type { GroundSchoolCopy } from '@/lib/ground-school/copy/types';

interface GroundSchoolWhyUsSectionProps {
  copy: GroundSchoolCopy;
}

const pillarIcons = [Lightbulb, Languages, Home, MonitorCheck, Target] as const;

export function GroundSchoolWhyUsSection({ copy }: GroundSchoolWhyUsSectionProps) {
  return (
    <section
      id="why-us"
      aria-labelledby="ground-school-why-us"
      className="scroll-mt-28 space-y-8 rounded-3xl border border-sky-500/25 bg-slate-900/40 p-5 sm:p-8"
    >
      <div className="max-w-4xl space-y-4">
        <Badge variant="amber">
          <BidiText text={copy.whyUsBadge} />
        </Badge>
        <h2
          id="ground-school-why-us"
          className="text-pretty text-3xl font-bold tracking-tight text-white sm:text-4xl"
        >
          <BidiText text={copy.whyUsTitle} />
        </h2>
        <p className="text-pretty text-base leading-8 text-slate-200">
          <BidiText text={copy.whyUsLead} />
        </p>
      </div>

      <ol className="grid min-w-0 gap-4 sm:grid-cols-2 lg:grid-cols-6">
        {copy.whyUsPillars.map((pillar, index) => {
          const Icon = pillarIcons[index % pillarIcons.length]!;
          const spanClass = index < 3 ? 'lg:col-span-2' : 'lg:col-span-3';
          return (
            <li key={pillar.title} className={`min-w-0 ${spanClass}`}>
              <Card borderAccent={index === 0 ? 'amber' : 'sky'} className="flex h-full min-w-0 flex-col gap-3 p-5">
                <div className="flex items-center justify-between gap-2">
                  <Icon className="h-6 w-6 shrink-0 text-sky-400" aria-hidden="true" />
                  <span className="font-mono text-xs font-semibold text-slate-400" dir="ltr">
                    0{index + 1}
                  </span>
                </div>
                <h3 className="text-base font-bold text-white">
                  <BidiText text={pillar.title} />
                </h3>
                <p className="text-sm leading-6 text-slate-300">
                  <BidiText text={pillar.description} />
                </p>
              </Card>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
