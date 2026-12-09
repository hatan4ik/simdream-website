'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, ChevronDown, HelpCircle } from 'lucide-react';
import { useLocalizedInternalHref } from '@/components/layout/navbar/use-localized-internal-href';
import { FaqPageJsonLd } from '@/components/seo/FaqPageJsonLd';
import { buttonClassName } from '@/components/ui/Button';
import { FACILITY_INFO } from '@/lib/config/facility-info';
import type { Language } from '@/lib/i18n/languages';
import { useLanguage } from '@/lib/i18n/language-context';
import { localizeInternalHref } from '@/lib/i18n/locale-routing';
import { CREW_CLUB_COPY_HE } from '@/lib/loyalty/copy/he';
import type { CrewClubCopy } from '@/lib/loyalty/copy/types';
import { loadCrewClubCopy } from '@/lib/loyalty/load-crew-club-copy';
import { siteUrl } from '@/lib/seo/site-routes';
import { BidiText } from './BidiText';
import { CrewClubEarnBurnSection } from './CrewClubEarnBurnSection';
import { CrewClubHero } from './CrewClubHero';
import { CrewClubPointsGuideSection } from './CrewClubPointsGuideSection';
import { CrewClubRanksSection } from './CrewClubRanksSection';
import { WingmanFriendClaimCard } from './WingmanFriendClaimCard';

export interface CrewClubViewProps {
  initialLanguage?: Language;
  initialCopy?: CrewClubCopy;
}

export function CrewClubView({ initialLanguage, initialCopy }: CrewClubViewProps = {}) {
  const { language, isRTL } = useLanguage();
  const localHref = useLocalizedInternalHref();
  const [copyByLang, setCopyByLang] = useState<Partial<Record<Language, CrewClubCopy>>>(() => ({
    he: CREW_CLUB_COPY_HE,
    ...(initialLanguage && initialCopy ? { [initialLanguage]: initialCopy } : {}),
  }));

  useEffect(() => {
    if (copyByLang[language]) return;
    let cancelled = false;
    void loadCrewClubCopy(language).then((loaded) => {
      if (!cancelled) {
        setCopyByLang((prev) => (prev[language] === loaded ? prev : { ...prev, [language]: loaded }));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [copyByLang, language]);

  const copy = copyByLang[language] ?? initialCopy ?? CREW_CLUB_COPY_HE;
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  const toggleFaq = (index: number) => {
    setOpenFaqIndex((prev) => (prev === index ? null : index));
  };

  const canonicalUrl = siteUrl(FACILITY_INFO.primaryDomain, localizeInternalHref('/crew-club', language));

  return (
    <div className="flex-1 w-full min-w-0 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-16">
      <CrewClubHero copy={copy} />

      <Suspense fallback={null}>
        <WingmanFriendClaimCard />
      </Suspense>

      <CrewClubPointsGuideSection />

      <CrewClubEarnBurnSection copy={copy} />

      <CrewClubRanksSection copy={copy} />

      {/* ONE-OFFER-PER-BOOKING / FINE PRINT SUMMARY */}
      <section id="terms" aria-labelledby="crew-terms-title" className="scroll-mt-28 space-y-5" data-crew-club-terms>
        <h2 id="crew-terms-title" className="text-2xl sm:text-3xl font-bold text-white">
          <BidiText text={copy.finePrintTitle} />
        </h2>
        <ul className="space-y-3">
          {copy.finePrintItems.map((item) => (
            <li key={item} className="flex gap-3 text-sm sm:text-base leading-relaxed text-slate-300">
              <span aria-hidden="true" className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-sky-400" />
              <span>
                <BidiText text={item} />
              </span>
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <Link
            href={localHref('/rules#loyalty')}
            data-ui-control="button"
            data-button-variant="ghost"
            className={buttonClassName('ghost', 'md')}
          >
            <span>{copy.finePrintRulesLink}</span>
            <ArrowRight className={`h-4 w-4 ${isRTL ? 'rotate-180' : ''}`} aria-hidden="true" />
          </Link>
          <Link
            href={localHref('/offers')}
            data-ui-control="button"
            data-button-variant="ghost"
            className={buttonClassName('ghost', 'md')}
          >
            <span>{copy.finePrintOffersLink}</span>
            <ArrowRight className={`h-4 w-4 ${isRTL ? 'rotate-180' : ''}`} aria-hidden="true" />
          </Link>
        </div>
      </section>

      {/* VISIBLE FAQ ACCORDION + SYNCED FAQPAGE JSON-LD */}
      <section id="faq" aria-labelledby="crew-faq-title" className="scroll-mt-28 max-w-3xl mx-auto space-y-6" data-crew-club-faq>
        <FaqPageJsonLd url={canonicalUrl} language={language} faqs={copy.faqs} />
        <div className="text-center space-y-2">
          <div className="inline-flex items-center gap-1.5 text-sky-400 text-xs font-semibold uppercase tracking-widest">
            <HelpCircle className="h-4 w-4" aria-hidden="true" />
            <span>{copy.faqEyebrow}</span>
          </div>
          <h2 id="crew-faq-title" className="text-2xl sm:text-3xl font-bold text-white">
            {copy.faqTitle}
          </h2>
          <p className="text-sm sm:text-base text-slate-300">{copy.faqLead}</p>
        </div>

        <div className="space-y-3">
          {copy.faqs.map((faq, index) => {
            const isOpen = openFaqIndex === index;
            return (
              <div
                key={faq.question}
                className="rounded-2xl border border-slate-800 bg-slate-900/40 overflow-hidden transition-colors"
              >
                <button
                  type="button"
                  onClick={() => toggleFaq(index)}
                  className="w-full flex items-center justify-between gap-4 p-5 text-start font-semibold text-white hover:text-sky-300 transition-colors cursor-pointer"
                  aria-expanded={isOpen}
                >
                  <span className="text-sm sm:text-base">{faq.question}</span>
                  <ChevronDown
                    className={`h-5 w-5 shrink-0 text-slate-400 transition-transform duration-200 ${
                      isOpen ? 'rotate-180 text-sky-400' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>
                {isOpen && (
                  <div className="border-t border-slate-800 px-5 pb-5 pt-3 text-sm text-slate-300 leading-relaxed">
                    {faq.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* BOTTOM CONVERSION CTA */}
      <section
        aria-labelledby="crew-cta-title"
        className="rounded-3xl border border-sky-500/30 bg-gradient-to-br from-slate-900/80 to-slate-950 p-8 sm:p-10 text-center space-y-5 sd-panel-lift"
        data-crew-club-cta
      >
        <div className="space-y-2 max-w-2xl mx-auto">
          <h2 id="crew-cta-title" className="text-2xl sm:text-3xl font-bold text-white">
            <BidiText text={copy.ctaTitle} />
          </h2>
          <p className="text-sm sm:text-base text-slate-300">
            <BidiText text={copy.ctaBody} />
          </p>
        </div>
        <div className="flex flex-row flex-wrap items-center justify-center gap-3">
          <Link
            href={localHref('/book')}
            data-ui-control="button"
            data-button-variant="primary"
            className={buttonClassName('primary', 'lg')}
          >
            {copy.ctaPrimary}
          </Link>
          <Link
            href={localHref('/dashboard')}
            data-ui-control="button"
            data-button-variant="outline"
            className={buttonClassName('outline', 'lg')}
          >
            {copy.ctaSecondary}
          </Link>
        </div>
      </section>
    </div>
  );
}
