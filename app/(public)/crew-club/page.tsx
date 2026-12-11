import React from 'react';
import { CrewClubView } from '@/components/crew-club';
import { getServerNamespaceCopy } from '@/lib/i18n/server-namespace';
import { getCrewClubCopy } from '@/lib/loyalty/crew-club-copy';
import { resolveRequestLanguage } from '@/lib/seo/request-locale';

export default async function CrewClubPage() {
  const initialLanguage = await resolveRequestLanguage();
  const initialCopy = getCrewClubCopy(initialLanguage);
  const initialPointsGuideCopy = getServerNamespaceCopy('points-guide', initialLanguage);
  const initialDashboardVouchersCopy = getServerNamespaceCopy('dashboard-vouchers', initialLanguage);
  return (
    <CrewClubView
      initialLanguage={initialLanguage}
      initialCopy={initialCopy}
      initialPointsGuideCopy={initialPointsGuideCopy}
      initialDashboardVouchersCopy={initialDashboardVouchersCopy}
    />
  );
}
