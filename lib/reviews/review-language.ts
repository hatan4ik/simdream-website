import { CALENDAR_LOCALES, INTL_DATE_LOCALES } from '@/lib/i18n/calendar-presentation';
import type { Language } from '@/lib/i18n/translations';
import { ISRAEL_TIME_ZONE } from '@/lib/scheduler/israel-clock';

export type ReviewNouns = Record<Intl.LDMLPluralRule, string>;
const reviewPluralRulesCache = new Map<Language, Intl.PluralRules>();

/** Resolves the grammatically inflected review noun (e.g. RU: отзыв / отзыва / отзывов) for a count. */
export function resolveReviewNoun(language: Language, count: number, nouns: ReviewNouns): string {
  let rules = reviewPluralRulesCache.get(language);
  if (!rules) {
    rules = new Intl.PluralRules(INTL_DATE_LOCALES[language] ?? INTL_DATE_LOCALES.en);
    reviewPluralRulesCache.set(language, rules);
  }
  return nouns[rules.select(count)] ?? nouns.other;
}

/** The site's seven languages, which are also the languages review texts can be requested in. */
export const REVIEW_LANGUAGES = ['he', 'en', 'ru', 'fr', 'ar', 'es', 'de'] as const satisfies readonly Language[];

export type ReviewLanguage = (typeof REVIEW_LANGUAGES)[number];

export function isReviewLanguage(value: unknown): value is ReviewLanguage {
  return typeof value === 'string' && (REVIEW_LANGUAGES as readonly string[]).includes(value);
}

/** Hebrew and Arabic review texts read right to left whatever the page direction. */
export function reviewDirection(language: ReviewLanguage): 'rtl' | 'ltr' {
  return language === 'he' || language === 'ar' ? 'rtl' : 'ltr';
}

const reviewDateFormatters = new Map<ReviewLanguage, Intl.DateTimeFormat>();

/** "3 Nov 2026" in the visitor's language, or an empty string when Google supplied no publish time. */
export function formatReviewDate(publishedAt: string, language: ReviewLanguage): string {
  const time = Date.parse(publishedAt);
  if (!Number.isFinite(time)) return '';
  let formatter = reviewDateFormatters.get(language);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(CALENDAR_LOCALES[language] ?? CALENDAR_LOCALES.en, {
      dateStyle: 'medium',
      timeZone: ISRAEL_TIME_ZONE,
    });
    reviewDateFormatters.set(language, formatter);
  }
  return formatter.format(time);
}
