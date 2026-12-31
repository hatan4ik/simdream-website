'use client';

import React from 'react';
import { BrandLogo } from '@/components/brand/BrandLogo';
import {
  CONCEPT_MEDIA,
  ConceptArticleFrame,
  ConceptQrTile,
  ConceptSampleNotice,
  ConceptValueBadge,
  type CertificateConceptViewProps,
} from './ConceptShared';

/** `aurora` — Concept G: Flight Plan Dispatch Sheet (adapted horizontally for screen & A4 print). */
export function FlightPlanConcept(props: CertificateConceptViewProps) {
  const {
    designId, palette, t, conceptCopy, recipientDisplay, senderDisplay,
    messageDisplay, tierLabel, durationMinutes, activeAmount, hidePrice,
    hasSamplePlaceholder, validityDateLabel, displayCode, qrValue,
  } = props;

  const gridCells = [
    { label: conceptCopy.planAircraftLabel, value: 'Boeing 737 MAX', ltr: true },
    { label: conceptCopy.planTimeLabel, value: `${durationMinutes} ${t.booking.minutesShort}`, ltr: true },
    { label: conceptCopy.planDepartureLabel, value: `TLV · ${t.contact.addressLine1}`, ltr: false },
    { label: conceptCopy.planDestinationLabel, value: conceptCopy.planDestinationValue, ltr: false },
    { label: conceptCopy.planSoulsLabel, value: conceptCopy.planSoulsValue, ltr: false },
    { label: conceptCopy.planFiledByLabel, value: senderDisplay, ltr: false },
  ];

  const steps = [
    { title: conceptCopy.stepTakeoff, desc: conceptCopy.stepTakeoffDesc, active: false },
    { title: conceptCopy.stepEnroute, desc: conceptCopy.stepEnrouteDesc, active: false },
    { title: conceptCopy.stepLanding, desc: conceptCopy.stepLandingDesc, active: true },
  ];

  return (
    <ConceptArticleFrame
      designId={designId}
      hidePrice={hidePrice}
      bg="#f8fafc"
      color="#0b1b2e"
      border="1px solid rgba(8, 47, 73, 0.28)"
    >
      {/* Aurora header preserving #082f49 + BOARDING PASS badge */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 px-6 py-4"
        style={{ backgroundColor: palette.headerBg, color: palette.headerInk, borderBottom: '4px solid #ff5500' }}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div dir="ltr" className="shrink-0">
            <BrandLogo className="h-4 sm:h-5 w-auto" />
          </div>
          <span className="hidden @[34rem]:inline text-xs font-mono font-semibold uppercase tracking-wider rtl:tracking-normal" style={{ color: '#bae6fd' }}>
            {conceptCopy.planKicker}
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="rounded-full px-2.5 py-0.5 text-xs font-bold uppercase" style={{ backgroundColor: palette.badgeBg, color: palette.badgeInk }}>
            {t.vouchers.certificateBadge}
          </span>
        </div>
      </div>

      <div className="flex flex-col gap-5 p-6">
        <div className="flex flex-col gap-2 @[34rem]:flex-row @[34rem]:items-end @[34rem]:justify-between">
          <div className="min-w-0">
            <div className="text-xs font-mono font-semibold uppercase" style={{ color: '#0369a1' }}>
              {tierLabel}
            </div>
            <h3 className="mt-0.5 text-2xl @[34rem]:text-3xl font-extrabold leading-tight" style={{ color: '#0b1b2e' }}>
              {recipientDisplay}
            </h3>
            <p className="mt-1 max-w-xl text-xs leading-relaxed" style={{ color: '#334155' }}>
              &ldquo;{messageDisplay}&rdquo;
            </p>
            <ConceptSampleNotice show={hasSamplePlaceholder} text={t.vouchers.previewSampleLabel} />
          </div>
          <div className="shrink-0 @[34rem]:text-end">
            <div className="text-xs font-mono uppercase" style={{ color: '#475569' }}>{t.vouchers.voucherValue}</div>
            <ConceptValueBadge
              hidePrice={hidePrice}
              activeAmount={activeAmount}
              label={t.vouchers.hidePriceValueBadge}
              accentColor={palette.accentTextOnWhite}
            />
          </div>
        </div>

        {/* Crisp 2px dispatch grid */}
        <div
          className="grid grid-cols-2 @[34rem]:grid-cols-3 bg-white"
          style={{ border: '2px solid #0b1b2e' }}
        >
          {gridCells.map((cell) => (
            <div
              key={cell.label}
              className="p-3 min-w-0"
              style={{ borderInlineEnd: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1' }}
            >
              <div className="text-xs font-mono" style={{ color: '#475569' }}>{cell.label}</div>
              <div className="mt-0.5 text-sm font-bold leading-snug break-words" style={{ color: '#0b1b2e' }}>
                {cell.ltr ? <bdi dir="ltr">{cell.value}</bdi> : cell.value}
              </div>
            </div>
          ))}
        </div>

        {/* 3-node orange route track */}
        <div className="relative pt-1">
          <div aria-hidden="true" className="hidden @[28rem]:block absolute inset-x-4 top-[13px] border-t-[3px]" style={{ borderColor: '#ff5500' }} />
          <div className="relative grid grid-cols-1 @[28rem]:grid-cols-3 gap-3">
            {steps.map((step) => (
              <div key={step.title} className="flex items-start gap-2.5 @[28rem]:flex-col @[28rem]:gap-1.5">
                <span
                  aria-hidden="true"
                  className="mt-0.5 h-5 w-5 shrink-0 rounded-full"
                  style={{
                    backgroundColor: step.active ? '#ff5500' : '#ffffff',
                    border: '4px solid #0b1b2e',
                  }}
                />
                <div className="min-w-0">
                  <div className="text-sm font-bold" style={{ color: '#0b1b2e' }}>{step.title}</div>
                  <div className="text-xs leading-snug" style={{ color: '#475569' }}>{step.desc}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Footer dispatch box with QR */}
        <div
          className="flex flex-col gap-3 rounded-xl bg-white p-4 @[34rem]:flex-row @[34rem]:items-center @[34rem]:justify-between"
          style={{ border: '2px solid #0b1b2e' }}
        >
          <div className="min-w-0 space-y-1">
            <div className="text-sm font-extrabold" style={{ color: '#0b1b2e' }}>
              {t.vouchers.qrScanHint}
            </div>
            <div className="text-xs" style={{ color: '#334155' }}>
              {t.vouchers.validity}:{' '}
              <span data-certificate-validity-date className="font-bold tabular-nums" style={{ color: '#047857' }}>
                <bdi suppressHydrationWarning>{validityDateLabel}</bdi>
              </span>{' '}
              · <bdi dir={props.language === 'he' || props.language === 'ar' ? undefined : 'ltr'}>{t.contact.addressLine1}</bdi>
            </div>
            <div className="text-xs" style={{ color: '#475569' }}>{conceptCopy.planFootnote}</div>
          </div>

          <ConceptQrTile
            qrValue={qrValue}
            displayCode={displayCode}
            ariaLabel={t.vouchers.qrScanHint}
            mutedColor="#475569"
            codeColor="#0b1b2e"
            compact
          />
        </div>
      </div>
    </ConceptArticleFrame>
  );
}

/** `dusk` — Coastal Approach Edition (Concept E/F visual soul adapted horizontally with pier runway photo). */
export function CoastalApproachConcept(props: CertificateConceptViewProps) {
  const {
    designId, palette, t, conceptCopy, recipientDisplay, senderDisplay,
    messageDisplay, tierLabel, durationMinutes, activeAmount, hidePrice,
    hasSamplePlaceholder, validityDateLabel, displayCode, qrValue,
  } = props;

  return (
    <ConceptArticleFrame
      designId={designId}
      hidePrice={hidePrice}
      bg="#161b2e"
      color="#f8fafc"
      border="1px solid rgba(200, 146, 90, 0.38)"
    >
      <div
        className="flex flex-col gap-6 p-6 @[34rem]:flex-row @[34rem]:items-center @[34rem]:gap-7 @[34rem]:p-7"
        style={{ background: palette.stubGradient }}
      >
        {/* Arch/pill framed coastal pier runway photo */}
        <div className="mx-auto w-44 shrink-0 @[34rem]:mx-0 @[34rem]:w-48">
          <div className="rounded-full p-2.5" style={{ backgroundColor: 'rgba(223, 232, 240, 0.9)' }}>
            <img
              src={CONCEPT_MEDIA.coastalApproach}
              alt=""
              aria-hidden="true"
              width={640}
              height={360}
              loading="eager"
              decoding="async"
              className="aspect-[3/4] w-full rounded-full object-cover object-[50%_40%]"
            />
          </div>
        </div>

        {/* Center teaser & manifest */}
        <div className="flex flex-1 min-w-0 flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div dir="ltr" className="shrink-0">
              <BrandLogo className="h-4 sm:h-5 w-auto" />
            </div>
            <span className="rounded-full px-2.5 py-0.5 text-xs font-bold uppercase" style={{ backgroundColor: palette.badgeBg, color: palette.badgeInk }}>
              {t.vouchers.certificateBadge}
            </span>
          </div>

          <h3 className="text-2xl @[34rem]:text-3xl font-extrabold leading-tight text-white">
            {conceptCopy.coastalHeadline(recipientDisplay)}
          </h3>
          <p className="text-sm leading-relaxed" style={{ color: '#e2e8f0' }}>
            {conceptCopy.coastalSubline}
          </p>

          <p className="text-xs leading-relaxed border-s-2 ps-3" style={{ borderColor: palette.accent, color: '#f1f5f9' }}>
            &ldquo;{messageDisplay}&rdquo; — <span className="font-bold">{senderDisplay}</span>
          </p>
          <ConceptSampleNotice show={hasSamplePlaceholder} text={t.vouchers.previewSampleLabel} onDark />

          <div className="mt-1 grid grid-cols-2 @[28rem]:grid-cols-3 gap-3 border-t border-white/20 pt-3 text-xs">
            <div>
              <div style={{ color: palette.stubMuted }}>{t.vouchers.missionPackageLabel}</div>
              <div className="mt-0.5 font-bold text-white leading-snug">{tierLabel}</div>
              <div style={{ color: palette.stubMuted }}><bdi dir="ltr">{durationMinutes} {t.booking.minutesShort}</bdi></div>
            </div>
            <div>
              <div style={{ color: palette.stubMuted }}>{t.vouchers.validity}</div>
              <div data-certificate-validity-date className="mt-0.5 font-bold tabular-nums" style={{ color: '#6ee7b7' }}>
                <bdi suppressHydrationWarning>{validityDateLabel}</bdi>
              </div>
              <div style={{ color: palette.stubMuted }}>{t.vouchers.observersIncluded}</div>
            </div>
            <div className="col-span-2 @[28rem]:col-span-1">
              <div style={{ color: palette.stubMuted }}>{t.vouchers.voucherValue}</div>
              <ConceptValueBadge
                hidePrice={hidePrice}
                activeAmount={activeAmount}
                label={t.vouchers.hidePriceValueBadge}
                accentColor="#fde68a"
                onDark
              />
            </div>
          </div>
        </div>

        {/* Right QR column */}
        <div className="flex shrink-0 justify-center @[34rem]:justify-end border-t border-dashed border-white/25 pt-4 @[34rem]:border-t-0 @[34rem]:border-s @[34rem]:pt-0 @[34rem]:ps-6">
          <ConceptQrTile
            qrValue={qrValue}
            displayCode={displayCode}
            ariaLabel={t.vouchers.qrScanHint}
            mutedColor={palette.stubMuted}
            codeColor="#ffffff"
            compact
          />
        </div>
      </div>
    </ConceptArticleFrame>
  );
}

/** `pearl` — Concept H: Crisp white Executive DL edition with cockpit edge + orange spine. */
export function ExecutiveDlConcept(props: CertificateConceptViewProps) {
  const {
    designId, t, conceptCopy, recipientDisplay, senderDisplay,
    messageDisplay, tierLabel, durationMinutes, activeAmount, hidePrice,
    hasSamplePlaceholder, validityDateLabel, displayCode, qrValue,
  } = props;

  return (
    <ConceptArticleFrame
      designId={designId}
      hidePrice={hidePrice}
      bg="#ffffff"
      color="#0b1b2e"
      border="1px solid rgba(15, 23, 42, 0.16)"
    >
      <div className="flex flex-col @[34rem]:grid @[34rem]:grid-cols-[13.5rem_0.45rem_minmax(0,1fr)] print:grid print:grid-cols-[12.5rem_0.45rem_minmax(0,1fr)]">
        {/* Left cockpit photo edge */}
        <div className="relative h-40 @[34rem]:h-auto overflow-hidden" data-redeem-stub-cockpit>
          <img
            src={CONCEPT_MEDIA.cockpitHero}
            alt=""
            aria-hidden="true"
            width={1600}
            height={901}
            loading="eager"
            decoding="async"
            className="h-full w-full object-cover object-[38%_50%]"
          />
        </div>

        {/* Crisp brand orange spine */}
        <div aria-hidden="true" className="h-1.5 @[34rem]:h-auto" style={{ backgroundColor: '#ff5500' }} />

        {/* Main crisp white executive body */}
        <div className="flex min-w-0 flex-col gap-4 p-6 @[34rem]:p-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div dir="ltr" className="shrink-0">
              <BrandLogo className="h-4 sm:h-5 w-auto" />
            </div>
            <span className="text-xs font-mono font-semibold" style={{ color: '#475569' }}>
              <bdi dir="ltr">B737-8 MAX · TLV</bdi>
            </span>
          </div>

          <h3 className="text-2xl @[34rem]:text-4xl font-extrabold leading-tight tracking-tight" style={{ color: '#0b1b2e' }}>
            {conceptCopy.executiveHeadline}
          </h3>
          <p className="text-sm leading-relaxed" style={{ color: '#1e293b' }}>
            {conceptCopy.executiveSubline(recipientDisplay)}
          </p>

          <p className="text-xs leading-relaxed border-s-2 ps-3" style={{ borderColor: '#cbd5e1', color: '#334155' }}>
            &ldquo;{messageDisplay}&rdquo; — <span className="font-semibold" style={{ color: '#0b1b2e' }}>{senderDisplay}</span>
          </p>
          <ConceptSampleNotice show={hasSamplePlaceholder} text={t.vouchers.previewSampleLabel} />

          <div className="mt-auto flex flex-col gap-4 border-t border-slate-200 pt-4 @[28rem]:flex-row @[28rem]:items-end @[28rem]:justify-between">
            <div className="space-y-1 text-xs min-w-0">
              <div className="text-sm font-bold" style={{ color: '#0b1b2e' }}>
                {tierLabel} · <bdi dir="ltr">{durationMinutes} {t.booking.minutesShort}</bdi>
              </div>
              <div style={{ color: '#334155' }}>{t.vouchers.observersIncluded}</div>
              <div style={{ color: '#334155' }}>
                {t.vouchers.validity}:{' '}
                <span data-certificate-validity-date className="font-bold tabular-nums" style={{ color: '#047857' }}>
                  <bdi suppressHydrationWarning>{validityDateLabel}</bdi>
                </span>
              </div>
              <div className="pt-1">
                <ConceptValueBadge
                  hidePrice={hidePrice}
                  activeAmount={activeAmount}
                  label={t.vouchers.hidePriceValueBadge}
                  accentColor="#136c91"
                />
              </div>
            </div>

            <ConceptQrTile
              qrValue={qrValue}
              displayCode={displayCode}
              ariaLabel={t.vouchers.qrScanHint}
              mutedColor="#475569"
              codeColor="#0b1b2e"
              compact
            />
          </div>
        </div>
      </div>
    </ConceptArticleFrame>
  );
}
