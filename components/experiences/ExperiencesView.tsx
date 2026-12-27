'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Clock, Users, Award, CheckCircle2, Gift, ArrowRight } from 'lucide-react';
import { buttonClassName } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { FaqAccordion } from '@/components/ui/FaqAccordion';
import { RelatedGuidesSection } from '@/components/seo/RelatedGuidesSection';
import { useLocalizedInternalHref } from '@/components/layout/navbar/use-localized-internal-href';
import { SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { FACILITY_INFO } from '@/lib/config/facility-info';
import { fillTemplate, formatCurrency } from '@/lib/utils';
import { useLanguage } from '@/lib/i18n/language-context';
import type { ConsentCopy } from '@/lib/legal/consent-copy-he';
import type { Language } from '@/lib/i18n/languages';
import { localizeInternalHref } from '@/lib/i18n/locale-routing';
import { useNamespaceCopy } from '@/lib/i18n/use-namespace-copy';
import type { ExperiencesNamespaceCopy } from '@/lib/data/experience-routes-meta';
import { SUBSCRIPTION_PASSES_META, type SubscriptionPassesNamespaceCopy } from '@/lib/data/subscription-passes-meta';
import type { WorldTour80NamespaceCopy } from '@/lib/data/world-tour-80-meta';
import {
  getExperiencesCategorySubtitle,
  getShortMinutesLabel,
  getWorldTourNavLabel,
} from '@/lib/data/world-tour-nav-label';
import { ExperiencesCategoryBar } from './ExperiencesCategoryBar';
import { PAGE_FAQS_COPY_HE } from '@/lib/seo/page-faqs/he';
import type { PageFaqsNamespaceCopy } from '@/lib/seo/page-faqs/types';
import type { RelatedGuideCard } from '@/lib/seo/related-guides';
import { PAGE_SEO_PATHS } from '@/lib/seo/seo-config';
import { siteUrl } from '@/lib/seo/site-routes';
import { WorldRoutesSection } from '@/components/experiences/WorldRoutesSection';
import { WorldTrioTrigger } from '@/components/experiences/WorldTrioTrigger';
import { packageHasWorldTrio } from '@/lib/data/experience-routes-meta';
import { useSubscriptionCheckout } from '@/components/subscriptions/useSubscriptionCheckout';
import { ExperiencesSubscriptionsSection } from './ExperiencesSubscriptionsSection';

interface ExperiencesViewProps {
  initialLanguage?: Language;
  initialExperiencesCopy?: ExperiencesNamespaceCopy;
  initialSubscriptionPassesCopy?: SubscriptionPassesNamespaceCopy;
  initialConsentCopy?: ConsentCopy;
  initialWorldTourCopy?: WorldTour80NamespaceCopy;
  initialPageFaqs?: PageFaqsNamespaceCopy;
  relatedGuides?: readonly RelatedGuideCard[];
}

export function ExperiencesView({
  initialLanguage,
  initialExperiencesCopy,
  initialSubscriptionPassesCopy,
  initialConsentCopy,
  initialWorldTourCopy,
  initialPageFaqs,
  relatedGuides,
}: ExperiencesViewProps = {}) {
  const { t, language, isRTL, localizedPackages, localizedAddons } = useLanguage();
  const localHref = useLocalizedInternalHref();
  const pageFaqs = useNamespaceCopy(
    'page-faqs',
    initialPageFaqs ? (initialLanguage ?? 'he') : 'he',
    initialPageFaqs ?? PAGE_FAQS_COPY_HE
  );
  const faqSection = pageFaqs.experiences;
  const canonicalUrl = siteUrl(
    FACILITY_INFO.primaryDomain,
    localizeInternalHref(PAGE_SEO_PATHS.experiences, language)
  );
  const searchParams = useSearchParams();
  const categoryParam = searchParams.get('category');
  const resolvedUrlCategory =
    categoryParam === 'recreational' ||
    categoryParam === 'fear_of_flying' ||
    categoryParam === 'subscriptions' ||
    categoryParam === 'world-tour'
      ? categoryParam
      : 'all';
  const [selectedCategory, setSelectedCategory] = useState<string>(resolvedUrlCategory);
  const { pendingPassId, buySubscription, consent } = useSubscriptionCheckout();

  useEffect(() => {
    setSelectedCategory(resolvedUrlCategory);
  }, [resolvedUrlCategory]);

  const selectCategory = (next: string) => {
    setSelectedCategory(next);
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    if (next === 'all') url.searchParams.delete('category');
    else url.searchParams.set('category', next);
    window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`);
  };

  const maxTrackSavingPercent = useMemo(() => {
    let max = 0;
    for (const pass of SUBSCRIPTION_PASSES_META) {
      if (pass.audience !== 'consumer') continue;
      const pkg = SIMULATOR_PACKAGES.find((entry) => entry.id === pass.packageId);
      if (!pkg) continue;
      const standardValue = pkg.priceIls * pass.sessions;
      if (standardValue <= 0) continue;
      const pct = Math.round(((standardValue - pass.priceIls) / standardValue) * 100);
      if (pct > max) max = pct;
    }
    return max;
  }, []);
  const shortMinutes = getShortMinutesLabel(language);

  const categories = [
    { id: 'all', label: t.experiences.all },
    { id: 'recreational', label: t.experiences.recreational },
    { id: 'world-tour', label: getWorldTourNavLabel(language) },
    { id: 'subscriptions', label: t.experiences.subscriptions },
    { id: 'fear_of_flying', label: t.experiences.fearOfFlying },
  ].map((cat) => ({
    ...cat,
    subtitle: getExperiencesCategorySubtitle(language, cat.id, maxTrackSavingPercent),
  }));

  // Exclude B2B corporate and professional training packages from the consumer catalog
  // (Corporate workshops live on /workshops; Professional airline assessment prep lives on /pro)
  const packages = localizedPackages.filter(
    (p) => p.category !== 'corporate' && p.category !== 'training'
  );

  const filteredPackages =
    selectedCategory === 'all'
      ? packages
      : packages.filter((p) => p.category === selectedCategory);

  const showFlightPackages = selectedCategory !== 'subscriptions' && selectedCategory !== 'world-tour';
  const showSubscriptionsGrid = selectedCategory === 'all' || selectedCategory === 'subscriptions';
  const showWorldTour = selectedCategory !== 'fear_of_flying';
  const logbookFirst = selectedCategory === 'recreational';

  const worldRoutesSection = showFlightPackages ? (
    <WorldRoutesSection
      initialLanguage={initialLanguage}
      initialCopy={initialExperiencesCopy}
      previewCount={6}
    />
  ) : null;

  return (
    <div className="flex-1 w-full min-w-0 py-8 sm:py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-8 sm:space-y-10">
      {/* Header */}
      <div className="text-center max-w-3xl mx-auto space-y-3 sm:space-y-4">
        <Badge variant="sky">{t.experiences.badge}</Badge>
        <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-white tracking-tight leading-[1.15]">
          {t.experiences.title}
        </h1>
        <p className="text-slate-300 text-base sm:text-lg leading-relaxed">
          {t.experiences.subtitle}
        </p>
      </div>

      <ExperiencesCategoryBar
        categories={categories}
        selectedCategory={selectedCategory}
        ariaLabel={t.experiences.badge}
        onSelectCategory={selectCategory}
      />

      {logbookFirst && worldRoutesSection}

      {/* 1. Single Flight Packages Grid */}
      {showFlightPackages && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8" data-experiences-packages-grid>
          {filteredPackages.map((pkg) => (
            <Card
              key={pkg.id}
              borderAccent={pkg.featured ? 'sky' : 'none'}
              // backdrop-blur-none: this page stacks ~30 cards; software-rendered WebKit cannot repaint that many blurs.
              className="flex flex-col justify-between relative overflow-hidden backdrop-blur-none sd-card-lift"
            >
              <div className="space-y-5">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-mono tabular-nums text-sky-400 whitespace-nowrap">
                      <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{pkg.durationMinutes} {shortMinutes}</span>
                    </div>
                    {pkg.badge && (
                      <Badge variant={pkg.featured ? 'sky' : 'slate'} className="shrink-0">
                        {pkg.badge}
                      </Badge>
                    )}
                  </div>
                  <h2 className="text-2xl font-bold text-white">{pkg.title}</h2>
                </div>

                <p className="text-slate-400 text-sm leading-relaxed">{pkg.description}</p>

                {/* Price */}
                <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800/80">
                  <div className="flex items-baseline justify-between">
                    <div>
                      <span className="text-3xl font-bold tabular-nums text-white"><bdi dir="ltr">{formatCurrency(pkg.priceIls)}</bdi></span>
                      <span className="text-xs text-slate-400 font-mono ms-1">{t.experiences.perFlight}</span>
                    </div>
                    <span className="text-xs font-mono tabular-nums text-slate-400">
                      {t.experiences.approxUsd} <bdi dir="ltr">${pkg.priceUsd} USD</bdi>
                    </span>
                  </div>
                  <div className="flex items-center gap-4 mt-2 text-xs text-slate-400">
                    <span className="flex items-center gap-1">
                      <Users className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" />
                      <span>
                        {pkg.guestSeats <= 1
                          ? t.experiences.guestsIncludedOne
                          : fillTemplate(t.experiences.guestsIncludedMany, { seats: pkg.guestSeats })}
                      </span>
                    </span>
                    <span className="flex items-center gap-1">
                      <Award className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                      <span>{t.experiences.instructorIncluded}</span>
                    </span>
                  </div>
                </div>

                {/* Clear, localized session inclusions rather than a small generic highlights label. */}
                <div className="space-y-3 rounded-xl border border-sky-500/20 bg-sky-500/5 p-4">
                  <p className="text-sm sm:text-base font-bold text-white">
                    {t.experiences.packageHighlights}
                  </p>
                  <ul className="space-y-2 text-sm text-slate-200">
                    {pkg.features.map((feat, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" aria-hidden="true" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                  {packageHasWorldTrio(pkg) && (
                    <WorldTrioTrigger
                      modalCopy={initialLanguage === language ? initialExperiencesCopy?.modal : undefined}
                    />
                  )}
                </div>
              </div>

              {/* Action Button */}
              <div className="pt-8 mt-auto">
                <Link
                  href={localHref(`/book?package=${pkg.slug}`)}
                  data-ui-control="button"
                  data-button-variant={pkg.featured ? 'primary' : 'secondary'}
                  className={buttonClassName(
                    pkg.featured ? 'primary' : 'secondary',
                    'md',
                    'w-full justify-between min-h-[44px]'
                  )}
                >
                  <span>
                    {t.experiences.bookThisFlight}
                    <span className="sr-only"> — {pkg.title}</span>
                  </span>
                  <ArrowRight className={`w-4 h-4 ${isRTL ? 'rotate-180' : ''}`} aria-hidden="true" />
                </Link>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* 1b. Experience Flights: World Trio routes, sights and adventures in the captain's voice. */}
      {!logbookFirst && worldRoutesSection}

      {/* 2. Single-payment flight tracks & Around the World in 80 Days showcase */}
      {(showSubscriptionsGrid || showWorldTour) && (
        <ExperiencesSubscriptionsSection
          language={language}
          initialLanguage={initialLanguage}
          initialPassesCopy={initialSubscriptionPassesCopy}
          initialConsentCopy={initialConsentCopy}
          initialWorldTourCopy={initialWorldTourCopy}
          isRTL={isRTL}
          minutesTimeLabel={t.experiences.minutesTime}
          localizedAddons={localizedAddons}
          localHref={localHref}
          pendingPassId={pendingPassId}
          consent={consent}
          showSubscriptionsGrid={showSubscriptionsGrid}
          showWorldTour={showWorldTour}
          onBuySubscription={buySubscription}
        />
      )}

      {/* 3 & 4. Professional Pilot Assessment + B2B Corporate Workshops Bridge Banners */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-orange-500/30 bg-slate-900/80 p-6 sm:p-8 flex flex-col justify-between gap-6 sd-panel-lift">
          <div className="space-y-2.5 text-start">
            <Badge variant="amber">{t.experiences.proBridgeBadge}</Badge>
            <h2 className="text-xl sm:text-2xl font-bold text-white leading-snug">
              {t.experiences.proBridgeTitle}
            </h2>
            <p className="text-slate-300 text-sm leading-relaxed">
              {t.experiences.proBridgeDesc}
            </p>
          </div>
          <div>
            <Link
              href={localHref('/pro')}
              data-ui-control="button"
              data-button-variant="outline"
              className={buttonClassName('outline', 'lg', 'shrink-0 min-h-[44px]')}
            >
              <span>{t.experiences.proBridgeButton}</span>
              <ArrowRight className={`w-4 h-4 ${isRTL ? 'rotate-180' : ''}`} aria-hidden="true" />
            </Link>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6 sm:p-8 flex flex-col justify-between gap-6 sd-panel-lift">
          <div className="space-y-2.5 text-start">
            <Badge variant="amber">{t.experiences.b2bBadge}</Badge>
            <h2 className="text-xl sm:text-2xl font-bold text-white leading-snug">
              {t.experiences.b2bTitle}
            </h2>
            <p className="text-slate-300 text-sm leading-relaxed">
              {t.experiences.b2bDesc}
            </p>
          </div>
          <div>
            <Link
              href={localHref('/workshops')}
              data-ui-control="button"
              data-button-variant="outline"
              className={buttonClassName('outline', 'lg', 'shrink-0 min-h-[44px]')}
            >
              <span>{t.experiences.b2bButton}</span>
              <ArrowRight className={`w-4 h-4 ${isRTL ? 'rotate-180' : ''}`} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>

      {/* 5. Visible FAQ Accordion + Synced FAQPage JSON-LD */}
      <FaqAccordion
        groupName="experiences-faq"
        id="faq"
        titleId="experiences-faq-title"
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

      {/* 6. Gift Voucher Teaser Banner */}
      <div className="rounded-2xl border border-sky-500/25 bg-slate-900/80 p-8 sm:p-10 flex flex-col md:flex-row items-center justify-between gap-6 sd-panel-lift">
        <div className="space-y-2 text-center md:text-start">
          <div className="inline-flex items-center gap-2 text-xs font-mono text-sky-400 font-semibold">
            <Gift className="w-4 h-4" aria-hidden="true" />
            <span>{t.experiences.giftTeaserBadge}</span>
          </div>
          <h2 className="text-2xl sm:text-4xl font-bold text-white leading-[1.2]">{t.experiences.giftTeaserTitle}</h2>
          <p className="text-slate-300 text-sm max-w-xl">
            {t.experiences.giftTeaserDesc}
          </p>
        </div>
        {/* Wraps on phones: a no-wrap label made the page ~359px wide at 320px. */}
        <Link
          href={localHref('/gifts')}
          data-ui-control="button"
          data-button-variant="primary"
          className={buttonClassName('primary', 'lg', 'text-center sm:whitespace-nowrap min-h-[44px]')}
        >
          <Gift className="w-5 h-5" aria-hidden="true" />
          <span>{t.experiences.customizeVoucher}</span>
        </Link>
      </div>
    </div>
  );
}
