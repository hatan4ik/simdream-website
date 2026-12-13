import React from 'react';
import { ExperiencesView } from '@/components/experiences/ExperiencesView';
import { getServerNamespaceCopy } from '@/lib/i18n/server-namespace';
import { resolveRequestLanguage } from '@/lib/seo/request-locale';

export default async function ExperiencesPage() {
  const initialLanguage = await resolveRequestLanguage();
  const initialExperiencesCopy = getServerNamespaceCopy('experiences', initialLanguage);
  const initialSubscriptionPassesCopy = getServerNamespaceCopy('subscription-passes', initialLanguage);
  return (
    <ExperiencesView
      initialLanguage={initialLanguage}
      initialExperiencesCopy={initialExperiencesCopy}
      initialSubscriptionPassesCopy={initialSubscriptionPassesCopy}
    />
  );
}
