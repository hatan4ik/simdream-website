'use client';

import { useEffect, useState } from 'react';
import { GROUND_SCHOOL_COPY_HE } from '@/lib/ground-school/copy/he';
import { resolveGroundSchoolCopy } from '@/lib/ground-school/copy/resolve-track';
import type { GroundSchoolCopy } from '@/lib/ground-school/copy/types';
import { useLanguage } from '@/lib/i18n/language-context';
import type { Language } from '@/lib/i18n/languages';
import { useNamespaceCopy } from '@/lib/i18n/use-namespace-copy';
import type { ConsentCopy } from '@/lib/legal/consent-copy-he';
import type { GroundSchoolCourseId } from '@/types';
import { GroundSchoolCurriculumOverview } from './GroundSchoolCurriculumOverview';
import { GroundSchoolHero } from './GroundSchoolHero';
import { GroundSchoolMaterialsSection } from './GroundSchoolMaterialsSection';
import { GroundSchoolRegistrationSection } from './GroundSchoolRegistrationSection';
import { GroundSchoolSyllabusSection } from './GroundSchoolSyllabusSection';
import { GroundSchoolWhyUsSection } from './GroundSchoolWhyUsSection';

function parseCourseParam(raw: string | null): GroundSchoolCourseId | null {
  if (raw === 'ppl' || raw === 'ifr' || raw === 'cpl') return raw;
  return null;
}

interface GroundSchoolViewProps {
  initialLanguage?: Language;
  initialCopy?: GroundSchoolCopy;
  initialConsentCopy?: ConsentCopy;
  initialOpensInNewTab?: string;
}

/**
 * FAA Ground School (PPL / IFR / CPL) page view.
 * Uses the SSR-resolved `ground-school` slice when passed from `app/(public)/ground-school/page.tsx`,
 * falling back to Hebrew when omitted in standalone unit tests so non-Hebrew TS dictionaries stay
 * outside the Cloudflare Worker bundle.
 */
export function GroundSchoolView({
  initialLanguage,
  initialCopy,
  initialConsentCopy,
  initialOpensInNewTab,
}: GroundSchoolViewProps) {
  const { language } = useLanguage();
  const baseCopy = useNamespaceCopy(
    'ground-school',
    initialCopy ? (initialLanguage ?? 'he') : 'he',
    initialCopy ?? GROUND_SCHOOL_COPY_HE
  );
  const [courseId, setCourseId] = useState<GroundSchoolCourseId>('ppl');

  useEffect(() => {
    const requested = parseCourseParam(new URLSearchParams(window.location.search).get('course')?.toLowerCase() ?? null);
    if (requested) setCourseId(requested);
  }, []);

  const selectCourse = (next: GroundSchoolCourseId) => {
    setCourseId(next);
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    if (next === 'ppl') url.searchParams.delete('course');
    else url.searchParams.set('course', next);
    window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`);
  };

  const copy = resolveGroundSchoolCopy(baseCopy, courseId);

  return (
    <div className="mx-auto flex w-full max-w-7xl min-w-0 flex-1 flex-col gap-16 px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <GroundSchoolHero copy={copy} language={language} courseId={courseId} onSelectCourse={selectCourse} />
      <GroundSchoolWhyUsSection copy={copy} />
      <GroundSchoolCurriculumOverview copy={copy} />
      <GroundSchoolSyllabusSection copy={copy} courseId={courseId} />
      <GroundSchoolMaterialsSection copy={copy} courseId={courseId} />
      <GroundSchoolRegistrationSection
        copy={copy}
        language={language}
        courseId={courseId}
        onSelectCourse={selectCourse}
        initialLanguage={initialLanguage}
        initialConsentCopy={initialConsentCopy}
        initialOpensInNewTab={initialOpensInNewTab}
      />
    </div>
  );
}
