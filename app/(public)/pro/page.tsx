import React from 'react';
import type { Metadata } from 'next';
import { getServerNamespaceCopy } from '@/lib/i18n/server-namespace';
import { getRelatedGuidesForPage } from '@/lib/seo/related-guides';
import { buildLocalizedPageMetadata, resolveRequestLanguage } from '@/lib/seo/request-locale';
import { ProSessionsView } from '@/components/pro/ProSessionsView';

export async function generateMetadata(): Promise<Metadata> {
  return buildLocalizedPageMetadata('pro');
}

export default async function ProPage() {
  const initialLanguage = await resolveRequestLanguage();
  const [initialCopy, initialPassesCopy, initialConsentCopy, initialPageFaqs, relatedGuides] = await Promise.all([
    getServerNamespaceCopy('pro', initialLanguage),
    getServerNamespaceCopy('subscription-passes', initialLanguage),
    getServerNamespaceCopy('legal-consent', initialLanguage),
    getServerNamespaceCopy('page-faqs', initialLanguage),
    getRelatedGuidesForPage('pro', initialLanguage),
  ]);
  return (
    <div data-typography="technical">
      <ProSessionsView
        initialLanguage={initialLanguage}
        initialCopy={initialCopy}
        initialPassesCopy={initialPassesCopy}
        initialConsentCopy={initialConsentCopy}
        initialPageFaqs={initialPageFaqs}
        relatedGuides={relatedGuides}
      />
    </div>
  );
}
