import type { CrewClubPhase2Copy } from './types';

export const CREW_CLUB_PHASE2_COPY_HE: CrewClubPhase2Copy = {
  perks: {
    sectionTitle: 'הטבות דרגת הצוות הפעילות שלכם',
    welcomeJumpseat: 'הטבת הצטרפות: מושב משקיף נוסף חינם (בטיסה ראשונה מ-₪690)',
    ongoingJumpseat: 'מושב משקיף נוסף חינם בכל טיסה',
    annualUpgrades: '+{count} שדרוג שנתי בשעות היום (60m→90m)',
    priorityAccess: 'גישה מוקדמת של 48h למועדי שישי ושבת',
  },
  referralDashboard: {
    title: 'תוכנית ההפניות Wingman',
    subtitle: 'תנו לחבר חדש ₪50 הנחה לטיסה הראשונה (60m+) וקבלו כרטיס מתנה ב-₪100.',
    lockedNotice:
      'השלימו את הטיסה הראשונה שלכם בתשלום כדי לפתוח את קישור ההפניה האישי שלכם.',
    linkLabel: 'קישור ההזמנה האישי שלכם (Wingman)',
    copyLinkCta: 'העתקת קישור',
    copiedLabel: 'הועתק',
    annualCapLabel: 'הפניות מתוגמלות השנה: {used} / {cap}',
    pendingLabel: '{count} הפניות ממתינות · ₪{amount} ממתינים להשלמת הטיסה',
    friendGetsLabel: 'החבר מקבל (קוד הנחה לטיסת 60m+)',
    youGetLabel: 'אתם מקבלים (כרטיס מתנה 24 שעות לאחר הטיסה)',
  },
  referralClaim: {
    badge: 'הזמנת Wingman',
    title: 'קבלו קוד הנחה של ₪50 לטיסה הראשונה',
    subtitle:
      'הוזמנתם על ידי טייס ב-Sim Dream? הזינו פרטים והנפיקו קוד הנחה חד-פעמי של ₪50 לטיסה הראשונה בתשלום (60m+).',
    emailLabel: 'כתובת אימייל',
    phoneLabel: 'טלפון נייד',
    submitCta: 'לקבלת קוד ₪50',
    submittingLabel: 'מנפיק קוד…',
    successTitle: 'קוד ה-Wingman שלכם בסך ₪50 מוכן',
    successHint:
      'הזינו את הקוד בעמוד ההזמנה עבור כל טיסה בתשלום של 60m+. הטבה אחת להזמנה.',
    copyCodeLabel: 'העתקת קוד',
    copiedLabel: 'הועתק',
    bookNowCta: 'להזמנת טיסה',
    errorSelfReferral:
      'לא ניתן לממש הזמנת Wingman ששלחתם לעצמכם. שתפו את הקישור עם חבר שטרם טס ב-Sim Dream.',
    errorExistingCustomer:
      'כתובת האימייל או הטלפון כבר רשומים בטיסה קודמת ב-Sim Dream. הזמנת Wingman מיועדת לטייסים חדשים בטיסתם הראשונה.',
    errorAnnualCap:
      'קישור ההזמנה הזה הגיע למכסת ההפניות השנתית שלו. ניתן להזמין טיסה ישירות באתר Sim Dream.',
    errorSelfOrExisting:
      'ההזמנה מיועדת ללקוחות חדשים לחלוטין ב-Sim Dream בלבד (הפניה עצמית ולקוחות קיימים אינם זכאים).',
    errorInvalid: 'יש להזין אימייל וטלפון תקינים דרך קישור הפניה פעיל.',
    errorUnavailable:
      'מימוש הפניות Wingman אינו זמין כרגע. נסו שוב מאוחר יותר.',
  },
  bookingUpgrades: {
    sectionTitle: 'או המירו לשדרוג בתא הטייס',
    cashModeLabel: 'קיזוז נקודות טיסה (10 נק׳ = ₪1)',
    extraJumpseatLabel: 'מושב משקיף נוסף (450 נק׳ → ₪90)',
    plus30mLabel: 'שדרוג +30 דק׳ בשעות היום (900 נק׳ → ₪160 · א׳–ג׳ 10:00–18:00)',
    moduleLabel: 'מודול Cold & Dark או X-Wind/IFR (1,100 נק׳ → ₪200 · א׳–ג׳ 10:00–18:00)',
    offPeakOnlyHint:
      'בחרו מועד בימים א׳–ג׳ בין 10:00–18:00 לפתיחת שדרוגי +30 דק׳ ומודולי תא טייס.',
  },
  ledger: {
    title: 'פעילות אחרונה בנקודות טיסה',
    empty: 'עדיין אין תנועות בנקודות טיסה — טיסות זכאיות שהושלמו ובונוסים יופיעו כאן.',
    typeEarn: 'צבירה',
    typeRedeem: 'מימוש',
    typeAdjust: 'התאמה',
  },
};
