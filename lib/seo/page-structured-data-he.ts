import type { GroundSchoolCourseId, SimulatorPackage } from '@/types';

/**
 * Compact Hebrew SEO-only Schema.org labels for `/` (default Hebrew) JSON-LD graphs.
 * Kept separate from `lib/i18n/translations.ts` so server SEO modules never pull the
 * 7-locale translation bundle into the Worker.
 */

export const LOCAL_BUSINESS_NAME_HE = 'סימדרים ישראל — מרכז סימולטור טיסה בואינג 737 MAX';

export function buildHeAmenities(params: {
  minAge: number;
  adultRange: string;
  maxGuests: number;
  yehuditMin: number;
  hashalomMin: number;
}) {
  return [
    {
      '@type': 'LocationFeatureSpecification' as const,
      name: `גיל מטיס מינימלי ${params.minAge}+ (גילאי ${params.adultRange} בליווי מבוגר)`,
      value: true,
    },
    {
      '@type': 'LocationFeatureSpecification' as const,
      name: `מושבי משקיף חינם בתא הטייס (עד ${params.maxGuests} אורחים)`,
      value: true,
    },
    {
      '@type': 'LocationFeatureSpecification' as const,
      name: `${params.yehuditMin} דקות הליכה מתחנת הרכבת הקלה יהודית (הקו האדום)`,
      value: true,
    },
    {
      '@type': 'LocationFeatureSpecification' as const,
      name: `${params.hashalomMin} דקות הליכה מתחנת רכבת תל אביב השלום`,
      value: true,
    },
  ];
}

const HE_PACKAGE_OFFERS: Readonly<Record<string, { name: string; description: string }>> = {
  'pkg-discovery-30': {
    name: 'טיסת היכרות (30 דקות)',
    description:
      'חוויית טיסה בת 30 דקות בקוקפיט בואינג 737 MAX 1:1 עם טייס ומדריך מנוסה: המראה, הטסה ונחיתה, ועד 2 אורחים חינם.',
  },
  'pkg-promo-45': {
    name: 'טיסת יום מיוחדת (45 דקות)',
    description:
      'תעריף יום (א׳–ג׳, 10:00–18:00): 45 דקות בקוקפיט בואינג 737 MAX, שתי נחיתות ובחירת מזג אוויר.',
  },
  'pkg-captain-60': {
    name: 'פיקוד קברניט (60 דקות)',
    description:
      'טיסה בת 60 דקות בבואינג 737 MAX: המראה ונחיתה, מסלול שלישיית שדות בעולם, בחירת מזג אוויר ועד 2 אורחים חינם.',
  },
  'pkg-ultimate-90': {
    name: 'אתגר הקברניטים (90 דקות)',
    description:
      'טיסה בת 90 דקות לטייס אחד או שניים: עד 2 שלישיות שדות בעולם, התנעה קרה (Cold & Dark) או תרחישי תקלה עם טייס מדריך.',
  },
  'pkg-grand-120': {
    name: 'אודיסיאת הקברניט הגדולה (120 דקות)',
    description:
      'טיסה בת שעתיים בבואינג 737 MAX לטייס אחד או שניים: מסלולים בעולם, התנעה קרה, גישות מכשירים ועד 2 אורחים חינם.',
  },
  'pkg-pro-60': {
    name: 'הכנה למיוני טייסים 60 PRO',
    description:
      'אימון PRO בן 60 דקות: טיסה ידנית (Raw Data), גישות ILS/RNAV ותרגול נהלי מבדקי סימולטור לחברות תעופה.',
  },
  'pkg-pro-90': {
    name: 'הכנה למיוני טייסים 90 PRO',
    description:
      'סימולציית מבדק 90 PRO: עבודה עם FMS/CDU, תהליכי SID/STAR, טיסה ידנית, תקלת מנוע ב-V1 וטיפול לפי QRH.',
  },
  'pkg-assessment-prep-120': {
    name: 'הכנה למיוני טייסים 120 PRO',
    description:
      'אימון PRO מעמיק בן שעתיים לטייסים ולצוותים (MCC): פרופילים מרובים למיונים ותחקיר מפורט עם טייס מדריך.',
  },
  'pkg-fear-of-flying-90': {
    name: 'מפגש התמודדות עם חרדת טיסה (60 דקות)',
    description:
      'מפגש אישי ורגוע בן 60 דקות עם טייס ומדריך מנוסה בקוקפיט בואינג 737 MAX: הסבר תעופתי על צלילים ומערכות וחשיפה הדרגתית (אינו טיפול רפואי).',
  },
  'pkg-corporate-crm': {
    name: 'סדנת CRM ומנהיגות לארגונים בקוקפיט',
    description:
      'סדנת ניהול משאבי צוות (CRM), תקשורת בתנאי לחץ וקבלת החלטות למנהלים ולצוותים בקוקפיט בואינג 737 MAX.',
  },
};

export function localizePackageOfferHe(pkg: SimulatorPackage): { name: string; description: string } {
  return HE_PACKAGE_OFFERS[pkg.id] ?? { name: pkg.title, description: pkg.shortDesc };
}

export const HE_GROUND_SCHOOL_META: Record<
  GroundSchoolCourseId,
  { name: string; educationalLevel: string; describe: (weeks: number, hours: number) => string }
> = {
  ppl: {
    name: 'לימודי קרקע FAA לטיס פרטי (PPL)',
    educationalLevel: 'טיס פרטי (PPL)',
    describe: (weeks, hours) =>
      `תוכנית תיאוריה לטיס פרטי FAA (14 CFR Part 61): ${weeks} שבועות, ${hours} שעות לימוד בתל אביב, אונליין או משולב.`,
  },
  ifr: {
    name: 'לימודי קרקע FAA להגדר מכשירים (IFR)',
    educationalLevel: 'הגדר מכשירים (IFR)',
    describe: (weeks, hours) =>
      `תוכנית תיאוריה להגדר מכשירים FAA: ${weeks} שבועות, ${hours} שעות — דפיות מכשירים, המתנות, גישות ILS/RNAV ומטאורולוגיה.`,
  },
  cpl: {
    name: 'לימודי קרקע FAA לטיס מסחרי (CPL)',
    educationalLevel: 'טיס מסחרי (CPL)',
    describe: (weeks, hours) =>
      `תוכנית תיאוריה לטיס מסחרי FAA: ${weeks} שבועות, ${hours} שעות — מערכות מורכבות, תקנות מסחריות וחישובי ביצועים.`,
  },
};

export const HE_PAGE_NODES_COPY = {
  groundSchoolListName: 'קורסי לימודי קרקע FAA בסימדרים (PPL, IFR, CPL והכנה לבחינה בעל-פה)',
  oralPrepName: 'הכנה לבחינה בעל-פה FAA לטיס פרטי (1-על-1)',
  oralPrepLevel: 'טיס פרטי (PPL)',
  oralPrepDesc: (totalHours: number, sessions: number, sessionHours: number, acsCode: string) =>
    `הכנה אישית 1-על-1 לבחינה בעל-פה FAA לטיס פרטי לפי תקן ${acsCode}: ${totalHours} שעות (${sessions} × ${sessionHours} שעות), אונליין או בתל אביב.`,
  experiencesServiceName: 'טיסות חוויה בבואינג 737 MAX — סימדרים תל אביב',
  experiencesServiceDesc: (maxGuests: number, trios: number, airports: number, adventures: number) =>
    `חוויית סימולטור בואינג 737 MAX 1:1 עם טייס ומדריך מנוסה: עד ${maxGuests} אורחים חינם בקוקפיט, ${trios} מסלולי שלישיות שדות (${airports} שדות) ו-${adventures} הרפתקאות טיסה.`,
  experiencesCatalogName: 'חבילות טיסה בבואינג 737 MAX',
  proServiceName: 'הכנה למיוני חברות תעופה ומבדקי סימולטור (PRO)',
  proServiceType: 'אימון מקצועי בבואינג 737 MAX והכנה למבדקי סימולטור בחברות תעופה',
  proCatalogName: 'אימוני PRO בודדים ומסלולי הכנה למיונים',
  proTrackOfferName: (sessions: number, minutes: number, id: string) =>
    `מסלול הכנה למיוני טייסים PRO ${sessions} × ${minutes} דקות (${id})`,
  offersCatalogName: 'הטבות, מסלולי טיסה ושוברי מתנה בסימדרים',
  birthdayOfferName: 'הנחת יום הולדת לטיסה בסימולטור',
  birthdayOfferDesc: (pct60: number, minDur: number, pctLong: number) =>
    `${pct60}% הנחה על טיסת ${minDur} דקות ו-${pctLong}% הנחה על טיסות 90 ו-120 דקות (הטבה אחת להזמנה, ללא כפל הנחות).`,
  consumerTracksAggregateName: 'מסלולי טיסה מרובי מפגשים (5 ו-10 טיסות)',
  giftCertsAggregateName: 'שוברי מתנה לטיסה בסימולטור (תוקף שנתיים)',
  giftCardsAggregateName: 'גיפט קארד דיגיטלי גמיש (תוקף 5 שנים)',
  giftCertOfferName: (title: string, minutes: number) => `שובר מתנה לטיסה — ${title} (${minutes} דקות)`,
  giftCertOfferDesc: (minutes: number, maxGuests: number) =>
    `שובר מתנה לטיסת ${minutes} דקות בבואינג 737 MAX במחיר קבוע לשנתיים ועד ${maxGuests} אורחים חינם בקוקפיט.`,
  blogCollectionName: 'יומן הטיסה — סימדרים ישראל',
  blogRssName: 'עדכוני RSS של יומן הטיסה סימדרים',
  giftsServiceName: 'שוברי מתנה וגיפט קארד לסימולטור בואינג 737 MAX — סימדרים',
  giftsCatalogName: 'שוברי מתנה לטיסה וגיפט קארד דיגיטלי',
  subsServiceName: 'מסלולי טיסה בבואינג 737 MAX — סימדרים',
  subsCatalogName: 'מסלולי טיסה בבואינג 737 MAX (5 ו-10 מפגשים)',
  subsOfferName: (sessions: number, minutes: number, id: string) =>
    `מסלול טיסה ${sessions} × ${minutes} דקות (${id})`,
  fofServiceName: 'אימון תעופתי להתמודדות עם חרדת טיסה וחשיפה הדרגתית בקוקפיט',
  fofServiceType: 'אימון תעופתי לא-קליני וחשיפה הדרגתית בסימולטור בואינג 737 MAX',
  cbtAddonName: 'ליווי משותף של מטפל CBT מוסמך (אופציונלי)',
  cbtAddonDesc: 'שילוב אופציונלי של מטפל קוגניטיבי-התנהגותי (CBT) מוסמך במפגש הקוקפיט בבואינג 737 MAX.',
  workshopsServiceName: 'סדנת CRM ומנהיגות לארגונים בקוקפיט בואינג 737 MAX',
  workshopsServiceType: 'סדנת ניהול משאבי צוות (CRM) וקבלת החלטות להנהלות ולצוותים',
} as const;
