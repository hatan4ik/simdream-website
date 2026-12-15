import { FACILITY_INFO } from '@/lib/config/facility-info';
import { RULES_HEADINGS_HE, type RulesHeadings } from './rules-headings-he';

export interface RulesPageCopy {
  badge: string;
  title: string;
  /** Legal entity name(s) and registration number, in the script of the page language. */
  legalLine: string;
  address: string;
  versionLabel: string;
  tocLabel: string;
  loading: string;
  /** Shown to non-Hebrew visitors explaining Clause 23.5 on how language versions are construed. */
  translationNotice: string | null;
  ageBadge: string;
  ageTitle: string;
  ageDesc: string;
  arrivalBadge: string;
  arrivalTitle: string;
  arrivalDesc: string;
  natureBadge: string;
  natureTitle: string;
  natureDesc: string;
  contactQuestion: string;
  privacyLink: string;
}

export interface PrivacyPageCopy {
  badge: string;
  title: string;
  /** Legal entity name(s) and registration number, in the script of the page language. */
  legalLine: string;
  address: string;
  versionLabel: string;
  tocLabel: string;
  loading: string;
  contactOfficer: string;
  rulesLink: string;
}

export interface LegalPagesNamespaceCopy {
  rulesPage: RulesPageCopy;
  privacyPage: PrivacyPageCopy;
  rulesHeadings: RulesHeadings;
}

const { companyRegistrationNumber: REG, legalNameHe, legalNameEn, address, contact } = FACILITY_INFO;

const LEGAL_LINE_HE = `${legalNameHe} • ${legalNameEn} • ח.פ. ${REG}`;

/** Hebrew-only inline default for `/rules` UI chrome (`legal-pages` namespace). */
export const RULES_PAGE_COPY_HE: RulesPageCopy = {
  badge: 'תקנון ותנאי שימוש רשמיים • SIM DREAM ISRAEL',
  title: 'תקנון ותנאי שימוש – סימדרים ישראל',
  legalLine: LEGAL_LINE_HE,
  address: `כתובת המרכז: ${address.streetHe}, ${address.cityHe} | אתרים רשמיים: www.simdream.co.il, gift.simdream.co.il`,
  versionLabel: 'גרסה',
  tocLabel: 'תוכן העניינים',
  loading: 'טוען את הנוסח המלא…',
  translationNotice: null,
  ageBadge: 'גילאים וליווי מבוגר',
  ageTitle: 'כניסה לסימולטור מגיל 10+',
  ageDesc: 'ילדים בגילאי 10–15 מחויבים בליווי מבוגר. ביצוע הזמנה ותשלום באתר מגיל 18 ומעלה.',
  arrivalBadge: 'הגעה ואיחורים',
  arrivalTitle: 'הגעה 5 דקות לפני תחילת הסשן',
  arrivalDesc:
    'איחור העולה על 10 דקות עלול לגרור קיצור של זמן הסשן (ללא החזר כספי) או דחיית המועד בכפוף לדמי שינוי.',
  natureBadge: 'אופי השירות והתדריך',
  natureTitle: 'מרכז סימולציית טיסה חווייתי ומקצועי',
  natureDesc:
    'משך השירות כולל תדריך מקדים בתא הטייס. המרכז מספק חוויות טיסה והכנה מקצועית בסימולטור, ואינו מעניק שעות טיסה מוכרות או רישוי תעופתי.',
  contactQuestion: 'שאלות לגבי התקנון או הזמנה קיימת?',
  privacyLink: 'למדיניות הפרטיות ←',
};

/** Hebrew-only inline default for `/privacy-policy` UI chrome (`legal-pages` namespace). */
export const PRIVACY_PAGE_COPY_HE: PrivacyPageCopy = {
  badge: 'מדיניות פרטיות וקובצי COOKIE • SIM DREAM ISRAEL',
  title: 'מדיניות פרטיות ואבטחת מידע – סימדרים ישראל',
  legalLine: LEGAL_LINE_HE,
  address: `כתובת: ${address.streetHe}, ${address.cityHe} | דוא״ל פרטיות: ${contact.email}`,
  versionLabel: 'גרסה',
  tocLabel: 'תוכן העניינים',
  loading: 'טוען את הנוסח המלא…',
  contactOfficer: 'יצירת קשר בנושאי פרטיות ואבטחת מידע',
  rulesLink: 'לתקנון ותנאי השימוש ←',
};

/** Combined Hebrew-only inline default for `/rules` and `/privacy-policy` (`legal-pages` namespace). */
export const LEGAL_PAGES_COPY_HE: LegalPagesNamespaceCopy = {
  rulesPage: RULES_PAGE_COPY_HE,
  privacyPage: PRIVACY_PAGE_COPY_HE,
  rulesHeadings: RULES_HEADINGS_HE,
};
