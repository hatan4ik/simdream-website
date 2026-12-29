'use client';

import Link from 'next/link';
import { ArrowRight, Clock } from 'lucide-react';
import { useLocalizedInternalHref } from '@/components/layout/navbar/use-localized-internal-href';
import { useSubscriptionCheckout } from '@/components/subscriptions/useSubscriptionCheckout';
import { Badge } from '@/components/ui/Badge';
import { buttonClassName } from '@/components/ui/Button';
import { FaqAccordion } from '@/components/ui/FaqAccordion';
import { RelatedGuidesSection } from '@/components/seo/RelatedGuidesSection';
import { formatSavePercentPitch, getProBaseDiscount } from '@/lib/catalog/discount-pitch';
import { SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { FACILITY_INFO } from '@/lib/config/facility-info';
import {
  PRO_SUBSCRIPTION_PASSES_META,
  type SubscriptionPassesNamespaceCopy,
} from '@/lib/data/subscription-passes-meta';
import { useLanguage } from '@/lib/i18n/language-context';
import type { ConsentCopy } from '@/lib/legal/consent-copy-he';
import type { Language } from '@/lib/i18n/languages';
import { localizeInternalHref } from '@/lib/i18n/locale-routing';
import { useNamespaceCopy } from '@/lib/i18n/use-namespace-copy';
import { PAGE_FAQS_COPY_HE } from '@/lib/seo/page-faqs/he';
import type { PageFaqsNamespaceCopy } from '@/lib/seo/page-faqs/types';
import type { RelatedGuideCard } from '@/lib/seo/related-guides';
import { PAGE_SEO_PATHS } from '@/lib/seo/seo-config';
import { siteUrl } from '@/lib/seo/site-routes';
import { formatCurrency } from '@/lib/utils';
import type { ProCopy } from './pro-copy';
import { ProComparisonSection } from './ProComparisonSection';
import { ProHeroAndPrepSection } from './ProHeroAndPrepSection';
import { ProTracksAndBridgeSection } from './ProTracksAndBridgeSection';

interface ProSessionsViewProps {
  initialLanguage?: Language;
  initialCopy?: ProCopy;
  initialPassesCopy?: SubscriptionPassesNamespaceCopy;
  initialConsentCopy?: ConsentCopy;
  initialPageFaqs?: PageFaqsNamespaceCopy;
  relatedGuides?: readonly RelatedGuideCard[];
}

export function ProSessionsView({
  initialLanguage,
  initialCopy,
  initialPassesCopy,
  initialConsentCopy,
  initialPageFaqs,
  relatedGuides,
}: ProSessionsViewProps = {}) {
  const { language, isRTL } = useLanguage();
  const localHref = useLocalizedInternalHref();
  const copy = useNamespaceCopy('pro', initialLanguage, initialCopy);
  const passesNamespaceCopy = useNamespaceCopy('subscription-passes', initialLanguage, initialPassesCopy);
  const pageFaqs = useNamespaceCopy(
    'page-faqs',
    initialPageFaqs ? (initialLanguage ?? 'he') : 'he',
    initialPageFaqs ?? PAGE_FAQS_COPY_HE
  );
  const faqSection = pageFaqs.pro;
  const canonicalUrl = siteUrl(
    FACILITY_INFO.primaryDomain,
    localizeInternalHref(PAGE_SEO_PATHS.pro, language)
  );
  const { pendingPassId, buySubscription, consent } = useSubscriptionCheckout();

  /** PRO prices and base-rate discounts come from the package registry, never from copy (AGENTS.md §6.3, §8). */
  const packageForSlug = (slug: string) => {
    const pkg = SIMULATOR_PACKAGES.find((entry) => entry.slug === slug);
    if (!pkg) throw new Error(`Unknown PRO package slug ${slug}`);
    return pkg;
  };
  const priceForSlug = (slug: string): string => formatCurrency(packageForSlug(slug).priceIls);
  const recreationalPrices = SIMULATOR_PACKAGES.filter((p) => p.category === 'recreational').map((p) => p.priceIls);
  const proPrices = SIMULATOR_PACKAGES.filter((p) => p.category === 'training').map((p) => p.priceIls);
  const experienceRange = `${formatCurrency(Math.min(...recreationalPrices))}–${formatCurrency(Math.max(...recreationalPrices))}`;
  const proRange = `${formatCurrency(Math.min(...proPrices))}–${formatCurrency(Math.max(...proPrices))}`;
  const trackHourlyRate = formatCurrency(
    Math.min(
      ...PRO_SUBSCRIPTION_PASSES_META.map((pass) =>
        Math.round((pass.priceIls / (pass.sessions * pass.sessionMinutes)) * 60)
      )
    )
  );
  const proTracks = PRO_SUBSCRIPTION_PASSES_META.map((sourcePass) => {
    const baseDiscount = getProBaseDiscount(
      sourcePass.sessions * sourcePass.sessionMinutes,
      sourcePass.priceIls
    );
    return {
      sourcePass,
      localizedCopy: passesNamespaceCopy.passes[sourcePass.id],
      financials: {
        standardValueIls: baseDiscount.baseValueIls,
        savingsIls: baseDiscount.savingsIls,
        savingsPercent: baseDiscount.savingsPercent,
      },
      baseDiscountPercent: baseDiscount.savingsPercent,
    };
  });

  return (
    <div className="flex-1 w-full min-w-0 py-10 sm:py-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-16 sm:space-y-20">
      <ProHeroAndPrepSection
        copy={copy}
        isRTL={isRTL}
        localHref={localHref}
        priceForSlug={priceForSlug}
      />

      {/* 3. SESSION DEPTH BREAKDOWN & DIRECT BOOKING OPTIONS */}
      <section className="space-y-8">
        <div className="max-w-4xl space-y-3">
          <Badge variant="amber">{copy.interviewGuideBadge}</Badge>
          <h2 className="text-2xl sm:text-4xl font-bold text-white leading-[1.2]">
            {copy.interviewGuideTitle}
          </h2>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            {copy.interviewGuideDesc}
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {copy.interviewPackages.map((pkg) => {
            const isRecommended = pkg.slug === 'airline-prep-90-pro';
            const registryPkg = packageForSlug(pkg.slug);
            const price = formatCurrency(registryPkg.priceIls);
            const baseDiscount = getProBaseDiscount(registryPkg.durationMinutes, registryPkg.priceIls);
            return (
              <div
                key={pkg.slug}
                data-package-card
                data-featured={isRecommended ? 'true' : 'false'}
                className={`rounded-2xl border p-6 flex flex-col justify-between space-y-5 sd-card-lift ${
                  isRecommended
                    ? 'border-orange-500/80 ring-2 ring-orange-500/30 bg-slate-900/90'
                    : 'border-slate-800 bg-slate-900/50'
                }`}
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-amber-300 font-mono text-xs font-bold">
                      <Clock className="w-4 h-4" aria-hidden="true" />
                      <span>{pkg.duration}</span>
                    </div>
                    {isRecommended && (
                      <span className="text-xs font-semibold text-amber-400 bg-amber-500/15 border border-amber-500/30 px-2 py-0.5 rounded-full">
                        {copy.recommendedBadge}
                      </span>
                    )}
                  </div>

                  <div>
                    <h3 className="text-xl font-bold text-white">{pkg.title}</h3>
                    <div className="flex flex-wrap items-baseline gap-2 mt-2">
                      <span className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-white">
                        <bdi dir="ltr">{price}</bdi>
                      </span>
                      {baseDiscount.savingsPercent > 0 && (
                        <s className="text-sm font-mono tabular-nums text-slate-400">
                          <bdi dir="ltr">{formatCurrency(baseDiscount.baseValueIls)}</bdi>
                        </s>
                      )}
                      <span className="text-xs text-slate-400 font-mono">
                        {copy.perSession}
                      </span>
                      {baseDiscount.savingsPercent > 0 && (
                        <Badge
                          variant="emerald"
                          className="tabular-nums font-semibold"
                          data-pro-discount-pitch
                        >
                          {formatSavePercentPitch(language, baseDiscount.savingsPercent)}
                        </Badge>
                      )}
                    </div>
                  </div>

                  <p className="text-sm text-slate-300 leading-relaxed">
                    {pkg.bestFor}
                  </p>

                  <div className="border-t border-slate-800/80 pt-3 text-sm text-sky-200 leading-relaxed">
                    <span className="font-bold text-sky-300">
                      {copy.sessionFlowLabel}
                    </span>
                    {pkg.flow}
                  </div>
                </div>

                <div className="pt-4 space-y-2.5">
                  <Link
                    href={localHref(`/book?package=${pkg.slug}`)}
                    data-ui-control="button"
                    data-button-variant={isRecommended ? 'primary' : 'secondary'}
                    data-cta-placement="pro-session-card"
                    data-cta-id={`pro-book-${pkg.slug}`}
                    className={buttonClassName(
                      isRecommended ? 'primary' : 'secondary',
                      'md',
                      'w-full justify-between'
                    )}
                  >
                    <span>{copy.bookBtn.replace('{title}', pkg.title).replace('{price}', price)}</span>
                    <ArrowRight className={`w-4 h-4 ${isRTL ? 'rotate-180' : ''}`} aria-hidden="true" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>

        <p className="text-xs text-slate-400 leading-relaxed max-w-4xl">
          {copy.interviewNote}
        </p>
      </section>

      <ProComparisonSection
        copy={copy.comparison}
        experienceRange={experienceRange}
        proRange={proRange}
        trackHourlyRate={trackHourlyRate}
        isRTL={isRTL}
        localHref={localHref}
      />

      <ProTracksAndBridgeSection
        copy={copy}
        checkoutCopy={passesNamespaceCopy.checkout}
        language={language}
        isRTL={isRTL}
        localHref={localHref}
        proTracks={proTracks}
        pendingPassId={pendingPassId}
        consent={consent}
        initialLanguage={initialLanguage}
        initialConsentCopy={initialConsentCopy}
        onBuyTrack={buySubscription}
      />

      <FaqAccordion
        groupName="pro-faq"
        id="faq"
        titleId="pro-faq-title"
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
    </div>
  );
}
