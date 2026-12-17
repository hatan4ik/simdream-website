'use client';

import { useEffect, useState } from 'react';
import { BookOpenCheck, ExternalLink, FileText, Library } from 'lucide-react';
import { Badge, type BadgeProps } from '@/components/ui/Badge';
import { BidiText } from '@/components/ui/BidiText';
import { Card } from '@/components/ui/Card';
import { GROUND_SCHOOL_COURSES } from '@/lib/ground-school/constants';
import {
  GROUND_SCHOOL_FAA_REFERENCES,
  GROUND_SCHOOL_READING_PLANS,
  type GroundSchoolReferenceRole,
  type GroundSchoolReferenceTier,
} from '@/lib/ground-school/materials';
import type { GroundSchoolCopy } from '@/lib/ground-school/copy/types';
import type { GroundSchoolCourseId } from '@/types';

interface GroundSchoolMaterialsSectionProps {
  copy: GroundSchoolCopy;
  courseId?: GroundSchoolCourseId;
}

const REFERENCE_TIERS: readonly GroundSchoolReferenceTier[] = [
  'private',
  'instrument',
  'commercial',
  'cfi',
];

const ROLE_BADGE_VARIANT: Record<GroundSchoolReferenceRole, NonNullable<BadgeProps['variant']>> = {
  primary: 'emerald',
  companion: 'amber',
  reference: 'slate',
};

export function GroundSchoolMaterialsSection({ copy, courseId = 'ppl' }: GroundSchoolMaterialsSectionProps) {
  const [activeTier, setActiveTier] = useState<GroundSchoolReferenceTier>(
    GROUND_SCHOOL_COURSES[courseId].referenceTier
  );

  useEffect(() => {
    setActiveTier(GROUND_SCHOOL_COURSES[courseId].referenceTier);
  }, [courseId]);

  const readingPlan = GROUND_SCHOOL_READING_PLANS[courseId];
  const visibleReferences = GROUND_SCHOOL_FAA_REFERENCES.filter((manual) => manual.tier === activeTier);

  return (
    <section id="materials" aria-labelledby="ground-school-materials" className="scroll-mt-28 space-y-10">
      <div className="space-y-3">
        <Badge variant="sky">
          <BidiText text={copy.materialsBadge} />
        </Badge>
        <h2 id="ground-school-materials" className="text-pretty text-3xl font-bold tracking-tight text-white sm:text-4xl">
          <BidiText text={copy.materialsTitle} />
        </h2>
        <p className="max-w-4xl text-pretty text-base leading-7 text-slate-300">
          <BidiText text={copy.materialsSubtitle} />
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {readingPlan.map((assignment) => (
          <Card key={assignment.id} borderAccent="sky" className="flex min-w-0 flex-col justify-between gap-4 p-5">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2" dir="ltr">
                  <span className="font-mono text-xs font-semibold text-sky-400">
                    {assignment.weeksLabel} · {assignment.lessonRange}
                  </span>
                  <Badge variant="amber">{assignment.phakChapters}</Badge>
                </div>
                <BookOpenCheck className="h-4 w-4 shrink-0 text-sky-400" aria-hidden="true" />
              </div>
              <h3 className="text-base font-bold text-white" dir="ltr">
                {assignment.title}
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

      <div className="space-y-5">
        <div className="space-y-2">
          <div className="flex items-center gap-2.5">
            <Library className="h-5 w-5 shrink-0 text-sky-400" aria-hidden="true" />
            <h3 className="text-xl font-bold text-white">
              <BidiText text={copy.materialsReferencesTitle} />
            </h3>
          </div>
          <p className="max-w-4xl text-sm leading-6 text-slate-300">
            <BidiText text={copy.materialsReferencesSubtitle} />
          </p>
        </div>

        <div className="flex flex-wrap gap-2" role="group" aria-label={copy.materialsReferencesTitle}>
          {REFERENCE_TIERS.map((tier) => {
            const active = activeTier === tier;
            return (
              <button
                key={tier}
                type="button"
                aria-pressed={active}
                onClick={() => setActiveTier(tier)}
                className={`min-h-11 rounded-full border px-4 py-2 text-sm font-semibold transition-colors ${
                  active
                    ? 'border-sky-400 bg-sky-500/20 text-white'
                    : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-sky-400/60 hover:text-white'
                }`}
              >
                <BidiText text={copy.materialsTierLabels[tier]} />
              </button>
            );
          })}
        </div>

        <p className="rounded-2xl border border-slate-800 bg-slate-900/50 px-5 py-3.5 text-sm leading-6 text-slate-200">
          <BidiText text={copy.materialsTierDescriptions[activeTier]} />
        </p>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visibleReferences.map((manual) => (
            <a
              key={manual.id}
              href={manual.url}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex min-w-0 flex-col justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/50 p-5 transition-colors hover:border-sky-500/50"
            >
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className="inline-block rounded-md border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 font-mono text-xs font-bold text-sky-400"
                    dir="ltr"
                  >
                    {manual.code}
                  </span>
                  <Badge variant={ROLE_BADGE_VARIANT[manual.role]}>
                    <BidiText text={copy.materialsRoleLabels[manual.role]} />
                  </Badge>
                </div>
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
