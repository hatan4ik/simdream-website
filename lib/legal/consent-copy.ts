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
import type { LegalLanguage } from './types';

/**
 * Checkout consent copy: the single mandatory confirmation the checkout step renders before
 * payment, in all seven languages.
 *
 * Covers acceptance of the Terms (`/rules`), the Cancellation & Refund Policy (`/rules#changes`),
 * and the Privacy Policy (`/privacy-policy`). Per Clauses 15.3–15.6, promotional photography
 * consent is strictly separate and optional and is never bundled into checkout acceptance.
 *
 * Bump `CONSENT_VERSION` (./versions) whenever any string here changes.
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

export const CONSENT_COPY: Record<LegalLanguage, ConsentCopy> = {
  en: {
    heading: 'Before you pay',
    intro: 'One short confirmation is needed to complete your booking.',
    rules: {
      label: 'I accept the {rules}, the {refunds} and the {privacy}.',
      linkRules: 'terms and regulations',
      linkRefunds: 'cancellation and refund policy',
      linkPrivacy: 'privacy policy',
      summary: `Distance leisure bookings may be cancelled within ${WINDOW} days of purchase if notice is given more than ${LEISURE_DAYS} non-rest days before the session (non-leisure/PRO: at least ${PRO_DAYS} non-rest days; protected groups under §14C1: up to ${EXT_MONTHS} months), subject to the statutory ${FEE_PCT}% or ₪${FEE_CAP} cancellation fee (Chapter 4). Notice may be submitted via our online cancellation link, phone (${PHONE}), email, registered mail, or on premises (Clause 4.21). By ticking this box you confirm you are 18+ (or a parent/guardian consenting for a minor). Promotional photography requires separate, optional consent (Clause 15.4).`,
      ariaLabel: 'Accept the terms and regulations, the cancellation and refund policy and the privacy policy',
      error: 'Please accept the terms, the cancellation and refund policy and the privacy policy to continue.',
    },
    recordNote: 'We record the version and time of your confirmation with your order.',
  },
  he: {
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
  },
  ru: {
    heading: 'Перед оплатой',
    intro: 'Для завершения бронирования нужно одно короткое подтверждение.',
    rules: {
      label: 'Я принимаю {rules}, {refunds} и {privacy}.',
      linkRules: 'правила и условия использования',
      linkRefunds: 'политику отмены и возврата',
      linkPrivacy: 'политику конфиденциальности',
      summary: `Дистанционные развлекательные бронирования можно отменить в течение ${WINDOW} дней с покупки при уведомлении более чем за ${LEISURE_DAYS} невыходных дней до сеанса (профессиональные/неразвлекательные услуги: не менее чем за ${PRO_DAYS} невыходных дня; льготные категории по ст. 14C1: до ${EXT_MONTHS} месяцев) с удержанием установленного законом сбора ${FEE_PCT}% или ₪${FEE_CAP} (глава 4). Уведомление об отмене можно подать через специальную онлайн-ссылку, по телефону (${PHONE}), по электронной почте, заказным письмом или в центре (пункт 4.21). Отмечая флажок, вы подтверждаете, что вам исполнилось 18 лет (или даёте согласие за несовершеннолетнего как родитель/опекун). Рекламная съёмка требует отдельного добровольного согласия (пункт 15.4).`,
      ariaLabel: 'Принять правила и условия использования, политику отмены и возврата и политику конфиденциальности',
      error: 'Чтобы продолжить, примите правила, политику отмены и возврата и политику конфиденциальности.',
    },
    recordNote: 'Версия и время вашего подтверждения сохраняются вместе с заказом.',
  },
  fr: {
    heading: 'Avant de payer',
    intro: 'Une courte confirmation est nécessaire pour finaliser votre réservation.',
    rules: {
      label: 'J’accepte {rules}, {refunds} et {privacy}.',
      linkRules: 'le règlement et les conditions d’utilisation',
      linkRefunds: 'la politique d’annulation et de remboursement',
      linkPrivacy: 'la politique de confidentialité',
      summary: `Les réservations de loisirs à distance peuvent être annulées dans les ${WINDOW} jours suivant l’achat si l’avis est transmis plus de ${LEISURE_DAYS} jours non chômés avant la séance (prestations PRO/hors loisirs : au moins ${PRO_DAYS} jours non chômés ; groupes protégés art. 14C1 : jusqu’à ${EXT_MONTHS} mois), sous réserve des frais légaux de ${FEE_PCT} % ou ₪${FEE_CAP} (chapitre 4). L’annulation peut être notifiée via notre lien en ligne dédié, par téléphone (${PHONE}), e-mail, courrier recommandé ou sur place (article 4.21). En cochant cette case, vous confirmez avoir 18 ans ou plus (ou agir en tant que parent/tuteur d’un mineur). Toute captation à fin promotionnelle requiert un consentement distinct et facultatif (article 15.4).`,
      ariaLabel: 'Accepter le règlement, la politique d’annulation et de remboursement et la politique de confidentialité',
      error: 'Veuillez accepter le règlement, la politique d’annulation et de remboursement et la politique de confidentialité pour continuer.',
    },
    recordNote: 'La version et l’heure de votre confirmation sont enregistrées avec votre commande.',
  },
  ar: {
    heading: 'قبل الدفع',
    intro: 'نحتاج إلى تأكيد قصير واحد لإتمام حجزك.',
    rules: {
      label: 'أوافق على {rules} و{refunds} و{privacy}.',
      linkRules: 'اللائحة وشروط الاستخدام',
      linkRefunds: 'سياسة الإلغاء والاسترداد',
      linkPrivacy: 'سياسة الخصوصية',
      summary: `يمكن إلغاء حجوزات الترفيه عن بُعد خلال ${WINDOW} يوماً من الشراء إذا قُدِّم إشعار الإلغاء قبل أكثر من ${LEISURE_DAYS} أيام ليست أيام راحة من موعد الجلسة (للخدمات المهنية/غير الترفيهية: قبل ${PRO_DAYS} أيام ليست أيام راحة على الأقل؛ للفئات المحمية وفق المادة 14C1: حتى ${EXT_MONTHS} أشهر)، مع رسوم الإلغاء القانونية بواقع ${FEE_PCT}% أو ₪${FEE_CAP} أيهما أقل (الفصل 4). يمكن تقديم إشعار الإلغاء عبر رابط الإلغاء المخصص على الموقع أو عبر الهاتف (${PHONE}) أو البريد الإلكتروني أو البريد المسجل أو في مقر المركز (البند 4.21). بتحديد هذه الخانة تؤكد أنك بلغت 18 عاماً أو أكثر (أو توافق نيابةً عن قاصر بصفتك أحد الوالدين أو الوصي). التصوير لأغراض تسويقية يتطلب موافقة منفصلة واختيارية (البند 15.4).`,
      ariaLabel: 'الموافقة على اللائحة وشروط الاستخدام وسياسة الإلغاء والاسترداد وسياسة الخصوصية',
      error: 'يرجى الموافقة على اللائحة وسياسة الإلغاء والاسترداد وسياسة الخصوصية للمتابعة.',
    },
    recordNote: 'يُحفظ إصدار تأكيدك ووقته مع طلبك.',
  },
  es: {
    heading: 'Antes de pagar',
    intro: 'Necesitamos una breve confirmación para completar tu reserva.',
    rules: {
      label: 'Acepto {rules}, {refunds} y {privacy}.',
      linkRules: 'las normas y condiciones de uso',
      linkRefunds: 'la política de cancelación y reembolso',
      linkPrivacy: 'la política de privacidad',
      summary: `Las reservas de ocio a distancia pueden cancelarse dentro de los ${WINDOW} días desde la compra si el aviso se envía con más de ${LEISURE_DAYS} días no festivos de antelación antes de la sesión (servicios PRO/no recreativos: al menos ${PRO_DAYS} días no festivos; grupos protegidos art. 14C1: hasta ${EXT_MONTHS} meses), con sujeción a la tarifa legal del ${FEE_PCT} % o ₪${FEE_CAP} (capítulo 4). La cancelación puede comunicarse mediante nuestro enlace dedicado en línea, por teléfono (${PHONE}), correo electrónico, correo certificado o en el centro (cláusula 4.21). Al marcar esta casilla confirmas que tienes 18 años o más (o actúas como madre, padre o tutor de un menor). La grabación con fines promocionales requiere un consentimiento separado y opcional (cláusula 15.4).`,
      ariaLabel: 'Aceptar las normas y condiciones de uso, la política de cancelación y reembolso y la política de privacidad',
      error: 'Acepta las normas, la política de cancelación y reembolso y la política de privacidad para continuar.',
    },
    recordNote: 'La versión y la hora de tu confirmación se guardan con tu reserva.',
  },
  de: {
    heading: 'Vor der Zahlung',
    intro: 'Für den Abschluss Ihrer Buchung ist eine kurze Bestätigung erforderlich.',
    rules: {
      label: 'Ich akzeptiere {rules}, {refunds} und {privacy}.',
      linkRules: 'die Nutzungsbedingungen und Regeln',
      linkRefunds: 'die Stornierungs- und Erstattungsrichtlinie',
      linkPrivacy: 'die Datenschutzerklärung',
      summary: `Fernabsatz-Freizeitbuchungen können innerhalb von ${WINDOW} Tagen nach Kauf storniert werden, sofern die Mitteilung mehr als ${LEISURE_DAYS} Nicht-Ruhetage vor dem Termin eingeht (PRO/Nicht-Freizeitleistungen: mindestens ${PRO_DAYS} Nicht-Ruhetage; geschützte Gruppen nach §14C1: bis zu ${EXT_MONTHS} Monate), vorbehaltlich der gesetzlichen Stornogebühr von ${FEE_PCT} % oder ₪${FEE_CAP} (Kapitel 4). Die Stornierung kann über unseren Online-Stornierungslink, telefonisch (${PHONE}), per E-Mail, per Einschreiben oder vor Ort erfolgen (Ziffer 4.21). Mit dem Ankreuzen bestätigen Sie, mindestens 18 Jahre alt zu sein (bzw. als Elternteil/Erziehungsberechtigter für einen Minderjährigen einzuwilligen). Werbeaufnahmen erfordern eine gesonderte, freiwillige Einwilligung (Ziffer 15.4).`,
      ariaLabel: 'Nutzungsbedingungen, Stornierungs- und Erstattungsrichtlinie sowie Datenschutzerklärung akzeptieren',
      error: 'Bitte akzeptieren Sie die Regeln, die Stornierungs- und Erstattungsrichtlinie und die Datenschutzerklärung, um fortzufahren.',
    },
    recordNote: 'Wir speichern die Version und den Zeitpunkt Ihrer Bestätigung zusammen mit Ihrer Bestellung.',
  },
};

export function getConsentCopy(language: string): ConsentCopy {
  return CONSENT_COPY[language as LegalLanguage] ?? CONSENT_COPY.en;
}
