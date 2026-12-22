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

export interface ConsentCopy {
  heading: string;
  intro: string;
  rules: ConsentRulesBlock;
  /** Dedicated consent block for undated Gift Certificates & Digital Gift Cards (`/gifts`). */
  gift: ConsentRulesBlock & { intro: string };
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
    summary: `בעסקת מכר מרחוק לשירותי בילוי ופנאי ניתן לבטל תוך ${WINDOW} ימים ממועד העסקה אם הודעת הביטול נמסרה מעל ${LEISURE_DAYS} ימים שאינם ימי מנוחה לפני מועד השירות (בשירות שאינו פנאי/מקצועי: לפחות ${PRO_DAYS} ימים שאינם ימי מנוחה; לאוכלוסיות מוגנות לפי סעיף 14ג1: עד ${EXT_MONTHS} חודשים), בכפוף לדמי ביטול סטטוטוריים של ${FEE_PCT}% או ₪${FEE_CAP} לפי הנמוך (פרק 4). הודעת ביטול ניתן למסור בקישור הייעודי באתר, בטלפון (${PHONE}), בדוא״ל, בדואר רשום או במקום העסק (סעיף 4.21). בסימון התיבה אני מאשר/ת שאני מעל גיל 18 (או הורה/אפוטרופוס בשם קטין). צילום למטרות שיווקיות טעון הסכמה נפרדת ואינו חובה (סעיף 15.4).`,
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
  recordNote: 'גרסת ההסכמה ומועדה נשמרים עם ההזמנה.',
};
