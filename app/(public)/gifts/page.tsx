import React from 'react';
import { GiftVouchersView } from '@/components/vouchers/GiftVouchersView';
import { getServerNamespaceCopy } from '@/lib/i18n/server-namespace';
import { getRelatedGuidesForPage } from '@/lib/seo/related-guides';
import { resolveRequestLanguage } from '@/lib/seo/request-locale';

export default async function GiftVouchersPage() {
  const initialLanguage = await resolveRequestLanguage();
  const [initialPageFaqs, initialConsentCopy, initialSchedulerCopy, relatedGuides] = await Promise.all([
    getServerNamespaceCopy('page-faqs', initialLanguage),
    getServerNamespaceCopy('legal-consent', initialLanguage),
    getServerNamespaceCopy('booking-scheduler', initialLanguage),
    getRelatedGuidesForPage('vouchers', initialLanguage),
  ]);
  return (
    <GiftVouchersView
      initialLanguage={initialLanguage}
      initialPageFaqs={initialPageFaqs}
      initialConsentCopy={initialConsentCopy}
      initialSchedulerCopy={initialSchedulerCopy}
      relatedGuides={relatedGuides}
    />
  );
}
