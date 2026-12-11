import React from 'react';
import { DashboardView } from '@/components/dashboard/DashboardView';
import { getServerNamespaceCopy } from '@/lib/i18n/server-namespace';
import { resolveRequestLanguage } from '@/lib/seo/request-locale';

export default async function DashboardPage() {
  const initialLanguage = await resolveRequestLanguage();
  const initialVouchersCopy = getServerNamespaceCopy('dashboard-vouchers', initialLanguage);
  return (
    <DashboardView
      initialLanguage={initialLanguage}
      initialVouchersCopy={initialVouchersCopy}
    />
  );
}
