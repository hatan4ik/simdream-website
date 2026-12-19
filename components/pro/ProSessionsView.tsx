'use client';

import Link from 'next/link';
import { ArrowRight, Clock, ExternalLink } from 'lucide-react';
import { useLocalizedInternalHref } from '@/components/layout/navbar/use-localized-internal-href';
import { useSubscriptionCheckout } from '@/components/subscriptions/useSubscriptionCheckout';
import { Badge } from '@/components/ui/Badge';
import { buttonClassName } from '@/components/ui/Button';
import { FaqAccordion } from '@/components/ui/FaqAccordion';
import { RelatedGuidesSection } from '@/components/seo/RelatedGuidesSection';
import { SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { FACILITY_INFO } from '@/lib/config/facility-info';
import {
  getSubscriptionPassMetaFinancials,
  PRO_SUBSCRIPTION_PASSES_META,
  type SubscriptionPassesNamespaceCopy,
} from '@/lib/data/subscription-passes-meta';
import { useLanguage } from '@/lib/i18n/language-context';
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
import { ProHeroAndPrepSection } from './ProHeroAndPrepSection';
import { ProTracksAndBridgeSection } from './ProTracksAndBridgeSection';

const SIMDREAM_SERVICE_URLS: Record<string, string> = {
  'airline-prep-60-pro':
    'https://www.simdream.co.il/service-page/airline-interview-prep-60-pro?referral=service_list_widget',
  'airline-prep-90-pro':
    'https://www.simdream.co.il/service-page/airline-interview-prep-90-pro?referral=service_list_widget',
  'airline-assessment-prep':
    'https://www.simdream.co.il/service-page/airline-interview-prep-120-pro?referral=service_list_widget',
  'pkg-pro-60':
    'https://www.simdream.co.il/service-page/airline-interview-prep-60-pro?referral=service_list_widget',
  'pkg-pro-90':
    'https://www.simdream.co.il/service-page/airline-interview-prep-90-pro?referral=service_list_widget',
  'pkg-assessment-prep-120':
    'https://www.simdream.co.il/service-page/airline-interview-prep-120-pro?referral=service_list_widget',
};

interface ProSessionsViewProps {
  initialLanguage?: Language;
  initialCopy?: ProCopy;
  initialPassesCopy?: SubscriptionPassesNamespaceCopy;
  initialPageFaqs?: PageFaqsNamespaceCopy;
  relatedGuides?: readonly RelatedGuideCard[];
}

export function ProSessionsView({
  initialLanguage,
  initialCopy,
  initialPassesCopy,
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
  const { pendingPassId, buySubscription } = useSubscriptionCheckout();

  /** PRO prices come from the package registry, never from the copy (AGENTS.md §6.3, §8). */
  const priceForSlug = (slug: string): string => {
    const pkg = SIMULATOR_PACKAGES.find((entry) => entry.slug === slug);
    if (!pkg) throw new Error(`Unknown PRO package slug ${slug}`);
    return formatCurrency(pkg.priceIls);
  };
  const proTracks = PRO_SUBSCRIPTION_PASSES_META.map((sourcePass) => ({
    sourcePass,
    localizedCopy: passesNamespaceCopy.passes[sourcePass.id],
    financials: getSubscriptionPassMetaFinancials(sourcePass),
  }));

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
            const price = priceForSlug(pkg.slug);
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
                    <div className="flex items-baseline gap-2 mt-2">
                      <span className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-white">
                        <bdi dir="ltr">{price}</bdi>
                      </span>
                      <span className="text-xs text-slate-400 font-mono">
                        {copy.perSession}
                      </span>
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
                    className={buttonClassName(
                      isRecommended ? 'primary' : 'secondary',
                      'md',
                      'w-full justify-between'
                    )}
                  >
                    <span>{copy.bookBtn.replace('{title}', pkg.title).replace('{price}', price)}</span>
                    <ArrowRight className={`w-4 h-4 ${isRTL ? 'rotate-180' : ''}`} aria-hidden="true" />
                  </Link>

                  <div className="text-center pt-1">
                    <a
                      href={
                        SIMDREAM_SERVICE_URLS[pkg.slug] ||
                        'https://www.simdream.co.il/booking'
                      }
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-amber-300 transition-colors"
                    >
                      <span>
                        {copy.officialServicePage}
                        <span className="sr-only"> — {pkg.title}</span>
                      </span>
                      <ExternalLink className="w-3.5 h-3.5 text-amber-400/80" aria-hidden="true" />
                    </a>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <p className="text-xs text-slate-400 leading-relaxed max-w-4xl">
          {copy.interviewNote}
        </p>
      </section>

      <ProTracksAndBridgeSection
        copy={copy}
        isRTL={isRTL}
        localHref={localHref}
        proTracks={proTracks}
        pendingPassId={pendingPassId}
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

      <RelatedGuidesSection guides={relatedGuides} language={initialLanguage ?? language} />
    </div>
  );
}
