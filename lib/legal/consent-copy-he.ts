import { FACILITY_INFO } from '@/lib/config/facility-info';
import { LEGAL_PATHS } from './anchors';
import {
  CANCELLATION_FEE_CAP_ILS as FEE_CAP,
  CANCELLATION_FEE_PERCENT as FEE_PCT,
  EXTENDED_REFUND_WINDOW_MONTHS as EXT_MONTHS,
  REFUND_LEISURE_MIN_NON_REST_DAYS as LEISURE_DAYS,
  REFUND_MIN_BUSINESS_DAYS_BEFORE_SESSION as PRO_DAYS,
  REFUND_WINDOW_DAYS as WINDOW,
} from './policy-constants';

/**
 * Checkout consent copy types, link helpers, and Hebrew-only inline default.
 * Non-Hebrew locales load on demand from `/data/i18n/ns/legal-consent/<lang>.json`
 * so the 7-locale table in `lib/legal/consent-copy.ts` stays out of client bundles
 * and `.wix-worker/worker.js`.
 */
export interface ConsentCopy {
  heading: string;
  intro: string;
  rules: {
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
  };
  /** One line explaining that the version and time of the confirmation are stored with the order. */
  recordNote: string;
}

type ConsentLinkKey = 'rules' | 'refunds' | 'privacy';

/** Where each token of the checkout consent checkbox label points. */
export const CONSENT_LINKS: Record<ConsentLinkKey, string> = {
  rules: LEGAL_PATHS.rules,
  refunds: LEGAL_PATHS.refunds,
  privacy: LEGAL_PATHS.privacyPolicy,
};

type ConsentLabelPart = { type: 'text'; text: string } | { type: 'link'; key: ConsentLinkKey; text: string };

/**
 * Splits a consent checkbox label into text and link parts, so the checkout can render real links
 * inside the label. Unknown tokens stay as plain text.
 */
export function splitConsentLabel(copy: ConsentCopy['rules']): ConsentLabelPart[] {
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
  recordNote: 'גרסת ההסכמה ומועדה נשמרים עם ההזמנה.',
};
