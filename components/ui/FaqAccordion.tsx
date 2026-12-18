'use client';

import React from 'react';
import { ChevronDown, HelpCircle } from 'lucide-react';
import { FaqPageJsonLd } from '@/components/seo/FaqPageJsonLd';
import { BidiText } from '@/components/ui/BidiText';
import type { Language } from '@/lib/i18n/languages';

interface FaqAccordionItem {
  question: string;
  answer: string;
}

interface FaqAccordionProps {
  /** Native `<details name="...">` exclusive accordion group name. */
  groupName?: string;
  id?: string;
  titleId?: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  faqs: readonly FaqAccordionItem[];
  canonicalUrl: string;
  language: Language;
  /** Wrap FAQ strings in `<BidiText>` when answers mix RTL prose with LTR aviation/brand tokens. */
  useBidiText?: boolean;
  eyebrowClassName?: string;
  subtitleClassName?: string;
  sectionClassName?: string;
  dataAttribute?: 'crew-club';
}

/**
 * Exclusive FAQ accordion powered by native `<details name="faq">` with synced `FaqPageJsonLd`.
 * Zero React open-index state; browser handles keyboard activation, ARIA state, and mutual exclusion.
 */
export function FaqAccordion({
  groupName = 'faq',
  id,
  titleId,
  eyebrow,
  title,
  subtitle,
  faqs,
  canonicalUrl,
  language,
  useBidiText = false,
  eyebrowClassName = 'inline-flex items-center gap-1.5 text-sky-400 text-xs font-mono',
  subtitleClassName = 'text-sm text-slate-400',
  sectionClassName = 'max-w-3xl mx-auto space-y-8 pt-4',
  dataAttribute,
}: FaqAccordionProps) {
  const renderText = (text: string) => (useBidiText ? <BidiText text={text} /> : text);

  return (
    <section
      id={id}
      aria-labelledby={titleId}
      className={sectionClassName}
      data-faq-section=""
      data-crew-club-faq={dataAttribute === 'crew-club' ? '' : undefined}
    >
      <FaqPageJsonLd url={canonicalUrl} language={language} faqs={faqs} />
      <div className="text-center space-y-2">
        <div className={eyebrowClassName}>
          <HelpCircle className="h-4 w-4" aria-hidden="true" />
          <span>{eyebrow}</span>
        </div>
        <h2 id={titleId} className="text-2xl sm:text-3xl font-bold text-white">
          {renderText(title)}
        </h2>
        <p className={subtitleClassName}>{renderText(subtitle)}</p>
      </div>

      <div className="space-y-3">
        {faqs.map((faq, index) => (
          <details
            key={faq.question}
            name={groupName}
            open={index === 0}
            className="group rounded-2xl border border-slate-800 bg-slate-900/40 overflow-hidden transition-colors"
          >
            <summary className="w-full flex items-center justify-between gap-4 p-5 text-start font-semibold text-white hover:text-sky-300 transition-colors cursor-pointer list-none [&::-webkit-details-marker]:hidden focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:ring-inset">
              <span className="text-sm sm:text-base">{renderText(faq.question)}</span>
              <ChevronDown
                className="h-5 w-5 shrink-0 text-slate-400 transition-transform duration-200 group-open:rotate-180 group-open:text-sky-400"
                aria-hidden="true"
              />
            </summary>
            <div className="border-t border-slate-800/80 px-5 pb-5 pt-3 text-sm sm:text-base text-slate-300 leading-relaxed">
              {renderText(faq.answer)}
            </div>
          </details>
        ))}
      </div>
    </section>
  );
}
