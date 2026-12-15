'use client';

import { useState } from 'react';
import { BookOpenCheck, ExternalLink, FileText, Library } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { BidiText } from '@/components/ui/BidiText';
import { Card } from '@/components/ui/Card';
import {
  GROUND_SCHOOL_FAA_REFERENCES,
  GROUND_SCHOOL_READING_ASSIGNMENTS,
} from '@/lib/ground-school/materials';
import type { GroundSchoolCopy } from '@/lib/ground-school/copy/types';

interface GroundSchoolMaterialsSectionProps {
  copy: GroundSchoolCopy;
}

export function GroundSchoolMaterialsSection({ copy }: GroundSchoolMaterialsSectionProps) {
  const [activeTrack, setActiveTrack] = useState<'ppl' | 'cfi-foi'>('ppl');
  const assignments = GROUND_SCHOOL_READING_ASSIGNMENTS.filter((item) => item.track === activeTrack);

  return (
    <section id="materials" aria-labelledby="ground-school-materials" className="scroll-mt-28 space-y-8">
      <div className="space-y-3">
        <Badge variant="sky">{copy.materialsBadge}</Badge>
        <h2 id="ground-school-materials" className="text-pretty text-3xl font-bold tracking-tight text-white sm:text-4xl">
          <BidiText text={copy.materialsTitle} />
        </h2>
        <p className="max-w-4xl text-pretty text-base leading-7 text-slate-300">
          <BidiText text={copy.materialsSubtitle} />
        </p>
      </div>

      <div className="flex flex-wrap gap-2" role="tablist" aria-label={copy.materialsTitle}>
        <button
          type="button"
          role="tab"
          aria-selected={activeTrack === 'ppl'}
          onClick={() => setActiveTrack('ppl')}
          className={`min-h-11 rounded-full border px-4 py-2 text-sm font-semibold transition-colors ${
            activeTrack === 'ppl'
              ? 'border-sky-400 bg-sky-500/20 text-white'
              : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-sky-400/60 hover:text-white'
          }`}
        >
          <BidiText text={copy.materialsTrackPpl} />
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTrack === 'cfi-foi'}
          onClick={() => setActiveTrack('cfi-foi')}
          className={`min-h-11 rounded-full border px-4 py-2 text-sm font-semibold transition-colors ${
            activeTrack === 'cfi-foi'
              ? 'border-sky-400 bg-sky-500/20 text-white'
              : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-sky-400/60 hover:text-white'
          }`}
        >
          <BidiText text={copy.materialsTrackCfi} />
        </button>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {assignments.map((assignment) => (
          <Card key={assignment.id} borderAccent="sky" className="flex flex-col justify-between gap-4 p-5">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-semibold text-sky-400" dir="ltr">
                  {assignment.stageLabel}
                </span>
                <BookOpenCheck className="h-4 w-4 shrink-0 text-sky-400" aria-hidden="true" />
              </div>
              <h3 className="text-base font-bold text-white" dir="ltr">
                {assignment.lessonLabel}
              </h3>
              <ul className="space-y-1.5" dir="ltr">
                {assignment.topics.map((topic) => (
                  <li key={topic} className="flex items-start gap-2 text-sm leading-6 text-slate-300">
                    <FileText className="mt-1 h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                    <span>{topic}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-1.5 border-t border-slate-800 pt-3">
              <p className="text-xs font-semibold text-amber-300">{copy.materialsReadingLabel}</p>
              <ul className="space-y-1" dir="ltr">
                {assignment.references.map((ref) => (
                  <li key={ref} className="font-mono text-xs leading-5 text-slate-200">
                    {ref}
                  </li>
                ))}
              </ul>
            </div>
          </Card>
        ))}
      </div>

      <div className="space-y-4">
        <div className="flex items-center gap-2.5">
          <Library className="h-5 w-5 text-sky-400" aria-hidden="true" />
          <h3 className="text-xl font-bold text-white">{copy.materialsReferencesTitle}</h3>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {GROUND_SCHOOL_FAA_REFERENCES.map((manual) => (
            <a
              key={manual.code}
              href={manual.url}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex flex-col justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/50 p-5 transition-colors hover:border-sky-500/50"
            >
              <div className="space-y-2">
                <span className="inline-block rounded-md border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 font-mono text-xs font-bold text-sky-400" dir="ltr">
                  {manual.code}
                </span>
                <h4 className="text-sm font-bold text-white group-hover:text-sky-300" dir="ltr">
                  {manual.title}
                </h4>
                <p className="text-xs leading-6 text-slate-300" dir="ltr">
                  {manual.scope}
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-400">
                {copy.materialsOpenManual}
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}
