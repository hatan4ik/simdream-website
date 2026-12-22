import { FACILITY_INFO } from '@/lib/config/facility-info';
import {
  PRIVACY_PAGE_COPY_HE,
  RULES_PAGE_COPY_HE,
  type PrivacyPageCopy,
  type RulesPageCopy,
} from './page-copy-he';
import type { LegalLanguage } from './types';

export type { PrivacyPageCopy, RulesPageCopy };

/**
 * Interface copy of the `/rules` and `/privacy-policy` pages (header, highlight cards, notices,
 * table-of-contents label, contact box) in all seven languages (SSoT for the `legal-pages` JSON
 * namespace). The long clause text lives in `lib/legal/content/*` and is loaded per language.
 * Client/server components must import `./page-copy-he` and hydrate via `useNamespaceCopy('legal-pages', ...)`.
 */

const { companyRegistrationNumber: REG, legalNameEn, address, contact } = FACILITY_INFO;

/** The Hebrew name appears only on the Hebrew page; every other language shows the Latin-script legal name. */
const legalLineLatin = `${legalNameEn} • Reg. ${REG}`;
const legalLineRu = `${legalNameEn} • Рег. № ${REG}`;
const legalLineFr = `${legalNameEn} • N° d'enregistrement : ${REG}`;
const legalLineAr = `${legalNameEn} • رقم التسجيل: ${REG}`;
const legalLineEs = `${legalNameEn} • Registro: ${REG}`;
const legalLineDe = `${legalNameEn} • Reg.-Nr.: ${REG}`;
const LEGAL_LINES = { en: legalLineLatin, ru: legalLineRu, fr: legalLineFr, ar: legalLineAr, es: legalLineEs, de: legalLineDe };

export const RULES_PAGE_COPY: Record<LegalLanguage, RulesPageCopy> = {
  en: {
    badge: 'OFFICIAL FACILITY RULES & TERMS OF USE',
    title: 'Facility Rules, Terms & Conditions — SimDream Israel',
    legalLine: LEGAL_LINES.en,
    address: `Facility Address: ${address.streetEn}, ${address.cityEn} | Official Domains: www.simdream.co.il, gift.simdream.co.il`,
    versionLabel: 'Version',
    tocLabel: 'Contents',
    loading: 'Loading the full text…',
    translationNotice:
      'This English version makes our contractual terms accessible. Under Clause 23.5, any conflict between language versions is assessed according to the terms presented to the consumer, the circumstances of the agreement and applicable law, and shall never be used to deny a right presented or promised to the consumer.',
    ageBadge: 'Age Requirements',
    ageTitle: 'Simulator Entry: Age 10+',
    ageDesc: 'Participants aged 10–15 require adult supervision. Online booking & payment require age 18+.',
    arrivalBadge: 'Arrival & Punctuality',
    arrivalTitle: 'Arrive 5 Minutes Before Your Session',
    arrivalDesc:
      'Arriving more than 10 minutes late may result in a shortened session (without refund for lost time) or a rescheduling fee.',
    natureBadge: 'Nature of Service',
    natureTitle: 'Experiential & Training Simulator Facility',
    natureDesc:
      'Session duration includes pre-flight briefing. The facility provides recreational experiences and professional simulator preparation; it does not grant aviation authority flight hours or pilot licensing.',
    contactQuestion: 'Questions Regarding Facility Rules or an Existing Booking?',
    privacyLink: 'View Privacy Policy →',
  },
  he: RULES_PAGE_COPY_HE,
  ru: {
    badge: 'ПРАВИЛА ЦЕНТРА И УСЛОВИЯ · SIMDREAM ISRAEL',
    title: 'Правила и условия посещения — SimDream Israel',
    legalLine: LEGAL_LINES.ru,
    address: 'Адрес: ул. Гершона Шаца, 36, Тель-Авив-Яффо, 6701772, Израиль | Официальные сайты: www.simdream.co.il, gift.simdream.co.il',
    versionLabel: 'Версия',
    tocLabel: 'Содержание',
    loading: 'Загрузка полного текста…',
    translationNotice:
      'Эта русскоязычная редакция делает условия договора понятными и доступными. Согласно пункту 23.5, любые расхождения между языковыми версиями оцениваются с учётом условий, представленных потребителю, обстоятельств заключения договора и применимого права и ни при каких обстоятельствах не могут лишить потребителя права, которое было ему заявлено или обещано.',
    ageBadge: 'Возраст участников',
    ageTitle: 'Допуск в кабину: от 10 лет',
    ageDesc: 'Участники 10–15 лет допускаются в сопровождении взрослого (18+). Онлайн-бронирование и оплата — с 18 лет.',
    arrivalBadge: 'Прибытие и пунктуальность',
    arrivalTitle: 'Приходите за 5 минут до начала',
    arrivalDesc:
      'Опоздание более чем на 10 минут может сократить длительность сеанса (без компенсации потерянного времени) либо потребовать платного переноса.',
    natureBadge: 'Характер услуги',
    natureTitle: 'Ознакомительная и профессиональная авиасимуляция',
    natureDesc:
      'Предполётный брифинг входит в длительность сеанса. Центр проводит ознакомительные полёты и профессиональную подготовку на тренажёре, но не начисляет официальных лётных часов и не выдаёт авиационных лицензий.',
    contactQuestion: 'Остались вопросы по правилам центра или вашей записи?',
    privacyLink: 'Политика конфиденциальности →',
  },
  fr: {
    badge: 'RÈGLEMENT OFFICIEL DU CENTRE • SIMDREAM ISRAEL',
    title: 'Règlement Intérieur et Conditions Générales — SimDream Israel',
    legalLine: LEGAL_LINES.fr,
    address: `Adresse : ${address.streetEn}, Tel Aviv | Domaines officiels : www.simdream.co.il, gift.simdream.co.il`,
    versionLabel: 'Version',
    tocLabel: 'Sommaire',
    loading: 'Chargement du texte complet…',
    translationNotice:
      'Cette version française vise à rendre nos conditions contractuelles accessibles. Conformément à l’article 23.5, toute divergence entre versions linguistiques est appréciée selon les conditions présentées au consommateur, les circonstances du contrat et le droit applicable, et ne peut jamais priver le consommateur d’un droit qui lui a été présenté ou promis.',
    ageBadge: 'Conditions d’âge',
    ageTitle: 'Accès au simulateur : dès 10 ans et plus',
    ageDesc: 'Les participants de 10 à 15 ans doivent être accompagnés d’un adulte. Réservation dès 18 ans.',
    arrivalBadge: 'Arrivée et ponctualité',
    arrivalTitle: 'Arrivée 5 minutes avant l’horaire',
    arrivalDesc:
      'Tout retard supérieur à 10 minutes peut entraîner l’écourtement de la session ou des frais de report.',
    natureBadge: 'Nature du service',
    natureTitle: 'Centre de simulation récréative et professionnelle',
    natureDesc:
      'La durée inclut le briefing en cabine. Le centre propose des vols d’expérience et une préparation professionnelle sur simulateur ; il ne délivre ni heures de vol homologuées ni licence aéronautique.',
    contactQuestion: 'Des questions concernant le règlement ou une réservation ?',
    privacyLink: 'Politique de Confidentialité →',
  },
  ar: {
    badge: 'اللائحة الرسمية وشروط الاستخدام • SIMDREAM ISRAEL',
    title: 'شروط الاستخدام واللوائح الرسمية — سيم دريم إسرائيل',
    legalLine: LEGAL_LINES.ar,
    address: `العنوان: ${address.streetEn}، تل أبيب | المواقع الرسمية: www.simdream.co.il, gift.simdream.co.il`,
    versionLabel: 'الإصدار',
    tocLabel: 'المحتويات',
    loading: 'جارٍ تحميل النص الكامل…',
    translationNotice:
      'تُعرض هذه النسخة العربية لتسهيل الوصول إلى الشروط التعاقدية. ووفقاً للبند 23.5، يُقيَّم أي تعارض بين النسخ اللغوية وفق الشروط التي عُرضت على المستهلك وظروف التعاقد والقانون الواجب التطبيق، ولا يجوز استخدامه لحرمان المستهلك من أي حق عُرض عليه أو وُعد به.',
    ageBadge: 'شروط العمر والمرافقة',
    ageTitle: 'دخول قمرة المحاكاة: من عمر 10 سنوات فما فوق',
    ageDesc: 'المشاركون بين 10 و15 عاماً يشترط مرافقة شخص بالغ. الحجز والدفع متاحان لمن هم في سن 18 فما فوق.',
    arrivalBadge: 'الوصول والمواعيد',
    arrivalTitle: 'الوصول قبل 5 دقائق من الموعد',
    arrivalDesc:
      'التأخير لأكثر من 10 دقائق قد يؤدي إلى تقليص وقت الجلسة دون تعويض أو إعادة جدولتها برسوم.',
    natureBadge: 'طبيعة الخدمة',
    natureTitle: 'مركز محاكاة طيران ترفيهي ومهني',
    natureDesc:
      'تشمل مدة الجلسة إيجازاً تعريفياً مسبقاً. يقدّم المركز تجارب طيران ترفيهية وإعداداً مهنياً على المحاكي، ولا يمنح ساعات طيران معتمدة أو ترخيص طيار رسمياً.',
    contactQuestion: 'هل لديك استفسارات بخصوص اللائحة أو حجز قائم؟',
    privacyLink: 'سياسة الخصوصية ←',
  },
  es: {
    badge: 'NORMAS OFICIALES Y CONDICIONES DE USO • SIMDREAM ISRAEL',
    title: 'Normas del centro y condiciones de uso — SimDream Israel',
    legalLine: LEGAL_LINES.es,
    address: `Dirección del centro: ${address.streetEn}, ${address.cityEn} | Dominios oficiales: www.simdream.co.il, gift.simdream.co.il`,
    versionLabel: 'Versión',
    tocLabel: 'Contenido',
    loading: 'Cargando el texto completo…',
    translationNotice:
      'Esta versión en español facilita el acceso a nuestras condiciones contractuales. Conforme a la cláusula 23.5, cualquier discrepancia entre versiones lingüísticas se evaluará según las condiciones presentadas al consumidor, las circunstancias del contrato y la legislación aplicable, y nunca se utilizará para privar al consumidor de un derecho que se le haya presentado o prometido.',
    ageBadge: 'Requisitos de edad',
    ageTitle: 'Acceso al simulador a partir de 10 años',
    ageDesc: 'Las personas de 10 a 15 años deben estar acompañadas por un adulto. La reserva y el pago online requieren ser mayor de 18 años.',
    arrivalBadge: 'Llegada y puntualidad',
    arrivalTitle: 'Llega 5 minutos antes de tu sesión',
    arrivalDesc: 'Los retrasos de más de 10 minutos pueden acortar la sesión sin reembolso del tiempo perdido o requerir costes de cambio.',
    natureBadge: 'Naturaleza del servicio',
    natureTitle: 'Centro de simulación recreativa y profesional',
    natureDesc: 'La duración incluye el briefing previo al vuelo. El centro ofrece experiencias recreativas y preparación profesional en simulador; no otorga horas de vuelo oficiales ni licencias aeronáuticas.',
    contactQuestion: '¿Tienes preguntas sobre las normas o una reserva existente?',
    privacyLink: 'Ver política de privacidad →',
  },
  de: {
    badge: 'OFFIZIELLE NUTZUNGSBEDINGUNGEN & REGELN • SIMDREAM ISRAEL',
    title: 'Hausordnung & Nutzungsbedingungen — SimDream Israel',
    legalLine: LEGAL_LINES.de,
    address: `Adresse des Zentrums: ${address.streetEn}, ${address.cityEn} | Offizielle Domains: www.simdream.co.il, gift.simdream.co.il`,
    versionLabel: 'Version',
    tocLabel: 'Inhalt',
    loading: 'Vollständiger Text wird geladen…',
    translationNotice:
      'Diese deutsche Fassung macht unsere Vertragsbedingungen zugänglich. Gemäß Ziffer 23.5 wird jede Abweichung zwischen Sprachfassungen anhand der dem Verbraucher vorgelegten Bedingungen, der Umstände des Vertragsschlusses und des geltenden Rechts beurteilt und darf niemals dazu genutzt werden, dem Verbraucher ein vorgelegtes oder zugesichertes Recht zu entziehen.',
    ageBadge: 'Altersvorgaben',
    ageTitle: 'Simulator-Zutritt: Ab 10 Jahren',
    ageDesc: 'Teilnehmer von 10–15 Jahren benötigen die Begleitung eines Erwachsenen. Online-Buchung & Zahlung ab 18 Jahren.',
    arrivalBadge: 'Ankunft & Pünktlichkeit',
    arrivalTitle: '5 Minuten vor dem Termin erscheinen',
    arrivalDesc: 'Verspätungen über 10 Minuten können zu einer verkürzten Session (ohne Erstattung) oder Umbuchungsgebühren führen.',
    natureBadge: 'Art der Leistung',
    natureTitle: 'Erlebnis- und Trainings-Simulatorzentrum',
    natureDesc: 'Die Dauer beinhaltet das Briefing im Cockpit. Das Zentrum bietet Freizeit-Flugerlebnisse und professionelle Simulator-Vorbereitung, verleiht jedoch keine anerkannten Flugstunden oder Pilotenlizenzen.',
    contactQuestion: 'Fragen zu den Regeln oder zu einer bestehenden Buchung?',
    privacyLink: 'Datenschutzerklärung ansehen →',
  },
};

export const PRIVACY_PAGE_COPY: Record<LegalLanguage, PrivacyPageCopy> = {
  en: {
    badge: 'OFFICIAL PRIVACY & COOKIE POLICY',
    title: 'Privacy & Cookie Policy — SimDream Israel',
    legalLine: LEGAL_LINES.en,
    address: `Address: ${address.streetEn}, ${address.cityEn} | Privacy Contact: ${contact.email}`,
    versionLabel: 'Version',
    tocLabel: 'Contents',
    loading: 'Loading the full text…',
    contactOfficer: 'Privacy & Data Protection Contact',
    rulesLink: 'View Facility Rules & Terms →',
  },
  he: PRIVACY_PAGE_COPY_HE,
  ru: {
    badge: 'ПОЛИТИКА КОНФИДЕНЦИАЛЬНОСТИ И COOKIE · SIMDREAM ISRAEL',
    title: 'Политика конфиденциальности и файлы cookie — SimDream Israel',
    legalLine: LEGAL_LINES.ru,
    address: `Адрес: ул. Гершона Шаца, 36, Тель-Авив-Яффо, 6701772, Израиль | По вопросам конфиденциальности: ${contact.email}`,
    versionLabel: 'Версия',
    tocLabel: 'Содержание',
    loading: 'Загрузка полного текста…',
    contactOfficer: 'Ответственный за защиту персональных данных',
    rulesLink: 'Правила и условия посещения →',
  },
  fr: {
    badge: 'POLITIQUE DE CONFIDENTIALITÉ & COOKIES • SIMDREAM ISRAEL',
    title: 'Protection des Données et Confidentialité — SimDream Israel',
    legalLine: LEGAL_LINES.fr,
    address: `Adresse : ${address.streetEn}, Tel Aviv | Contact : ${contact.email}`,
    versionLabel: 'Version',
    tocLabel: 'Sommaire',
    loading: 'Chargement du texte complet…',
    contactOfficer: 'Contact protection des données',
    rulesLink: 'Consulter le règlement intérieur →',
  },
  ar: {
    badge: 'سياسة الخصوصية وملفات تعريف الارتباط • SIMDREAM ISRAEL',
    title: 'سياسة الخصوصية وأمان البيانات — سيم دريم إسرائيل',
    legalLine: LEGAL_LINES.ar,
    address: `العنوان: ${address.streetEn}، تل أبيب | بريد الخصوصية: ${contact.email}`,
    versionLabel: 'الإصدار',
    tocLabel: 'المحتويات',
    loading: 'جارٍ تحميل النص الكامل…',
    contactOfficer: 'التواصل بشأن حماية البيانات والخصوصية',
    rulesLink: 'عرض اللائحة الرسمية وشروط الاستخدام ←',
  },
  es: {
    badge: 'POLÍTICA OFICIAL DE PRIVACIDAD Y COOKIES • SIMDREAM ISRAEL',
    title: 'Política de privacidad y cookies — SimDream Israel',
    legalLine: LEGAL_LINES.es,
    address: `Dirección: ${address.streetEn}, ${address.cityEn} | Privacidad: ${contact.email}`,
    versionLabel: 'Versión',
    tocLabel: 'Contenido',
    loading: 'Cargando el texto completo…',
    contactOfficer: 'Contacto de privacidad y protección de datos',
    rulesLink: 'Ver normas y condiciones del centro →',
  },
  de: {
    badge: 'OFFIZIELLE DATENSCHUTZ- & COOKIE-RICHTLINIE • SIMDREAM ISRAEL',
    title: 'Datenschutz- & Cookie-Richtlinie — SimDream Israel',
    legalLine: LEGAL_LINES.de,
    address: `Adresse: ${address.streetEn}, ${address.cityEn} | Datenschutz: ${contact.email}`,
    versionLabel: 'Version',
    tocLabel: 'Inhalt',
    loading: 'Vollständiger Text wird geladen…',
    contactOfficer: 'Kontakt für Datenschutz und Datensicherheit',
    rulesLink: 'Nutzungsbedingungen & Regeln ansehen →',
  },
};
