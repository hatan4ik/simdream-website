import { FACILITY_INFO } from '@/lib/config/facility-info';
import {
  CONSENT_COPY_HE,
  CONSENT_LINKS,
  GIFT_CONSENT_LINKS,
  splitConsentLabel,
  type ConsentCopy,
  type ConsentMediaReleaseBlock,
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

export {
  CONSENT_LINKS,
  GIFT_CONSENT_LINKS,
  splitConsentLabel,
  type ConsentCopy,
  type ConsentMediaReleaseBlock,
};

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
      summary: `Distance leisure bookings may be cancelled within ${WINDOW} days of purchase if notice is given more than ${LEISURE_DAYS} non-rest days before the session (non-leisure/PRO: at least ${PRO_DAYS} non-rest days; protected groups under §14C1: up to ${EXT_MONTHS} months), subject to the statutory ${FEE_PCT}% or ₪${FEE_CAP} cancellation fee (Chapter 4). Notice may be submitted via our online cancellation link, phone (${PHONE}), email, registered mail, or on premises (Clause 4.21). By ticking this box you confirm you are 18+ (or a parent/guardian consenting for a minor). Please note: the simulator runs on a 3DoF motion platform; guests with balance disorders, motion sensitivity, heart conditions, severe hypertension, visual sensitivity, or advanced pregnancy should consult a physician and notify staff in advance (motion can be paused; Chapter 12). Promotional photography requires separate, optional consent (Clause 15.4).`,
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
    mediaRelease: {
      optionalBadge: 'Optional',
      label: 'I optionally consent to promotional filming/photography and grant the media release & waiver of rights.',
      ariaLabel: 'Optional consent for promotional photography, filming and media release (Chapter 15)',
      summary:
        'Strictly optional and never required to complete your booking; declining does not affect your service (Chapter 15, Clauses 15.3–15.6). Ticking this box grants Sim Dream LTD promotional use and exclusive ownership of session photos/video with a waiver of royalties or claims for authorized use.',
      expand: 'Read full media release & waiver',
      collapse: 'Hide full release text',
      fullTextTitle: 'Media Release, IP Ownership & Waiver of Rights (Optional · Chapter 15)',
      clauses: [
        'Grant of rights: I freely grant Sim Dream LTD, including its representatives, directors, employees and anyone acting on its behalf, full permission unlimited in time or place to use photographs, still images, video footage and audio recordings produced with my direct participation at the Center ("the Materials").',
        'Purposes of use: Advertising and marketing on Company websites, commercial and promotional publications (including ads and sponsored campaigns), and publication, promotion and sharing on social networks (including Facebook, Instagram, TikTok and YouTube) and on any other digital or printed platform.',
        'Exclusive IP & editing: All copyright and intellectual property in the Materials, including raw footage and edited versions, belong exclusively and fully to Sim Dream LTD, including the right to edit, cut, change, adapt and combine them, with an advance waiver of moral rights and editing claims.',
        'No royalties & waiver of claims: Unless expressly agreed otherwise in writing, I am not entitled to payment or royalties, and I waive any claim, demand or legal action against the Company for authorized use of the Materials, including under the Protection of Privacy Law, 5741-1981, or the Prohibition of Defamation Law, 5725-1965, subject to applicable law.',
        'Legal capacity, minors & future withdrawal: I confirm I am 18+ (or a parent/legal guardian consenting for a minor); planned shoots or minors may also use a signed on-site release. You may contact desk@simdream.co.il at any time to withdraw consent for future use under Clause 15.7.',
      ],
      linkChapter15: 'Read full Chapter 15 in Terms',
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
      summary: `Дистанционные развлекательные бронирования можно отменить в течение ${WINDOW} дней с покупки при уведомлении более чем за ${LEISURE_DAYS} невыходных дней до сеанса (профессиональные/неразвлекательные услуги: не менее чем за ${PRO_DAYS} невыходных дня; льготные категории по ст. 14C1: до ${EXT_MONTHS} месяцев) с удержанием установленного законом сбора ${FEE_PCT}% или ₪${FEE_CAP} — в зависимости от того, какая сумма меньше (глава 4). Уведомление об отмене можно подать через специальную онлайн-ссылку, по телефону (${PHONE}), по электронной почте, заказным письмом или в центре (пункт 4.21). Отмечая флажок, вы подтверждаете, что вам исполнилось 18 лет (или даёте согласие за несовершеннолетнего как родитель/опекун). Обратите внимание: симулятор установлен на подвижной платформе 3DoF; при нарушениях равновесия, укачивании, сердечных заболеваниях, тяжёлой гипертонии, чувствительности к визуальным стимулам или на поздних сроках беременности рекомендуется проконсультироваться с врачом и заранее предупредить персонал (движение платформы можно приостановить; глава 12). Рекламная съёмка требует отдельного добровольного согласия (пункт 15.4).`,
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
    mediaRelease: {
      optionalBadge: 'Необязательно',
      label: 'Я добровольно соглашаюсь на рекламную фото- и видеосъёмку и предоставляю релиз прав на материалы.',
      ariaLabel: 'Добровольное согласие на рекламную съёмку и использование материалов (глава 15)',
      summary:
        'Это согласие полностью добровольно и не требуется для оплаты; отказ никак не влияет на получение услуги (глава 15, пункты 15.3–15.6). Отметка предоставляет Sim Dream LTD права на рекламное использование и исключительное владение материалами съёмки с отказом от претензий и роялти в рамках разрешённого использования.',
      expand: 'Показать полный текст согласия и отказа от претензий',
      collapse: 'Скрыть полный текст',
      fullTextTitle: 'Согласие на съёмку, права ИС и отказ от претензий (Необязательно · Глава 15)',
      clauses: [
        'Предоставление прав: Я добровольно предоставляю Sim Dream LTD, включая её представителей, директоров, сотрудников и уполномоченных лиц, бессрочное и неограниченное по территории разрешение использовать фото, стоп-кадры, видео и аудиозаписи с моим участием в центре («Материалы»).',
        'Цели использования: Реклама и маркетинг на сайтах компании, коммерческие публикации и платные кампании, публикация и продвижение в соцсетях (включая Facebook, Instagram, TikTok и YouTube) и на любой другой цифровой или печатной платформе.',
        'Интеллектуальная собственность и монтаж: Все авторские и исключительные права на исходные и смонтированные Материалы полностью принадлежат Sim Dream LTD, включая право на монтаж, изменение и комбинирование, с отказом от неимущественных прав и претензий к монтажу.',
        'Отсутствие вознаграждения и отказ от исков: Если письменно не согласовано иное, вознаграждение или роялти не предусмотрены, и я отказываюсь от претензий и исков к компании за разрешённое использование Материалов (включая Закон о защите приватности 1981 г. и Закон о запрете диффамации 1965 г.) в пределах закона.',
        'Дееспособность, несовершеннолетние и отзыв: Подтверждаю возраст 18+ (либо согласие родителя/опекуна за несовершеннолетнего); для плановых съёмок или несовершеннолетних также может использоваться подписанный бланк в центре. Для отзыва на будущее использование по пункту 15.7 напишите на desk@simdream.co.il.',
      ],
      linkChapter15: 'Открыть полную главу 15 правил',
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
      summary: `Les réservations de loisirs à distance peuvent être annulées dans les ${WINDOW} jours suivant l’achat si l’avis est transmis plus de ${LEISURE_DAYS} jours non chômés avant la séance (prestations PRO/hors loisirs : au moins ${PRO_DAYS} jours non chômés ; groupes protégés art. 14C1 : jusqu’à ${EXT_MONTHS} mois), sous réserve des frais légaux de ${FEE_PCT} % ou ₪${FEE_CAP} (chapitre 4). L’annulation peut être notifiée via notre lien en ligne dédié, par téléphone (${PHONE}), e-mail, courrier recommandé ou sur place (article 4.21). En cochant cette case, vous confirmez avoir 18 ans ou plus (ou agir en tant que parent/tuteur d’un mineur). À noter : le simulateur fonctionne sur une plateforme de mouvement 3DoF ; en cas de troubles de l’équilibre, mal des transports, pathologie cardiaque, hypertension sévère, sensibilité visuelle ou grossesse avancée, il est recommandé de consulter un médecin et d’en informer l’équipe à l’avance (le mouvement peut être suspendu ; chapitre 12). Toute captation à fin promotionnelle requiert un consentement distinct et facultatif (article 15.4).`,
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
    mediaRelease: {
      optionalBadge: 'Facultatif',
      label: 'J’autorise facultativement la captation promotionnelle et j’accorde la cession de droits à l’image et la renonciation aux recours.',
      ariaLabel: 'Consentement facultatif pour la captation promotionnelle et la cession de droits à l’image (chapitre 15)',
      summary:
        'Strictement facultatif et jamais requis pour finaliser votre réservation ; tout refus n’affecte pas votre séance (chapitre 15, articles 15.3–15.6). Cocher cette case accorde à Sim Dream LTD l’usage promotionnel et la propriété exclusive des photos/vidéos de la séance avec renonciation aux redevances et recours pour l’usage autorisé.',
      expand: 'Lire le texte complet de l’autorisation et de la renonciation',
      collapse: 'Masquer le texte complet',
      fullTextTitle: 'Autorisation d’image, propriété intellectuelle et renonciation (Facultatif · Chapitre 15)',
      clauses: [
        'Octroi de droits : J’accorde librement à Sim Dream LTD, y compris ses représentants, dirigeants, employés et toute personne agissant en son nom, une autorisation complète sans limite de durée ni de territoire pour utiliser les photos, vidéos et enregistrements audio réalisés avec ma participation directe au Centre (« les Contenus »).',
        'Finalités d’utilisation : Publicité et marketing sur les sites de la société, publications commerciales et campagnes sponsorisées, publication et partage sur les réseaux sociaux (dont Facebook, Instagram, TikTok et YouTube) ainsi que sur tout autre support numérique ou imprimé.',
        'Propriété exclusive et montage : Tous les droits d’auteur et de propriété intellectuelle sur les rushs et versions montées appartiennent exclusivement à Sim Dream LTD, y compris le droit de monter, couper, modifier et combiner les Contenus, avec renonciation au droit moral sur le montage.',
        'Absence de rémunération et renonciation aux recours : Sauf accord écrit distinct, aucune rémunération ni redevance n’est due, et je renonce à toute réclamation ou action contre la société au titre de l’usage autorisé (notamment loi de 1981 sur la vie privée et loi de 1965 sur la diffamation), sous réserve de la loi applicable.',
        'Capacité, mineurs et retrait futur : Je confirme avoir 18 ans ou plus (ou agir en tant que parent/tuteur légal d’un mineur) ; un formulaire signé sur place peut aussi être demandé pour les tournages planifiés ou mineurs. Écrivez à desk@simdream.co.il à tout moment pour retirer votre accord pour tout usage futur (article 15.7).',
      ],
      linkChapter15: 'Lire le chapitre 15 complet du règlement',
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
      summary: `يمكن إلغاء حجوزات الترفيه عن بُعد خلال ${WINDOW} يوماً من الشراء إذا قُدِّم إشعار الإلغاء قبل أكثر من ${LEISURE_DAYS} أيام ليست أيام راحة من موعد الجلسة (للخدمات المهنية/غير الترفيهية: قبل ${PRO_DAYS} أيام ليست أيام راحة على الأقل؛ للفئات المحمية وفق المادة 14C1: حتى ${EXT_MONTHS} أشهر)، مع رسوم الإلغاء القانونية بواقع ${FEE_PCT}% أو ₪${FEE_CAP} أيهما أقل (الفصل 4). يمكن تقديم إشعار الإلغاء عبر رابط الإلغاء المخصص على الموقع أو عبر الهاتف (${PHONE}) أو البريد الإلكتروني أو البريد المسجل أو في مقر المركز (البند 4.21). بتحديد هذه الخانة تؤكد أنك بلغت 18 عاماً أو أكثر (أو توافق نيابةً عن قاصر بصفتك أحد الوالدين أو الوصي). تنبيه: يعمل جهاز المحاكاة على منصة حركة 3DoF؛ يُنصح من يعانون من اضطرابات التوازن أو دوار الحركة أو أمراض القلب أو ارتفاع ضغط الدم الشديد أو الحساسية البصرية أو الحمل المتقدم باستشارة طبيب وإبلاغ الفريق مسبقاً (يمكن إيقاف الحركة؛ الفصل 12). التصوير لأغراض تسويقية يتطلب موافقة منفصلة واختيارية (البند 15.4).`,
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
    mediaRelease: {
      optionalBadge: 'اختياري',
      label: 'أوافق اختيارياً على التصوير الترويجي وأمنح تصريح استخدام المواد والتنازل عن المطالبات.',
      ariaLabel: 'موافقة اختيارية على التصوير الترويجي واستخدام الصور والفيديو (الفصل 15)',
      summary:
        'هذا الخيار اختياري بالكامل وليس مطلوباً لإتمام الحجز؛ ولا يؤثر الرفض على تلقي الخدمة (الفصل 15، البنود 15.3–15.6). يمنح تحديد هذه الخانة شركة Sim Dream LTD حق الاستخدام الترويجي والملكية الحصرية للصور ومقاطع الفيديو مع التنازل عن المقابل المالي أو المطالبات بشأن الاستخدام المصرح به.',
      expand: 'قراءة النص الكامل لتصريح التصوير والتنازل',
      collapse: 'إخفاء النص الكامل',
      fullTextTitle: 'تصريح التصوير، الملكية الفكرية والتنازل عن الحقوق (اختياري · الفصل 15)',
      clauses: [
        'منح الحقوق: أمنح شركة Sim Dream LTD، بما في ذلك ممثلوها ومديروها وموظفوها وكل من يعمل نيابةً عنها، إذناً كاملاً بمحض إرادتي دون قيد زماني أو مكاني لاستخدام الصور الفوتوغرافية والصور الثابتة ومقاطع الفيديو والتسجيلات الصوتية المنتجة بمشاركتي المباشرة في المركز ("المواد").',
        'أغراض الاستخدام: الإعلان والتسويق على مواقع الشركة الإلكترونية، والمنشورات التجارية والحملات الممولة، والنشر والترويج والمشاركة على شبكات التواصل الاجتماعي (بما في ذلك Facebook وInstagram وTikTok وYouTube) وعلى أي منصة رقمية أو مطبوعة أخرى.',
        'الملكية الفكرية والمونتاج: تعود جميع حقوق النشر والملكية الفكرية للمواد الخام والمعدلة حصرياً وبشكل كامل لشركة Sim Dream LTD، بما في ذلك حق التحرير والقص والتغيير والدمج، مع التنازل المسبق عن الحق المعنوي وأي اعتراض على أسلوب التحرير.',
        'عدم وجود مقابل والتنازل عن الدعاوى: ما لم يُتفق على خلاف ذلك كتابياً، لا أستحق أي مقابل مالي أو عوائد، وأتنازل عن أي مطالبة أو دعوى ضد الشركة بسبب الاستخدام المصرح به للمواد، بما في ذلك بموجب قانون حماية الخصوصية لعام 1981 أو قانون حظر التشهير لعام 1965، وفقاً للقانون الساري.',
        'الأهلية القانونية والقُصّر وسحب الموافقة مستقبلاً: أؤكد أنني أبلغ 18 عاماً أو أكثر (أو أوافق بصفتي والداً أو وصياً قانونياً عن قاصر)، وقد يُطلب أيضاً توقيع نموذج منفصل في المركز لجلسات التصوير المخطط لها أو القُصّر. يمكنك التواصل عبر desk@simdream.co.il لطلب سحب الموافقة للاستخدام المستقبلي وفق البند 15.7.',
      ],
      linkChapter15: 'قراءة الفصل 15 كاملاً في اللائحة',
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
      summary: `Las reservas de ocio a distancia pueden cancelarse dentro de los ${WINDOW} días desde la compra si el aviso se envía con más de ${LEISURE_DAYS} días no festivos de antelación antes de la sesión (servicios PRO/no recreativos: al menos ${PRO_DAYS} días no festivos; grupos protegidos art. 14C1: hasta ${EXT_MONTHS} meses), con sujeción a la tarifa legal del ${FEE_PCT} % o ₪${FEE_CAP} (capítulo 4). La cancelación puede comunicarse mediante nuestro enlace dedicado en línea, por teléfono (${PHONE}), correo electrónico, correo certificado o en el centro (cláusula 4.21). Al marcar esta casilla confirmas que tienes 18 años o más (o actúas como madre, padre o tutor de un menor). Ten en cuenta: el simulador opera sobre una plataforma de movimiento 3DoF; quienes padezcan trastornos del equilibrio, sensibilidad al movimiento, cardiopatías, hipertensión grave, sensibilidad visual o embarazo avanzado deben consultar con un médico y avisar al equipo con antelación (el movimiento puede pausarse; capítulo 12). La grabación con fines promocionales requiere un consentimiento separado y opcional (cláusula 15.4).`,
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
    mediaRelease: {
      optionalBadge: 'Opcional',
      label: 'Consiento opcionalmente la grabación/fotografía promocional y otorgo la cesión de derechos de imagen y renuncia de reclamaciones.',
      ariaLabel: 'Consentimiento opcional de fotografía, grabación promocional y cesión de imagen (capítulo 15)',
      summary:
        'Estrictamente opcional y nunca obligatorio para completar tu reserva; rechazarlo no afecta a tu servicio (capítulo 15, cláusulas 15.3–15.6). Marcar esta casilla otorga a Sim Dream LTD el uso promocional y la propiedad exclusiva de las fotos y vídeos de la sesión con renuncia a regalías o reclamaciones por el uso autorizado.',
      expand: 'Leer el texto completo de cesión y renuncia',
      collapse: 'Ocultar texto completo',
      fullTextTitle: 'Cesión de imagen, propiedad intelectual y renuncia (Opcional · Capítulo 15)',
      clauses: [
        'Concesión de derechos: Otorgo libremente a Sim Dream LTD, incluidos sus representantes, directivos, empleados y quien actúe en su nombre, permiso completo sin límite de tiempo ni territorio para usar fotografías, imágenes, vídeos y grabaciones de audio realizados con mi participación directa en el centro ("los Materiales").',
        'Fines de uso: Publicidad y marketing en los sitios web de la empresa, publicaciones comerciales y campañas patrocinadas, y publicación y difusión en redes sociales (incluidos Facebook, Instagram, TikTok y YouTube) y en cualquier otra plataforma digital o impresa.',
        'Propiedad exclusiva y edición: Todos los derechos de autor y propiedad intelectual sobre el material en bruto y editado pertenecen exclusiva e íntegramente a Sim Dream LTD, incluido el derecho a editar, cortar, modificar y combinar, renunciando a derechos morales y objeciones sobre la edición.',
        'Sin compensación y renuncia a reclamaciones: Salvo acuerdo escrito aparte, no tendré derecho a pago ni regalías, y renuncio a cualquier reclamación o demanda contra la empresa por el uso autorizado de los Materiales (incluidas la Ley de Protección de la Privacidad de 1981 o la Ley contra la Difamación de 1965), conforme a la ley.',
        'Capacidad legal, menores y revocación futura: Confirmo tener 18+ años (o actuar como madre, padre o tutor legal de un menor); para rodajes planificados o menores puede solicitarse además un formulario firmado en el centro. Escribe en cualquier momento a desk@simdream.co.il para retirar el consentimiento para usos futuros (cláusula 15.7).',
      ],
      linkChapter15: 'Leer el capítulo 15 completo en las normas',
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
      summary: `Fernabsatz-Freizeitbuchungen können innerhalb von ${WINDOW} Tagen nach Kauf storniert werden, sofern die Mitteilung mehr als ${LEISURE_DAYS} Nicht-Ruhetage vor dem Termin eingeht (PRO/Nicht-Freizeitleistungen: mindestens ${PRO_DAYS} Nicht-Ruhetage; geschützte Gruppen nach §14C1: bis zu ${EXT_MONTHS} Monate), vorbehaltlich der gesetzlichen Stornogebühr von ${FEE_PCT} % oder ₪${FEE_CAP} (Kapitel 4). Die Stornierung kann über unseren Online-Stornierungslink, telefonisch (${PHONE}), per E-Mail, per Einschreiben oder vor Ort erfolgen (Ziffer 4.21). Mit dem Ankreuzen bestätigen Sie, mindestens 18 Jahre alt zu sein (bzw. als Elternteil/Erziehungsberechtigter für einen Minderjährigen einzuwilligen). Hinweis: Der Simulator arbeitet auf einer 3DoF-Bewegungsplattform; Personen mit Gleichgewichtsstörungen, Bewegungsempfindlichkeit, Herzerkrankungen, schwerem Bluthochdruck, visueller Empfindlichkeit oder fortgeschrittener Schwangerschaft sollten vorab ärztlichen Rat einholen und das Team informieren (die Bewegung kann pausiert werden; Kapitel 12). Werbeaufnahmen erfordern eine gesonderte, freiwillige Einwilligung (Ziffer 15.4).`,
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
    mediaRelease: {
      optionalBadge: 'Optional',
      label: 'Ich willige freiwillig in Werbeaufnahmen (Foto/Video) ein und erteile die Rechtefreigabe samt Anspruchsverzicht.',
      ariaLabel: 'Freiwillige Einwilligung in Werbeaufnahmen und Medienfreigabe (Kapitel 15)',
      summary:
        'Strikt freiwillig und für die Buchung nicht erforderlich; eine Ablehnung hat keinerlei Einfluss auf Ihre Leistung (Kapitel 15, Ziffern 15.3–15.6). Mit dem Ankreuzen räumen Sie Sim Dream LTD Werbenutzungsrechte und das ausschließliche Eigentum an Aufnahmen der Sitzung samt Verzicht auf Vergütung oder Ansprüche für die genehmigte Nutzung ein.',
      expand: 'Vollständigen Text der Freigabe und Verzichtserklärung lesen',
      collapse: 'Volltext ausblenden',
      fullTextTitle: 'Medienfreigabe, geistiges Eigentum & Anspruchsverzicht (Optional · Kapitel 15)',
      clauses: [
        'Rechteeinräumung: Ich erteile Sim Dream LTD, einschließlich ihrer Vertreter, Geschäftsführer, Mitarbeiter und Beauftragten, freiwillig die zeitlich und räumlich unbegrenzte Erlaubnis, Fotos, Standbilder, Video- und Tonaufnahmen aus meiner direkten Teilnahme im Zentrum („die Materialien“) zu nutzen.',
        'Verwendungszwecke: Werbung und Marketing auf Unternehmenswebsites, kommerzielle Veröffentlichungen und gesponserte Kampagnen sowie Veröffentlichung und Teilen in sozialen Netzwerken (einschließlich Facebook, Instagram, TikTok und YouTube) sowie auf jeder anderen digitalen oder gedruckten Plattform.',
        'Ausschließliches Urheberrecht & Bearbeitung: Sämtliche Urheber- und Eigentumsrechte am Rohmaterial sowie an bearbeiteten Fassungen liegen ausschließlich bei Sim Dream LTD, einschließlich des Rechts zur Bearbeitung, Kürzung, Änderung und Kombination, unter Verzicht auf Urheberpersönlichkeitsrechte hinsichtlich der Bearbeitung.',
        'Keine Vergütung & Klageverzicht: Sofern nicht gesondert schriftlich vereinbart, besteht kein Anspruch auf Vergütung oder Tantiemen; ich verzichte auf Forderungen oder Klagen gegen das Unternehmen wegen der genehmigten Nutzung der Materialien (einschließlich Datenschutzgesetz 1981 oder Verleumdungsschutzgesetz 1965) im Rahmen des geltenden Rechts.',
        'Geschäftsfähigkeit, Minderjährige & künftiger Widerruf: Ich bestätige, mindestens 18 Jahre alt zu sein (oder als Elternteil/Erziehungsberechtigter für Minderjährige einzuwilligen); für geplante Dreharbeiten oder Minderjährige kann zusätzlich eine unterschriebene Freigabe vor Ort genutzt werden. Widerruf für künftige Nutzungen jederzeit an desk@simdream.co.il (Ziffer 15.7).',
      ],
      linkChapter15: 'Vollständiges Kapitel 15 der Regeln öffnen',
    },
    recordNote: 'Wir speichern die Version und den Zeitpunkt Ihrer Bestätigung zusammen mit Ihrer Bestellung.',
  },
};
