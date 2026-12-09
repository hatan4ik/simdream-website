import { CALENDAR_LOCALES } from '@/lib/i18n/calendar-presentation';
import type { Language } from '@/lib/i18n/translations';

const crewDateFormatters = new Map<Language, Intl.DateTimeFormat>();

/**
 * Formats an ISO timestamp for Crew Club cards using a cached per-locale
 * `Intl.DateTimeFormat` instance (`ar` always uses Western Latin digits).
 */
export function formatCrewDate(iso: string | undefined | null, language: Language): string {
  if (!iso) return '';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso.slice(0, 10);
  let formatter = crewDateFormatters.get(language);
  if (!formatter) {
    const baseLocale = CALENDAR_LOCALES[language] ?? CALENDAR_LOCALES.en;
    const locale = language === 'ar' ? `${baseLocale}-u-nu-latn` : baseLocale;
    formatter = new Intl.DateTimeFormat(locale, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
    crewDateFormatters.set(language, formatter);
  }
  return formatter.format(parsed);
}
