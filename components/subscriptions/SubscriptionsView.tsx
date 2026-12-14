'use client';

import React, { useState } from 'react';
import { ArrowRight, ChevronDown, HelpCircle, MessageSquare } from 'lucide-react';
import { useLocalizedInternalHref } from '@/components/layout/navbar/use-localized-internal-href';
import { FaqPageJsonLd } from '@/components/seo/FaqPageJsonLd';
import { SubscriptionHeroAndReasons } from '@/components/subscriptions/SubscriptionHeroAndReasons';
import { SubscriptionPassCard } from '@/components/subscriptions/SubscriptionPassCard';
import { SubscriptionRoadmapAndComparison } from '@/components/subscriptions/SubscriptionRoadmapAndComparison';
import { useSubscriptionCheckout } from '@/components/subscriptions/useSubscriptionCheckout';
import { Badge } from '@/components/ui/Badge';
import { buttonClassName } from '@/components/ui/Button';
import { WixMemberSubscriptionPanel } from '@/components/wix/WixMemberSubscriptionPanel';
import { FACILITY_INFO } from '@/lib/config/facility-info';
import type { SubscriptionPageCopy } from '@/lib/data/subscription-page-copy';
import {
  CONSUMER_SUBSCRIPTION_PASSES_META,
  getSubscriptionPassMetaFinancials,
  type SubscriptionPassesNamespaceCopy,
} from '@/lib/data/subscription-passes-meta';
import { useLanguage } from '@/lib/i18n/language-context';
import type { Language } from '@/lib/i18n/languages';
import { localizeInternalHref } from '@/lib/i18n/locale-routing';
import { useNamespaceCopy } from '@/lib/i18n/use-namespace-copy';
import { siteUrl } from '@/lib/seo/site-routes';

interface SubscriptionsViewProps {
  initialLanguage?: Language;
  initialCopy?: SubscriptionPageCopy;
  initialPassesCopy?: SubscriptionPassesNamespaceCopy;
}

export function SubscriptionsView({
  initialLanguage,
  initialCopy,
  initialPassesCopy,
}: SubscriptionsViewProps = {}) {
  const { language, isRTL, localizedAddons } = useLanguage();
  const localHref = useLocalizedInternalHref();
  const [selectedFilter, setSelectedFilter] = useState<'all' | '5' | '10'>('all');
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const { pendingPassId, buySubscription } = useSubscriptionCheckout();

  const pageCopy = useNamespaceCopy('subscriptions', initialLanguage, initialCopy);
  const passesNamespaceCopy = useNamespaceCopy('subscription-passes', initialLanguage, initialPassesCopy);
  const sectionCopy = passesNamespaceCopy.section;

  const passes = CONSUMER_SUBSCRIPTION_PASSES_META.map((sourcePass) => ({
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

  const toggleFaq = (index: number) => {
    setOpenFaqIndex((current) => (current === index ? null : index));
  };

  return (
    <div className="flex-1 w-full min-w-0 py-12 sm:py-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-20">
      <SubscriptionHeroAndReasons
        pageCopy={pageCopy}
        memberPanel={<WixMemberSubscriptionPanel language={language} />}
      />

      {/* 3. SUBSCRIPTION CARDS GRID (With Interactive Filter) */}
      <section className="space-y-8" id="plans">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 border-b border-slate-800 pb-6">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold text-white">
              {sectionCopy.title}
            </h2>
            <p className="text-sm text-slate-400 mt-1">
              {sectionCopy.subtitle}
            </p>
          </div>

          {/* Interactive filter toggle pills */}
          <div
            role="group"
            aria-label={sectionCopy.title}
            className="inline-flex p-1 rounded-xl bg-slate-900 border border-slate-800 shrink-0"
          >
            <button
              type="button"
              aria-pressed={selectedFilter === 'all'}
              onClick={() => setSelectedFilter('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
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
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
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
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                selectedFilter === '10'
                  ? 'bg-sky-700 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {pageCopy.filter10}
            </button>
          </div>
        </div>

        {/* Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {filteredPasses.map(({ sourcePass, resolved }) => (
            <SubscriptionPassCard
              key={sourcePass.id}
              pass={resolved}
              sourcePass={sourcePass}
              pageCopy={pageCopy}
              sectionCopy={sectionCopy}
              isRTL={isRTL}
              isPending={pendingPassId === sourcePass.id}
              onBuy={buySubscription}
              consultHref={localHref(`/contact?subject=subscription&plan=${sourcePass.id}`)}
            />
          ))}
        </div>
      </section>

      <SubscriptionRoadmapAndComparison pageCopy={pageCopy} />

      {/* 6. GOOGLE-STYLE EXPANDABLE FAQ ACCORDION */}
      <section className="max-w-3xl mx-auto space-y-8 pt-4">
        {/* FAQPage markup from the very array rendered below, in the visitor's language (AGENTS.md §8). */}
        <FaqPageJsonLd
          url={siteUrl(FACILITY_INFO.primaryDomain, localizeInternalHref('/subscriptions', language))}
          language={language}
          faqs={pageCopy.faqs}
        />
        <div className="text-center space-y-2">
          <div className="inline-flex items-center gap-1.5 text-sky-400 text-xs font-mono">
            <HelpCircle className="w-4 h-4" />
            <span>{pageCopy.faqEyebrow}</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold text-white">{pageCopy.faqTitle}</h2>
          <p className="text-sm text-slate-400">{pageCopy.faqSubtitle}</p>
        </div>

        <div className="space-y-3">
          {pageCopy.faqs.map((faq, index) => {
            const isOpen = openFaqIndex === index;
            const panelId = `subscriptions-faq-panel-${index}`;
            return (
              <div
                key={index}
                className="rounded-2xl border border-slate-800 bg-slate-900/40 overflow-hidden transition-colors"
              >
                <button
                  type="button"
                  onClick={() => toggleFaq(index)}
                  className="w-full flex items-center justify-between p-5 text-start font-semibold text-white hover:text-sky-300 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:ring-inset cursor-pointer"
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                >
                  <span className="text-sm sm:text-base pe-4">{faq.question}</span>
                  <ChevronDown
                    className={`w-5 h-5 text-slate-400 transition-transform duration-200 shrink-0 ${
                      isOpen ? 'rotate-180 text-sky-400' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>
                {isOpen && (
                  <div id={panelId} className="px-5 pb-5 text-xs sm:text-sm text-slate-300 leading-relaxed border-t border-slate-800/60 pt-3">
                    {faq.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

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
            <ArrowRight className={`w-4 h-4 ${isRTL ? 'rotate-180' : ''}`} />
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
    </div>
  );
}
