import React from 'react';
import { CrewClubView } from '@/components/crew-club';
import { getCrewClubCopy } from '@/lib/loyalty/crew-club-copy';
import { resolveRequestLanguage } from '@/lib/seo/request-locale';

export default async function CrewClubPage() {
  const initialLanguage = await resolveRequestLanguage();
  const initialCopy = getCrewClubCopy(initialLanguage);
  return <CrewClubView initialLanguage={initialLanguage} initialCopy={initialCopy} />;
}
