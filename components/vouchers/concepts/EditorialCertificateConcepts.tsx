'use client';

import React from 'react';
import { Plane } from 'lucide-react';
import { BrandLogo } from '@/components/brand/BrandLogo';
import {
  CONCEPT_MEDIA,
  ConceptArticleFrame,
  ConceptQrTile,
  ConceptSampleNotice,
  ConceptValueBadge,
  type CertificateConceptViewProps,
} from './ConceptShared';

/** `moonlight` — Concept A: Full-bleed dark 737 MAX cockpit hero with crisp white ticket strip. */
export function HeroCockpitConcept(props: CertificateConceptViewProps) {
  const {
    designId, palette, t, conceptCopy, recipientDisplay, senderDisplay,
    messageDisplay, tierLabel, durationMinutes, activeAmount, hidePrice,
    hasSamplePlaceholder, validityDateLabel, displayCode, qrValue,
  } = props;

  return (
    <ConceptArticleFrame
      designId={designId}
      hidePrice={hidePrice}
      bg="#071320"
      color="#ffffff"
      border="1px solid rgba(15, 23, 42, 0.25)"
    >
      {/* Top full-bleed cockpit hero */}
      <div className="relative overflow-hidden" data-redeem-stub-cockpit>
        <img
          src={CONCEPT_MEDIA.cockpitHero}
          alt=""
          aria-hidden="true"
          width={1600}
          height={901}
          loading="eager"
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover object-[50%_45%]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[linear-gradient(90deg,rgba(7,19,32,0.96)_0%,rgba(7,19,32,0.88)_48%,rgba(7,19,32,0.34)_76%,rgba(7,19,32,0.1)_100%)] rtl:bg-[linear-gradient(270deg,rgba(7,19,32,0.96)_0%,rgba(7,19,32,0.88)_48%,rgba(7,19,32,0.34)_76%,rgba(7,19,32,0.1)_100%)]"
        />
        <div className="relative z-10 flex flex-col gap-4 p-6 @[34rem]:p-8 @[34rem]:pb-9">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div dir="ltr" className="flex items-center shrink-0">
              <BrandLogo className="h-5 w-auto" />
            </div>
            <span
              className="rounded-full px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide rtl:tracking-normal"
              style={{ backgroundColor: palette.badgeBg, color: palette.badgeInk }}
            >
              {t.vouchers.certificateBadge}
            </span>
          </div>

          <h3 className="max-w-xl text-2xl @[34rem]:text-4xl font-extrabold leading-[1.06] tracking-tight text-white">
            {conceptCopy.heroHeadline(recipientDisplay)}
          </h3>
          <p className="max-w-lg text-sm leading-relaxed" style={{ color: '#dbe7f2' }}>
            {conceptCopy.heroSubline(durationMinutes)}
          </p>

          <div className="max-w-lg border-t border-white/25 pt-3 space-y-1">
            <p className="text-sm leading-relaxed text-white">&ldquo;{messageDisplay}&rdquo;</p>
            <p className="text-xs" style={{ color: '#cbd5e1' }}>
              {t.vouchers.giftFrom}: <span className="font-bold text-white">{senderDisplay}</span>
            </p>
            <ConceptSampleNotice show={hasSamplePlaceholder} text={t.vouchers.previewSampleLabel} onDark />
          </div>
        </div>
      </div>

      {/* Bottom white ticket strip */}
      <div
        className="flex flex-col gap-4 p-5 @[34rem]:flex-row @[34rem]:items-center @[34rem]:justify-between"
        style={{ backgroundColor: '#ffffff', color: '#0f172a', borderTop: '5px solid #ff5500' }}
      >
        <div className="grid grid-cols-2 @[34rem]:grid-cols-4 gap-x-5 gap-y-3 flex-1 min-w-0">
          <div className="min-w-0">
            <div className="text-xs font-mono uppercase" style={{ color: '#475569' }}>{t.vouchers.missionPackageLabel}</div>
            <div className="mt-0.5 text-sm font-bold leading-snug" style={{ color: '#0f172a' }}>{tierLabel}</div>
            <div className="text-xs" style={{ color: '#475569' }}>{conceptCopy.minutesAtControls(durationMinutes)}</div>
          </div>
          <div className="min-w-0">
            <div className="text-xs font-mono uppercase" style={{ color: '#475569' }}>{t.vouchers.routeToLabel}</div>
            <div className="mt-0.5 text-sm font-bold" style={{ color: '#0f172a' }}><bdi dir="ltr">TLV</bdi> → {t.vouchers.routeDestinationAny}</div>
            <div className="text-xs" style={{ color: '#475569' }}>{t.vouchers.observersIncluded}</div>
          </div>
          <div className="min-w-0">
            <div className="text-xs font-mono uppercase" style={{ color: '#475569' }}>{t.vouchers.validity}</div>
            <div data-certificate-validity-date className="mt-0.5 text-sm font-bold tabular-nums" style={{ color: '#047857' }}>
              <bdi suppressHydrationWarning>{validityDateLabel}</bdi>
            </div>
            <div className="text-xs font-mono" style={{ color: '#475569' }}><bdi dir="ltr">B737-8 MAX</bdi></div>
          </div>
          <div className="min-w-0">
            <div className="text-xs font-mono uppercase" style={{ color: '#475569' }}>{t.vouchers.voucherValue}</div>
            <ConceptValueBadge
              hidePrice={hidePrice}
              activeAmount={activeAmount}
              label={t.vouchers.hidePriceValueBadge}
              accentColor="#0f172a"
            />
          </div>
        </div>

        <ConceptQrTile
          qrValue={qrValue}
          displayCode={displayCode}
          ariaLabel={t.vouchers.qrScanHint}
          mutedColor="#475569"
          codeColor="#0f172a"
          compact
        />
      </div>
    </ConceptArticleFrame>
  );
}

/** `sunset` — Concept B: Flight-deck golden-hour runway vertical banner + dark boarding pass. */
export function GoldenRunwayConcept(props: CertificateConceptViewProps) {
  const {
    designId, palette, t, conceptCopy, recipientDisplay, senderDisplay,
    messageDisplay, tierLabel, durationMinutes, activeAmount, hidePrice,
    hasSamplePlaceholder, validityDateLabel, displayCode, qrValue,
  } = props;

  return (
    <ConceptArticleFrame
      designId={designId}
      hidePrice={hidePrice}
      bg="#0b1b2e"
      color="#ffffff"
      border="1px solid rgba(255, 85, 0, 0.35)"
    >
      <div className="flex flex-col @[34rem]:grid @[34rem]:grid-cols-[12.5rem_minmax(0,1fr)_11.5rem] print:grid print:grid-cols-[11rem_minmax(0,1fr)_11rem]">
        {/* Left golden-hour runway panel with giant duration numeral */}
        <div className="relative min-h-[11rem] @[34rem]:min-h-full overflow-hidden">
          <img
            src={CONCEPT_MEDIA.runwayGoldenHour}
            alt=""
            aria-hidden="true"
            width={960}
            height={540}
            loading="eager"
            decoding="async"
            className="absolute inset-0 h-full w-full object-cover object-center"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0"
            style={{ background: 'linear-gradient(180deg, rgba(7,19,32,0.12) 0%, rgba(7,19,32,0.88) 88%)' }}
          />
          <div className="relative z-10 flex h-full flex-col justify-end p-5">
            <div className="text-6xl @[34rem]:text-7xl font-black leading-[0.86] tabular-nums text-white">
              <bdi dir="ltr">{durationMinutes}</bdi>
            </div>
            <div className="mt-1.5 text-sm font-medium leading-snug text-white/95">
              {conceptCopy.runwayCaption}
            </div>
          </div>
        </div>

        {/* Center dark navy flight manifest */}
        <div className="flex min-w-0 flex-col gap-4 p-5 @[34rem]:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div dir="ltr" className="flex items-center shrink-0">
              <BrandLogo className="h-4 sm:h-5 w-auto" />
            </div>
            <span className="text-xs font-mono" style={{ color: '#cbd5e1' }}>
              {t.vouchers.boardingPassLabel}
            </span>
          </div>

          <h3 className="text-2xl @[34rem]:text-3xl font-extrabold leading-tight text-white">
            {conceptCopy.boardingHeadline(recipientDisplay)}
          </h3>

          {/* Route line */}
          <div className="flex items-center gap-3">
            <div className="min-w-0">
              <div className="text-2xl @[34rem]:text-3xl font-extrabold leading-none text-white"><bdi dir="ltr">TLV</bdi></div>
              <div className="text-xs truncate mt-0.5" style={{ color: '#cbd5e1' }}>{t.contact.addressLine1}</div>
            </div>
            <div className="flex flex-1 items-center gap-2 px-1">
              <span aria-hidden="true" className="h-px flex-1 border-t-2 border-dashed" style={{ borderColor: '#5f7890' }} />
              <Plane aria-hidden="true" className="h-5 w-5 shrink-0 rtl:-scale-x-100" style={{ color: '#ff7b29' }} />
              <span aria-hidden="true" className="h-px flex-1 border-t-2 border-dashed" style={{ borderColor: '#5f7890' }} />
            </div>
            <div className="min-w-0 text-end">
              <div className="text-xl @[34rem]:text-3xl font-extrabold leading-none" style={{ color: '#ff7b29' }}>
                {t.vouchers.routeDestinationAny}
              </div>
              <div className="text-xs truncate mt-0.5" style={{ color: '#cbd5e1' }}>{conceptCopy.airportsHint}</div>
            </div>
          </div>

          {/* 3x2 grid */}
          <div className="grid grid-cols-2 @[28rem]:grid-cols-3 gap-x-4 gap-y-3 border-t border-white/20 pt-3.5 text-xs">
            <div>
              <div style={{ color: '#9fb4c8' }}>{t.vouchers.passenger}</div>
              <div className="mt-0.5 text-sm font-bold text-white break-words">{recipientDisplay}</div>
            </div>
            <div>
              <div style={{ color: '#9fb4c8' }}>{t.vouchers.seatLabel}</div>
              <div className="mt-0.5 text-sm font-bold text-white">{t.vouchers.seatValue}</div>
            </div>
            <div>
              <div style={{ color: '#9fb4c8' }}>{conceptCopy.flightLabel}</div>
              <div className="mt-0.5 text-sm font-bold text-white"><bdi dir="ltr">SD737</bdi></div>
            </div>
            <div>
              <div style={{ color: '#9fb4c8' }}>{t.vouchers.missionPackageLabel}</div>
              <div className="mt-0.5 text-sm font-bold text-white leading-snug">{tierLabel}</div>
            </div>
            <div>
              <div style={{ color: '#9fb4c8' }}>{t.vouchers.giftFrom}</div>
              <div className="mt-0.5 text-sm font-bold text-white break-words">{senderDisplay}</div>
            </div>
            <div>
              <div style={{ color: '#9fb4c8' }}>{t.vouchers.validity}</div>
              <div data-certificate-validity-date className="mt-0.5 text-sm font-bold tabular-nums" style={{ color: '#6ee7b7' }}>
                <bdi suppressHydrationWarning>{validityDateLabel}</bdi>
              </div>
            </div>
          </div>

          <p className="text-xs italic leading-relaxed border-s-2 ps-3" style={{ borderColor: '#ff5500', color: '#e2e8f0' }}>
            &ldquo;{messageDisplay}&rdquo;
          </p>
          <ConceptSampleNotice show={hasSamplePlaceholder} text={t.vouchers.previewSampleLabel} onDark />
        </div>

        {/* Right tear-off stub */}
        <div
          className="flex flex-row items-center justify-between gap-3 p-5 border-t @[34rem]:flex-col @[34rem]:justify-between @[34rem]:border-t-0 @[34rem]:border-s border-dashed border-white/25"
          style={{ background: palette.stubGradient }}
        >
          <div className="min-w-0">
            <div className="text-xs font-mono uppercase" style={{ color: palette.stubMuted }}>
              {t.vouchers.voucherValue}
            </div>
            <ConceptValueBadge
              hidePrice={hidePrice}
              activeAmount={activeAmount}
              label={t.vouchers.hidePriceValueBadge}
              accentColor="#ffffff"
              onDark
            />
            <div className="mt-2 text-xs" style={{ color: palette.stubMuted }}>
              {t.vouchers.observersIncluded}
            </div>
          </div>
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

/** `ivory` — Concept C: Classic diagonal airmail border with refined serif invitation. */
export function AirmailInvitationConcept(props: CertificateConceptViewProps) {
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
      border="1px solid rgba(15, 23, 42, 0.14)"
    >
      <div
        className="p-3 @[34rem]:p-4"
        style={{
          background:
            'repeating-linear-gradient(135deg, #2f9bd8 0px, #2f9bd8 22px, #ffffff 22px, #ffffff 44px, #ff5500 44px, #ff5500 66px, #ffffff 66px, #ffffff 88px)',
        }}
      >
        <div
          className="flex flex-col gap-6 rounded-lg p-6 @[34rem]:flex-row @[34rem]:items-stretch @[34rem]:gap-8 @[34rem]:p-8"
          style={{ backgroundColor: '#fffdf9', color: '#0b1b2e' }}
        >
          {/* Left editorial letter */}
          <div className="flex flex-1 min-w-0 flex-col gap-3">
            <div dir="ltr" className="flex items-center shrink-0">
              <BrandLogo className="h-5 w-auto" />
            </div>

            <p className="mt-2 text-xs font-medium uppercase tracking-wider rtl:tracking-normal" style={{ color: '#475569' }}>
              {conceptCopy.airmailKicker}
            </p>
            <h3 className="font-serif text-3xl @[34rem]:text-4xl font-bold leading-tight tracking-tight" style={{ color: '#0b1b2e' }}>
              {recipientDisplay}
            </h3>
            <p className="font-serif text-base @[34rem]:text-lg leading-relaxed" style={{ color: '#1e293b' }}>
              {conceptCopy.airmailInvite(senderDisplay)}
            </p>

            {/* 3-column rule-divided details */}
            <div
              className="mt-2 grid grid-cols-1 @[28rem]:grid-cols-3 gap-3 py-3"
              style={{ borderTop: '2px solid #0b1b2e', borderBottom: '1px solid #cbd5e1' }}
            >
              <div>
                <div className="text-xs uppercase font-mono" style={{ color: '#475569' }}>{t.vouchers.missionPackageLabel}</div>
                <div className="mt-0.5 text-sm font-bold leading-snug" style={{ color: '#0b1b2e' }}>{tierLabel}</div>
              </div>
              <div>
                <div className="text-xs uppercase font-mono" style={{ color: '#475569' }}>{conceptCopy.planTimeLabel}</div>
                <div className="mt-0.5 text-sm font-bold tabular-nums" style={{ color: '#0b1b2e' }}>
                  <bdi dir="ltr">{durationMinutes} {t.booking.minutesShort}</bdi>
                </div>
              </div>
              <div>
                <div className="text-xs uppercase font-mono" style={{ color: '#475569' }}>{t.vouchers.validity}</div>
                <div data-certificate-validity-date className="mt-0.5 text-sm font-bold tabular-nums" style={{ color: '#047857' }}>
                  <bdi suppressHydrationWarning>{validityDateLabel}</bdi>
                </div>
              </div>
            </div>

            <blockquote className="text-xs leading-relaxed border-s-2 ps-3" style={{ borderColor: '#2f9bd8', color: '#334155' }}>
              &ldquo;{messageDisplay}&rdquo;
            </blockquote>
            <ConceptSampleNotice show={hasSamplePlaceholder} text={t.vouchers.previewSampleLabel} />
          </div>

          {/* Right airmail stamp + QR block */}
          <div
            className="flex flex-row items-center justify-between gap-4 border-t border-dashed pt-4 @[34rem]:w-44 @[34rem]:shrink-0 @[34rem]:flex-col @[34rem]:justify-between @[34rem]:border-t-0 @[34rem]:border-s @[34rem]:pt-0 @[34rem]:ps-6"
            style={{ borderColor: '#94a3b8' }}
          >
            <div className="min-w-0 text-start @[34rem]:text-center">
              <div
                className="inline-block rounded border-2 px-2.5 py-1 text-xs font-mono font-bold uppercase tracking-wider rtl:tracking-normal"
                style={{ borderColor: '#0f4c75', color: '#0f4c75' }}
              >
                <bdi dir="ltr">TLV • PAR AVION</bdi>
              </div>
              <div className="mt-3 text-xs font-mono uppercase" style={{ color: '#475569' }}>
                {t.vouchers.voucherValue}
              </div>
              <ConceptValueBadge
                hidePrice={hidePrice}
                activeAmount={activeAmount}
                label={t.vouchers.hidePriceValueBadge}
                accentColor="#92400e"
              />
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
