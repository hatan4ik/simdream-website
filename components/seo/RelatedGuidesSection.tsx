import React from 'react';
import Link from 'next/link';
import { ArrowRight, BookOpen } from 'lucide-react';
import { BidiText } from '@/components/ui/BidiText';
import type { Language } from '@/lib/i18n/languages';
import type { RelatedGuideCard } from '@/lib/seo/related-guides';

interface RelatedGuidesCopy {
  eyebrow: string;
  heading: string;
  readGuide: string;
}

const RELATED_GUIDES_COPY: Readonly<Record<Language, RelatedGuidesCopy>> = {
  he: { eyebrow: 'יומן הטיסה', heading: 'מדריכים מומלצים מיומן הטיסה', readGuide: 'קריאת המדריך' },
  en: { eyebrow: 'Flight Deck Journal', heading: 'Related Flight Deck Guides', readGuide: 'Read guide' },
  ru: { eyebrow: 'Бортовой журнал', heading: 'Полезные руководства из бортжурнала', readGuide: 'Читать руководство' },
  fr: { eyebrow: 'Journal de bord', heading: 'Guides recommandés du journal de bord', readGuide: 'Lire le guide' },
  ar: { eyebrow: 'سجل قمرة القيادة', heading: 'أدلة ذات صلة من سجل قمرة القيادة', readGuide: 'اقرأ الدليل' },
  es: { eyebrow: 'Diario de vuelo', heading: 'Guías relacionadas del diario de vuelo', readGuide: 'Leer la guía' },
  de: { eyebrow: 'Flight-Deck-Journal', heading: 'Passende Ratgeber aus dem Journal', readGuide: 'Ratgeber lesen' },
};

interface RelatedGuidesSectionProps {
  guides?: readonly RelatedGuideCard[];
  language: Language;
  className?: string;
}

/**
 * Semantic topic-cluster links connecting each revenue page to 3 Flight Deck Journal guides.
 * Uses only slate utilities covered by `html[data-ui="brand"]` overrides in `app/globals.css`.
 */
export function RelatedGuidesSection({ guides, language, className }: RelatedGuidesSectionProps) {
  if (!guides?.length) return null;

  const copy = RELATED_GUIDES_COPY[language] ?? RELATED_GUIDES_COPY.he;
  const isRTL = language === 'he' || language === 'ar';
  const headingId = 'related-guides-heading';
  const navClassName = className ? `max-w-5xl mx-auto space-y-6 pt-4 ${className}` : 'max-w-5xl mx-auto space-y-6 pt-4';

  return (
    <nav
      aria-labelledby={headingId}
      data-related-guides=""
      lang={language}
      dir={isRTL ? 'rtl' : 'ltr'}
      className={navClassName}
    >
      <div className="text-center space-y-2">
        <div className="inline-flex items-center gap-1.5 text-sky-400 text-xs font-mono">
          <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{copy.eyebrow}</span>
        </div>
        <h2 id={headingId} className="text-2xl sm:text-3xl font-bold text-white">
          {copy.heading}
        </h2>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {guides.map((guide) => {
          const localized = guide.byLocale?.[language] ?? guide;
          return (
            <Link
              key={guide.slug}
              href={localized.href}
              className="group flex flex-col justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900/60 p-5 text-start transition-colors hover:border-sky-500/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 sd-card-lift"
            >
              <div className="space-y-2">
                <h3 className="text-base font-bold text-white leading-snug">
                  <BidiText text={localized.title} />
                </h3>
                <p className="text-sm text-slate-300 leading-relaxed line-clamp-3">
                  <BidiText text={localized.description} />
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-400">
                <span>{copy.readGuide}</span>
                <ArrowRight
                  className={`h-4 w-4 shrink-0 transition-transform ${isRTL ? 'rotate-180 group-hover:-translate-x-0.5' : 'group-hover:translate-x-0.5'}`}
                  aria-hidden="true"
                />
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
