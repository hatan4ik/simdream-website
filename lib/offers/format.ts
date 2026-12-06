import { CALENDAR_LOCALES } from '@/lib/i18n/calendar-presentation';
import type { SupportedLanguage } from '@/lib/i18n/translations';
import { formatWholeIls } from '@/lib/utils';

/** Whole shekels as the site prints them elsewhere (₪1,290). */
export const formatIls = formatWholeIls;

/** A YYYY-MM-DD calendar date in the page language, free of any time zone shift. */
export function formatCalendarDate(isoDate: string, language: SupportedLanguage): string {
  const [year, month, day] = isoDate.split('-').map(Number);
  const instant = new Date(Date.UTC(year, month - 1, day));
  return new Intl.DateTimeFormat(CALENDAR_LOCALES[language] || CALENDAR_LOCALES.en, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(instant);
}
