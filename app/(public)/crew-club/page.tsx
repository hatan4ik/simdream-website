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
  const initialPointsGuideCopy = getServerNamespaceCopy('points-guide', initialLanguage);
  const initialDashboardVouchersCopy = getServerNamespaceCopy('dashboard-vouchers', initialLanguage);
  return (
    <CrewClubView
      initialLanguage={initialLanguage}
      initialPointsGuideCopy={initialPointsGuideCopy}
      initialDashboardVouchersCopy={initialDashboardVouchersCopy}
    />
  );
}
