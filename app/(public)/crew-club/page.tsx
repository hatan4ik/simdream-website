import React from 'react';
import type { Metadata } from 'next';
import { CrewClubView } from '@/components/crew-club';
import { buildLocalizedPageMetadata } from '@/lib/seo/request-locale';

export async function generateMetadata(): Promise<Metadata> {
  return buildLocalizedPageMetadata('crewClub');
}

export default function CrewClubPage() {
  return <CrewClubView />;
}
