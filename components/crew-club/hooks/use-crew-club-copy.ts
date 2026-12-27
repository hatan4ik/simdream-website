'use client';

import type { Language } from '@/lib/i18n/languages';
import { useNamespaceCopyForLanguage } from '@/lib/i18n/use-namespace-copy';
import { DASHBOARD_VOUCHERS_COPY_HE, type DashboardVouchersCopy } from '@/lib/loyalty/dashboard-vouchers-he';
import { POINTS_GUIDE_COPY_HE, type PointsGuideCopy } from '@/lib/loyalty/points-guide-he';

export function useDashboardVouchersCopy(
  language: Language,
  vouchersCopy?: DashboardVouchersCopy
): DashboardVouchersCopy {
  return useNamespaceCopyForLanguage(
    'dashboard-vouchers',
    language,
    vouchersCopy ? undefined : 'he',
    vouchersCopy ?? DASHBOARD_VOUCHERS_COPY_HE
  );
}

export function usePointsGuideCopy(
  language: Language,
  guideCopy?: PointsGuideCopy,
  initialLanguage?: Language
): PointsGuideCopy {
  return useNamespaceCopyForLanguage(
    'points-guide',
    language,
    guideCopy ? initialLanguage : 'he',
    guideCopy ?? POINTS_GUIDE_COPY_HE
  );
}
