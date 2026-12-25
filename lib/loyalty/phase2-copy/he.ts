import type { CrewClubPhase2Copy } from './types';

export const CREW_CLUB_PHASE2_COPY_HE: CrewClubPhase2Copy = {
  perks: {
    sectionTitle: 'הטבות דרגת הצוות הפעילות שלכם',
    ongoingJumpseat: 'מושב משקיף נוסף חינם בכל טיסה',
    annualUpgrades: 'זכאות שדרוג שנתית בשעות היום (מ-60 ל-90 דקות): {count}',
    priorityAccess: 'גישה מוקדמת של 48 שעות למועדי שישי ושבת',
  },
  socialClaim: {
    title: 'בונוס מעקב ברשתות החברתיות (עד 150 נק׳)',
    subtitle: 'עקבו אחרי הערוצים הרשמיים של SimDream ואספו 50 נק׳ חד-פעמיות לכל ערוץ.',
    claimCta: 'עקבו ואספו 50 נק׳',
    claimingLabel: 'מוסיף נקודות…',
    claimedBadge: 'נאספו 50 נק׳',
    allClaimedBadge: 'כל 150 נק׳ הרשתות נאספו',
    errorMessage: 'לא ניתן היה לזכות את הנקודות כרגע. נסו שוב בעוד רגע.',
  },
  referralDashboard: {
    title: 'תוכנית ההפניות Wingman',
    subtitle: 'תנו לחבר חדש ₪50 הנחה לטיסה הראשונה (60 דקות ומעלה) וקבלו כרטיס מתנה ב-₪100.',
    lockedNotice:
      'השלימו את הטיסה הראשונה שלכם בתשלום כדי לפתוח את קישור ההזמנה האישי שלכם.',
    linkLabel: 'קישור ההזמנה האישי שלכם (Wingman)',
    copyLinkCta: 'העתקת קישור',
    copiedLabel: 'הועתק',
    annualCapLabel: 'הפניות מתוגמלות השנה: {used} / {cap}',
    pendingLabel: 'הפניות ממתינות: {count} · ₪{amount} יישלחו לאחר השלמת הטיסה',
    friendGetsLabel: 'החבר מקבל (קוד הנחה לטיסה של 60 דקות ומעלה)',
    youGetLabel: 'אתם מקבלים (כרטיס מתנה 24 שעות לאחר הטיסה)',
  },
  referralClaim: {
    badge: 'הזמנת Wingman',
    title: 'קבלו קוד הנחה ב-₪50 לטיסה הראשונה',
    subtitle:
      'הוזמנתם על ידי טייס ב-SimDream? הזינו פרטים וקבלו קוד הנחה חד-פעמי ב-₪50 לטיסה הראשונה בתשלום (60 דקות ומעלה).',
    nameLabel: 'שם מלא (אופציונלי)',
    emailLabel: 'כתובת אימייל',
    phoneLabel: 'טלפון נייד',
    submitCta: 'לקבלת קוד ₪50',
    submittingLabel: 'מכין את הקוד…',
    successTitle: 'קוד ה-Wingman שלכם ב-₪50 מוכן',
    successHint:
      'הזינו את הקוד בעמוד ההזמנה בכל טיסה בתשלום של 60 דקות ומעלה. הטבה אחת להזמנה.',
    copyCodeLabel: 'העתקת קוד',
    copiedLabel: 'הועתק',
    bookNowCta: 'להזמנת טיסה',
    errorSelfReferral:
      'לא ניתן לממש הזמנת Wingman ששלחתם לעצמכם. שתפו את הקישור עם חבר שטרם טס ב-SimDream.',
    errorExistingCustomer:
      'כתובת האימייל או הטלפון כבר רשומים בטיסה קודמת ב-SimDream. הזמנת Wingman מיועדת לטייסים חדשים בטיסה הראשונה.',
    errorAnnualCap:
      'קישור ההזמנה הזה הגיע למכסת ההפניות השנתית שלו. ניתן להזמין טיסה ישירות באתר SimDream.',
    errorSelfOrExisting:
      'ההזמנה מיועדת ללקוחות חדשים לחלוטין ב-SimDream בלבד (הפניה עצמית ולקוחות קיימים אינם זכאים).',
    errorInvalid: 'יש להזין אימייל וטלפון תקינים דרך קישור הזמנה פעיל.',
    errorUnavailable:
      'מימוש הפניות Wingman אינו זמין כרגע. נסו שוב מאוחר יותר.',
  },
  bookingUpgrades: {
    sectionTitle: 'או המירו לשדרוג בתא הטייס',
    cashModeLabel: 'מימוש ישיר של נקודות טיסה (10 נק׳ = ₪1)',
    extraJumpseatLabel: 'מושב משקיף נוסף בתא הטייס (450 נק׳ ← ₪90)',
    plus30mLabel: 'הארכת טיסה ב-30 דקות בשעות היום (900 נק׳ ← ₪200 · א׳–ג׳ 10:00–18:00)',
    moduleLabel: 'מודול התנעה קרה (Cold & Dark) או רוח צד ו-IFR (1,100 נק׳ ← ₪200–₪250 · א׳–ג׳ 10:00–18:00)',
    offPeakOnlyHint:
      'בחרו מועד בשעות היום (א׳–ג׳ 10:00–18:00) לפתיחת הארכה ב-30 דקות ומודולי תא טייס.',
  },
  ledger: {
    title: 'פעילות אחרונה בנקודות טיסה',
    empty: 'עדיין אין תנועות בנקודות טיסה — טיסות זכאיות שהושלמו ובונוסים יופיעו כאן.',
    typeEarn: 'צבירה',
    typeRedeem: 'מימוש',
    typeAdjust: 'התאמה',
  },
};
