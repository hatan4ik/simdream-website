'use client';

import React, { useState } from 'react';
import { Users, Shield, Compass, CheckCircle2 } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { buttonClassName } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { FaqAccordion } from '@/components/ui/FaqAccordion';
import { RelatedGuidesSection } from '@/components/seo/RelatedGuidesSection';
import { ProprietaryIpNotice } from '@/components/legal/ProprietaryIpNotice';
import { WorkshopInquiryForm, type WorkshopFormatChoice } from '@/components/workshops/WorkshopInquiryForm';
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

const FORMAT_CTA_LABEL: Record<Language, string> = {
  en: 'Request this format',
  he: 'בקשת הצעה לפורמט זה',
  ru: 'Запросить этот формат',
  fr: 'Demander ce format',
  ar: 'طلب هذا البرنامج',
  es: 'Solicitar este formato',
  de: 'Dieses Format anfragen',
};

const PRICE_UNIT_LABEL: Record<Language, string> = {
  en: 'per workshop · excl. VAT',
  he: 'לסדנה · לא כולל מע״מ',
  ru: 'за тренинг · без НДС',
  fr: 'par atelier · HT',
  ar: 'للورشة · غير شامل ضريبة القيمة المضافة',
  es: 'por taller · sin IVA',
  de: 'pro Workshop · zzgl. MwSt.',
};

const CUSTOM_QUOTE_NOTE: Record<Language, string> = {
  en: 'Groups of 13+ participants and custom full-day corporate programs are quoted individually via the inquiry form below.',
  he: 'לקבוצות של 13+ משתתפים ולסדנאות יום מלא מותאמות אישית תישלח הצעת מחיר פרטנית דרך טופס הפנייה למטה.',
  ru: 'Для групп от 13 участников и индивидуальных программ на полный день стоимость рассчитывается персонально по заявке ниже.',
  fr: 'Pour les groupes de 13+ participants et les journées complètes sur mesure, un devis personnalisé est établi via le formulaire ci-dessous.',
  ar: 'للمجموعات من 13 مشاركاً فأكثر وبرامج اليوم الكامل المخصصة، يُقدَّم عرض سعر فردي عبر نموذج الطلب أدناه.',
  es: 'Para grupos de 13+ participantes y jornadas completas a medida, se elabora un presupuesto personalizado mediante el formulario inferior.',
  de: 'Für Gruppen ab 13 Teilnehmenden und individuelle Ganztagesprogramme erstellen wir ein persönliches Angebot über das Formular unten.',
};

export function WorkshopsView({ initialLanguage, initialPageFaqs, relatedGuides }: WorkshopsViewProps) {
  const { t, language } = useLanguage();
  const [selectedFormat, setSelectedFormat] = useState<WorkshopFormatChoice | null>(null);
  const [selectionKey, setSelectionKey] = useState(0);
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
  const formatCtaLabel = FORMAT_CTA_LABEL[language] ?? FORMAT_CTA_LABEL.en;
  const priceUnitLabel = PRICE_UNIT_LABEL[language] ?? PRICE_UNIT_LABEL.en;
  const customQuoteNote = CUSTOM_QUOTE_NOTE[language] ?? CUSTOM_QUOTE_NOTE.en;
  const handleSelectFormat = (format: WorkshopFormatChoice) => {
    setSelectedFormat(format);
    setSelectionKey((prev) => prev + 1);
  };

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
            {t.workshops.pillar3Desc}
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
          <Card className="flex flex-col justify-between gap-6 sd-card-lift">
            <div className="space-y-6">
              <div className="flex justify-between items-start">
                <div>
                  <Badge variant="sky">{t.workshops.mod1Badge}</Badge>
                  <h3 className="text-2xl font-bold text-white mt-2">{t.workshops.mod1Title}</h3>
                  <p className="text-xs font-mono text-slate-400">{t.workshops.mod1Meta}</p>
                </div>
                <div className="text-end shrink-0">
                  <span className="text-2xl font-bold text-white font-mono tabular-nums block" dir="ltr">
                    {formatWholeIls(WORKSHOP_TIERS.halfDay.priceIls)}
                  </span>
                  <span className="text-[11px] font-medium text-slate-400">{priceUnitLabel}</span>
                </div>
              </div>

              <ul className="space-y-2.5 text-sm leading-relaxed text-slate-300">
                {t.workshops.mod1Points.map((point, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="pt-4 border-t border-slate-800/80">
              <a
                href="#inquiry"
                onClick={() => handleSelectFormat('half-day')}
                data-ui-control="button"
                data-button-variant="outline"
                className={buttonClassName('outline', 'md', 'w-full justify-center')}
              >
                {formatCtaLabel}
              </a>
            </div>
          </Card>

          <Card className="flex flex-col justify-between gap-6 sd-card-lift">
            <div className="space-y-6">
              <div className="flex justify-between items-start">
                <div>
                  <Badge variant="amber">{t.workshops.mod2Badge}</Badge>
                  <h3 className="text-2xl font-bold text-white mt-2">{t.workshops.mod2Title}</h3>
                  <p className="text-xs font-mono text-slate-400">{t.workshops.mod2Meta}</p>
                </div>
                <div className="text-end shrink-0">
                  <span className="text-2xl font-bold text-white font-mono tabular-nums block" dir="ltr">
                    {formatWholeIls(WORKSHOP_TIERS.fullDay.priceIls)}
                  </span>
                  <span className="text-[11px] font-medium text-slate-400">{priceUnitLabel}</span>
                </div>
              </div>

              <ul className="space-y-2.5 text-sm leading-relaxed text-slate-300">
                {t.workshops.mod2Points.map((point, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="pt-4 border-t border-slate-800/80">
              <a
                href="#inquiry"
                onClick={() => handleSelectFormat('full-day')}
                data-ui-control="button"
                data-button-variant="outline"
                className={buttonClassName('outline', 'md', 'w-full justify-center')}
              >
                {formatCtaLabel}
              </a>
            </div>
          </Card>
        </div>

        <p className="text-center text-xs sm:text-sm text-slate-400 max-w-3xl mx-auto">
          {customQuoteNote}
        </p>
      </div>

      {/* Inquiry Form */}
      <WorkshopInquiryForm selectedFormat={selectedFormat} selectionKey={selectionKey} />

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

      <RelatedGuidesSection guides={relatedGuides} language={language} />
      <ProprietaryIpNotice />
    </div>
  );
}
