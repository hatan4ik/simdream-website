'use client';

import { GROUND_SCHOOL_COPY_HE } from '@/lib/ground-school/copy/he';
import { useLanguage } from '@/lib/i18n/language-context';
import { useNamespaceCopy } from '@/lib/i18n/use-namespace-copy';
import { GroundSchoolCurriculumOverview } from './GroundSchoolCurriculumOverview';
import { GroundSchoolHero } from './GroundSchoolHero';
import { GroundSchoolMaterialsSection } from './GroundSchoolMaterialsSection';
import { GroundSchoolRegistrationSection } from './GroundSchoolRegistrationSection';
import { GroundSchoolSyllabusSection } from './GroundSchoolSyllabusSection';
import { GroundSchoolWhyUsSection } from './GroundSchoolWhyUsSection';

/**
 * FAA Private Pilot Ground School (8 weeks, 60 classroom hours, GL1–GL16) page view.
 * Uses the client-hydrated `ground-school` i18n namespace with Hebrew SSR default so
 * the 6 non-Hebrew dictionaries stay outside the Cloudflare Worker bundle.
 */
export function GroundSchoolView() {
  const { language } = useLanguage();
  const copy = useNamespaceCopy('ground-school', 'he', GROUND_SCHOOL_COPY_HE);

  return (
    <div className="mx-auto flex w-full max-w-7xl min-w-0 flex-1 flex-col gap-16 px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <GroundSchoolHero copy={copy} language={language} />
      <GroundSchoolWhyUsSection copy={copy} />
      <GroundSchoolCurriculumOverview copy={copy} />
      <GroundSchoolSyllabusSection copy={copy} />
      <GroundSchoolMaterialsSection copy={copy} />
      <GroundSchoolRegistrationSection copy={copy} language={language} />
    </div>
  );
}
