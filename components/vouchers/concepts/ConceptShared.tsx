'use client';

import React from 'react';
import { BoardingPassQrPreview } from '@/components/vouchers/CockpitDialWatermark';
import type { CertificateConceptCopy } from '@/lib/catalog/certificate-concepts-copy';
import type { BoardingPassThemeTokens } from '@/lib/catalog/gift-card-designs';
import type { translations } from '@/lib/i18n/translations';
import { formatCurrency } from '@/lib/utils';
import type { VoucherTierOption } from '@/components/vouchers/use-voucher-checkout';

export const CONCEPT_MEDIA = {
  cockpitHero: '/media/cockpit/alpine-approach.webp',
  runwayGoldenHour: '/media/cockpit/runway-golden-hour.webp',
  coastalApproach: '/media/cockpit/coastal-approach.webp',
} as const;

export interface CertificateConceptViewProps {
  designId: string;
  palette: BoardingPassThemeTokens;
  t: (typeof translations)['en'];
  language: string;
  conceptCopy: CertificateConceptCopy;
  recipientDisplay: string;
  senderDisplay: string;
  messageDisplay: string;
  tierLabel: string;
  durationMinutes: number;
  activeAmount: number;
  activeTierObj: VoucherTierOption | undefined;
  hidePrice: boolean;
  hasSamplePlaceholder: boolean;
  validityDateLabel: string;
  displayCode: string;
  qrValue: string;
  code?: string;
  qrTargetUrl?: string;
}

export function ConceptValueBadge({
  hidePrice,
  activeAmount,
  label,
  accentColor,
  onDark = false,
}: {
  hidePrice: boolean;
  activeAmount: number;
  label: string;
  accentColor: string;
  onDark?: boolean;
}) {
  if (hidePrice) {
    return (
      <div
        data-certificate-value-hidden
        className="mt-0.5 inline-flex items-center rounded-md px-2 py-0.5 text-xs font-bold"
        style={
          onDark
            ? { backgroundColor: 'rgba(255,255,255,0.16)', color: '#f8fafc' }
            : { backgroundColor: '#e2e8f0', color: '#0f172a' }
        }
      >
        {label}
      </div>
    );
  }
  return (
    <div
      data-certificate-value
      className="mt-0.5 text-xl font-extrabold tabular-nums leading-tight"
      style={{ color: accentColor }}
    >
      <bdi dir="ltr">{formatCurrency(activeAmount)}</bdi>
    </div>
  );
}

export function ConceptSampleNotice({
  show,
  text,
  onDark = false,
}: {
  show: boolean;
  text: string;
  onDark?: boolean;
}) {
  if (!show) return null;
  return (
    <p
      data-voucher-preview-sample
      className="text-xs font-medium"
      style={{ color: onDark ? '#fde68a' : '#92400e' }}
    >
      {text}
    </p>
  );
}

export function ConceptQrTile({
  qrValue,
  displayCode,
  ariaLabel,
  mutedColor,
  codeColor,
  compact = false,
}: {
  qrValue: string;
  displayCode: string;
  ariaLabel: string;
  mutedColor: string;
  codeColor: string;
  compact?: boolean;
}) {
  return (
    <div className={`flex shrink-0 flex-col items-center ${compact ? 'gap-1' : 'gap-1.5'}`}>
      <div className="rounded-xl p-2 shadow-sm" style={{ backgroundColor: '#ffffff' }}>
        <BoardingPassQrPreview value={qrValue} ariaLabel={ariaLabel} />
      </div>
      <span className="text-xs font-mono font-bold tracking-tight" style={{ color: codeColor }}>
        <bdi dir="ltr">{displayCode}</bdi>
      </span>
      {!compact && (
        <span className="max-w-[9rem] text-center text-xs leading-tight font-medium" style={{ color: mutedColor }}>
          {ariaLabel}
        </span>
      )}
    </div>
  );
}

export function ConceptArticleFrame({
  designId,
  hidePrice,
  bg,
  color,
  border,
  children,
}: {
  designId: string;
  hidePrice: boolean;
  bg: string;
  color: string;
  border: string;
  children: React.ReactNode;
}) {
  return (
    <div className="@container">
      <article
        data-boarding-pass-certificate={designId}
        data-hide-price={hidePrice ? 'true' : 'false'}
        className="relative overflow-hidden rounded-2xl shadow-[0_20px_44px_-16px_rgba(2,6,23,0.48)] print:shadow-none"
        style={{
          colorScheme: 'only light',
          backgroundColor: bg,
          color,
          border,
          printColorAdjust: 'exact',
          WebkitPrintColorAdjust: 'exact',
        }}
      >
        {children}
      </article>
    </div>
  );
}
