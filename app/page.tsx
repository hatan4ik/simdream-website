import React from 'react';
import { HomePageView } from '@/components/home';
import { getServerNamespaceCopy } from '@/lib/i18n/server-namespace';
import { resolveRequestLanguage } from '@/lib/seo/request-locale';

export default async function HomePage() {
  const initialLanguage = await resolveRequestLanguage();
  const initialHeroSpotlightCopy = await getServerNamespaceCopy('hero-spotlight', initialLanguage);
  return (
    <HomePageView
      initialLanguage={initialLanguage}
      initialHeroSpotlightCopy={initialHeroSpotlightCopy}
    />
  );
}
