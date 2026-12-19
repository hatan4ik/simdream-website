import { getGroundSchoolOfferingTuitionIls } from '@/lib/ground-school/constants';
import { CALENDAR_LOCALES } from '@/lib/i18n/calendar-presentation';
import type { Language } from '@/lib/i18n/languages';
import type { GroundSchoolOfferingId } from '@/types';

const tuitionFormatters = new Map<Language, Intl.NumberFormat>();

/** Formats any authoritative ILS Ground School amount with Western Latin digits in Arabic. */
export function formatGroundSchoolIls(language: Language, amountIls: number): string {
  let formatter = tuitionFormatters.get(language);
  if (!formatter) {
    const baseLocale = CALENDAR_LOCALES[language] ?? CALENDAR_LOCALES.en;
    const locale = language === 'ar' && !baseLocale.includes('-u-') ? `${baseLocale}-u-nu-latn` : baseLocale;
    formatter = new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: 'ILS',
      maximumFractionDigits: 0,
    });
    tuitionFormatters.set(language, formatter);
  }
  return formatter.format(amountIls);
}

/** Formats the authoritative ILS Ground School tuition for any course or oral-prep offering. */
export function formatGroundSchoolTuition(language: Language, offeringId: GroundSchoolOfferingId = 'ppl'): string {
  return formatGroundSchoolIls(language, getGroundSchoolOfferingTuitionIls(offeringId));
}
