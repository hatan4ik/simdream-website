'use client';

import { CalendarDays, MapPin, Monitor, ShieldCheck } from 'lucide-react';
import type { GroundSchoolCopy } from '@/lib/ground-school/copy/types';
import type { Language } from '@/lib/i18n/languages';
import type { ConsentCopy } from '@/lib/legal/consent-copy-he';
import type { GroundSchoolOfferingId } from '@/types';
import { GroundSchoolCheckoutCard } from './GroundSchoolCheckoutCard';
import { GroundSchoolInquiryCard } from './GroundSchoolInquiryCard';

interface GroundSchoolRegistrationSectionProps {
  copy: GroundSchoolCopy;
  language: Language;
  courseId?: GroundSchoolOfferingId;
  onSelectCourse?: (courseId: GroundSchoolOfferingId) => void;
  initialLanguage?: Language;
  initialConsentCopy?: ConsentCopy;
  initialOpensInNewTab?: string;
}

const formatIcons = [Monitor, MapPin, CalendarDays] as const;

export function GroundSchoolRegistrationSection({
  copy,
  language,
  courseId = 'ppl',
  onSelectCourse,
  initialLanguage,
  initialConsentCopy,
  initialOpensInNewTab,
}: GroundSchoolRegistrationSectionProps) {
  return (
    <div className="space-y-10">
      <section aria-labelledby="ground-school-format" className="space-y-5">
        <h2 id="ground-school-format" className="text-pretty text-2xl font-bold tracking-tight text-white sm:text-3xl">
          {copy.formatTitle}
        </h2>
        <ul className="grid gap-3 sm:grid-cols-3">
          {copy.formatItems.map((item, index) => {
            const Icon = formatIcons[index % formatIcons.length]!;
            return (
              <li
                key={item}
                className="flex min-h-16 items-center gap-3 rounded-2xl border border-slate-800 bg-slate-900/50 p-4 text-sm font-semibold text-slate-100"
              >
                <Icon className="h-5 w-5 shrink-0 text-sky-400" aria-hidden="true" />
                <span>{item}</span>
              </li>
            );
          })}
        </ul>
      </section>

      <div className="grid min-w-0 items-start gap-6 lg:grid-cols-2">
        <GroundSchoolCheckoutCard
          copy={copy}
          language={language}
          courseId={courseId}
          onSelectCourse={onSelectCourse}
          initialLanguage={initialLanguage}
          initialConsentCopy={initialConsentCopy}
          initialOpensInNewTab={initialOpensInNewTab}
        />
        <GroundSchoolInquiryCard copy={copy} courseId={courseId} />
      </div>

      <aside
        aria-labelledby="ground-school-disclosure"
        className="flex gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-5 text-sm leading-6 text-amber-100"
      >
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" aria-hidden="true" />
        <div>
          <h3 id="ground-school-disclosure" className="font-semibold">
            {copy.disclosureTitle}
          </h3>
          <p className="mt-1 text-amber-100/90">{copy.disclosure}</p>
        </div>
      </aside>
    </div>
  );
}
