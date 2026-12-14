import type { GroundSchoolModality, GroundSchoolPathway } from '@/types';

/**
 * Customer-facing Ground School offer. This is deliberately separate from
 * SIMULATOR_PACKAGES: it is a cohort-based theory/oral-preparation programme,
 * not a simulator slot that can be scheduled through /book.
 *
 * The owner supplied USD 1,200. Israeli consumer price presentation requires
 * the public, total price to be presented in NIS, so the approved public price
 * is stored here in the currency actually displayed and collected.
 */
export const GROUND_SCHOOL_TUITION_ILS = 3_806;

export type { GroundSchoolModality, GroundSchoolPathway } from '@/types';

export interface GroundSchoolCopy {
  navLabel: string;
  heroBadge: string;
  heroTitle: string;
  heroSubtitle: string;
  heroCta: string;
  overviewBadge: string;
  overviewTitle: string;
  overview: string;
  advantagesTitle: string;
  advantages: Array<{ title: string; description: string }>;
  scheduleBadge: string;
  scheduleTitle: string;
  scheduleSubtitle: string;
  modules: Array<{ week: string; title: string; description: string }>;
  supportTitle: string;
  supportDescription: string;
  formatTitle: string;
  formatItems: string[];
  tuitionLabel: string;
  tuitionDetail: string;
  requestTitle: string;
  requestDescription: string;
  formName: string;
  formEmail: string;
  formPhone: string;
  formPathway: string;
  formModality: string;
  formFocus: string;
  formFocusPlaceholder: string;
  formConsent: string;
  formSubmit: string;
  formSubmitting: string;
  formSuccessTitle: string;
  formSuccessDescription: string;
  formError: string;
  pathwayOptions: Record<GroundSchoolPathway, string>;
  modalityOptions: Record<GroundSchoolModality, string>;
  disclosureTitle: string;
  disclosure: string;
}

export const GROUND_SCHOOL_COPY_HE: GroundSchoolCopy = {
  navLabel: 'לימודי קרקע',
  heroBadge: 'הדרכה מקצועית · הכנה לתיאוריה ולמבחן בעל-פה FAA / EASA',
  heroTitle: 'לימודי קרקע להכנה לתיאוריה ולמבחן בעל-פה של FAA ו-EASA',
  heroSubtitle:
    'מסלול חודשי אינטנסיבי בהנחיית מדריך למועמדים שרוצים לימודי תיאוריה מסודרים, תרגול ממוקד למבחן בעל-פה ותכנית עבודה מעשית מישראל — אונליין, פרונטלי או משולב.',
  heroCta: 'בקשת פרטי הרשמה ללימודי קרקע',
  overviewBadge: 'לומדים מישראל',
  overviewTitle: 'מתכוננים למבחן בלי לבנות שגרה בחו״ל',
  overview:
    'למועמדים שמסלולם דורש תיאוריה של FAA או EASA, תכנית לימודים מקומית יכולה לצמצם נסיעות, לינה, רכב שכור וזמן המתנה הכרוכים בהסדרת קורס נפרד בארצות הברית או באירופה. הלימוד מתחיל במסלול שלכם ובנושאים המאתגרים אתכם, ומתרגם אותם לתכנית חודשית מציאותית.',
  advantagesTitle: 'למה מועמדים בוחרים בפורמט הזה',
  advantages: [
    { title: 'בסיס לימודים מקומי', description: 'לומדים מישראל בפרונטלי, אונליין או במסלול משולב, בלי לתכנן נסיעות שוטפות לחו״ל לצורך הדרכת תיאוריה.' },
    { title: 'תמיכה אישית בנושאים מאתגרים', description: 'מביאים את הנושאים שמעכבים אתכם — מזג אוויר, תקנות, ביצועים, ניווט, מערכות או תרחישים בעל-פה — ועובדים עליהם עם מדריך.' },
    { title: 'ליווי שמתחיל במטרה', description: 'התכנית נבנית סביב מסלול הרישוי, לוח המבחנים, סגנון הלמידה והחלטות התקציב שבאמת עומדות בפניכם.' },
    { title: 'מחברים תיאוריה לפרקטיקה', description: 'דוגמאות תעופתיות ותרגול בעל-פה הופכים עובדות בודדות להסברים ברורים ולקבלת החלטות בטוחה יותר.' },
  ],
  scheduleBadge: 'מחזור חודשי אינטנסיבי',
  scheduleTitle: 'רצף לימודי אינטנסיבי של ארבעה שבועות',
  scheduleSubtitle: 'כל מחזור פועל לפי הרצף הזה. המתאם מאשר את מועדי המחזור הבא, אזור הזמן, המדריך, מספר המקומות והשילוב בין אונליין לפרונטלי לפני קבלת ההרשמה.',
  modules: [
    { week: 'שבוע 1', title: 'אבחון ועקרונות יסוד', description: 'מגדירים את המסלול, מזהים פערי ידע ובונים תכנית לימוד ממוקדת סביב תקנות, אווירודינמיקה ומערכות מטוס.' },
    { week: 'שבוע 2', title: 'מזג אוויר, ניווט ותכנון טיסה', description: 'עובדים על מטאורולוגיה, מפות, תכנון ביצועים, לוגיקת ניווט וההחלטות שמאחורי התשובה הנכונה.' },
    { week: 'שבוע 3', title: 'ביצועים, תפעול ונושאים חלשים', description: 'חוזרים לנושאים שגוזלים זמן או ביטחון בעזרת פתרון בעיות מודרך ותמיכה אישית היכן שנחוץ.' },
    { week: 'שבוע 4', title: 'תרגול בעל-פה ותכנית המשך', description: 'מתרגלים הסבר של מושגים בקול, מקבלים משוב ממוקד ויוצאים עם תכנית חזרה אישית לקראת הבחינה הרשמית.' },
  ],
  supportTitle: 'עזרה בדיוק במקום שבו החומר נהיה קשה',
  supportDescription: 'התכנית כוללת תמיכה אישית בנושאים מאתגרים ובמבנה התשובה בעל-פה. המדריך עוזר לכם להסביר את מה שאתם יודעים, לזהות מה דורש עוד עבודה ולבנות תכנית שאפשר לבצע.',
  formatTitle: 'אפשרויות למידה',
  formatItems: ['שיעורים חיים אונליין', 'לימוד פרונטלי בתל אביב', 'מסלול משולב בתיאום עם המתאם'],
  tuitionLabel: 'שכר לימוד ללימודי קרקע',
  tuitionDetail: 'המחיר הכולל מוצג בשקלים חדשים. בקשת ההרשמה אינה כוללת תשלום ואינה שומרת מקום.',
  requestTitle: 'בקשת פרטי הרשמה',
  requestDescription: 'ספרו למתאם ההדרכה איזה מסלול ופורמט לימוד אתם צריכים. תקבלו את פרטי המחזור הבא לפני אישור הרשמה או תשלום.',
  formName: 'שם מלא', formEmail: 'דוא״ל', formPhone: 'טלפון / WhatsApp', formPathway: 'מסלול תיאוריה', formModality: 'פורמט מועדף', formFocus: 'נושאים שבהם תרצו עזרה', formFocusPlaceholder: 'לדוגמה: מפות מזג אוויר, חישובי ביצועים, תקנות, תרגול תשובות בעל-פה…',
  formConsent: 'מאשרים ל-Sim Dream להשתמש בפרטים אלה כדי להשיב לבקשת ההרשמה ללימודי קרקע, כמפורט במדיניות הפרטיות.', formSubmit: 'שליחת בקשת הרשמה', formSubmitting: 'שולחים…', formSuccessTitle: 'בקשת ההרשמה התקבלה', formSuccessDescription: 'מתאם ההדרכה ישלח את פרטי המחזור הבא לפני אישור מקום או תשלום.', formError: 'לא ניתן היה לשלוח את הבקשה. בדקו את השדות ונסו שוב.',
  pathwayOptions: { faa: 'הכנה לתיאוריה / בעל-פה של FAA', easa: 'הכנה לתיאוריה / בעל-פה של EASA', exploring: 'עדיין בוחרים מסלול' }, modalityOptions: { online: 'אונליין', in_person: 'פרונטלי בתל אביב', hybrid: 'משולב' },
  disclosureTitle: 'גילוי חשוב על התכנית',
  disclosure: 'לימודי הקרקע הם ליווי חינוכי עצמאי והכנה לבחינות. הם אינם בית ספר מאושר של FAA או EASA, אינם מעניקים רישיון, הגדר, קרדיט הדרכה רשמי או תוצאת בחינה, ואינם מבטיחים מעבר של בחינה חיצונית בתיאוריה או בעל-פה. אישורי המדריך והתכנית הסופית של המחזור מאומתים לפני הרשמה.',
};
