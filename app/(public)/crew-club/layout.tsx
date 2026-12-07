import React from 'react';
import type { Metadata } from 'next';
import { buildLocalizedPageMetadata } from '@/lib/seo/request-locale';

export async function generateMetadata(): Promise<Metadata> {
  return buildLocalizedPageMetadata('crewClub');
}

export default function CrewClubLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
