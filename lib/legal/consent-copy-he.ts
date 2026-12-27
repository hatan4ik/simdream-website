import { FACILITY_INFO } from '@/lib/config/facility-info';
import { LEGAL_PATHS } from './anchors';
import {
  CANCELLATION_FEE_CAP_ILS as FEE_CAP,
  CANCELLATION_FEE_PERCENT as FEE_PCT,
  EXTENDED_REFUND_WINDOW_MONTHS as EXT_MONTHS,
  MONETARY_GIFT_CARD_MIN_VALIDITY_YEARS as CARD_YEARS,
  REFUND_LEISURE_MIN_NON_REST_DAYS as LEISURE_DAYS,
  REFUND_MIN_BUSINESS_DAYS_BEFORE_SESSION as PRO_DAYS,
  REFUND_WINDOW_DAYS as WINDOW,
  SPECIFIC_VOUCHER_MIN_VALIDITY_YEARS as CERT_YEARS,
} from './policy-constants';

/**
 * Checkout consent copy types, link helpers, and Hebrew-only inline default.
 * Non-Hebrew locales load on demand from `/data/i18n/ns/legal-consent/<lang>.json`
 * so the 7-locale table in `lib/legal/consent-copy.ts` stays out of client bundles
 * and `.wix-worker/worker.js`.
 */
export interface ConsentRulesBlock {
  /** Checkbox label containing the `{rules}`, `{refunds}` and `{privacy}` tokens. */
  label: string;
  linkRules: string;
  linkRefunds: string;
  linkPrivacy: string;
  /** Plain summary under the checkbox (statutory cancellation windows, channels, 18+ confirmation, optional filming notice). */
  summary: string;
  /** Accessible name of the checkbox (read by screen readers instead of the visual label). */
  ariaLabel: string;
  error: string;
}

export interface ConsentMediaReleaseBlock {
  /** Short badge marking this choice as strictly optional (Clauses 15.3–15.6). */
  optionalBadge: string;
  /** Checkbox label (unchecked by default; never blocks checkout). */
  label: string;
  /** Accessible name of the optional media release checkbox. */
  ariaLabel: string;
  /** Plain-language summary explaining voluntariness and right to refuse/withdraw. */
  summary: string;
  /** Expandable toggle labels for the full release & waiver text. */
  expand: string;
  collapse: string;
  /** Heading inside the expandable full release & waiver panel. */
  fullTextTitle: string;
  /** Compact legal clauses for optional promotional filming, IP ownership, waiver & withdrawal. */
  clauses: readonly string[];
  /** Link label pointing to `/rules#media-release`. */
  linkChapter15: string;
}

export interface ConsentCopy {
  heading: string;
  intro: string;
  rules: ConsentRulesBlock;
  /** Dedicated consent block for undated Gift Certificates & Digital Gift Cards (`/gifts`). */
  gift: ConsentRulesBlock & { intro: string };
  /** Separate, strictly optional promotional filming & media release (Chapter 15, Clauses 15.2–15.7). */
  mediaRelease: ConsentMediaReleaseBlock;
  /** One line explaining that the version and time of the confirmation are stored with the order. */
  recordNote: string;
}

type ConsentLinkKey = 'rules' | 'refunds' | 'privacy';

/** Where each token of the booking checkout consent checkbox label points. */
export const CONSENT_LINKS: Record<ConsentLinkKey, string> = {
  rules: LEGAL_PATHS.rules,
  refunds: LEGAL_PATHS.refunds,
  privacy: LEGAL_PATHS.privacyPolicy,
};

/** Where each token of the undated gift checkout consent checkbox label points (`/rules#vouchers`). */
export const GIFT_CONSENT_LINKS: Record<ConsentLinkKey, string> = {
  rules: LEGAL_PATHS.rules,
  refunds: LEGAL_PATHS.vouchers,
  privacy: LEGAL_PATHS.privacyPolicy,
};

type ConsentLabelPart = { type: 'text'; text: string } | { type: 'link'; key: ConsentLinkKey; text: string };

/**
 * Splits a consent checkbox label into text and link parts, so the checkout can render real links
 * inside the label. Unknown tokens stay as plain text.
 */
export function splitConsentLabel(copy: ConsentRulesBlock): ConsentLabelPart[] {
  const linkText: Record<ConsentLinkKey, string> = {
    rules: copy.linkRules,
    refunds: copy.linkRefunds,
    privacy: copy.linkPrivacy,
  };
  return copy.label
    .split(/(\{(?:rules|refunds|privacy)\})/)
    .filter((part) => part !== '')
    .map((part): ConsentLabelPart => {
      const token = /^\{(rules|refunds|privacy)\}$/.exec(part);
      if (!token) return { type: 'text', text: part };
      const key = token[1] as ConsentLinkKey;
      return { type: 'link', key, text: linkText[key] };
    });
}

const PHONE = FACILITY_INFO.contact.phoneDisplay;

/** Hebrew-only inline default for checkout consent (`legal-consent` namespace). */
export const CONSENT_COPY_HE: ConsentCopy = {
  heading: 'לפני התשלום',
  intro: 'נדרש אישור קצר אחד להשלמת ההזמנה.',
  rules: {
    label: 'אני מאשר/ת את {rules}, את {refunds} ואת {privacy}.',
    linkRules: 'התקנון ותנאי השימוש',
    linkRefunds: 'מדיניות הביטולים וההחזרים',
    linkPrivacy: 'מדיניות הפרטיות',
    summary: `בעסקת מכר מרחוק לשירותי בילוי ופנאי ניתן לבטל תוך ${WINDOW} ימים ממועד העסקה אם הודעת הביטול נמסרה מעל ${LEISURE_DAYS} ימים שאינם ימי מנוחה לפני מועד השירות (בשירות שאינו פנאי/מקצועי: לפחות ${PRO_DAYS} ימים שאינם ימי מנוחה; לאוכלוסיות מוגנות לפי סעיף 14ג1: עד ${EXT_MONTHS} חודשים), בכפוף לדמי ביטול סטטוטוריים של ${FEE_PCT}% או ₪${FEE_CAP} לפי הנמוך (פרק 4). הודעת ביטול ניתן למסור בקישור הייעודי באתר, בטלפון (${PHONE}), בדוא״ל, בדואר רשום או במקום העסק (סעיף 4.21). בסימון התיבה אני מאשר/ת שאני מעל גיל 18 (או הורה/אפוטרופוס בשם קטין). לתשומת ליבך: הסימולטור מופעל על במת תנועה 3DoF; בעלי מגבלות שיווי משקל, רגישות לתנועה, מחלות לב, יתר לחץ דם חמור, רגישות חזותית או היריון מתקדם מתבקשים להיוועץ ברופא ולעדכן את הצוות מראש (ניתן להשהות את תנועת הבמה; פרק 12 בתקנון). צילום למטרות שיווקיות טעון הסכמה נפרדת ואינו חובה (סעיף 15.4).`,
    ariaLabel: 'אישור התקנון ותנאי השימוש, מדיניות הביטולים וההחזרים ומדיניות הפרטיות',
    error: 'יש לאשר את התקנון, מדיניות הביטולים וההחזרים ומדיניות הפרטיות כדי להמשיך.',
  },
  gift: {
    intro: 'נדרש אישור קצר אחד להשלמת רכישת המתנה.',
    label: 'אני מאשר/ת את {rules}, את {refunds} ואת {privacy}.',
    linkRules: 'התקנון ותנאי השימוש',
    linkRefunds: 'תנאי השוברים וכרטיסי המתנה (פרק 6)',
    linkPrivacy: 'מדיניות הפרטיות',
    summary: `רכישה זו היא של שובר טיסה או כרטיס מתנה דיגיטלי ללא תאריך משוריין (אינה הזמנת טיסה מתוארכת). שובר טיסה מקנה זכאות לשירות מוגדר בתוקף של לפחות ${CERT_YEARS} שנים, וכרטיס מתנה דיגיטלי מקנה יתרה כספית פתוחה בתוקף של לפחות ${CARD_YEARS} שנים (פרק 6). כל עוד לא נקבע מועד טיסה, סייג שבעת הימים לשירותי בילוי אינו חל; ניתן לבטל עסקת מכר מרחוק תוך ${WINDOW} ימים מהרכישה או מקבלת מסמך פרטי העסקה לפי המאוחר, בכפוף לדמי ביטול של ${FEE_PCT}% או ₪${FEE_CAP} לפי הנמוך ולסעיפי החוק (פרק 4, סעיף 4.2). לאחר קביעת מועד טיסה יחול סעיף 4.4. הודעת ביטול ניתן למסור בקישור הייעודי באתר, בטלפון (${PHONE}), בדוא״ל, בדואר רשום או במקום העסק (סעיף 4.21). בסימון התיבה אני מאשר/ת שאני מעל גיל 18 (או הורה/אפוטרופוס בשם קטין). צילום למטרות שיווקיות טעון הסכמה נפרדת ואינו חובה (סעיף 15.4).`,
    ariaLabel: 'אישור התקנון ותנאי השימוש, תנאי השוברים וכרטיסי המתנה ומדיניות הפרטיות',
    error: 'יש לאשר את התקנון, תנאי השוברים וכרטיסי המתנה ומדיניות הפרטיות כדי להמשיך.',
  },
  mediaRelease: {
    optionalBadge: 'אופציונלי',
    label: 'אני מאשר/ת צילום שיווקי ושימוש בתוצרים (כתב הסכמה, שחרור מאחריות וויתור על זכויות).',
    ariaLabel: 'הסכמה אופציונלית לצילום שיווקי ושימוש בתוצרים (פרק 15)',
    summary:
      'בחירה זו היא רשות בלבד ואינה חובה להשלמת ההזמנה; סירוב אינו פוגע בקבלת השירות (פרק 15, סעיפים 15.3–15.6). בסימון התיבה ניתן אישור לשימוש שיווקי בתצלומים ובסרטונים מהפעילות, בבעלות מלאה של Sim Dream LTD ובוויתור על תביעות או תמורה בגין השימוש המאושר.',
    expand: 'קריאת הנוסח המלא של כתב ההסכמה והוויתור',
    collapse: 'הסתרת הנוסח המלא',
    fullTextTitle: 'כתב הסכמה, שחרור מאחריות וויתור על זכויות (אופציונלי · פרק 15)',
    clauses: [
      'הענקת זכויות: אני מעניק/ה ל-Sim Dream LTD, לרבות נציגיה, מנהליה, עובדיה וכל מי מטעמה, רשות מלאה מרצוני החופשי וללא הגבלת זמן או מקום להשתמש בצילומים, בתמונות סטילס, בחומרי וידאו ובהקלטות קול מהפעילות בהשתתפותי הישירה במתחם ("התוצרים").',
      'מטרות השימוש: פרסום ושיווק באתרי האינטרנט של החברה, שימוש בפרסומים מסחריים ופרסומיים (לרבות מודעות וקמפיינים ממומנים), ופרסום, קידום ושיתוף ברשתות החברתיות (לרבות Facebook, Instagram, TikTok ו-YouTube) ובכל פלטפורמה דיגיטלית או מודפסת אחרת.',
      'קניין רוחני ועריכה: כל זכויות היוצרים והקניין הרוחני בתוצרים, לרבות חומרי הגלם והתוצרים הערוכים, שייכות באופן בלעדי ומלא ל-Sim Dream LTD, לרבות הזכות לערוך, לחתוך, לשנות, לעבד ולשלבם, תוך ויתור מראש על כל זכות מוסרית וטענות בדבר אופן העריכה.',
      'היעדר תמורה וויתור על תביעות: למעט אם הוסכם אחרת במפורש ובכתב, אין זכאות לתמורה כספית או תמלוגים. במתן הסכמה זו אני מוותר/ת על כל טענה, דרישה או תביעה כנגד החברה בגין השימוש המאושר בתוצרים, לרבות מכוח חוק הגנת הפרטיות, התשמ״א-1981, או חוק איסור לשון הרע, התשכ״ה-1965, בכפוף לדין.',
      'כשירות, קטינים וביטול עתידי: ההסכמה ניתנת על ידי בגיר/ה מעל גיל 18 (או הורה/אפוטרופוס חוקי עבור קטין/ה); לימי צילום מתוכננים או קטינים ניתן להשלים גם טופס חתום במתחם. ניתן לפנות בכל עת אל desk@simdream.co.il לבקשת ביטול הסכמה לשימוש עתידי לפי סעיף 15.7.',
    ],
    linkChapter15: 'לפרק 15 המלא בתקנון',
  },
  recordNote: 'גרסת ההסכמה ומועדה נשמרים עם ההזמנה.',
};
