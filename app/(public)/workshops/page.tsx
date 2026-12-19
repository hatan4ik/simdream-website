import React from 'react';
import { WorkshopsView } from '@/components/workshops/WorkshopsView';
import { getServerNamespaceCopy } from '@/lib/i18n/server-namespace';
import { getRelatedGuidesForPage } from '@/lib/seo/related-guides';
import { resolveRequestLanguage } from '@/lib/seo/request-locale';

export default async function WorkshopsPage() {
  const initialLanguage = await resolveRequestLanguage();
  const [initialPageFaqs, relatedGuides] = await Promise.all([
    getServerNamespaceCopy('page-faqs', initialLanguage),
    getRelatedGuidesForPage('workshops', initialLanguage),
  ]);
  return (
    <WorkshopsView
      initialLanguage={initialLanguage}
      initialPageFaqs={initialPageFaqs}
      relatedGuides={relatedGuides}
    />
  );
}
