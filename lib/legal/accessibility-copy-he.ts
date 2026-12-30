import { FACILITY_INFO } from '@/lib/config/facility-info';

export const ACCESSIBILITY_STATEMENT_VERSION = '2026-12-29';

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
    'סימדרים בע״מ פועלת בהתאם לחוק שוויון זכויות לאנשים עם מוגבלות, תשנ״ח–1998, ולתקנות שוויון זכויות לאנשים עם מוגבלות (התאמות נגישות לשירות), התשע״ג–2013 (תקנה 35 ותקן ישראלי ת״י 5568), כדי לאפשר חוויית גלישה וביקור נגישה, מכבדת ושוויונית.',
  sections: [
    {
      id: 'digital',
      number: '1',
      title: 'נגישות דיגיטלית באתר (ת״י 5568 / WCAG 2.1 AA)',
      items: [
        'האתר נבנה עם מבנה סמנטי תקני, כותרות מדורגות, אזורי ניווט (landmarks), תוויות טפסים ברורות ותוויות ARIA לתאימות עם קוראי מסך.',
        'תמיכה מלאה בניווט מקלדת (Tab / Shift+Tab / Enter / Escape), סימון פוקוס ברור וקישור דילוג ישיר לתוכן המרכזי.',
        'ניגודיות צבעים ברמת WCAG 2.1 AA בכל ערכות התצוגה (Clean Studio, SimDream Day ו-Cockpit Night), תמיכה בהגדלת תצוגה עד 200%, הפחתת תנועה (prefers-reduced-motion) וכפתורי השהיה לתוכן נע ווידאו.',
        'תמיכה בכיווניות RTL/LTR ב-7 שפות ובידוד נתונים טכניים ומחירים (Bidi); נבדק בדפדפנים עדכניים (Chrome, Safari, Firefox ו-Edge) ובסריקות נגישות אוטומטיות.',
      ],
    },
    {
      id: 'venue',
      number: '2',
      title: 'הסדרי נגישות פיזיים במרכז הסימולטור (תל אביב)',
      items: [
        `כתובת והגעה: ${STREET_HE}, תל אביב-יפו (כ-4 דקות הליכה מתחנת הרכבת הקלה ״יהודית״ וכ-9 דקות מתחנת רכבת ״השלום״).`,
        'חניה: למרכז אין חניית נכים פרטית ייעודית; בסביבת הבניין זמינה חניית רחוב ציבורית (כחול-לבן) וחניונים ציבוריים ופרטיים בתשלום.',
        'כניסה ומעלית: קיימת כניסה למבנה ומעלית לקומת המרכז, עם גישה לאזור הקבלה והתדריך לפני הטיסה.',
        'שירותים: לתשומת לבכם, במקום אין כיום תא שירותי נכים ייעודי; נשמח לסייע בתכנון הביקור מראש.',
        'קוקפיט והתאמות חושיות: סימולטור הבואינג 737 MAX מותקן על במת תנועה 3DoF מוגבהת בקנה מידה 1:1. בתיאום מראש ניתן לקבל סיוע אישי של טייס ומדריך מנוסה בכניסה למושב, טיסה רגועה או השהיית תנועת הבמה, וכן תקשורת ותדריך כתוב ב-WhatsApp, ב-SMS או בדוא״ל למבקרים כבדי שמיעה.',
        'חיות שירות: כלבי נחייה וחיות שירות מוסמכות מתקבלים בברכה באזור הקבלה והתדריך; לצורך בטיחות בזמן תנועת הבמה נתאם מראש היערכות מתאימה. התאמת ההשתתפות נקבעת לפי שיקולי בטיחות ענייניים ומידתיים בלבד (פרק 19 בתקנון).',
      ],
    },
    {
      id: 'limitations',
      number: '3',
      title: 'מגבלות ידועות, רכיבי צד שלישי וחלופות נגישות',
      items: [
        'עמודי תשלום וסליקה חיצוניים וכן מפת Google Maps המוטמעת בעמוד יצירת הקשר מופעלים בידי ספקי צד שלישי; אנו פועלים מול ספקים התומכים בתקני נגישות, אך השליטה המלאה בממשקים חיצוניים מוגבלת.',
        'מסמכים להדפסה או להורדה (שוברי מתנה, כרטיסי עלייה למטוס, קבלות וחומרי קריאה) יימסרו לפי בקשה בגרסת טקסט נגישה בדוא״ל ללא עלות נוספת.',
        `חלופת שירות אנושית ללא עלות: כל אדם הנתקל בקושי באתר או בתהליך התשלום יכול להשלים הזמנה, רכישת שובר, שינוי או ביטול ישירות מול הצוות בטלפון ${PHONE}, ב-WhatsApp או בדוא״ל ${EMAIL}.`,
      ],
    },
    {
      id: 'coordinator',
      number: '4',
      title: 'איש קשר לפניות נגישות ותיאום התאמות',
      items: [
        'איש קשר לנושאי נגישות: הטייס ג׳ון (מרכז בוטיק עם צוות קטן של מדריך במשמרת, פחות מ-25 עובדים).',
        `דרכי פנייה ישירות: טלפון ${PHONE}, הודעות WhatsApp / SMS ודוא״ל ${EMAIL}.`,
        `שעות הפעילות והמענה: א׳–ה׳ ${SUN_THU} · שישי ${FRI} · שבת ${SAT} (בתיאום מראש).`,
        'כל פנייה, בקשה להתאמה או דיווח על תקלת נגישות מטופלים בעדיפות גבוהה — עם מענה ראשוני בתוך 3 ימי עסקים ופעולה מהירה לתיקון ככל שנדרש.',
      ],
    },
  ],
  contactQuestion: 'זקוקים להתאמת נגישות או נתקלתם בקושי באתר?',
  rulesLinkLabel: 'פרק 19 בתקנון המרכז',
};
