'use client';

import { useEffect, useState } from 'react';
import { FaqAccordion } from '@/components/ui/FaqAccordion';
import { RelatedGuidesSection } from '@/components/seo/RelatedGuidesSection';
import { ProprietaryIpNotice } from '@/components/legal/ProprietaryIpNotice';
import { FACILITY_INFO } from '@/lib/config/facility-info';
import { GROUND_SCHOOL_COPY_HE } from '@/lib/ground-school/copy/he';
import { resolveGroundSchoolCopy } from '@/lib/ground-school/copy/resolve-track';
import type { GroundSchoolCopy } from '@/lib/ground-school/copy/types';
import { useLanguage } from '@/lib/i18n/language-context';
import type { Language } from '@/lib/i18n/languages';
import { localizeInternalHref } from '@/lib/i18n/locale-routing';
import { useNamespaceCopy } from '@/lib/i18n/use-namespace-copy';
import type { ConsentCopy } from '@/lib/legal/consent-copy-he';
import { PAGE_FAQS_COPY_HE } from '@/lib/seo/page-faqs/he';
import type { PageFaqsNamespaceCopy } from '@/lib/seo/page-faqs/types';
import type { RelatedGuideCard } from '@/lib/seo/related-guides';
import { PAGE_SEO_PATHS } from '@/lib/seo/seo-config';
import { siteUrl } from '@/lib/seo/site-routes';
import type { GroundSchoolCourseId, GroundSchoolOfferingId } from '@/types';
import { GroundSchoolCurriculumOverview } from './GroundSchoolCurriculumOverview';
import { GroundSchoolHero } from './GroundSchoolHero';
import { GroundSchoolInstructorSection } from './GroundSchoolInstructorSection';
import { GroundSchoolMaterialsSection } from './GroundSchoolMaterialsSection';
import { GroundSchoolOralPrepSection } from './GroundSchoolOralPrepSection';
import { GroundSchoolRegistrationSection } from './GroundSchoolRegistrationSection';
import { GroundSchoolSyllabusSection } from './GroundSchoolSyllabusSection';
import { GroundSchoolWhyUsSection } from './GroundSchoolWhyUsSection';

function parseOfferingParam(raw: string | null): GroundSchoolOfferingId | null {
  if (raw === 'ppl' || raw === 'ifr' || raw === 'cpl' || raw === 'ppl-oral') return raw;
  return null;
}

function scrollToSection(sectionId: 'register-checkout' | 'enrollment') {
  if (typeof document === 'undefined') return;
  const target = document.getElementById(sectionId);
  if (!target) return;
  const prefersReducedMotion =
    typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  target.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth', block: 'start' });
}

interface GroundSchoolViewProps {
  initialLanguage?: Language;
  initialCopy?: GroundSchoolCopy;
  initialConsentCopy?: ConsentCopy;
  initialOpensInNewTab?: string;
  initialPageFaqs?: PageFaqsNamespaceCopy;
  relatedGuides?: readonly RelatedGuideCard[];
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
  initialPageFaqs,
  relatedGuides,
}: GroundSchoolViewProps) {
  const { language } = useLanguage();
  const baseCopy = useNamespaceCopy(
    'ground-school',
    initialCopy ? (initialLanguage ?? 'he') : 'he',
    initialCopy ?? GROUND_SCHOOL_COPY_HE
  );
  const pageFaqs = useNamespaceCopy(
    'page-faqs',
    initialPageFaqs ? (initialLanguage ?? 'he') : 'he',
    initialPageFaqs ?? PAGE_FAQS_COPY_HE
  );
  const faqSection = pageFaqs.groundSchool;
  const canonicalUrl = siteUrl(
    FACILITY_INFO.primaryDomain,
    localizeInternalHref(PAGE_SEO_PATHS.groundSchool, language)
  );
  const [courseId, setCourseId] = useState<GroundSchoolCourseId>('ppl');
  const [checkoutOfferingId, setCheckoutOfferingId] = useState<GroundSchoolOfferingId>('ppl');

  useEffect(() => {
    const requested = parseOfferingParam(new URLSearchParams(window.location.search).get('course')?.toLowerCase() ?? null);
    if (!requested) return;
    setCheckoutOfferingId(requested);
    if (requested !== 'ppl-oral') setCourseId(requested);
  }, []);

  const syncCourseQueryParam = (next: GroundSchoolOfferingId) => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    if (next === 'ppl') url.searchParams.delete('course');
    else url.searchParams.set('course', next);
    window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`);
  };

  const selectCourse = (next: GroundSchoolCourseId) => {
    setCourseId(next);
    setCheckoutOfferingId(next);
    syncCourseQueryParam(next);
  };

  const selectCheckoutOffering = (next: GroundSchoolOfferingId) => {
    setCheckoutOfferingId(next);
    if (next !== 'ppl-oral') setCourseId(next);
    syncCourseQueryParam(next);
  };

  const handleSelectOralCheckout = () => {
    selectCheckoutOffering('ppl-oral');
    scrollToSection('register-checkout');
  };

  const handleSelectOralInquiry = () => {
    selectCheckoutOffering('ppl-oral');
    scrollToSection('enrollment');
  };

  const copy = resolveGroundSchoolCopy(baseCopy, courseId);

  return (
    <div className="mx-auto flex w-full max-w-7xl min-w-0 flex-1 flex-col gap-16 px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <GroundSchoolHero copy={copy} language={language} courseId={courseId} onSelectCourse={selectCourse} />
      <GroundSchoolWhyUsSection copy={copy} />
      <GroundSchoolInstructorSection copy={copy} />
      <GroundSchoolCurriculumOverview copy={copy} />
      <GroundSchoolSyllabusSection copy={copy} courseId={courseId} />
      <GroundSchoolMaterialsSection copy={copy} courseId={courseId} />
      <GroundSchoolOralPrepSection
        copy={copy.oralPrep}
        language={language}
        onSelectCheckout={handleSelectOralCheckout}
        onSelectInquiry={handleSelectOralInquiry}
      />
      <GroundSchoolRegistrationSection
        copy={copy}
        language={language}
        courseId={checkoutOfferingId}
        onSelectCourse={selectCheckoutOffering}
        initialLanguage={initialLanguage}
        initialConsentCopy={initialConsentCopy}
        initialOpensInNewTab={initialOpensInNewTab}
      />
      <FaqAccordion
        groupName="ground-school-faq"
        id="faq"
        titleId="ground-school-faq-title"
        eyebrow={faqSection.eyebrow}
        title={faqSection.title}
        subtitle={faqSection.subtitle}
        faqs={faqSection.faqs}
        canonicalUrl={canonicalUrl}
        language={language}
        useBidiText
        sectionClassName="scroll-mt-28 max-w-3xl mx-auto space-y-8 pt-4"
      />
      <RelatedGuidesSection guides={relatedGuides} language={language} />
      <ProprietaryIpNotice />
    </div>
  );
}
