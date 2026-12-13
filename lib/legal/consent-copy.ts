import { LEGAL_PATHS } from './anchors';
import { REFUND_MIN_BUSINESS_DAYS_BEFORE_SESSION as MIN_DAYS, REFUND_WINDOW_DAYS as WINDOW } from './policy-constants';
import type { LegalLanguage } from './types';

/**
 * Checkout consent copy: the single mandatory confirmation the checkout step renders before
 * payment, in all seven languages.
 *
 * Covers acceptance of the rules, the refund-by-form rule (clause 13), the privacy policy,
 * and the media release and waiver of claims (clause 14).
 *
 * Wording rules: one plain sentence first, full legal text reachable via real links. The labels
 * name their links with `{rules}`, `{refunds}`, `{privacy}` and `{media}` tokens (see
 * `splitConsentLabel`) so every language can order the words naturally. NEEDS LEGAL REVIEW: the
 * translations have not been checked by counsel. Bump `CONSENT_VERSION` (./versions) whenever any
 * string here changes.
 */

export interface ConsentCopy {
  heading: string;
  intro: string;
  rules: {
    /** Checkbox label containing the `{rules}`, `{refunds}`, `{privacy}` and `{media}` tokens. */
    label: string;
    linkRules: string;
    linkRefunds: string;
    linkPrivacy: string;
    linkMedia: string;
    /** Plain summary under the checkbox (refund rule, 18+/guardian declaration, clause 6.4 opt-out). */
    summary: string;
    /** Accessible name of the checkbox (read by screen readers instead of the visual label). */
    ariaLabel: string;
    error: string;
  };
  /** One line explaining that the version and time of the confirmation are stored with the order. */
  recordNote: string;
}

type ConsentLinkKey = 'rules' | 'refunds' | 'privacy' | 'media';

/** Where each token of the checkout consent checkbox label points. */
export const CONSENT_LINKS: Record<ConsentLinkKey, string> = {
  rules: LEGAL_PATHS.rules,
  refunds: LEGAL_PATHS.refunds,
  privacy: LEGAL_PATHS.privacyPolicy,
  media: LEGAL_PATHS.mediaRelease,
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
    media: copy.linkMedia,
  };
  return copy.label
    .split(/(\{(?:rules|refunds|privacy|media)\})/)
    .filter((part) => part !== '')
    .map((part): ConsentLabelPart => {
      const token = /^\{(rules|refunds|privacy|media)\}$/.exec(part);
      if (!token) return { type: 'text', text: part };
      const key = token[1] as ConsentLinkKey;
      return { type: 'link', key, text: linkText[key] };
    });
}

export const CONSENT_COPY: Record<LegalLanguage, ConsentCopy> = {
  en: {
    heading: 'Before you pay',
    intro: 'One short confirmation is needed to complete your booking.',
    rules: {
      label: 'I accept the {rules}, the {refunds}, the {privacy} and the {media}.',
      linkRules: 'rules and regulations',
      linkRefunds: 'refund-by-form rule',
      linkPrivacy: 'privacy policy',
      linkMedia: 'media release and waiver of claims (clause 14)',
      summary: `A full refund requires a request within ${WINDOW} days of ordering and at least ${MIN_DAYS} business days before your session via our online form. By ticking this box you confirm you are 18+ (or a parent/guardian consenting for a minor); you can still ask in writing not to be filmed (clause 6.4).`,
      ariaLabel: 'Accept the rules and regulations, the refund-by-form rule, the privacy policy and the media release and waiver of claims',
      error: 'Please accept the rules, the refund rule, the privacy policy and the media release to continue.',
    },
    recordNote: 'We record the version and time of your confirmation with your order.',
  },
  he: {
    heading: 'לפני התשלום',
    intro: 'נדרש אישור קצר אחד להשלמת ההזמנה.',
    rules: {
      label: 'אני מאשר/ת את {rules}, את {refunds}, את {privacy} ואת {media}.',
      linkRules: 'התקנון ותנאי השימוש',
      linkRefunds: 'כלל בקשת ההחזר באמצעות הטופס',
      linkPrivacy: 'מדיניות הפרטיות',
      linkMedia: 'ההסכמה לצילום ולוויתור על תביעות (סעיף 14)',
      summary: `החזר כספי מלא מותנה בבקשה עד ${WINDOW} יום מההזמנה ולפחות ${MIN_DAYS} ימי עסקים לפני הסשן, אך ורק בטופס המקוון. בסימון התיבה אני מצהיר/ה שאני מעל גיל 18 (או הורה/אפוטרופוס בשם קטין); עדיין ניתן לבקש בכתב שלא לצלם (סעיף 6.4).`,
      ariaLabel: 'אישור התקנון, כלל בקשת ההחזר באמצעות הטופס, מדיניות הפרטיות וההסכמה לצילום ולוויתור על תביעות',
      error: 'יש לאשר את התקנון, כלל בקשת ההחזר, מדיניות הפרטיות וההסכמה לצילום כדי להמשיך.',
    },
    recordNote: 'גרסת ההסכמה ומועדה נשמרים עם ההזמנה.',
  },
  ru: {
    heading: 'Перед оплатой',
    intro: 'Для завершения бронирования нужно одно короткое подтверждение.',
    rules: {
      label: 'Я принимаю {rules}, {refunds}, {privacy} и {media}.',
      linkRules: 'правила и условия посещения',
      linkRefunds: 'правило о возврате через форму',
      linkPrivacy: 'политику конфиденциальности',
      linkMedia: 'согласие на съёмку и отказ от претензий (пункт 14)',
      summary: `Полный возврат возможен по запросу не позднее ${WINDOW} дней после заказа и не менее чем за ${MIN_DAYS} рабочих дня до сеанса только через онлайн-форму. Отмечая флажок, вы подтверждаете, что вам исполнилось 18 лет (или даёте согласие за несовершеннолетнего как родитель/опекун); вы по-прежнему можете письменно попросить не снимать вас (пункт 6.4).`,
      ariaLabel: 'Принять правила, правило о возврате через форму, политику конфиденциальности и согласие на съёмку и отказ от претензий',
      error: 'Чтобы продолжить, примите правила, правило о возврате, политику конфиденциальности и согласие на съёмку.',
    },
    recordNote: 'Версия и время вашего подтверждения сохраняются вместе с заказом.',
  },
  fr: {
    heading: 'Avant de payer',
    intro: 'Une courte confirmation est nécessaire pour finaliser votre réservation.',
    rules: {
      label: 'J’accepte {rules}, {refunds}, {privacy} et {media}.',
      linkRules: 'le règlement et les conditions d’utilisation',
      linkRefunds: 'la règle de remboursement par formulaire',
      linkPrivacy: 'la politique de confidentialité',
      linkMedia: 'l’autorisation de captation d’images et la renonciation à toute réclamation (article 14)',
      summary: `Un remboursement intégral se demande dans les ${WINDOW} jours suivant la commande et au moins ${MIN_DAYS} jours ouvrables avant votre session, uniquement via notre formulaire en ligne. En cochant cette case, vous confirmez avoir 18 ans ou plus (ou consentir au nom d’un mineur en tant que parent ou tuteur) ; vous pouvez toujours demander par écrit à ne pas être filmé (article 6.4).`,
      ariaLabel: 'Accepter le règlement, la règle de remboursement par formulaire, la politique de confidentialité ainsi que l’autorisation de captation d’images et la renonciation à toute réclamation',
      error: 'Veuillez accepter le règlement, la règle de remboursement, la politique de confidentialité et l’autorisation de captation d’images pour continuer.',
    },
    recordNote: 'La version et l’heure de votre confirmation sont enregistrées avec votre commande.',
  },
  ar: {
    heading: 'قبل الدفع',
    intro: 'نحتاج إلى تأكيد قصير واحد لإتمام حجزك.',
    rules: {
      label: 'أوافق على {rules} و{refunds} و{privacy} و{media}.',
      linkRules: 'اللائحة وشروط الاستخدام',
      linkRefunds: 'قاعدة طلب الاسترداد عبر النموذج',
      linkPrivacy: 'سياسة الخصوصية',
      linkMedia: 'الموافقة على التصوير والتنازل عن المطالبات (البند 14)',
      summary: `يتطلب الاسترداد الكامل تقديم الطلب خلال ${WINDOW} يوماً من تاريخ الطلب وقبل موعد الجلسة بما لا يقل عن ${MIN_DAYS} أيام عمل عبر نموذجنا الإلكتروني فقط. بتحديد هذه الخانة تؤكد أنك بلغت 18 عاماً أو أكثر (أو توافق نيابةً عن قاصر بصفتك أحد الوالدين أو الوصي)؛ ويمكنك دائماً أن تطلب كتابةً عدم تصويرك (البند 6.4).`,
      ariaLabel: 'الموافقة على اللائحة وقاعدة طلب الاسترداد عبر النموذج وسياسة الخصوصية والموافقة على التصوير والتنازل عن المطالبات',
      error: 'يرجى الموافقة على اللائحة وقاعدة الاسترداد وسياسة الخصوصية والموافقة على التصوير للمتابعة.',
    },
    recordNote: 'يُحفظ إصدار تأكيدك ووقته مع طلبك.',
  },
  es: {
    heading: 'Antes de pagar',
    intro: 'Necesitamos una breve confirmación para completar tu reserva.',
    rules: {
      label: 'Acepto {rules}, {refunds}, {privacy} y {media}.',
      linkRules: 'las normas y condiciones de uso',
      linkRefunds: 'la regla de reembolso mediante formulario',
      linkPrivacy: 'la política de privacidad',
      linkMedia: 'la autorización de imagen y la renuncia a reclamaciones (cláusula 14)',
      summary: `Para un reembolso total, la solicitud debe hacerse en los ${WINDOW} días siguientes a la reserva y al menos ${MIN_DAYS} días hábiles antes de tu sesión, solo mediante nuestro formulario en línea. Al marcar esta casilla confirmas que tienes 18 años o más (o que consientes en nombre de un menor como madre, padre o tutor); sigues pudiendo pedir por escrito que no se te grabe (cláusula 6.4).`,
      ariaLabel: 'Aceptar las normas, la regla de reembolso mediante formulario, la política de privacidad y la autorización de imagen y renuncia a reclamaciones',
      error: 'Acepta las normas, la regla de reembolso, la política de privacidad y la autorización de imagen para continuar.',
    },
    recordNote: 'La versión y la hora de tu confirmación se guardan con tu reserva.',
  },
  de: {
    heading: 'Vor der Zahlung',
    intro: 'Für den Abschluss Ihrer Buchung ist eine kurze Bestätigung erforderlich.',
    rules: {
      label: 'Ich akzeptiere {rules}, {refunds}, {privacy} und {media}.',
      linkRules: 'die Nutzungsbedingungen und Regeln',
      linkRefunds: 'die Erstattungsregel per Formular',
      linkPrivacy: 'die Datenschutzerklärung',
      linkMedia: 'die Medienfreigabe und den Anspruchsverzicht (Ziffer 14)',
      summary: `Eine vollständige Erstattung setzt einen Antrag innerhalb von ${WINDOW} Tagen nach Bestellung und mindestens ${MIN_DAYS} Werktage vor Ihrer Session voraus – ausschließlich über unser Online-Formular. Mit dem Ankreuzen bestätigen Sie, mindestens 18 Jahre alt zu sein (bzw. als Elternteil oder Erziehungsberechtigter für einen Minderjährigen einzuwilligen); Sie können weiterhin schriftlich bitten, nicht gefilmt zu werden (Ziffer 6.4).`,
      ariaLabel: 'Nutzungsbedingungen, Erstattungsregel per Formular, Datenschutzerklärung sowie Medienfreigabe und Anspruchsverzicht akzeptieren',
      error: 'Bitte akzeptieren Sie die Regeln, die Erstattungsregel, die Datenschutzerklärung und die Medienfreigabe, um fortzufahren.',
    },
    recordNote: 'Wir speichern die Version und den Zeitpunkt Ihrer Bestätigung zusammen mit Ihrer Bestellung.',
  },
};

export function getConsentCopy(language: string): ConsentCopy {
  return CONSENT_COPY[language as LegalLanguage] ?? CONSENT_COPY.en;
}
