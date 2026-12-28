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
  /** Real issued `SDGC-*` code when rendering a live printable certificate on `/r/[code]?view=pass`. */
  code?: string;
  /** Override QR target URL (e.g. live `/r/SDGC-...` URL) instead of the `/gifts` preview URL. */
  qrTargetUrl?: string;
}

/**
 * Full-colour metallic tear-off redeem stub for the Boarding Pass Gift Certificate.
 * Carries SimDream's engraved 737 cockpit dial watermark, telemetry block, and real scannable QR.
 */
export function BoardingPassRedeemStub({
  palette,
  durationMinutes,
  packageSlug,
  code,
  qrTargetUrl,
}: BoardingPassRedeemStubProps) {
  const { t, language } = useLanguage();
  const displayCode = code?.trim() || giftCertificatePreviewCode(durationMinutes);
  const bookingPath = packageSlug ? `/book?package=${encodeURIComponent(packageSlug)}` : '/book';
  const qrValue = qrTargetUrl?.trim() || `${FACILITY_INFO.primaryDomain}${localizeInternalHref(bookingPath, language)}`;

  return (
    <div
      className="relative flex flex-row items-center justify-between gap-3 overflow-hidden p-5 @[34rem]:flex-col @[34rem]:items-stretch @[34rem]:justify-between @[34rem]:gap-3.5 print:flex-col print:items-stretch print:justify-between print:gap-3"
      style={{
        background: palette.stubGradient,
        color: palette.stubInk,
        borderTop: `3px solid ${palette.accent}`,
        printColorAdjust: 'exact',
        WebkitPrintColorAdjust: 'exact',
      }}
    >
      <CockpitDialWatermark stroke={palette.dialStroke} />

      {/* Stub Telemetry */}
      <div className="relative z-10 min-w-0 space-y-2.5">
        <div
          className="text-[10px] font-mono font-bold uppercase tracking-wider rtl:tracking-normal"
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
            <bdi dir="ltr">{displayCode}</bdi>
          </div>
        </div>
      </div>

      {/* Authentic 737 MAX Cockpit Vignette between Gift Certificate Code and QR */}
      <div
        data-redeem-stub-cockpit
        className="relative z-10 hidden @[22rem]:block w-24 shrink-0 @[34rem]:w-full print:block print:w-full"
      >
        <div
          className="overflow-hidden rounded-xl shadow-sm aspect-[16/9]"
          style={{
            border: `1px solid ${palette.accent}`,
            backgroundColor: '#020617',
          }}
        >
          <img
            src="/media/cockpit/alpine-approach.webp"
            alt=""
            aria-hidden="true"
            width={1600}
            height={901}
            loading="eager"
            decoding="async"
            className="h-full w-full object-cover object-center"
          />
        </div>
      </div>

      {/* White-framed QR Verification Block */}
      <div className="relative z-10 flex shrink-0 flex-col items-center gap-1.5">
        <div className="rounded-xl p-2 shadow-sm" style={{ backgroundColor: '#ffffff' }}>
          <BoardingPassQrPreview value={qrValue} ariaLabel={t.vouchers.qrScanHint} />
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
