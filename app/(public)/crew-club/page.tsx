import React from 'react';
import type { Metadata } from 'next';
import { CrewClubView } from '@/components/crew-club';
import { getServerNamespaceCopy } from '@/lib/i18n/server-namespace';
import { buildLocalizedPageMetadata, resolveRequestLanguage } from '@/lib/seo/request-locale';

export async function generateMetadata(): Promise<Metadata> {
  return buildLocalizedPageMetadata('crewClub');
}

export default async function CrewClubPage() {
  const initialLanguage = await resolveRequestLanguage();
  const [initialCopy, initialPointsGuideCopy] = await Promise.all([
    getServerNamespaceCopy('crew-club', initialLanguage),
    getServerNamespaceCopy('points-guide', initialLanguage),
  ]);
  return (
    <CrewClubView
      initialLanguage={initialLanguage}
      initialCopy={initialCopy}
      initialPointsGuideCopy={initialPointsGuideCopy}
    />
  );
}
