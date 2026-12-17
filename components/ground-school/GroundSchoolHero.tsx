'use client';

import { ArrowDown, BookOpen, CalendarClock, CreditCard, GraduationCap, MessageSquareText } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { BidiText } from '@/components/ui/BidiText';
import { buttonClassName } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { IntlText } from '@/components/ui/IntlText';
import { GROUND_SCHOOL_COURSE_IDS, GROUND_SCHOOL_INSTRUCTOR } from '@/lib/ground-school/constants';
import type { GroundSchoolCopy } from '@/lib/ground-school/copy/types';
import type { Language } from '@/lib/i18n/languages';
import type { GroundSchoolCourseId } from '@/types';
import { formatGroundSchoolTuition } from './format-tuition';

interface GroundSchoolHeroProps {
  copy: GroundSchoolCopy;
  language: Language;
  courseId?: GroundSchoolCourseId;
  onSelectCourse?: (courseId: GroundSchoolCourseId) => void;
}

export function GroundSchoolHero({
  copy,
  language,
  courseId = 'ppl',
  onSelectCourse,
}: GroundSchoolHeroProps) {
  const formattedTuition = formatGroundSchoolTuition(language, courseId);

  return (
    <section aria-labelledby="ground-school-title" className="space-y-10">
      <div className="mx-auto max-w-4xl text-center">
        <Badge variant="sky">
          <BidiText text={copy.heroBadge} />
        </Badge>
        <h1
          id="ground-school-title"
          className="mt-5 text-pretty text-4xl font-bold tracking-tight text-white sm:text-6xl"
        >
          <BidiText text={copy.heroTitle} />
        </h1>
        <p className="mx-auto mt-5 max-w-3xl text-pretty text-base leading-8 text-slate-300 sm:text-lg">
          <BidiText text={copy.heroSubtitle} />
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <a
            href="#register-checkout"
            data-ui-control="button"
            data-button-variant="primary"
            className={buttonClassName('primary', 'lg')}
          >
            <CreditCard className="h-4 w-4" aria-hidden="true" />
            {copy.heroPrimaryCta}
          </a>
          <a
            href="#syllabus"
            data-ui-control="button"
            data-button-variant="secondary"
            className={buttonClassName('secondary', 'lg')}
          >
            <BookOpen className="h-4 w-4" aria-hidden="true" />
            {copy.heroSecondaryCta}
            <ArrowDown className="h-4 w-4" aria-hidden="true" />
          </a>
          <a
            href="#enrollment"
            data-ui-control="button"
            data-button-variant="ghost"
            className={buttonClassName('ghost', 'md')}
          >
            <MessageSquareText className="h-4 w-4" aria-hidden="true" />
            {copy.heroInquiryCta}
          </a>
        </div>
      </div>

      {onSelectCourse && (
        <div className="space-y-3">
          <p className="text-center text-xs font-semibold tracking-wider text-sky-400 uppercase">
            <BidiText text={copy.courseSelectorLabel} />
          </p>
          <div
            className="grid gap-3 md:grid-cols-3"
            role="group"
            aria-label={copy.courseSelectorLabel}
          >
            {GROUND_SCHOOL_COURSE_IDS.map((id) => {
              const active = id === courseId;
              const tab = copy.courseTabs[id];
              const tabPrice = formatGroundSchoolTuition(language, id);
              return (
                <button
                  key={id}
                  type="button"
                  data-testid={`ground-school-course-${id}`}
                  aria-pressed={active}
                  onClick={() => onSelectCourse(id)}
                  className={`flex min-w-0 flex-col justify-between gap-2 rounded-2xl border p-4 text-start transition-colors ${
                    active
                      ? 'border-sky-400 bg-sky-500/20 text-white'
                      : 'border-slate-800 bg-slate-900/50 text-slate-300 hover:border-sky-400/60 hover:text-white'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-base font-bold text-white">
                      <BidiText text={tab.tabLabel} />
                    </span>
                    <bdi dir="ltr" className="font-mono text-sm font-bold text-emerald-400">
                      <IntlText>{tabPrice}</IntlText>
                    </bdi>
                  </div>
                  <span className="font-mono text-xs font-semibold text-sky-400">
                    <BidiText text={tab.tabMeta} />
                  </span>
                  <span className="text-xs leading-5 text-slate-300">
                    <BidiText text={tab.tabSummary} />
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card borderAccent="sky" className="min-w-0 space-y-1.5 p-5">
          <dt className="flex items-center gap-2 text-xs font-semibold text-sky-400">
            <CalendarClock className="h-4 w-4 shrink-0" aria-hidden="true" />
            {copy.stats.durationLabel}
          </dt>
          <dd className="text-2xl font-bold tracking-tight text-white">
            <BidiText text={copy.stats.durationValue} />
          </dd>
        </Card>

        <Card borderAccent="sky" className="min-w-0 space-y-1.5 p-5">
          <dt className="flex items-center gap-2 text-xs font-semibold text-sky-400">
            <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
            {copy.stats.hoursLabel}
          </dt>
          <dd className="text-lg font-bold tracking-tight text-white">
            <BidiText text={copy.stats.hoursValue} />
          </dd>
        </Card>

        <Card borderAccent="amber" className="min-w-0 space-y-1.5 p-5">
          <dt className="flex items-center gap-2 text-xs font-semibold text-amber-400">
            <GraduationCap className="h-4 w-4 shrink-0" aria-hidden="true" />
            {copy.stats.instructorLabel}
          </dt>
          <dd className="space-y-0.5">
            <p className="text-base font-bold text-white" dir="ltr">
              {GROUND_SCHOOL_INSTRUCTOR.name}
            </p>
            <p className="font-mono text-xs font-semibold text-sky-400" dir="ltr">
              {GROUND_SCHOOL_INSTRUCTOR.credentials}
            </p>
            <p className="text-xs leading-5 text-slate-400">{copy.stats.instructorRole}</p>
          </dd>
        </Card>

        <Card borderAccent="emerald" className="min-w-0 space-y-1.5 p-5">
          <dt className="flex items-center gap-2 text-xs font-semibold text-emerald-400">
            <CreditCard className="h-4 w-4 shrink-0" aria-hidden="true" />
            {copy.stats.tuitionLabel}
          </dt>
          <dd className="space-y-0.5">
            <p className="text-2xl font-bold tracking-tight text-white">
              <bdi dir="ltr">
                <IntlText>{formattedTuition}</IntlText>
              </bdi>
            </p>
            <p className="text-xs leading-5 text-slate-400">
              <BidiText text={copy.stats.tuitionNote} />
            </p>
          </dd>
        </Card>
      </dl>
    </section>
  );
}
