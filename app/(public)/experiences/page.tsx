import React from 'react';
import type { Metadata } from 'next';
import { ExperiencesView } from '@/components/experiences/ExperiencesView';
import { getServerNamespaceCopy } from '@/lib/i18n/server-namespace';
import { getRelatedGuidesForPage } from '@/lib/seo/related-guides';
import { buildLocalizedPageMetadata, resolveRequestLanguage } from '@/lib/seo/request-locale';

export async function generateMetadata(): Promise<Metadata> {
  return buildLocalizedPageMetadata('experiences');
}

export default async function ExperiencesPage() {
  const initialLanguage = await resolveRequestLanguage();
  const [initialExperiencesCopy, initialSubscriptionPassesCopy, initialPageFaqs, relatedGuides] = await Promise.all([
    getServerNamespaceCopy('experiences', initialLanguage),
    getServerNamespaceCopy('subscription-passes', initialLanguage),
    getServerNamespaceCopy('page-faqs', initialLanguage),
    getRelatedGuidesForPage('experiences', initialLanguage),
  ]);
  return (
    <ExperiencesView
      initialLanguage={initialLanguage}
      initialExperiencesCopy={initialExperiencesCopy}
      initialSubscriptionPassesCopy={initialSubscriptionPassesCopy}
      initialPageFaqs={initialPageFaqs}
      relatedGuides={relatedGuides}
    />
  );
}
