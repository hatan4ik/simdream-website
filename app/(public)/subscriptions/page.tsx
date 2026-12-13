import React from 'react';
import { SubscriptionsView } from '@/components/subscriptions/SubscriptionsView';
import { getServerNamespaceCopy } from '@/lib/i18n/server-namespace';
import { resolveRequestLanguage } from '@/lib/seo/request-locale';

export default async function SubscriptionsPage() {
  const initialLanguage = await resolveRequestLanguage();
  const initialCopy = getServerNamespaceCopy('subscriptions', initialLanguage);
  const initialPassesCopy = getServerNamespaceCopy('subscription-passes', initialLanguage);
  return (
    <SubscriptionsView
      initialLanguage={initialLanguage}
      initialCopy={initialCopy}
      initialPassesCopy={initialPassesCopy}
    />
  );
}
