'use client';

import React, { useState } from 'react';
import dynamic from 'next/dynamic';
import { ArrowRight, MessageSquare } from 'lucide-react';
import { useLocalizedInternalHref } from '@/components/layout/navbar/use-localized-internal-href';
import { ConsumerScopeNotice } from '@/components/subscriptions/ConsumerScopeNotice';
import { SubscriptionHeroAndReasons } from '@/components/subscriptions/SubscriptionHeroAndReasons';
import { SubscriptionPassCard } from '@/components/subscriptions/SubscriptionPassCard';
import { SubscriptionRoadmapAndComparison } from '@/components/subscriptions/SubscriptionRoadmapAndComparison';
import type { TrackCheckoutTarget } from '@/components/subscriptions/TrackCheckoutModal';

const TrackCheckoutModal = dynamic(
  () => import('@/components/subscriptions/TrackCheckoutModal').then((m) => m.TrackCheckoutModal),
  { ssr: false }
);
import { useSubscriptionCheckout } from '@/components/subscriptions/useSubscriptionCheckout';
import { WorldTour80Section } from '@/components/world-tour';
import { Badge } from '@/components/ui/Badge';
import { buttonClassName } from '@/components/ui/Button';
import { FaqAccordion } from '@/components/ui/FaqAccordion';
import { ProprietaryIpNotice } from '@/components/legal/ProprietaryIpNotice';
import { WixMemberSubscriptionPanel } from '@/components/wix/WixMemberSubscriptionPanel';
import { FACILITY_INFO } from '@/lib/config/facility-info';
import type { SubscriptionPageCopy } from '@/lib/data/subscription-page-copy';
import {
  STANDARD_CONSUMER_SUBSCRIPTION_PASSES_META,
  getSubscriptionPassMetaFinancials,
  type SubscriptionPassesNamespaceCopy,
} from '@/lib/data/subscription-passes-meta';
import type { WorldTour80NamespaceCopy } from '@/lib/data/world-tour-80-meta';
import { getWorldTourNavLabel } from '@/lib/data/world-tour-nav-label';
import { useLanguage } from '@/lib/i18n/language-context';
import type { ConsentCopy } from '@/lib/legal/consent-copy-he';
import type { Language } from '@/lib/i18n/languages';
import { OPENS_IN_NEW_TAB_LABELS } from '@/lib/i18n/opens-in-new-tab';
import { localizeInternalHref } from '@/lib/i18n/locale-routing';
import { useNamespaceCopy } from '@/lib/i18n/use-namespace-copy';
import { siteUrl } from '@/lib/seo/site-routes';

interface SubscriptionsViewProps {
  initialLanguage?: Language;
  initialCopy?: SubscriptionPageCopy;
  initialPassesCopy?: SubscriptionPassesNamespaceCopy;
  initialConsentCopy?: ConsentCopy;
  initialWorldTourCopy?: WorldTour80NamespaceCopy;
}

export function SubscriptionsView({
  initialLanguage,
  initialCopy,
  initialPassesCopy,
  initialConsentCopy,
  initialWorldTourCopy,
}: SubscriptionsViewProps = {}) {
  const { language, isRTL, localizedAddons } = useLanguage();
  const opensNewTab = OPENS_IN_NEW_TAB_LABELS[language] ?? OPENS_IN_NEW_TAB_LABELS.en;
  const localHref = useLocalizedInternalHref();
  const [selectedFilter, setSelectedFilter] = useState<'all' | '5' | '10'>('all');
  const [checkoutTarget, setCheckoutTarget] = useState<TrackCheckoutTarget | null>(null);
  const { pendingPassId, buySubscription, consent } = useSubscriptionCheckout();

  const pageCopy = useNamespaceCopy('subscriptions', initialLanguage, initialCopy);
  const passesNamespaceCopy = useNamespaceCopy('subscription-passes', initialLanguage, initialPassesCopy);
  const sectionCopy = passesNamespaceCopy.section;

  const passes = STANDARD_CONSUMER_SUBSCRIPTION_PASSES_META.map((sourcePass) => ({
    sourcePass,
    resolved: {
      ...sourcePass,
      copy: passesNamespaceCopy.passes[sourcePass.id],
      financials: getSubscriptionPassMetaFinancials(sourcePass),
      trainingAddons: sourcePass.trainingAddonIds.map((addonId) =>
        localizedAddons.find((addon) => addon.id === addonId)
      ),
    },
  }));

  const filteredPasses = passes.filter(({ sourcePass }) => {
    if (selectedFilter === '5') return sourcePass.sessions === 5;
    if (selectedFilter === '10') return sourcePass.sessions === 10;
    return true;
  });

  return (
    <div className="flex-1 w-full min-w-0 py-12 sm:py-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-20">
      <SubscriptionHeroAndReasons
        pageCopy={pageCopy}
        memberPanel={<WixMemberSubscriptionPanel language={language} memberPanelCopy={pageCopy.memberPanel} />}
      />

      {/* 3. SUBSCRIPTION CARDS GRID (With Interactive Filter) */}
      <section className="scroll-mt-28 space-y-8" id="plans">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 border-b border-slate-800 pb-6">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold text-white">
              {sectionCopy.title}
            </h2>
            <p className="text-sm text-slate-400 mt-1">
              {sectionCopy.subtitle}
            </p>
          </div>

          {/* Interactive filter toggle pills + 80-Day World Tour jump */}
          <div className="flex flex-wrap items-center justify-center sm:justify-end gap-2 max-w-full">
            <div
              role="group"
              aria-label={sectionCopy.title}
              className="inline-flex flex-wrap justify-center p-1 rounded-xl bg-slate-900 border border-slate-800 max-w-full"
            >
              <button
                type="button"
                aria-pressed={selectedFilter === 'all'}
                onClick={() => setSelectedFilter('all')}
                className={`min-h-[44px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                  selectedFilter === 'all'
                    ? 'bg-sky-700 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {pageCopy.filterAll}
              </button>
              <button
                type="button"
                aria-pressed={selectedFilter === '5'}
                onClick={() => setSelectedFilter('5')}
                className={`min-h-[44px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                  selectedFilter === '5'
                    ? 'bg-sky-700 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {pageCopy.filter5}
              </button>
              <button
                type="button"
                aria-pressed={selectedFilter === '10'}
                onClick={() => setSelectedFilter('10')}
                className={`min-h-[44px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                  selectedFilter === '10'
                    ? 'bg-sky-700 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {pageCopy.filter10}
              </button>
            </div>
            <a
              href="#world-tour-80"
              className="inline-flex items-center min-h-[44px] px-3.5 py-2 rounded-xl border border-sky-500/30 bg-sky-500/10 text-xs font-semibold text-sky-400 hover:text-white hover:border-sky-400 transition-colors"
            >
              {getWorldTourNavLabel(language)}
            </a>
          </div>
        </div>

        {/* Pre-purchase Recreational-Only scope notice (Terms Chapter 10/11) */}
        <ConsumerScopeNotice copy={passesNamespaceCopy.checkout} isRTL={isRTL} localHref={localHref} />

        {/* Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {filteredPasses.map(({ sourcePass, resolved }) => (
            <SubscriptionPassCard
              key={sourcePass.id}
              pass={resolved}
              sourcePass={sourcePass}
              pageCopy={pageCopy}
              sectionCopy={sectionCopy}
              language={language}
              isRTL={isRTL}
              isPending={pendingPassId === sourcePass.id}
              onBuy={() => {
                consent.setRules(false);
                setCheckoutTarget({ pass: sourcePass, title: resolved.copy.title });
              }}
              consultHref={localHref(`/contact?subject=subscription&plan=${sourcePass.id}`)}
            />
          ))}
        </div>

        {checkoutTarget && (
          <TrackCheckoutModal
            target={checkoutTarget}
            copy={passesNamespaceCopy.checkout}
            initialLanguage={initialLanguage}
            initialConsentCopy={initialConsentCopy}
            isRTL={isRTL}
            consent={consent}
            isPending={pendingPassId === checkoutTarget.pass.id}
            localHref={localHref}
            onClose={() => setCheckoutTarget(null)}
            onConfirm={buySubscription}
          />
        )}
      </section>

      <SubscriptionRoadmapAndComparison pageCopy={pageCopy} />

      {/* 5b. AROUND THE WORLD IN 80 DAYS (NORTHERN & SOUTHERN HEMISPHERES + CHARITY RELAY) */}
      <WorldTour80Section
        language={language}
        initialLanguage={initialLanguage}
        initialCopy={initialWorldTourCopy}
        initialPassesCopy={initialPassesCopy}
        isRTL={isRTL}
        localHref={localHref}
        pendingPassId={pendingPassId}
        onSelectTrack={(pass, title) => {
          consent.setRules(false);
          setCheckoutTarget({ pass, title });
        }}
      />

      {/* 6. GOOGLE-STYLE EXPANDABLE FAQ ACCORDION */}
      <FaqAccordion
        groupName="subscriptions-faq"
        eyebrow={pageCopy.faqEyebrow}
        title={pageCopy.faqTitle}
        subtitle={pageCopy.faqSubtitle}
        faqs={pageCopy.faqs}
        canonicalUrl={siteUrl(FACILITY_INFO.primaryDomain, localizeInternalHref('/subscriptions', language))}
        language={language}
      />

      {/* 7. BOTTOM CONVERSION CTA BANNER */}
      <section className="rounded-3xl border border-sky-500/25 bg-slate-900/80 p-8 sm:p-12 text-center space-y-6 sd-panel-lift">
        <div className="max-w-2xl mx-auto space-y-3">
          <Badge variant="sky">{pageCopy.bottomCtaBadge}</Badge>
          <h2 className="text-2xl sm:text-4xl font-bold text-white tracking-tight">
            {pageCopy.bottomCtaTitle}
          </h2>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            {pageCopy.bottomCtaSubtitle}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-2">
          <a href="#plans" data-ui-control="button" data-button-variant="primary" className={buttonClassName('primary', 'md')}>
            <span>{pageCopy.bottomCtaButton}</span>
            <ArrowRight className={`w-4 h-4 ${isRTL ? 'rotate-180' : ''}`} aria-hidden="true" />
          </a>
          <a
            href={FACILITY_INFO.contact.whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-full border border-slate-700 bg-slate-900/80 text-sm font-semibold text-slate-200 hover:text-white hover:border-emerald-500 transition-colors"
          >
            <MessageSquare className="w-4 h-4 text-emerald-400" />
            <span>
              {pageCopy.whatsappDispatchButton} (<bdi dir="ltr">{FACILITY_INFO.contact.phoneDisplay}</bdi>)
              <span className="sr-only"> ({opensNewTab})</span>
            </span>
          </a>
        </div>

        <p className="text-xs text-slate-400 max-w-xl mx-auto pt-2">
          {pageCopy.bottomContactConcierge}:{' '}
          <a href={FACILITY_INFO.contact.phoneHref} className="text-sky-400 underline underline-offset-2">
            <bdi dir="ltr">{FACILITY_INFO.contact.phoneDisplay}</bdi>
          </a>
        </p>
      </section>

      <ProprietaryIpNotice />
    </div>
  );
}
