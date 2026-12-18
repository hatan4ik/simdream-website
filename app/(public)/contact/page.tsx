import React from 'react';
import { ContactPageView } from '@/components/contact/ContactPageView';
import { getServerNamespaceCopy } from '@/lib/i18n/server-namespace';
import { resolveRequestLanguage } from '@/lib/seo/request-locale';

export default async function ContactPage() {
  const initialLanguage = await resolveRequestLanguage();
  const initialCopy = await getServerNamespaceCopy('contact', initialLanguage);
  return <ContactPageView initialLanguage={initialLanguage} initialCopy={initialCopy} />;
}
