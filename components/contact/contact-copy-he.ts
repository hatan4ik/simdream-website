import type { ContactCopy } from './contact-copy';

/** Hebrew-only inline default for `/contact` (non-Hebrew locales load from `/data/i18n/ns/contact/<lang>.json`). */
export const CONTACT_COPY_HE: ContactCopy = {
  minAgeLabel: 'גיל מינימלי להטסה',
  minAgeValue: 'גיל 10+ ומעלה',
  reservationPolicyLabel: 'תיאום והגעה',
  reservationPolicyValue: 'נדרשת הזמנה מראש (הגעה 10 דק׳ לפני)',
  cockpitJumpseatsLabel: 'מלווים בתא הטייס',
  cockpitJumpseatsValue: 'עד 2 אורחים נוספים בתא הטייס',
  openNow: 'פתוח כעת',
  closedNow: 'סגור כעת',
  sunThu: 'ראשון – חמישי:',
  friday: 'יום שישי:',
  saturday: 'מוצ״ש (שבת):',
  calcTitle: 'מחשבון מסלול הגעה דינמי (Google Maps)',
  calcSubtitle:
    'בחרו נקודת מוצא או השתמשו במיקום ה-GPS שלכם לחישוב מסלול הגעה דינמי אל רחוב גרשון ש"ץ 36, תל אביב:',
  gpsLocating: 'מאתר מיקום...',
  gpsReady: '✓ מיקום GPS פעיל',
  gpsUse: 'השתמש במיקום הנוכחי שלי',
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
};
