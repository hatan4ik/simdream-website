import { FACILITY_INFO } from '@/lib/config/facility-info';

export const ACCESSIBILITY_STATEMENT_VERSION = '2026-12-19';

interface AccessibilitySection {
  id: string;
  number: string;
  title: string;
  items: readonly string[];
}

export interface AccessibilityCopy {
  badge: string;
  title: string;
  legalLine: string;
  address: string;
  versionLabel: string;
  intro: string;
  sections: readonly AccessibilitySection[];
  contactQuestion: string;
  rulesLinkLabel: string;
}

const REG = FACILITY_INFO.companyRegistrationNumber;
const PHONE = FACILITY_INFO.contact.phoneDisplay;
const EMAIL = FACILITY_INFO.contact.email;
const STREET_HE = FACILITY_INFO.address.streetHe;
const fmtRange = (w: { readonly open: string; readonly close: string }) => `${w.open}–${w.close}`;
const SUN_THU = fmtRange(FACILITY_INFO.hours.sunThu);
const FRI = fmtRange(FACILITY_INFO.hours.friday);
const SAT = fmtRange(FACILITY_INFO.hours.saturday);

export const ACCESSIBILITY_COPY_HE: AccessibilityCopy = {
  badge: 'נגישות האתר והמרכז · תקן ת״י 5568 / WCAG 2.1 AA',
  title: 'הצהרת נגישות',
  legalLine: `${FACILITY_INFO.legalNameHe} · ח.פ. ${REG}`,
  address: `${STREET_HE}, תל אביב-יפו ${FACILITY_INFO.address.postalCode} (שכונת מונטיפיורי)`,
  versionLabel: 'עדכון אחרון',
  intro:
    'סימדרים בע״מ פועלת בהתאם לחוק שוויון זכויות לאנשים עם מוגבלות, תשנ״ח–1998, ולתקנות הנגישות לשירות ולאינטרנט, כדי לאפשר חוויית גלישה וביקור נגישה, מכבדת ושוויונית.',
  sections: [
    {
      id: 'digital',
      number: '1',
      title: 'נגישות דיגיטלית באתר (WCAG 2.1 AA / ת״י 5568)',
      items: [
        'האתר נבנה עם מבנה סמנטי תקני, כותרות מדורגות, אזורי ניווט (landmarks) ותוויות ARIA לקוראי מסך.',
        'תמיכה מלאה בניווט מקלדת (Tab / Shift+Tab / Enter / Escape), סימון פוקוס ברור וקישור דילוג לתוכן המרכזי.',
        'ניגודיות צבעים ברמת WCAG 2.1 AA בכל ערכות התצוגה (SimDream Day, Cockpit Night ו-Clean Studio) ותמיכה בהעדפת הפחתת תנועה (prefers-reduced-motion).',
        'תמיכה בכיווניות RTL/LTR ב-7 שפות ובידוד נתונים טכניים ומחירים (Bidi) לקריאה מדויקת.',
      ],
    },
    {
      id: 'venue',
      number: '2',
      title: 'נגישות פיזית במרכז הסימולטור (תל אביב)',
      items: [
        `כתובת המרכז: ${STREET_HE}, תל אביב-יפו (כ-4 דקות הליכה מתחנת הרכבת הקלה ״יהודית״ וכ-9 דקות מתחנת רכבת ״השלום״; חניונים מוסדרים בקרבת הבניין).`,
        'כניסה למבנה ומעלית לקומת המרכז, וכן גישה לאזור הקבלה והתדריך לפני הטיסה.',
        'סימולטור הבואינג 737 MAX מותקן על במת תנועה 3DoF מוגבהת ובעל מבנה קוקפיט 1:1. ניתן לתאם מראש סיוע אישי של הקברניט בכניסה לקוקפיט, וכן לבחור טיסה רגועה או השהיית תנועת הבמה לפי הצורך.',
        'התאמת ההשתתפות נקבעת לפי שיקולי בטיחות ענייניים ומידתיים בלבד, בהתאם לפרק 19 בתקנון המרכז.',
      ],
    },
    {
      id: 'coordinator',
      number: '3',
      title: 'רכז נגישות, פניות ותיאום התאמות',
      items: [
        `לכל בקשה להתאמת נגישות לפני הביקור, שאלה או דיווח על תקלת נגישות באתר, ניתן לפנות אלינו ישירות בטלפון ${PHONE}, ב-WhatsApp או בדוא״ל ${EMAIL}.`,
        `שעות הפעילות והמענה: א׳–ה׳ ${SUN_THU} · שישי ${FRI} · שבת ${SAT} (בתיאום מראש).`,
        'אנו בוחנים כל פנייה בהקדם ופועלים למתן מענה ותיקון מהיר ככל האפשר.',
      ],
    },
  ],
  contactQuestion: 'זקוקים להתאמת נגישות או נתקלתם בקושי באתר?',
  rulesLinkLabel: 'פרק 19 בתקנון המרכז',
};
