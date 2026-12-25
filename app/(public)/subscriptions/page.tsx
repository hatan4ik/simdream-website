import React from 'react';
import type { Metadata } from 'next';
import { SubscriptionsView } from '@/components/subscriptions/SubscriptionsView';
import { getServerNamespaceCopy } from '@/lib/i18n/server-namespace';
import { buildLocalizedPageMetadata, resolveRequestLanguage } from '@/lib/seo/request-locale';

export async function generateMetadata(): Promise<Metadata> {
  return buildLocalizedPageMetadata('subscriptions');
}

export default async function SubscriptionsPage() {
  const initialLanguage = await resolveRequestLanguage();
  const [initialCopy, initialPassesCopy, initialConsentCopy, initialWorldTourCopy] = await Promise.all([
    getServerNamespaceCopy('subscriptions', initialLanguage),
    getServerNamespaceCopy('subscription-passes', initialLanguage),
    getServerNamespaceCopy('legal-consent', initialLanguage),
    getServerNamespaceCopy('world-tour-80', initialLanguage),
  ]);
  return (
    <SubscriptionsView
      initialLanguage={initialLanguage}
      initialCopy={initialCopy}
      initialPassesCopy={initialPassesCopy}
      initialConsentCopy={initialConsentCopy}
      initialWorldTourCopy={initialWorldTourCopy}
    />
  );
}
