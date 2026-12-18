import React from 'react';
import { GiftVouchersView } from '@/components/vouchers/GiftVouchersView';
import { getServerNamespaceCopy } from '@/lib/i18n/server-namespace';
import { resolveRequestLanguage } from '@/lib/seo/request-locale';

export default async function GiftVouchersPage() {
  const initialLanguage = await resolveRequestLanguage();
  const initialPageFaqs = await getServerNamespaceCopy('page-faqs', initialLanguage);
  return (
    <GiftVouchersView
      initialLanguage={initialLanguage}
      initialPageFaqs={initialPageFaqs}
    />
  );
}
