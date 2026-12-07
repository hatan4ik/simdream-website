import type { LocalizedRecord, SupportedLanguage } from '@/lib/i18n/languages';

/**
 * Compact label for the Crew Club page in the navigation flyout, mobile drawer, and footer.
 * Kept in its own tiny file so shared chrome never pulls in the full page copy bundle.
 */
export const CREW_CLUB_NAV_LABEL: LocalizedRecord<string> = {
  en: 'Crew Club',
  he: 'מועדון הצוות',
  ru: 'Клуб пилотов',
  fr: 'Crew Club',
  ar: 'نادي الطاقم',
  es: 'Crew Club',
  de: 'Crew Club',
};

export function getCrewClubNavLabel(language: SupportedLanguage): string {
  return CREW_CLUB_NAV_LABEL[language] || CREW_CLUB_NAV_LABEL.en;
}
