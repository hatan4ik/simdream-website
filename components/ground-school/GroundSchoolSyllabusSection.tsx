'use client';

import { useEffect, useState } from 'react';
import { BookMarked, CheckCircle2, Clock } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { BidiText } from '@/components/ui/BidiText';
import { GROUND_SCHOOL_COURSES } from '@/lib/ground-school/constants';
import {
  GROUND_SCHOOL_CURRICULA,
  type GroundSchoolLesson,
  type GroundSchoolTopicCategory,
} from '@/lib/ground-school/curriculum';
import type { GroundSchoolCopy } from '@/lib/ground-school/copy/types';
import type { GroundSchoolCourseId } from '@/types';

interface GroundSchoolSyllabusSectionProps {
  copy: GroundSchoolCopy;
  courseId?: GroundSchoolCourseId;
}

const CATEGORIES: readonly GroundSchoolTopicCategory[] = [
  'regulations',
  'aerodynamics',
  'systems',
  'performance',
  'operations',
  'weather',
  'human-factors',
  'navigation',
];

function groupByWeek(
  lessons: readonly GroundSchoolLesson[],
  totalWeeks: number
): Array<{ week: number; hours: number; lessons: GroundSchoolLesson[] }> {
  const byWeek = new Map<number, GroundSchoolLesson[]>();
  for (const lesson of lessons) {
    const bucket = byWeek.get(lesson.week) ?? [];
    bucket.push(lesson);
    byWeek.set(lesson.week, bucket);
  }
  return Array.from({ length: totalWeeks }, (_, index) => index + 1)
    .map((week) => {
      const weekLessons = byWeek.get(week) ?? [];
      const hours = weekLessons.reduce((sum, item) => sum + item.academicHours, 0);
      return { week, hours, lessons: weekLessons };
    })
    .filter((group) => group.lessons.length > 0);
}

export function GroundSchoolSyllabusSection({ copy, courseId = 'ppl' }: GroundSchoolSyllabusSectionProps) {
  const [selectedCategory, setSelectedCategory] = useState<'all' | GroundSchoolTopicCategory>('all');

  useEffect(() => {
    setSelectedCategory('all');
  }, [courseId]);

  const courseMeta = GROUND_SCHOOL_COURSES[courseId];
  const allLessons = GROUND_SCHOOL_CURRICULA[courseId];
  const availableCategories = CATEGORIES.filter((cat) => allLessons.some((lesson) => lesson.category === cat));

  const filteredLessons =
    selectedCategory === 'all'
      ? allLessons
      : allLessons.filter((lesson) => lesson.category === selectedCategory);

  const weekGroups = groupByWeek(filteredLessons, courseMeta.durationWeeks);
  const visibleHours = filteredLessons.reduce((sum, lesson) => sum + lesson.academicHours, 0);

  return (
    <section
      id="syllabus"
      aria-labelledby="ground-school-syllabus"
      className="scroll-mt-28 space-y-6 rounded-3xl border border-slate-800 bg-slate-900/40 p-6 sm:p-8"
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-3">
          <Badge variant="amber">
            <BidiText text={copy.syllabusBadge} />
          </Badge>
          <h2 id="ground-school-syllabus" className="text-pretty text-3xl font-bold tracking-tight text-white sm:text-4xl">
            <BidiText text={copy.syllabusTitle} />
          </h2>
          <p className="max-w-4xl text-pretty text-base leading-7 text-slate-300">
            <BidiText text={copy.syllabusSubtitle} />
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-2xl border border-sky-500/30 bg-sky-500/10 px-4 py-2.5 text-sm font-semibold text-white">
          <Clock className="h-4 w-4 text-sky-400" aria-hidden="true" />
          <span>{copy.syllabusTotalLabel}:</span>
          <bdi dir="ltr" className="font-mono text-sky-400">
            {visibleHours}/{courseMeta.academicHours}
            {copy.syllabusHoursUnit}
          </bdi>
        </div>
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label={copy.syllabusTopicCol}>
        <button
          type="button"
          onClick={() => setSelectedCategory('all')}
          aria-pressed={selectedCategory === 'all'}
          className={`min-h-10 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
            selectedCategory === 'all'
              ? 'border-sky-400 bg-sky-500/20 text-white'
              : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-sky-400/60 hover:text-white'
          }`}
        >
          <BidiText text={copy.syllabusAllFilter} />
        </button>
        {availableCategories.map((category) => {
          const active = selectedCategory === category;
          return (
            <button
              key={category}
              type="button"
              onClick={() => setSelectedCategory(category)}
              aria-pressed={active}
              className={`min-h-10 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                active
                  ? 'border-sky-400 bg-sky-500/20 text-white'
                  : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-sky-400/60 hover:text-white'
              }`}
            >
              <BidiText text={copy.syllabusCategoryLabels[category]} />
            </button>
          );
        })}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {weekGroups.map(({ week, hours, lessons }) => (
          <article
            key={week}
            className="flex min-w-0 flex-col gap-4 rounded-2xl border border-slate-800 bg-slate-950 p-5"
          >
            <header className="flex items-center justify-between gap-3 border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex h-8 min-w-8 items-center justify-center rounded-lg bg-sky-500/15 px-2 font-mono text-xs font-bold text-sky-400">
                  <bdi dir="ltr">W{week}</bdi>
                </span>
                <h3 className="text-lg font-bold text-white">
                  {copy.syllabusWeekPrefix} <bdi dir="ltr">{week}</bdi>
                </h3>
              </div>
              <span className="rounded-full border border-slate-700 bg-slate-900/60 px-3 py-1 font-mono text-xs font-semibold text-slate-200">
                <bdi dir="ltr">
                  {hours} {copy.syllabusHoursUnit}
                </bdi>
              </span>
            </header>

            <div className="space-y-4">
              {lessons.map((lesson) => (
                <div
                  key={lesson.code}
                  className="space-y-2.5 rounded-xl border border-slate-800 bg-slate-900/50 p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 font-mono text-xs font-bold text-sky-400">
                        <bdi dir="ltr">{lesson.code}</bdi>
                      </span>
                      <h4 className="text-base font-bold text-white" dir="ltr">
                        {lesson.title}
                      </h4>
                    </div>
                    <span className="font-mono text-xs font-semibold text-emerald-400">
                      <bdi dir="ltr">
                        {lesson.academicHours} {copy.syllabusHoursUnit}
                      </bdi>
                    </span>
                  </div>

                  <ul className="grid gap-1.5 sm:grid-cols-2" dir="ltr">
                    {lesson.topics.map((topic) => (
                      <li key={topic} className="flex items-start gap-2 text-xs leading-5 text-slate-300">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-400" aria-hidden="true" />
                        <span>{topic}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400">
                      <BookMarked className="h-3 w-3 text-amber-400" aria-hidden="true" />
                      {copy.syllabusRefsLabel}:
                    </span>
                    {lesson.faaRefs.map((ref) => (
                      <span
                        key={ref}
                        dir="ltr"
                        className="rounded-md border border-slate-700 bg-slate-950 px-2 py-0.5 font-mono text-[11px] text-slate-300"
                      >
                        {ref}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
