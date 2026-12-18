import React from 'react';
import { WorkshopsView } from '@/components/workshops/WorkshopsView';
import { getServerNamespaceCopy } from '@/lib/i18n/server-namespace';
import { resolveRequestLanguage } from '@/lib/seo/request-locale';

export default async function WorkshopsPage() {
  const initialLanguage = await resolveRequestLanguage();
  const initialPageFaqs = await getServerNamespaceCopy('page-faqs', initialLanguage);
  return (
    <WorkshopsView
      initialLanguage={initialLanguage}
      initialPageFaqs={initialPageFaqs}
    />
  );
}
