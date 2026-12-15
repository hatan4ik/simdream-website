'use client';

import { ArrowDown, BookOpen, CalendarClock, CreditCard, GraduationCap, MessageSquareText } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { BidiText } from '@/components/ui/BidiText';
import { buttonClassName } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { IntlText } from '@/components/ui/IntlText';
import { GROUND_SCHOOL_INSTRUCTOR } from '@/lib/ground-school/constants';
import type { GroundSchoolCopy } from '@/lib/ground-school/copy/types';
import type { Language } from '@/lib/i18n/languages';
import { formatGroundSchoolTuition } from './format-tuition';

interface GroundSchoolHeroProps {
  copy: GroundSchoolCopy;
  language: Language;
}

export function GroundSchoolHero({ copy, language }: GroundSchoolHeroProps) {
  const formattedTuition = formatGroundSchoolTuition(language);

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

      <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card borderAccent="sky" className="space-y-1.5 p-5">
          <dt className="flex items-center gap-2 text-xs font-semibold text-sky-400">
            <CalendarClock className="h-4 w-4 shrink-0" aria-hidden="true" />
            {copy.stats.durationLabel}
          </dt>
          <dd className="text-2xl font-bold tracking-tight text-white">
            <BidiText text={copy.stats.durationValue} />
          </dd>
        </Card>

        <Card borderAccent="sky" className="space-y-1.5 p-5">
          <dt className="flex items-center gap-2 text-xs font-semibold text-sky-400">
            <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
            {copy.stats.hoursLabel}
          </dt>
          <dd className="text-lg font-bold tracking-tight text-white">
            <BidiText text={copy.stats.hoursValue} />
          </dd>
        </Card>

        <Card borderAccent="amber" className="space-y-1.5 p-5">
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

        <Card borderAccent="emerald" className="space-y-1.5 p-5">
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
