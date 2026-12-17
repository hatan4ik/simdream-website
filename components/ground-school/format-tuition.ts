import { GROUND_SCHOOL_COURSES } from '@/lib/ground-school/constants';
import { CALENDAR_LOCALES } from '@/lib/i18n/calendar-presentation';
import type { Language } from '@/lib/i18n/languages';
import type { GroundSchoolCourseId } from '@/types';

const tuitionFormatters = new Map<Language, Intl.NumberFormat>();

/** Formats the authoritative ILS Ground School tuition with Western Latin digits in Arabic. */
export function formatGroundSchoolTuition(language: Language, courseId: GroundSchoolCourseId = 'ppl'): string {
  let formatter = tuitionFormatters.get(language);
  if (!formatter) {
    const baseLocale = CALENDAR_LOCALES[language] ?? CALENDAR_LOCALES.en;
    const locale = language === 'ar' ? `${baseLocale}-u-nu-latn` : baseLocale;
    formatter = new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: 'ILS',
      maximumFractionDigits: 0,
    });
    tuitionFormatters.set(language, formatter);
  }
  return formatter.format(GROUND_SCHOOL_COURSES[courseId].tuitionIls);
}
