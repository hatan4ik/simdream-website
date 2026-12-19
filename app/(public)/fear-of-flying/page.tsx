import React from 'react';
import type { Metadata } from 'next';
import { getServerNamespaceCopy } from '@/lib/i18n/server-namespace';
import { getRelatedGuidesForPage } from '@/lib/seo/related-guides';
import { buildLocalizedPageMetadata, resolveRequestLanguage } from '@/lib/seo/request-locale';
import { FearOfFlyingView } from '@/components/fear-of-flying/FearOfFlyingView';

export async function generateMetadata(): Promise<Metadata> {
  return buildLocalizedPageMetadata('fearOfFlying');
}

export default async function FearOfFlyingPage() {
  const initialLanguage = await resolveRequestLanguage();
  const [initialCopy, initialPageFaqs, relatedGuides] = await Promise.all([
    getServerNamespaceCopy('fear-of-flying', initialLanguage),
    getServerNamespaceCopy('page-faqs', initialLanguage),
    getRelatedGuidesForPage('fearOfFlying', initialLanguage),
  ]);
  return (
    <FearOfFlyingView
      initialLanguage={initialLanguage}
      initialCopy={initialCopy}
      initialPageFaqs={initialPageFaqs}
      relatedGuides={relatedGuides}
    />
  );
}
