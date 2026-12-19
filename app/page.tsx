import React from 'react';
import type { Metadata } from 'next';
import { HomePageView } from '@/components/home';
import { getServerNamespaceCopy } from '@/lib/i18n/server-namespace';
import { buildLocalizedPageMetadata, resolveRequestLanguage } from '@/lib/seo/request-locale';

export async function generateMetadata(): Promise<Metadata> {
  const base = await buildLocalizedPageMetadata('home');
  return {
    ...base,
    other: {
      ...(base.other as Record<string, string | number | (string | number)[]>),
      'apple-mobile-web-app-capable': 'yes',
    },
  };
}

export default async function HomePage() {
  const initialLanguage = await resolveRequestLanguage();
  const [initialHeroSpotlightCopy, initialHomeReadoutsCopy, initialExperiencesCopy] = await Promise.all([
    getServerNamespaceCopy('hero-spotlight', initialLanguage),
    getServerNamespaceCopy('home-readouts', initialLanguage),
    getServerNamespaceCopy('experiences', initialLanguage),
  ]);
  return (
    <HomePageView
      initialLanguage={initialLanguage}
      initialHeroSpotlightCopy={initialHeroSpotlightCopy}
      initialHomeReadoutsCopy={initialHomeReadoutsCopy}
      initialWorldTrioModalCopy={initialExperiencesCopy.modal}
    />
  );
}
