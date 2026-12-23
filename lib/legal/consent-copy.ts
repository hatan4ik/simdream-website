import { FACILITY_INFO } from '@/lib/config/facility-info';
import {
  CONSENT_COPY_HE,
  CONSENT_LINKS,
  GIFT_CONSENT_LINKS,
  splitConsentLabel,
  type ConsentCopy,
} from './consent-copy-he';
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
import type { LegalLanguage } from './types';

export { CONSENT_LINKS, GIFT_CONSENT_LINKS, splitConsentLabel, type ConsentCopy };

/**
 * Checkout consent copy: the single mandatory confirmation the checkout step renders before
 * payment, in all seven languages.
 *
 * Covers acceptance of the Terms (`/rules`), the Cancellation & Refund Policy (`/rules#changes`),
 * and the Privacy Policy (`/privacy-policy`). Per Clauses 15.3–15.6, promotional photography
 * consent is strictly separate and optional and is never bundled into checkout acceptance.
 *
 * Bump `CONSENT_VERSION` (./versions) whenever any string here changes.
 *
 * Client components must NEVER import this 7-locale table directly; use
 * `useNamespaceCopy('legal-consent', 'he', CONSENT_COPY_HE)` from `./consent-copy-he`.
 */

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
    gift: {
      intro: 'One short confirmation is needed to complete your gift purchase.',
      label: 'I accept the {rules}, the {refunds} and the {privacy}.',
      linkRules: 'terms and regulations',
      linkRefunds: 'voucher and gift card terms (Chapter 6)',
      linkPrivacy: 'privacy policy',
      summary: `This purchase is an undated Flight Gift Certificate or Digital Gift Card — not a dated flight booking. Flight Gift Certificates cover a specific package (valid at least ${CERT_YEARS} years); Digital Gift Cards carry an open monetary balance (valid at least ${CARD_YEARS} years) per Chapter 6. While no flight date is scheduled, the 7-non-rest-day leisure exclusion does not apply; distance purchases may be cancelled within ${WINDOW} days of purchase or receipt of the disclosure document, whichever is later, subject to the statutory ${FEE_PCT}% or ₪${FEE_CAP} fee (Chapter 4, Clause 4.2). Once a flight date is scheduled, Clause 4.4 governs. Notice may be submitted via our online cancellation link, phone (${PHONE}), email, registered mail, or on premises (Clause 4.21). By ticking this box you confirm you are 18+ (or a parent/guardian consenting for a minor). Promotional photography requires separate, optional consent (Clause 15.4).`,
      ariaLabel: 'Accept the terms and regulations, the voucher and gift card terms and the privacy policy',
      error: 'Please accept the terms, the voucher and gift card terms and the privacy policy to continue.',
    },
    recordNote: 'We record the version and time of your confirmation with your order.',
  },
  he: CONSENT_COPY_HE,
  ru: {
    heading: 'Перед оплатой',
    intro: 'Для завершения бронирования нужно одно короткое подтверждение.',
    rules: {
      label: 'Я принимаю {rules}, {refunds} и {privacy}.',
      linkRules: 'правила и условия использования',
      linkRefunds: 'политику отмены и возврата',
      linkPrivacy: 'политику конфиденциальности',
      summary: `Дистанционные развлекательные бронирования можно отменить в течение ${WINDOW} дней с покупки при уведомлении более чем за ${LEISURE_DAYS} невыходных дней до сеанса (профессиональные/неразвлекательные услуги: не менее чем за ${PRO_DAYS} невыходных дня; льготные категории по ст. 14C1: до ${EXT_MONTHS} месяцев) с удержанием установленного законом сбора ${FEE_PCT}% или ₪${FEE_CAP} — в зависимости от того, какая сумма меньше (глава 4). Уведомление об отмене можно подать через специальную онлайн-ссылку, по телефону (${PHONE}), по электронной почте, заказным письмом или в центре (пункт 4.21). Отмечая флажок, вы подтверждаете, что вам исполнилось 18 лет (или даёте согласие за несовершеннолетнего как родитель/опекун). Рекламная съёмка требует отдельного добровольного согласия (пункт 15.4).`,
      ariaLabel: 'Принять правила и условия использования, политику отмены и возврата и политику конфиденциальности',
      error: 'Чтобы продолжить, примите правила, политику отмены и возврата и политику конфиденциальности.',
    },
    gift: {
      intro: 'Для завершения покупки подарка нужно одно короткое подтверждение.',
      label: 'Я принимаю {rules}, {refunds} и {privacy}.',
      linkRules: 'правила и условия использования',
      linkRefunds: 'условия сертификатов и подарочных карт (глава 6)',
      linkPrivacy: 'политику конфиденциальности',
      summary: `Эта покупка оформляется на подарочный сертификат или цифровую подарочную карту без привязки к дате полёта. Сертификат действует на выбранный пакет (не менее ${CERT_YEARS} лет), а цифровая карта хранит денежный номинал (не менее ${CARD_YEARS} лет) согласно главе 6. Пока дата полёта не назначена, ограничение о 7 невыходных днях не применяется: дистанционную покупку можно отменить в течение ${WINDOW} дней с момента оплаты или получения сведений о сделке (что наступит позже) с удержанием сбора ${FEE_PCT}% или ₪${FEE_CAP} — в зависимости от того, какая сумма меньше (глава 4, пункт 4.2). После выбора даты полёта действует пункт 4.4. Уведомление можно подать через онлайн-ссылку, по телефону (${PHONE}), по электронной почте, заказным письмом или в центре (пункт 4.21). Отмечая флажок, вы подтверждаете, что вам 18+ лет (или даёте согласие за несовершеннолетнего). Рекламная съёмка требует отдельного добровольного согласия (пункт 15.4).`,
      ariaLabel: 'Принять правила, условия сертификатов и подарочных карт и политику конфиденциальности',
      error: 'Чтобы продолжить, примите правила, условия сертификатов и подарочных карт и политику конфиденциальности.',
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
    gift: {
      intro: 'Une courte confirmation est nécessaire pour finaliser votre achat cadeau.',
      label: 'J’accepte {rules}, {refunds} et {privacy}.',
      linkRules: 'le règlement et les conditions d’utilisation',
      linkRefunds: 'les conditions des bons et cartes cadeaux (chapitre 6)',
      linkPrivacy: 'la politique de confidentialité',
      summary: `Cet achat porte sur un certificat de vol ou une carte cadeau numérique sans date réservée (et non sur une réservation datée). Le certificat correspond à une formule définie (valable au moins ${CERT_YEARS} ans) et la carte cadeau à un solde monétaire ouvert (valable au moins ${CARD_YEARS} ans) selon le chapitre 6. Tant qu’aucune date n’est fixée, le délai de 7 jours non chômés pour les loisirs ne s’applique pas ; l’achat à distance peut être annulé dans les ${WINDOW} jours suivant le paiement ou la réception du document d’information, selon la date la plus tardive, sous réserve des frais légaux de ${FEE_PCT} % ou ₪${FEE_CAP} (chapitre 4, article 4.2). Une fois la date réservée, l’article 4.4 s’applique. L’annulation peut être notifiée via notre lien en ligne dédié, par téléphone (${PHONE}), e-mail, courrier recommandé ou sur place (article 4.21). En cochant cette case, vous confirmez avoir 18 ans ou plus (ou agir en tant que parent/tuteur d’un mineur). Toute captation promotionnelle requiert un consentement distinct et facultatif (article 15.4).`,
      ariaLabel: 'Accepter le règlement, les conditions des bons et cartes cadeaux et la politique de confidentialité',
      error: 'Veuillez accepter le règlement, les conditions des bons et cartes cadeaux et la politique de confidentialité pour continuer.',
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
    gift: {
      intro: 'نحتاج إلى تأكيد قصير واحد لإتمام شراء الهدية.',
      label: 'أوافق على {rules} و{refunds} و{privacy}.',
      linkRules: 'اللائحة وشروط الاستخدام',
      linkRefunds: 'شروط القسائم وبطاقات الهدايا (الفصل 6)',
      linkPrivacy: 'سياسة الخصوصية',
      summary: `هذه العملية لشراء شهادة طيران أو بطاقة هدية رقمية بدون تاريخ محجوز (وليست حجز رحلة مؤرخاً). تغطي شهادة الطيران باقة محددة بصلاحية لا تقل عن ${CERT_YEARS} سنوات، وتحمل بطاقة الهدية رصيداً مالياً مفتوحاً بصلاحية لا تقل عن ${CARD_YEARS} سنوات (الفصل 6). ما دام لم يُحدَّد موعد للرحلة، لا ينطبق استثناء السبعة أيام؛ ويمكن إلغاء الشراء عن بُعد خلال ${WINDOW} يوماً من الشراء أو من استلام مستند تفاصيل الصفقة أيهما لاحق، مع رسوم الإلغاء القانونية ${FEE_PCT}% أو ₪${FEE_CAP} أيهما أقل (الفصل 4، البند 4.2). وبعد تحديد موعد الرحلة يطبَّق البند 4.4. يمكن تقديم إشعار الإلغاء عبر الرابط المخصص على الموقع أو الهاتف (${PHONE}) أو البريد الإلكتروني أو البريد المسجل أو في مقر المركز (البند 4.21). بتحديد هذه الخانة تؤكد أنك بلغت 18 عاماً أو أكثر (أو توافق نيابةً عن قاصر). التصوير التسويقي يتطلب موافقة منفصلة واختيارية (البند 15.4).`,
      ariaLabel: 'الموافقة على اللائحة وشروط القسائم وبطاقات الهدايا وسياسة الخصوصية',
      error: 'يرجى الموافقة على اللائحة وشروط القسائم وبطاقات الهدايا وسياسة الخصوصية للمتابعة.',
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
    gift: {
      intro: 'Necesitamos una breve confirmación para completar tu compra de regalo.',
      label: 'Acepto {rules}, {refunds} y {privacy}.',
      linkRules: 'las normas y condiciones de uso',
      linkRefunds: 'las condiciones de certificados y tarjetas regalo (capítulo 6)',
      linkPrivacy: 'la política de privacidad',
      summary: `Esta compra corresponde a un certificado de vuelo o una tarjeta regalo digital sin fecha reservada (no es una reserva fechada). El certificado cubre un paquete específico (válido al menos ${CERT_YEARS} años) y la tarjeta regalo ofrece saldo monetario abierto (válido al menos ${CARD_YEARS} años) según el capítulo 6. Mientras no se fije fecha, no aplica la exclusión de 7 días no festivos; la compra a distancia puede cancelarse dentro de los ${WINDOW} días desde el pago o la recepción del documento informativo, lo que ocurra después, con la tarifa legal del ${FEE_PCT} % o ₪${FEE_CAP} (capítulo 4, cláusula 4.2). Una vez fijada la fecha, rige la cláusula 4.4. Puedes cancelar mediante nuestro enlace en línea, teléfono (${PHONE}), correo electrónico, correo certificado o en el centro (cláusula 4.21). Al marcar la casilla confirmas tener 18+ años (o actuar como madre, padre o tutor). La grabación promocional requiere consentimiento separado y opcional (cláusula 15.4).`,
      ariaLabel: 'Aceptar las normas, las condiciones de certificados y tarjetas regalo y la política de privacidad',
      error: 'Acepta las normas, las condiciones de certificados y tarjetas regalo y la política de privacidad para continuar.',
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
    gift: {
      intro: 'Für den Abschluss Ihres Geschenkkaufs ist eine kurze Bestätigung erforderlich.',
      label: 'Ich akzeptiere {rules}, {refunds} und {privacy}.',
      linkRules: 'die Nutzungsbedingungen und Regeln',
      linkRefunds: 'die Gutschein- und Geschenkkartenbedingungen (Kapitel 6)',
      linkPrivacy: 'die Datenschutzerklärung',
      summary: `Dieser Kauf betrifft ein Flug-Geschenkzertifikat oder eine digitale Geschenkkarte ohne festes Flugdatum (keine datierte Buchung). Ein Flug-Geschenkzertifikat gilt für ein konkretes Paket (mindestens ${CERT_YEARS} Jahre gültig), eine digitale Geschenkkarte enthält offenes Guthaben (mindestens ${CARD_YEARS} Jahre gültig) gemäß Kapitel 6. Solange kein Termin festgelegt ist, gilt die 7-Nicht-Ruhetage-Ausnahme nicht; Fernabsatzkäufe können innerhalb von ${WINDOW} Tagen ab Kauf oder Erhalt der Belehrung (je nachdem, was später eintritt) gegen ${FEE_PCT} % oder ₪${FEE_CAP} Stornogebühr widerrufen werden (Kapitel 4, Ziffer 4.2). Nach Terminbuchung gilt Ziffer 4.4. Stornierungen sind über unseren Online-Link, telefonisch (${PHONE}), per E-Mail, per Einschreiben oder vor Ort möglich (Ziffer 4.21). Mit dem Ankreuzen bestätigen Sie, mindestens 18 Jahre alt zu sein (bzw. als Elternteil/Erziehungsberechtigter zu handeln). Werbeaufnahmen erfordern eine gesonderte, freiwillige Einwilligung (Ziffer 15.4).`,
      ariaLabel: 'Nutzungsbedingungen, Gutschein- und Geschenkkartenbedingungen sowie Datenschutzerklärung akzeptieren',
      error: 'Bitte akzeptieren Sie die Regeln, die Gutschein- und Geschenkkartenbedingungen und die Datenschutzerklärung, um fortzufahren.',
    },
    recordNote: 'Wir speichern die Version und den Zeitpunkt Ihrer Bestätigung zusammen mit Ihrer Bestellung.',
  },
};
