import type { ContactCopy } from './contact-copy';

/** Hebrew-only inline default for `/contact` (non-Hebrew locales load from `/data/i18n/ns/contact/<lang>.json`). */
export const CONTACT_COPY_HE: ContactCopy = {
  minAgeLabel: 'גיל מינימלי להטסה',
  minAgeValue: 'גיל 10+ ומעלה',
  reservationPolicyLabel: 'תיאום והגעה',
  reservationPolicyValue: 'נדרשת הזמנה מראש (הגעה 5 דק׳ לפני)',
  cockpitJumpseatsLabel: 'מלווים בתא הטייס',
  cockpitJumpseatsValue: 'עד 2 אורחים נוספים בתא הטייס',
  openNow: 'פתוח כעת',
  closedNow: 'סגור כעת',
  sunThu: 'ראשון – חמישי:',
  friday: 'יום שישי:',
  saturday: 'שבת:',
  calcTitle: 'מחשבון מסלול הגעה דינמי (Google Maps)',
  calcSubtitle:
    'בחרו נקודת מוצא או הקלידו כתובת לחישוב מסלול הגעה דינמי אל רחוב גרשון ש"ץ 36, תל אביב:',
  choosePreset: '1. בחרו נקודת מוצא מהירה או הקלידו כתובת:',
  customSrOnly: 'כתובת מוצא מותאמת אישית',
  customPlaceholder: 'או הקלידו עיר / כתובת מוצא לחישוב מסלול ב-Google Maps...',
  modes: {
    transit: 'רכבת / רכבת קלה',
    driving: 'רכב וחניה',
    walking: 'הליכה רגלית',
  },
  destinationLabel: 'יעד:',
  launchMaps: 'פתח מסלול ניווט חי ב-Google Maps ↗',
  shabbatTransitNote:
    'שימו לב: מערב שישי ועד מוצאי שבת רכבת ישראל והרכבת הקלה (הקו האדום) אינן פועלות — בשעות אלו נוח יותר להגיע ברכב או במונית.',
  accessibilityTitle: 'נגישות והגעה למרכז',
  accessibilityDesc:
    'בבניין יש מעלית לקומת המרכז. העלייה לקוקפיט הבואינג 737 MAX על גבי פלטפורמת התנועה (3DoF) כרוכה במדרגה מוגבהת — צרו עמנו קשר מראש כדי שנוכל לסייע בתיאום ההגעה.',
  accessibilityLink: 'להצהרת הנגישות המלאה ←',
  subjectAerophobia: 'חרדת טיסה וליווי CBT',
  aerophobiaByotPrefill:
    'שלום, אשמח לתאם מפגש להתמודדות עם חרדת טיסה ולהגיע עם מטפל/ת CBT מטעמי (מושב מלווה ללא עלות).',
  aerophobiaTrackPrefill:
    'שלום, אשמח לקבל פרטים ותיאום למסלול ההדרגתי בן 3 מפגשים להתמודדות עם חרדת טיסה.',
};
