'use client';

import React, { useMemo } from 'react';
import { Plane, Users } from 'lucide-react';
import { BrandLogo } from '@/components/brand/BrandLogo';
import { BoardingPassRedeemStub } from '@/components/vouchers/BoardingPassRedeemStub';
import { getCertificateDesign, type GiftCardDesignId } from '@/lib/catalog/gift-card-designs';
import { giftCertificateValidityDateYmd } from '@/lib/catalog/gift-voucher-packages';
import { getLocalizedDateFormatter } from '@/lib/i18n/calendar-presentation';
import { useLanguage } from '@/lib/i18n/language-context';
import { formatCurrency } from '@/lib/utils';
import type { VoucherTierOption } from '@/components/vouchers/use-voucher-checkout';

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
 * Captain's Editorial Split-Card Boarding Pass Gift Certificate.
 *
 * Uses explicit physical-stock colours (cotton-white manifest + metallic colorway stub) so the
 * certificate retains true print/card fidelity and WCAG 2.x AA contrast across all 3 site themes
 * (`brand`, `cockpit`, `studio`) and all 7 approved `/gifts` palettes.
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
  const palette = design.boardingPass;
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

  return (
    <div className="@container">
      <article
        data-boarding-pass-certificate={design.id}
        data-hide-price={hidePrice ? 'true' : 'false'}
        className="relative overflow-hidden rounded-2xl shadow-[0_20px_44px_-16px_rgba(2,6,23,0.48)] print:shadow-none"
        style={{
          backgroundColor: '#ffffff',
          color: '#0f172a',
          border: '1px solid rgba(15, 23, 42, 0.14)',
        }}
      >
        <div className="flex flex-col @[34rem]:grid @[34rem]:grid-cols-[minmax(0,1fr)_1.25rem_15rem] print:grid print:grid-cols-[minmax(0,1fr)_1.25rem_14.5rem]">
          {/* ---------------------------------------------------------------
              MAIN BOARDING MANIFEST (Cotton-white card stock)
              --------------------------------------------------------------- */}
          <div className="flex min-w-0 flex-col" style={{ backgroundColor: '#ffffff', color: '#0f172a' }}>
            {/* Top Dark Aviation Header Bar */}
            <div
              className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 px-5 py-3.5"
              style={{
                backgroundColor: palette.headerBg,
                color: palette.headerInk,
                borderBottom: `3px solid ${palette.accent}`,
                printColorAdjust: 'exact',
                WebkitPrintColorAdjust: 'exact',
              }}
            >
              {/* Official Sim Dream logo — never mirrored in RTL */}
              <div dir="ltr" className="flex items-center shrink-0">
                <BrandLogo className="h-4 sm:h-5 w-auto" />
              </div>
              <div className="flex flex-wrap items-center justify-end gap-2 min-w-0">
                <span
                  className="text-[11px] font-mono font-semibold uppercase tracking-wider rtl:tracking-normal leading-tight"
                  style={{ color: palette.headerInk, opacity: 0.92 }}
                >
                  {t.vouchers.boardingPassLabel}
                </span>
                <span
                  className="shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide rtl:tracking-normal"
                  style={{
                    backgroundColor: palette.badgeBg,
                    color: palette.badgeInk,
                  }}
                >
                  {t.vouchers.certificateBadge}
                </span>
              </div>
            </div>

            {/* Official Certificate Sub-strip */}
            <div
              className="flex items-center justify-between gap-2 px-5 py-1.5 text-[10px] font-mono font-semibold"
              style={{
                backgroundColor: '#f8fafc',
                color: '#334155',
                borderBottom: '1px solid #e2e8f0',
              }}
            >
              <span className="truncate">{t.vouchers.officialVoucher}</span>
              <span className="shrink-0" style={{ color: '#475569' }}>
                <bdi dir="ltr">B737-8 MAX</bdi>
              </span>
            </div>

            {/* Horizontal Manifest Body */}
            <div className="flex flex-1 flex-col gap-4 p-5">
              {/* TLV ────────✈──────── ANY Route Hero */}
              <div
                className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 pb-3.5"
                style={{ borderBottom: '1px dashed #cbd5e1' }}
              >
                <div className="min-w-0">
                  <div
                    className="text-[10px] font-mono font-semibold uppercase"
                    style={{ color: '#475569' }}
                  >
                    {t.vouchers.routeFromLabel}
                  </div>
                  <div
                    className="text-2xl @[34rem]:text-3xl font-extrabold leading-none tracking-tight mt-0.5"
                    style={{ color: '#0f172a' }}
                  >
                    <bdi dir="ltr">TLV</bdi>
                  </div>
                  <div className="truncate text-[11px] mt-1" style={{ color: '#475569' }}>
                    <bdi dir={language === 'he' || language === 'ar' ? undefined : 'ltr'}>
                      {t.contact.addressLine1}
                    </bdi>
                  </div>
                </div>

                {/* Flight track arrow (flips horizontally in RTL) */}
                <div className="flex flex-col items-center px-1 @[34rem]:px-3">
                  <div className="flex items-center gap-2">
                    <span
                      aria-hidden="true"
                      className="h-px w-6 @[34rem]:w-12 border-t border-dashed"
                      style={{ borderColor: '#94a3b8' }}
                    />
                    <Plane
                      aria-hidden="true"
                      className="h-4 w-4 @[34rem]:h-5 @[34rem]:w-5 shrink-0 rtl:-scale-x-100"
                      style={{ color: palette.accentTextOnWhite }}
                    />
                    <span
                      aria-hidden="true"
                      className="h-px w-6 @[34rem]:w-12 border-t border-dashed"
                      style={{ borderColor: '#94a3b8' }}
                    />
                  </div>
                  <span
                    className="mt-1 text-[10px] font-mono font-bold"
                    style={{ color: '#475569' }}
                  >
                    <bdi dir="ltr">SD737</bdi>
                  </span>
                </div>

                <div className="min-w-0 text-end">
                  <div
                    className="text-[10px] font-mono font-semibold uppercase"
                    style={{ color: '#475569' }}
                  >
                    {t.vouchers.routeToLabel}
                  </div>
                  <div
                    className="text-xl @[34rem]:text-3xl font-extrabold leading-none tracking-tight mt-0.5"
                    style={{ color: palette.accentTextOnWhite }}
                  >
                    {t.vouchers.routeDestinationAny}
                  </div>
                  <div className="truncate text-[11px] mt-1" style={{ color: '#475569' }}>
                    {t.vouchers.routeDestinationHint}
                  </div>
                </div>
              </div>

              {/* Row 1: Passenger | Gift From | Value */}
              <div className="grid grid-cols-2 @[34rem]:grid-cols-12 gap-3 items-start">
                <div className="min-w-0 @[34rem]:col-span-5">
                  <div
                    className="text-[10px] font-mono font-semibold uppercase"
                    style={{ color: '#475569' }}
                  >
                    {t.vouchers.passenger}
                  </div>
                  <div
                    className="mt-0.5 break-words text-sm sm:text-base font-bold leading-snug"
                    style={{ color: '#0f172a' }}
                  >
                    {recipientName || t.vouchers.previewSampleRecipient}
                  </div>
                </div>

                <div className="min-w-0 text-end @[34rem]:text-start @[34rem]:col-span-4">
                  <div
                    className="text-[10px] font-mono font-semibold uppercase"
                    style={{ color: '#475569' }}
                  >
                    {t.vouchers.giftFrom}
                  </div>
                  <div
                    className="mt-0.5 break-words text-sm sm:text-base font-semibold leading-snug"
                    style={{ color: '#1e293b' }}
                  >
                    {senderName || t.vouchers.previewSampleSender}
                  </div>
                </div>

                <div className="col-span-2 @[34rem]:col-span-3 @[34rem]:text-end">
                  <div
                    className="text-[10px] font-mono font-semibold uppercase"
                    style={{ color: '#475569' }}
                  >
                    {t.vouchers.voucherValue}
                  </div>
                  {hidePrice ? (
                    <div
                      data-certificate-value-hidden
                      className="mt-0.5 inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-bold"
                      style={{
                        backgroundColor: '#e2e8f0',
                        color: '#0f172a',
                      }}
                    >
                      {t.vouchers.hidePriceValueBadge}
                    </div>
                  ) : (
                    <div
                      data-certificate-value
                      className="mt-0.5 text-xl font-extrabold tabular-nums leading-tight"
                      style={{ color: palette.accentTextOnWhite }}
                    >
                      <bdi dir="ltr">{formatCurrency(activeAmount)}</bdi>
                    </div>
                  )}
                </div>
              </div>

              {hasSamplePlaceholder && (
                <p
                  data-voucher-preview-sample
                  className="-mt-2 text-[11px] font-medium"
                  style={{ color: '#92400e' }}
                >
                  {t.vouchers.previewSampleLabel}
                </p>
              )}

              {/* Row 2: Mission Tier + Jumpseats | Seat | 24-Month Validity */}
              <div
                className="grid grid-cols-2 @[34rem]:grid-cols-12 gap-3 rounded-xl px-3.5 py-3"
                style={{
                  backgroundColor: '#f8fafc',
                  border: '1px solid #e2e8f0',
                }}
              >
                <div className="col-span-2 @[34rem]:col-span-6 min-w-0">
                  <div
                    className="text-[10px] font-mono font-semibold uppercase"
                    style={{ color: '#475569' }}
                  >
                    {t.vouchers.missionPackageLabel}
                  </div>
                  <div className="mt-0.5 text-xs sm:text-sm font-bold leading-snug" style={{ color: '#0f172a' }}>
                    {activeTierObj ? activeTierObj.label : t.vouchers.tier2Label}
                  </div>
                  <div className="mt-1 inline-flex items-center gap-1.5 text-[11px] font-medium" style={{ color: '#334155' }}>
                    <Users
                      aria-hidden="true"
                      className="h-3.5 w-3.5 shrink-0"
                      style={{ color: palette.accentTextOnWhite }}
                    />
                    <span>{t.vouchers.observersIncluded}</span>
                  </div>
                </div>

                <div className="@[34rem]:col-span-3 min-w-0">
                  <div className="text-[10px] font-mono uppercase" style={{ color: '#475569' }}>
                    {t.vouchers.seatLabel}
                  </div>
                  <div className="mt-0.5 text-xs font-bold" style={{ color: palette.accentTextOnWhite }}>
                    {t.vouchers.seatValue}
                  </div>
                </div>

                <div className="@[34rem]:col-span-3 min-w-0 text-end @[34rem]:text-start">
                  <div className="text-[10px] font-mono uppercase" style={{ color: '#475569' }}>
                    {t.vouchers.validity}
                  </div>
                  <div
                    data-certificate-validity-date
                    className="mt-0.5 text-xs font-bold tabular-nums"
                    style={{ color: '#047857' }}
                  >
                    <bdi suppressHydrationWarning>{validityDateLabel}</bdi>
                  </div>
                </div>
              </div>

              {/* Personal Greeting */}
              <blockquote
                className="rounded-e-lg px-3.5 py-2.5 text-xs leading-relaxed"
                style={{
                  backgroundColor: '#f8fafc',
                  color: '#334155',
                  borderInlineStart: `3px solid ${palette.accent}`,
                }}
              >
                &ldquo;{personalMessage || t.vouchers.defaultMessage}&rdquo;
              </blockquote>
            </div>

            {/* Footer Strip */}
            <div
              className="flex flex-wrap items-center justify-between gap-2 px-5 py-2 text-[10px] font-mono"
              style={{
                backgroundColor: '#f8fafc',
                color: '#475569',
                borderTop: '1px solid #e2e8f0',
              }}
            >
              <span>{t.vouchers.validFlightCenter}</span>
              <span className="font-semibold" style={{ color: palette.accentTextOnWhite }}>
                <bdi dir="ltr">www.simdream.co.il</bdi>
              </span>
            </div>
          </div>

          {/* ---------------------------------------------------------------
              PERFORATED TEAR SEAM WITH DIE-CUT SEMICIRCULAR NOTCHES
              --------------------------------------------------------------- */}
          <div
            aria-hidden="true"
            className="relative flex h-5 items-center justify-center @[34rem]:h-auto @[34rem]:w-5 @[34rem]:flex-col print:h-auto print:w-5 print:flex-col"
            style={{ backgroundColor: '#ffffff' }}
          >
            {/* Dashed perforation line */}
            <div
              className="h-px w-full border-t-2 border-dashed @[34rem]:h-full @[34rem]:w-px @[34rem]:border-s-2 @[34rem]:border-t-0 print:h-full print:w-px print:border-s-2 print:border-t-0"
              style={{ borderColor: '#cbd5e1' }}
            />
            {/* Start / Top semicircular die-cut notch */}
            <span
              className="absolute -start-2.5 top-1/2 h-5 w-5 -translate-y-1/2 rounded-full @[34rem]:-top-2.5 @[34rem]:start-1/2 @[34rem]:-translate-x-1/2 @[34rem]:translate-y-0 rtl:@[34rem]:translate-x-1/2 print:-top-2.5 print:start-1/2 print:-translate-x-1/2 print:translate-y-0 rtl:print:translate-x-1/2"
              style={{
                backgroundColor: 'var(--sd-chrome, #020617)',
                boxShadow: 'inset 0 0 0 1px rgba(15, 23, 42, 0.14)',
              }}
            />
            {/* End / Bottom semicircular die-cut notch */}
            <span
              className="absolute -end-2.5 top-1/2 h-5 w-5 -translate-y-1/2 rounded-full @[34rem]:-bottom-2.5 @[34rem]:end-auto @[34rem]:start-1/2 @[34rem]:top-auto @[34rem]:-translate-x-1/2 @[34rem]:translate-y-0 rtl:@[34rem]:translate-x-1/2 print:-bottom-2.5 print:end-auto print:start-1/2 print:top-auto print:-translate-x-1/2 print:translate-y-0 rtl:print:translate-x-1/2"
              style={{
                backgroundColor: 'var(--sd-chrome, #020617)',
                boxShadow: 'inset 0 0 0 1px rgba(15, 23, 42, 0.14)',
              }}
            />
          </div>

          <BoardingPassRedeemStub
            palette={palette}
            durationMinutes={activeTierObj?.durationMinutes}
            packageSlug={activeTierObj?.pkg.slug}
            code={code}
            qrTargetUrl={qrTargetUrl}
          />
        </div>
      </article>
    </div>
  );
}
