import type { CrewRankId } from './loyalty-rules';

export type PointsGuideTriggerId =
  | 'signup'
  | 'socials'
  | 'single_flight'
  | 'return_90d'
  | 'flight_track'
  | 'birthday_wingman';

type PointsGuideHighlightId = 'checkout' | 'perks' | 'giftcard';

interface PointsGuideTriggerCopy {
  id: PointsGuideTriggerId;
  reward: string;
  title: string;
  detail: string;
}

interface PointsGuideHighlightCopy {
  id: PointsGuideHighlightId;
  badge: string;
  title: string;
  detail: string;
}

export interface PointsGuideCopy {
  ptsUnit: string;
  checkoutValueHint: string;
  flightVoucherCta: string;
  planVoucherCta: string;
  friendGiftCardCta: string;
  eyebrow: string;
  triggersTitle: string;
  triggersLead: string;
  socialLinksLabel: string;
  triggers: readonly PointsGuideTriggerCopy[];
  tableTitle: string;
  tableLead: string;
  tableAriaLabel: string;
  colRank: string;
  colQualifying: string;
  colFlightVoucher: string;
  colFlightVoucherSub: string;
  colPlanVoucher: string;
  bestValueBadge: string;
  colBirthday: string;
  rankNames: Record<CrewRankId, string>;
  highlightsTitle: string;
  highlights: readonly PointsGuideHighlightCopy[];
  ctaBook: string;
  ctaDashboard: string;
}

export const POINTS_GUIDE_COPY_HE: PointsGuideCopy = {
  ptsUnit: 'נק׳',
  checkoutValueHint: '≈ ₪{ils} בהזמנה ישירה',
  flightVoucherCta: 'שובר טיסה: {pts} → ₪{ils}',
  planVoucherCta: 'שובר מסלול טיסה: {pts} → ₪{ils}',
  friendGiftCardCta: 'כרטיס מתנה לחבר ב-₪200 ({pts})',
  eyebrow: 'מדריך הנקודות',
  triggersTitle: 'איך צוברים נקודות טיסה מהר',
  triggersLead: 'מתחילים עם 200 נק׳ בונוס עוד לפני ההמראה הראשונה, וממשיכים לצבור בכל טיסה בודדת, מסלול טיסה, יום הולדת והפניית Wingman.',
  socialLinksLabel: 'הרשתות הרשמיות של SimDream',
  triggers: [
    { id: 'signup', reward: '50 נק׳ + מושב משקיף', title: 'הרשמה בחינם', detail: '50 נק׳ מתנה מיידית ומושב משקיף נוסף חינם (שווי ₪90) בטיסה הראשונה בתשלום מ-₪690.' },
    { id: 'socials', reward: '50 נק׳ × 3 = 150 נק׳', title: 'מעקב ברשתות החברתיות', detail: 'עוקבים ב-Facebook, ב-Instagram וב-TikTok וצוברים 50 נק׳ בכל ערוץ.' },
    { id: 'single_flight', reward: '1 ₪ = 1 נק׳', title: 'כל טיסה בודדת', detail: '60 דק׳ (₪690) מעניקה 690 נק׳ · 90 דק׳ (₪850) מעניקה 850 נק׳. עולה ל-1.25× (קצין ראשון) ול-1.5× (קברניט ומעלה).' },
    { id: 'return_90d', reward: '2× נקודות', title: 'בונוס חזרה תוך 90 יום', detail: 'טסים שוב תוך 90 יום ומכפילים נקודות — טיסת 60 דק׳ מזנקת ל-1,380 נק׳.' },
    { id: 'flight_track', reward: '1 ₪ = 1 נק׳', title: 'מסלולי טיסה', detail: 'מסלול 5×60 (₪2,750) מעניק 2,750 נק׳ · מסלול 10×90 (₪5,950) מעניק 5,950 נק׳ ומקדם אתכם בדרגה מיד.' },
    { id: 'birthday_wingman', reward: '150–600 נק׳ וכרטיס ₪100', title: 'יום הולדת והפניית Wingman', detail: '150 עד 600 נק׳ ליום הולדת לפי דרגה, ועוד ₪50 הנחה לחבר וכרטיס מתנה של ₪100 לכם.' },
  ],
  tableTitle: 'מה הנקודות שלכם פותחות',
  tableLead: 'מדרגות השוברים נפתחות לפי נקודות מזכות ב-24 חודשים (0 / 1,500 / 3,500 / 6,000), בעוד הטבות הדרגה באתר נפתחות גם לפי מספר טיסות או מסלול 5 או 10 טיסות. שוברי מסלול טיסה מעניקים עד +54% יותר ערך לנקודה.',
  tableAriaLabel: 'טבלת השוואת נקודות ושוברים בין 4 דרגות מועדון הצוות',
  colRank: 'דרגת צוות', colQualifying: 'נקודות ב-24 חודשים',
  colFlightVoucher: 'שובר טיסה בודדת', colFlightVoucherSub: 'הזמנות טיסה',
  colPlanVoucher: 'שובר מסלול טיסה', bestValueBadge: 'עד +54% ערך לנקודה', colBirthday: 'בונוס יום הולדת',
  rankNames: { cadet: 'צוער (Cadet)', first_officer: 'קצין ראשון (First Officer)', captain: 'קברניט (Captain)', fleet_captain: 'קברניט צי (Fleet Captain)' },
  highlightsTitle: 'אפשרויות מימוש מהירות',
  highlights: [
    { id: 'checkout', badge: '10 נק׳ = ₪1', title: 'מימוש ישיר בהזמנה', detail: 'מינימום 250 נק׳ (₪25), עד ₪300 הנחה לטיסה בודדת (30% שיא / 50% שעות היום).' },
    { id: 'perks', badge: 'שווי מרבי', title: 'שדרוגי קוקפיט', detail: 'מושב משקיף נוסף 450 נק׳ (שווי ₪90) · 30 דק׳ נוספות בשעות היום 900 נק׳ (₪160) · Cold & Dark / IFR ב-1,100 נק׳ (₪200–₪250).' },
    { id: 'giftcard', badge: '2,200 נק׳ → ₪200', title: 'כרטיס מתנה לחבר לשיתוף', detail: 'כרטיס מתנה רשמי להזמנת טיסה בלבד — ניתן להעברה, ללא הגבלת כמות וללא תפוגה.' },
  ],
  ctaBook: 'הזמינו טיסה והתחילו לצבור', ctaDashboard: 'תא הטייס האישי',
};
