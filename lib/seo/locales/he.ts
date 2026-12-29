import { SEO_REGISTRY_FACTS as F, type LocaleSeoDictionary } from './types';

const COMMON_HE_KEYWORDS = [
  'SimDream',
  'Sim Dream',
  'סימדרים ישראל',
  'סים דרים תל אביב',
  'סימולטור טיסה תל אביב',
  'סימולטור בואינג 737 MAX',
  'גרשון שץ 36 תל אביב',
];

export const SEO_COPY_HE: LocaleSeoDictionary = {
  home: {
    title: 'טייס ליום אחד — סימולטור בואינג 737 MAX תל אביב | סימדרים',
    description:
      `טייס ליום אחד בסימולטור 737 MAX 1:1 (3DoF) ב-${F.streetHe}, תל אביב. הדרכת קברניט 1-על-1, ללא ניסיון ועד ${F.maxGuests} אורחים חינם. פתוח א׳–ה׳ ${F.sunThuRange}.`,
    keywords: [
      ...COMMON_HE_KEYWORDS,
      'טייס ליום אחד',
      'טייס ליום אחד תל אביב',
      'אטרקציה מומלצת בתל אביב',
      'חוויית טיסה בתל אביב',
      'מתנה מקורית בתל אביב',
      'שובר מתנה סימולטור טיסה',
    ],
  },
  book: {
    title: 'הזמנת טיסה בסימולטור בואינג 737 MAX אונליין | סימדרים',
    description:
      `הזמנה מיידית בסימולטור 737 MAX בתל אביב (${F.streetHe}). בחרו ${F.discovery30Min}, ${F.promo45Min}, ${F.captain60Min}, ${F.ultimate90Min} או ${F.grand120Min} דק׳, שדות בעולם ואישור מיידי.`,
    keywords: [
      ...COMMON_HE_KEYWORDS,
      'הזמנת סימולטור טיסה',
      'מחירון סימולטור טיסה',
      'זמינות סימולטור בואינג 737',
    ],
  },
  experiences: {
    title: 'טייס ליום אחד — חבילות סימולטור ומחירים | סימדרים תל אביב',
    description:
      `טיסות בסימולטור 737 MAX ל-24,000+ שדות בעולם: ${F.discovery30Min} דק׳ (${F.discovery30Price}), יום ${F.promo45Min} דק׳ (${F.promo45Price}), ${F.captain60Min} דק׳ (${F.captain60Price}), ${F.ultimate90Min} דק׳ (${F.ultimate90Price}) ו-${F.grand120Min} דק׳ (${F.grand120Price}).`,
    keywords: [
      ...COMMON_HE_KEYWORDS,
      'טייס ליום אחד',
      'חבילות סימולטור טיסה',
      'מחיר סימולטור טיסה',
      'טיסת היכרות בואינג 737',
    ],
  },
  subscriptions: {
    title: 'מסלולי טיסה ומנויים בואינג 737 MAX (5/10) | סימדרים',
    description:
      'בנו ביטחון ושליטה בקוקפיט ב-5 או 10 טיסות מודרכות עם טייס ומדריך מנוסה בתל אביב. תשלום חד-פעמי, תיאום בקצב שלכם וחיסכון של 20–30%.',
    keywords: [
      ...COMMON_HE_KEYWORDS,
      'מנוי סימולטור טיסה',
      'מסלולי טיסה בואינג 737',
      'חבילת מפגשים סימולטור',
    ],
  },
  offers: {
    title: 'הטבות ומבצעים — טיסת יום והנחת יום הולדת | סימדרים',
    description:
      `הטבות בסימולטור סימדרים תל אביב: טיסת יום ${F.promo45Min} דק׳ ב-${F.promo45Price}, עד ${F.birthdayMaxPercent}% ליום הולדת (${F.birthday60Percent}% ב-60 דק׳), 20–30% במסלולים וגיפט קארד.`,
    keywords: [
      ...COMMON_HE_KEYWORDS,
      'הנחת יום הולדת סימולטור טיסה',
      'טיסת יום 45 דקות תל אביב',
      'מבצעים סימולטור טיסה תל אביב',
      'הטבות סים דרים',
    ],
  },
  crewClub: {
    title: 'מועדון הצוות SimDream Crew Club | נקודות והפניות',
    description:
      'מועדון הצוות של סימדרים: ₪1 = נקודת טיסה ללא תוקף (10 נק׳ = ₪1), 4 דרגות עם מכפיל 2× ב-90 יום, והפניית חבר — קופון ₪50 לחבר ו-₪100 לכם.',
    keywords: [
      ...COMMON_HE_KEYWORDS,
      'מועדון לקוחות סים דרים',
      'SimDream Crew Club',
      'נקודות טיסה סימולטור',
      'חבר מביא חבר סימולטור טיסה',
    ],
  },
  blog: {
    title: 'יומן הטיסה | מדריכי תעופה ובואינג 737 | סימדרים ישראל',
    description:
      'מאמרים ותובנות מתא הטייס מאת קברניטי תעופה פעילים: הכנה למיוני טייסים, נחיתות רוח צד, מערכות בואינג 737 MAX, התמודדות עם חרדת טיסה ורעיונות למתנות.',
    keywords: [
      ...COMMON_HE_KEYWORDS,
      'בלוג תעופה בעברית',
      'הכנה למיוני חברות תעופה',
      'נחיתת רוח צד בואינג 737',
    ],
  },
  about: {
    title: 'אודות סימדרים — איך עובדת הטיסה ב-737 MAX | תל אביב',
    description:
      `סימולטור בואינג 737 MAX 1:1 ב-${F.streetHe}, תל אביב: מפגש עם טייס ומדריך מנוסה, 24,000+ שדות בעולם, הטסה ממושב הקברניט ועד ${F.maxGuests} מלווים חינם.`,
    keywords: [
      ...COMMON_HE_KEYWORDS,
      'אודות סים דרים',
      'איך עובד סימולטור טיסה',
      'חוויית בואינג 737 למשפחות',
    ],
  },
  pro: {
    title: 'הכנה למיוני אל על, ארקיע, ישראייר ו-Wizz Air | PRO',
    description:
      `הכנה למבדקי סימולטור באל על, ארקיע, ישראייר ו-Wizz Air ב-737 MAX בתל אביב. מסלולי 60, 90 ו-120 PRO: Raw Data, תקלת V1, ILS מנוע יחיד ו-QRH.`,
    keywords: [
      ...COMMON_HE_KEYWORDS,
      'הכנה למיוני אל על ארקיע ישראייר',
      'הכנה למבדקי סימולטור Wizz Air',
      'הדרכה מקצועית לטייסים',
      'אימון Raw Data בואינג 737',
    ],
  },
  groundSchool: {
    title: 'לימודי קרקע FAA בישראל — PPL, IFR ו-CPL | סימדרים',
    description:
      `לימודי קרקע FAA בתל אביב או אונליין: PPL (${F.gsPplWeeks} שב׳ · ${F.gsPplHours} ש׳ · ${F.gsPplPrice}), IFR (${F.gsIfrWeeks} שב׳ · ${F.gsIfrHours} ש׳ · ${F.gsIfrPrice}), CPL (${F.gsCplWeeks} שב׳ · ${F.gsCplHours} ש׳ · ${F.gsCplPrice}). סילבוס והרשמה.`,
    keywords: [
      ...COMMON_HE_KEYWORDS,
      'לימודי קרקע FAA ישראל',
      'קורס תיאוריה לטיס פרטי תל אביב',
      'לימודי קרקע IFR ו-CPL ישראל',
      'הכנה לבחינת FAA Private Pilot',
      'הכנה למבחן בעל-פה FAA טיס פרטי',
      'מבחן בעל-פה רישיון טיס פרטי ישראל',
    ],
  },
  fearOfFlying: {
    title: 'התמודדות עם חרדת טיסה ופחד טיסה עם טייס מדריך | סימדרים',
    description:
      `מפגש רגוע של ${F.fofMin} דק׳ (${F.fofPrice}) ב-737 MAX בתל אביב עם טייס מדריך — אימון תעופתי (לא טיפול רפואי). אפשרות לשילוב מטפל CBT מוסמך (+${F.cbtAddonPrice}).`,
    keywords: [
      ...COMMON_HE_KEYWORDS,
      'חרדת טיסה',
      'פחד מטיסות',
      'התמודדות עם חרדת טיסה תל אביב',
      'פחד טיסה מטפל CBT תל אביב',
    ],
  },
  workshops: {
    title: 'סדנאות CRM למנהלים וגיבוש צוות בתל אביב | סימדרים',
    description:
      'סדנאות CRM, תקשורת בלחץ וקבלת החלטות למנהלים וצוותים בקוקפיט 737 MAX 1:1 בתל אביב. חצי יום או יום מלא בהנחיית טייסים ומדריכים מנוסים.',
    keywords: [
      ...COMMON_HE_KEYWORDS,
      'סדנאות מנהלים בתל אביב',
      'יום גיבוש לעובדים תל אביב',
      'סדנת CRM לארגונים',
    ],
  },
  vouchers: {
    title: 'מתנה מקורית לגבר, לבן/בת זוג ולמשפחה | שובר סימדרים',
    description:
      `מתנה ברגע האחרון עם שליחה מיידית למייל: שובר סימולטור 737 MAX (${F.discovery30Price}–${F.grand120Price}, שנתיים) או גיפט קארד (${F.giftCardMin}–${F.giftCardMax}, 5 שנים). המקבלים בוחרים תאריך.`,
    keywords: [
      ...COMMON_HE_KEYWORDS,
      'מתנה מקורית לגבר',
      'מתנה לבן זוג או בת זוג',
      'מתנה ברגע האחרון למייל',
      'שובר מתנה סימולטור טיסה',
      'גיפט קארד טיסה בתל אביב',
    ],
  },
  contact: {
    title: 'מיקום, שעות וחניה — גרשון ש"ץ 36, תל אביב | סימדרים',
    description:
      `${F.streetHe}, מונטיפיורי ת״א (4 דק׳ מרק״ל יהודית, 9 דק׳ מהשלום). א׳–ה׳ ${F.sunThuRange}, ו׳ ${F.fridayRange}, ש׳ ${F.saturdayRange}. ${F.phoneDisplay} · ${F.email}.`,
    keywords: [
      ...COMMON_HE_KEYWORDS,
      'סימולטור טיסה קרוב אליי',
      'מונטיפיורי תל אביב',
      'גרשון שץ 36 חניה',
      'תחנת יהודית רכבת קלה',
      'רכבת השלום עזריאלי',
      F.phoneDisplay,
    ],
  },
  rules: {
    title: 'תקנון המרכז ותנאי שימוש | סימדרים בע״מ',
    description:
      `תקנון ${F.legalNameHe} (ח.פ. ${F.regNumber}), תל אביב: הזמנה ${F.bookingAge}+, מטיס ${F.minAge}+ (${F.adultRange} עם מבוגר), הגעה ${F.arriveEarlyMin} דק׳ מראש, שינוי חינם ${F.freeRescheduleHours} ש׳.`,
    keywords: [
      ...COMMON_HE_KEYWORDS,
      'תקנון סים דרים',
      'תנאי ביטול סימולטור טיסה',
      F.regNumber,
    ],
  },
  privacy: {
    title: 'מדיניות פרטיות ועוגיות | סימדרים בע״מ',
    description:
      `מדיניות הפרטיות והעוגיות של ${F.legalNameHe} (ח.פ. ${F.regNumber}): אבטחת נתוני הזמנה ותשלום, העדפות עוגיות וזכויות המשתמש בישראל.`,
    keywords: [
      ...COMMON_HE_KEYWORDS,
      'מדיניות פרטיות סים דרים',
      'אבטחת מידע simdream.co.il',
    ],
  },
  accessibility: {
    title: 'הצהרת נגישות | סימדרים בע״מ',
    description:
      `הצהרת הנגישות של ${F.legalNameHe} (ח.פ. ${F.regNumber}): WCAG 2.1 AA / ת״י 5568, נגישות פיזית ב-${F.streetHe}, תל אביב. ${F.phoneDisplay}.`,
    keywords: [
      ...COMMON_HE_KEYWORDS,
      'הצהרת נגישות סימדרים',
      'נגישות סימולטור טיסה תל אביב',
    ],
  },
};
