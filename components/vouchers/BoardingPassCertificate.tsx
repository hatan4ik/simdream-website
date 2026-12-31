'use client';

import React, { useMemo } from 'react';
import { resolveCertificateConceptCopy } from '@/lib/catalog/certificate-concepts-copy';
import { getCertificateDesign, type GiftCardDesignId } from '@/lib/catalog/gift-card-designs';
import {
  giftCertificatePreviewCode,
  giftCertificateValidityDateYmd,
} from '@/lib/catalog/gift-voucher-packages';
import { FACILITY_INFO } from '@/lib/config/facility-info';
import { getLocalizedDateFormatter } from '@/lib/i18n/calendar-presentation';
import { useLanguage } from '@/lib/i18n/language-context';
import { localizeInternalHref } from '@/lib/i18n/locale-routing';
import type { VoucherTierOption } from '@/components/vouchers/use-voucher-checkout';
import { ClassicBoardingPassConcept } from './concepts/ClassicBoardingPassConcept';
import {
  AirmailInvitationConcept,
  GoldenRunwayConcept,
  HeroCockpitConcept,
} from './concepts/EditorialCertificateConcepts';
import {
  CoastalApproachConcept,
  ExecutiveDlConcept,
  FlightPlanConcept,
} from './concepts/StructuredCertificateConcepts';

interface BoardingPassCertificateProps {
  designId: GiftCardDesignId;
  activeAmount: number;
  activeTierObj: VoucherTierOption | undefined;
  recipientName: string;
  senderName: string;
  personalMessage: string;
  hidePrice: boolean;
  /** Real issued `SDGC-*` code when rendered on `/r/[code]?view=pass`. */
  code?: string;
  /** Override QR target URL on `/r/[code]?view=pass`. */
  qrTargetUrl?: string;
  /** Exact ISO expiration timestamp from Wix Coupons V2 / ledger when issued. */
  expiresAtIso?: string;
}

/**
 * Flight Gift Certificate preview & printable pass dispatcher.
 * Maps each of the 7 approved `/gifts` palette swatches (`skyline`, `moonlight`, `sunset`,
 * `ivory`, `aurora`, `dusk`, `pearl`) 1:1 to a distinct certificate concept from the SimDream
 * Gift Certificate Concepts collection while keeping all 7 `certificateDesignId` values,
 * checkout payloads, and WCAG 2.x AA physical-stock contrast invariants intact.
 */
export function BoardingPassCertificate({
  designId,
  activeAmount,
  activeTierObj,
  recipientName,
  senderName,
  personalMessage,
  hidePrice,
  code,
  qrTargetUrl,
  expiresAtIso,
}: BoardingPassCertificateProps) {
  const { t, language } = useLanguage();
  const design = getCertificateDesign(designId);
  const conceptCopy = useMemo(() => resolveCertificateConceptCopy(language), [language]);
  const hasSamplePlaceholder = !code && (!recipientName || !senderName);

  const validityDateLabel = useMemo(() => {
    const rawDate = expiresAtIso ? expiresAtIso.slice(0, 10) : giftCertificateValidityDateYmd();
    const [year, month, day] = rawDate.split('-').map(Number);
    if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) {
      return rawDate;
    }
    return getLocalizedDateFormatter(language, { month: 'short', timeZone: 'UTC' }).format(
      new Date(Date.UTC(year, month - 1, day, 12))
    );
  }, [expiresAtIso, language]);

  const durationMinutes = activeTierObj?.durationMinutes ?? 60;
  const packageSlug = activeTierObj?.pkg.slug;
  const displayCode = code?.trim() || giftCertificatePreviewCode(durationMinutes);
  const bookingPath = packageSlug ? `/book?package=${encodeURIComponent(packageSlug)}` : '/book';
  const qrValue = qrTargetUrl?.trim() || `${FACILITY_INFO.primaryDomain}${localizeInternalHref(bookingPath, language)}`;

  const viewProps = {
    designId: design.id,
    palette: design.boardingPass,
    t,
    language,
    conceptCopy,
    recipientDisplay: recipientName || t.vouchers.previewSampleRecipient,
    senderDisplay: senderName || t.vouchers.previewSampleSender,
    messageDisplay: personalMessage || t.vouchers.defaultMessage,
    tierLabel: activeTierObj ? activeTierObj.label : t.vouchers.tier2Label,
    durationMinutes,
    activeAmount,
    activeTierObj,
    hidePrice,
    hasSamplePlaceholder,
    validityDateLabel,
    displayCode,
    qrValue,
    code,
    qrTargetUrl,
  };

  switch (design.id) {
    case 'moonlight':
      return <HeroCockpitConcept {...viewProps} />;
    case 'sunset':
      return <GoldenRunwayConcept {...viewProps} />;
    case 'ivory':
      return <AirmailInvitationConcept {...viewProps} />;
    case 'aurora':
      return <FlightPlanConcept {...viewProps} />;
    case 'dusk':
      return <CoastalApproachConcept {...viewProps} />;
    case 'pearl':
      return <ExecutiveDlConcept {...viewProps} />;
    case 'skyline':
    default:
      return <ClassicBoardingPassConcept {...viewProps} />;
  }
}
