'use client';

import React from 'react';
import { Users, Shield, Compass, CheckCircle2 } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { FaqAccordion } from '@/components/ui/FaqAccordion';
import { RelatedGuidesSection } from '@/components/seo/RelatedGuidesSection';
import { WorkshopInquiryForm } from '@/components/workshops/WorkshopInquiryForm';
import { FACILITY_INFO } from '@/lib/config/facility-info';
import { useLanguage } from '@/lib/i18n/language-context';
import type { Language } from '@/lib/i18n/languages';
import { localizeInternalHref } from '@/lib/i18n/locale-routing';
import { useNamespaceCopy } from '@/lib/i18n/use-namespace-copy';
import { PAGE_FAQS_COPY_HE } from '@/lib/seo/page-faqs/he';
import type { PageFaqsNamespaceCopy } from '@/lib/seo/page-faqs/types';
import type { RelatedGuideCard } from '@/lib/seo/related-guides';
import { PAGE_SEO_PATHS } from '@/lib/seo/seo-config';
import { siteUrl } from '@/lib/seo/site-routes';
import { formatWholeIls } from '@/lib/utils';
import { WORKSHOP_TIERS } from '@/lib/workshops/tiers';

interface WorkshopsViewProps {
  initialLanguage?: Language;
  initialPageFaqs?: PageFaqsNamespaceCopy;
  relatedGuides?: readonly RelatedGuideCard[];
}

export function WorkshopsView({ initialLanguage, initialPageFaqs, relatedGuides }: WorkshopsViewProps) {
  const { t, language } = useLanguage();
  const pageFaqs = useNamespaceCopy(
    'page-faqs',
    initialPageFaqs ? (initialLanguage ?? 'he') : 'he',
    initialPageFaqs ?? PAGE_FAQS_COPY_HE
  );
  const faqSection = pageFaqs.workshops;
  const canonicalUrl = siteUrl(
    FACILITY_INFO.primaryDomain,
    localizeInternalHref(PAGE_SEO_PATHS.workshops, language)
  );

  return (
    <div className="flex-1 w-full min-w-0 py-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-20">
      {/* Header */}
      <div className="text-center max-w-4xl mx-auto space-y-4">
        <Badge variant="amber">{t.workshops.badge}</Badge>
        <h1 className="text-4xl sm:text-6xl font-bold text-white tracking-tight">
          {t.workshops.title}
        </h1>
        <p className="text-slate-300 text-lg leading-relaxed">
          {t.workshops.subtitle}
        </p>
      </div>

      {/* 3 Pillars of Aviation CRM */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        <Card borderAccent="amber" className="space-y-4 sd-card-lift">
          <div className="w-12 h-12 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
            <Users className="w-6 h-6" aria-hidden="true" />
          </div>
          <h2 className="text-xl font-bold text-white">{t.workshops.pillar2Title}</h2>
          <p className="text-slate-400 text-sm leading-relaxed">
            {t.workshops.pillar2Desc}
          </p>
        </Card>

        <Card borderAccent="sky" className="space-y-4 sd-card-lift">
          <div className="w-12 h-12 rounded-xl bg-sky-500/10 border border-sky-500/30 flex items-center justify-center text-sky-400">
            <Shield className="w-6 h-6" aria-hidden="true" />
          </div>
          <h2 className="text-xl font-bold text-white">{t.workshops.pillar3Title}</h2>
          <p className="text-slate-400 text-sm leading-relaxed">
            {t.workshops.description}
          </p>
        </Card>

        <Card borderAccent="emerald" className="space-y-4 sd-card-lift">
          <div className="w-12 h-12 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
            <Compass className="w-6 h-6" aria-hidden="true" />
          </div>
          <h2 className="text-xl font-bold text-white">{t.workshops.pillar1Title}</h2>
          <p className="text-slate-400 text-sm leading-relaxed">
            {t.workshops.pillar1Desc}
          </p>
        </Card>
      </div>

      {/* Workshop Formats */}
      <div className="space-y-8">
        <div className="text-center max-w-2xl mx-auto space-y-2">
          <h2 className="text-3xl font-bold text-white">{t.workshops.formatsTitle}</h2>
          <p className="text-slate-400 text-sm">{t.workshops.formatsSubtitle}</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <Card className="space-y-6 sd-card-lift">
            <div className="flex justify-between items-start">
              <div>
                <Badge variant="sky">{t.workshops.mod1Badge}</Badge>
                <h3 className="text-2xl font-bold text-white mt-2">{t.workshops.mod1Title}</h3>
                <p className="text-xs font-mono text-slate-400">{t.workshops.mod1Meta}</p>
              </div>
              <span className="text-2xl font-bold text-white font-mono tabular-nums" dir="ltr">
                {formatWholeIls(WORKSHOP_TIERS.halfDay.priceIls)}
              </span>
            </div>

            <ul className="space-y-2.5 text-sm leading-relaxed text-slate-300">
              {t.workshops.mod1Points.map((point, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </Card>

          <Card className="space-y-6 sd-card-lift">
            <div className="flex justify-between items-start">
              <div>
                <Badge variant="amber">{t.workshops.mod2Badge}</Badge>
                <h3 className="text-2xl font-bold text-white mt-2">{t.workshops.mod2Title}</h3>
                <p className="text-xs font-mono text-slate-400">{t.workshops.mod2Meta}</p>
              </div>
              <span className="text-2xl font-bold text-white font-mono tabular-nums" dir="ltr">
                {formatWholeIls(WORKSHOP_TIERS.fullDay.priceIls)}
              </span>
            </div>

            <ul className="space-y-2.5 text-sm leading-relaxed text-slate-300">
              {t.workshops.mod2Points.map((point, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>

      {/* Inquiry Form */}
      <WorkshopInquiryForm />

      <FaqAccordion
        groupName="workshops-faq"
        id="faq"
        titleId="workshops-faq-title"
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
