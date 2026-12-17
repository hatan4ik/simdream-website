'use client';

import React from 'react';
import {
  BoardingPassQrPreview,
  CockpitDialWatermark,
} from '@/components/vouchers/CockpitDialWatermark';
import { FACILITY_INFO } from '@/lib/config/facility-info';
import type { BoardingPassThemeTokens } from '@/lib/catalog/gift-card-designs';
import { giftCertificatePreviewCode } from '@/lib/catalog/gift-voucher-packages';
import { localizeInternalHref } from '@/lib/i18n/locale-routing';
import { useLanguage } from '@/lib/i18n/language-context';

interface BoardingPassRedeemStubProps {
  palette: BoardingPassThemeTokens;
  durationMinutes?: number;
  packageSlug?: string;
}

/**
 * Full-colour metallic tear-off redeem stub for the Boarding Pass Gift Certificate.
 * Carries SimDream's engraved 737 cockpit dial watermark, telemetry block, and real scannable QR.
 */
export function BoardingPassRedeemStub({
  palette,
  durationMinutes,
  packageSlug,
}: BoardingPassRedeemStubProps) {
  const { t, language } = useLanguage();
  const previewCode = giftCertificatePreviewCode(durationMinutes);
  const bookingPath = packageSlug ? `/book?package=${encodeURIComponent(packageSlug)}` : '/book';
  const qrPreviewUrl = `${FACILITY_INFO.primaryDomain}${localizeInternalHref(bookingPath, language)}`;

  return (
    <div
      className="relative flex flex-row items-center justify-between gap-4 overflow-hidden p-5 @[34rem]:flex-col @[34rem]:items-stretch @[34rem]:justify-between print:flex-col print:items-stretch print:justify-between"
      style={{
        background: palette.stubGradient,
        color: palette.stubInk,
        borderTop: `3px solid ${palette.accent}`,
      }}
    >
      <CockpitDialWatermark stroke={palette.dialStroke} />

      {/* Stub Telemetry */}
      <div className="relative z-10 min-w-0 space-y-3">
        <div
          className="text-[10px] font-mono font-bold uppercase tracking-wider"
          style={{ color: palette.stubMuted }}
        >
          {t.vouchers.redeemStubLabel}
        </div>

        <div>
          <div className="text-[10px] font-mono uppercase" style={{ color: palette.stubMuted }}>
            {t.vouchers.flightNumberLabel}
          </div>
          <div className="text-xs font-mono font-bold">
            <bdi dir="ltr">SD737 · TLV</bdi>
          </div>
        </div>

        <div>
          <div className="text-[10px] font-mono uppercase" style={{ color: palette.stubMuted }}>
            {t.vouchers.aircraftModel}
          </div>
          <div className="text-xs font-mono font-bold">
            <bdi dir="ltr">B737-8 MAX</bdi>
          </div>
        </div>

        <div>
          <div className="text-[10px] font-mono uppercase" style={{ color: palette.stubMuted }}>
            {t.vouchers.boardingPassLabel}
          </div>
          <div className="text-xs font-mono font-bold tracking-tight">
            <bdi dir="ltr">{previewCode}</bdi>
          </div>
        </div>
      </div>

      {/* White-framed QR Verification Block */}
      <div className="relative z-10 flex shrink-0 flex-col items-center gap-1.5 @[34rem]:mt-4">
        <div className="rounded-xl p-2 shadow-sm" style={{ backgroundColor: '#ffffff' }}>
          <BoardingPassQrPreview value={qrPreviewUrl} />
        </div>
        <span
          className="max-w-[9rem] text-center text-[10px] leading-tight font-medium"
          style={{ color: palette.stubMuted }}
        >
          {t.vouchers.qrScanHint}
        </span>
      </div>
    </div>
  );
}
