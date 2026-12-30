'use client';

import React, { useId, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Check, CheckCircle2, Clock, HeartHandshake, MessageCircle, ShieldCheck, Users } from 'lucide-react';
import { useLanguage } from '@/lib/i18n/language-context';
import type { Language } from '@/lib/i18n/languages';
import { localizeInternalHref } from '@/lib/i18n/locale-routing';
import { useNamespaceCopy } from '@/lib/i18n/use-namespace-copy';
import { useLocalizedInternalHref } from '@/components/layout/navbar/use-localized-internal-href';
import { BidiText } from '@/components/ui/BidiText';
import { buttonClassName } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { CockpitMediaFrame } from '@/components/ui/CockpitMediaFrame';
import { FaqAccordion } from '@/components/ui/FaqAccordion';
import { RelatedGuidesSection } from '@/components/seo/RelatedGuidesSection';
import { FACILITY_INFO } from '@/lib/config/facility-info';
import { FEAR_OF_FLYING_MEDIA, pickLocalizedMediaText } from '@/lib/media/cockpit-media';
import { CBT_WINDOW_NOTE } from '@/lib/scheduler/cbt-therapist-window';
import { CBT_THERAPIST_ADDON_ID } from '@/lib/scheduler/mission-calculator';
import { PAGE_FAQS_COPY_HE } from '@/lib/seo/page-faqs/he';
import type { PageFaqsNamespaceCopy } from '@/lib/seo/page-faqs/types';
import type { RelatedGuideCard } from '@/lib/seo/related-guides';
import { PAGE_SEO_PATHS } from '@/lib/seo/seo-config';
import { siteUrl } from '@/lib/seo/site-routes';
import { formatIls } from '@/lib/utils';
import { CbtOptionsSection } from './CbtOptionsSection';
import { ExposureLadderSection } from './ExposureLadderSection';
import { FearTestimonialsSection } from './FearTestimonialsSection';
import { WhyFearSection } from './WhyFearSection';
import type { FearCopy } from './fear-copy';

const FEAR_OF_FLYING_PACKAGE_ID = 'pkg-fear-of-flying-90';
const STEP_ICONS = [MessageCircle, HeartHandshake, ShieldCheck] as const;

interface FearOfFlyingViewProps {
  initialLanguage?: Language;
  initialCopy?: FearCopy;
  initialPageFaqs?: PageFaqsNamespaceCopy;
  relatedGuides?: readonly RelatedGuideCard[];
}

export function FearOfFlyingView({
  initialLanguage,
  initialCopy,
  initialPageFaqs,
  relatedGuides,
}: FearOfFlyingViewProps) {
  const { language, isRTL, localizedPackages, localizedAddons } = useLanguage();
  const localHref = useLocalizedInternalHref();
  const copy = useNamespaceCopy('fear-of-flying', initialLanguage, initialCopy);
  const pageFaqs = useNamespaceCopy(
    'page-faqs',
    initialPageFaqs ? (initialLanguage ?? 'he') : 'he',
    initialPageFaqs ?? PAGE_FAQS_COPY_HE
  );
  const faqSection = pageFaqs.fearOfFlying;
  const canonicalUrl = siteUrl(
    FACILITY_INFO.primaryDomain,
    localizeInternalHref(PAGE_SEO_PATHS.fearOfFlying, language)
  );
  const [withCbtTherapist, setWithCbtTherapist] = useState(false);
  const cbtBaseId = useId();
  const cbtTitleId = `${cbtBaseId}-title`;
  const cbtDescId = `${cbtBaseId}-desc`;
  const cbtNoteId = `${cbtBaseId}-note`;

  const pkg = localizedPackages.find((candidate) => candidate.id === FEAR_OF_FLYING_PACKAGE_ID);
  const cbtAddon = localizedAddons.find((candidate) => candidate.id === CBT_THERAPIST_ADDON_ID);
  const pkgSlug = pkg?.slug ?? 'fear-of-flying-course';
  const baseBookHref = localHref(`/book?package=${pkgSlug}`);
  const activeBookHref = withCbtTherapist
    ? localHref(`/book?package=${pkgSlug}&addons=${CBT_THERAPIST_ADDON_ID}`)
    : baseBookHref;
  const rulesHref = localHref('/rules#fear-of-flying');

  const basePriceIls = pkg?.priceIls ?? 690;
  const cbtPriceIls = cbtAddon?.priceIls ?? 350;
  const totalPriceIls = withCbtTherapist ? basePriceIls + cbtPriceIls : basePriceIls;

  return (
    <div className="flex-1 w-full min-w-0 py-10 sm:py-16 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto space-y-16 sm:space-y-20">
      {/* 1. CALM HERO */}
      <section className="text-center max-w-3xl mx-auto space-y-6 sm:space-y-8">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-sky-500/15 border border-sky-500/40 text-xs font-mono text-sky-300 font-medium">
          <HeartHandshake className="w-4 h-4 text-sky-400" aria-hidden="true" />
          <span>{copy.badge}</span>
        </div>

        <h1 className="text-3xl sm:text-5xl font-bold text-white tracking-tight leading-tight">{copy.title}</h1>

        <p className="text-slate-300 text-base sm:text-lg leading-relaxed">{copy.subtitle}</p>

        <div className="flex flex-row flex-wrap items-center justify-center gap-3 sm:gap-4 pt-2">
          <Link
            href={activeBookHref}
            data-ui-control="button"
            data-button-variant="primary"
            className={buttonClassName('primary', 'lg')}
          >
            {withCbtTherapist ? copy.ctaBookWithCbt : copy.ctaBook}
          </Link>
          <a
            href="#exposure-ladder"
            data-ui-control="button"
            data-button-variant="outline"
            className={buttonClassName('outline', 'lg')}
          >
            {copy.ctaHow}
          </a>
        </div>

        <ul className="pt-4 grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3.5 text-start">
          {copy.reassurance.map((item) => (
            <li
              key={item}
              className="p-3 rounded-xl border border-slate-800/80 bg-slate-900/60 flex items-center gap-2.5 text-xs sm:text-sm text-slate-200 font-semibold leading-tight sd-card-lift"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </section>

      {/* 1.5. CALM DAYLIGHT COCKPIT PROOF */}
      <section className="max-w-3xl mx-auto">
        <CockpitMediaFrame
          media={FEAR_OF_FLYING_MEDIA}
          alt={pickLocalizedMediaText(FEAR_OF_FLYING_MEDIA.alt, language)}
          caption={
            FEAR_OF_FLYING_MEDIA.caption
              ? pickLocalizedMediaText(FEAR_OF_FLYING_MEDIA.caption, language)
              : undefined
          }
        />
      </section>

      {/* 1.75. WHY FLYING FEELS SCARY */}
      <WhyFearSection copy={copy} />

      {/* 2. THE 3-PILLAR METHOD + 5-LEVEL CONTROLLED EXPOSURE LADDER */}
      <ExposureLadderSection copy={copy} />

      {/* 3. THE SESSION, STEP BY STEP */}
      <section id="how-it-works" className="space-y-8 scroll-mt-24">
        <div className="text-center max-w-2xl mx-auto space-y-3">
          <h2 className="text-2xl sm:text-3xl font-bold text-white">{copy.stepsTitle}</h2>
          <p className="text-slate-400 text-sm sm:text-base">{copy.stepsSubtitle}</p>
        </div>
        <ol className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5 list-none p-0 m-0">
          {copy.steps.map((step, index) => {
            const Icon = STEP_ICONS[index] ?? ShieldCheck;
            return (
              <li key={step.title}>
                <Card className="h-full p-5 sm:p-6 space-y-3 sd-card-lift">
                  <div className="flex items-center gap-3">
                    <span className="w-9 h-9 rounded-full bg-sky-500/15 border border-sky-500/40 text-sky-300 font-mono font-bold flex items-center justify-center text-sm">
                      {index + 1}
                    </span>
                    <Icon className="w-5 h-5 text-sky-400" aria-hidden="true" />
                  </div>
                  <h3 className="text-lg font-bold text-white">{step.title}</h3>
                  <p className="text-sm text-slate-300 leading-relaxed">{step.desc}</p>
                </Card>
              </li>
            );
          })}
        </ol>
      </section>

      {/* 3.5. VERIFIED CUSTOMER REVIEWS & SCREENSHOTS */}
      <FearTestimonialsSection copy={copy.testimonials} />

      {/* 4. UPGRADED PACKAGE & INTERACTIVE CBT CO-LEAD BOOKING CARD */}
      {pkg && (
        <section id="booking-options" className="grid grid-cols-1 lg:grid-cols-5 gap-6 items-start scroll-mt-24">
          <Card className="lg:col-span-3 p-6 sm:p-8 space-y-5 sd-card-lift">
            <div className="space-y-2">
              <h2 className="text-2xl sm:text-3xl font-bold text-white">{pkg.title}</h2>
              <p className="text-slate-300 text-sm sm:text-base leading-relaxed">{pkg.description}</p>
            </div>
            <h3 className="text-sm font-mono font-semibold text-sky-300">{copy.includedTitle}</h3>
            <ul className="space-y-2.5">
              {pkg.features.map((feature) => (
                <li key={feature} className="flex items-start gap-2.5 text-sm text-slate-200">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{feature}</span>
                </li>
              ))}
            </ul>
          </Card>

          <Card className="lg:col-span-2 p-6 sm:p-8 space-y-5 border-sky-500/30 sd-card-lift">
            <div className="space-y-1.5">
              <div className="flex items-baseline gap-2">
                <bdi
                  dir="ltr"
                  data-testid="fof-session-total"
                  className="text-4xl font-bold tabular-nums text-white"
                >
                  {formatIls(totalPriceIls)}
                </bdi>
                <span className="text-sm text-slate-400">{copy.perSession}</span>
              </div>
              {withCbtTherapist && (
                <p className="text-xs font-mono text-emerald-400 flex flex-wrap items-center gap-1.5">
                  <span>{copy.cbtBreakdownLabel}:</span>
                  <bdi dir="ltr" data-testid="fof-cbt-breakdown" className="font-semibold tabular-nums">
                    {formatIls(basePriceIls)} + {formatIls(cbtPriceIls)} = {formatIls(totalPriceIls)}
                  </bdi>
                </p>
              )}
            </div>

            <ul className="space-y-3 text-sm text-slate-200">
              <li className="flex items-start gap-2.5">
                <Clock className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{copy.minutes.replace('{count}', String(pkg.durationMinutes))}</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Users className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{copy.companion}</span>
              </li>
            </ul>

            {/* INTERACTIVE LICENSED CBT THERAPIST CO-LEAD ADD-ON TOGGLE */}
            <label
              data-testid="fof-cbt-toggle"
              data-cbt-selected={withCbtTherapist ? 'true' : 'false'}
              className={`block p-4 rounded-xl border transition-colors cursor-pointer focus-within:ring-2 focus-within:ring-sky-400 ${
                withCbtTherapist
                  ? 'border-sky-400 bg-sky-500/15'
                  : 'border-slate-800 bg-slate-950/70 hover:border-sky-500/50'
              }`}
            >
              <div className="flex items-start gap-3">
                <span className="relative mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center">
                  <input
                    type="checkbox"
                    checked={withCbtTherapist}
                    onChange={(event) => setWithCbtTherapist(event.target.checked)}
                    aria-labelledby={cbtTitleId}
                    aria-describedby={`${cbtDescId} ${cbtNoteId}`}
                    className="peer sr-only"
                  />
                  <span
                    aria-hidden="true"
                    className={`flex h-5 w-5 items-center justify-center rounded-md border transition-colors ${
                      withCbtTherapist
                        ? 'border-sky-400 bg-sky-500 text-slate-950'
                        : 'border-slate-600 bg-slate-900 text-transparent'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5 stroke-[3]" />
                  </span>
                </span>

                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-mono font-medium text-emerald-400">
                      {copy.cbtAddonBadge}
                    </span>
                    <bdi dir="ltr" className="text-sm font-mono font-bold tabular-nums text-emerald-400">
                      +{formatIls(cbtPriceIls)}
                    </bdi>
                  </div>
                  <div id={cbtTitleId} className="text-sm font-semibold text-white leading-snug">
                    {copy.cbtAddonTitle}
                  </div>
                  <p id={cbtDescId} className="text-xs text-slate-300 leading-relaxed">{copy.cbtAddonDesc}</p>
                  <p id={cbtNoteId} data-testid="fof-cbt-window-note" className="text-xs text-slate-400">
                    <BidiText text={CBT_WINDOW_NOTE[language] ?? CBT_WINDOW_NOTE.he} />
                  </p>
                </div>
              </div>
            </label>

            <p
              data-testid="fof-booking-scope"
              className="text-xs text-slate-300 leading-relaxed rounded-lg border border-slate-800 bg-slate-950/60 p-3"
            >
              {copy.honesty}{' '}
              <Link
                href={rulesHref}
                className="font-semibold text-sky-400 hover:text-sky-300 underline underline-offset-2"
              >
                {copy.honestyRulesLink}
              </Link>
            </p>

            <Link
              href={activeBookHref}
              data-testid="fof-book-cta"
              data-ui-control="button"
              data-button-variant="primary"
              className={buttonClassName('primary', 'lg', 'w-full')}
            >
              {withCbtTherapist ? copy.ctaBookWithCbt : copy.ctaBook}
            </Link>
          </Card>
        </section>
      )}

      {/* 5. BRING YOUR OWN CBT THERAPIST + 3-SESSION PROGRESSIVE TRACK */}
      <CbtOptionsSection copy={copy} />

      {/* 6. WHO GUIDES YOU + HONEST SCOPE (ALIGNED WITH /rules#fear-of-flying) */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card className="p-6 sm:p-8 space-y-3 sd-card-lift">
          <h2 className="text-xl sm:text-2xl font-bold text-white">{copy.guideTitle}</h2>
          <p className="text-slate-300 text-sm sm:text-base leading-relaxed">{copy.guideDesc}</p>
        </Card>
        <Card className="p-6 sm:p-8 space-y-3 border-slate-700 sd-card-lift">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" aria-hidden="true" />
            <h2 className="text-xl sm:text-2xl font-bold text-white">{copy.honestyTitle}</h2>
          </div>
          <p className="text-slate-300 text-sm sm:text-base leading-relaxed">{copy.honesty}</p>
          <div className="pt-1">
            <Link
              href={rulesHref}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-sky-400 hover:text-sky-300 underline underline-offset-4"
            >
              <span>{copy.honestyRulesLink}</span>
              <ArrowRight className={`w-4 h-4 ${isRTL ? 'rotate-180' : ''}`} aria-hidden="true" />
            </Link>
          </div>
        </Card>
      </section>

      {/* 7. VISIBLE FAQ ACCORDION + SYNCED FAQPAGE JSON-LD */}
      <FaqAccordion
        groupName="fear-of-flying-faq"
        id="faq"
        titleId="fear-of-flying-faq-title"
        eyebrow={faqSection.eyebrow}
        title={faqSection.title}
        subtitle={faqSection.subtitle}
        faqs={faqSection.faqs}
        canonicalUrl={canonicalUrl}
        language={language}
        useBidiText
        sectionClassName="scroll-mt-28 max-w-3xl mx-auto space-y-8 pt-4"
      />

      <RelatedGuidesSection guides={relatedGuides} language={language} />

      {/* 8. FINAL CTA */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 sm:p-8 flex flex-col md:flex-row items-center justify-between gap-6 sd-panel-lift">
        <div className="space-y-1 text-center md:text-start">
          <h2 className="text-xl sm:text-2xl font-bold text-white">{copy.finalTitle}</h2>
          <p className="text-slate-400 text-sm">{copy.finalDesc}</p>
        </div>
        <Link
          href={activeBookHref}
          data-ui-control="button"
          data-button-variant="primary"
          className={buttonClassName('primary', 'lg', 'w-full md:w-auto')}
        >
          {withCbtTherapist ? copy.ctaBookWithCbt : copy.ctaBook}
          <ArrowRight className={`w-5 h-5 ${isRTL ? 'rotate-180' : ''}`} aria-hidden="true" />
        </Link>
      </section>
    </div>
  );
}
