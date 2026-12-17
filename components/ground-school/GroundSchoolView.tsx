'use client';

import { useEffect, useState } from 'react';
import { GROUND_SCHOOL_COPY_HE } from '@/lib/ground-school/copy/he';
import { resolveGroundSchoolCopy } from '@/lib/ground-school/copy/resolve-track';
import { useLanguage } from '@/lib/i18n/language-context';
import { useNamespaceCopy } from '@/lib/i18n/use-namespace-copy';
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

/**
 * FAA Ground School (PPL / IFR / CPL) page view.
 * Uses the client-hydrated `ground-school` i18n namespace with Hebrew SSR default so
 * the 6 non-Hebrew dictionaries stay outside the Cloudflare Worker bundle.
 */
export function GroundSchoolView() {
  const { language } = useLanguage();
  const baseCopy = useNamespaceCopy('ground-school', 'he', GROUND_SCHOOL_COPY_HE);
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
      <GroundSchoolRegistrationSection copy={copy} language={language} courseId={courseId} onSelectCourse={selectCourse} />
    </div>
  );
}
