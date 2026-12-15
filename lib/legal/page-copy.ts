import { FACILITY_INFO } from '@/lib/config/facility-info';
import type { LegalLanguage } from './types';

/**
 * Interface copy of the `/rules` and `/privacy-policy` pages (header, highlight cards, notices,
 * table-of-contents label, contact box) in all seven languages. The long clause text is not here:
 * it lives in `lib/legal/content/*` and is loaded per language.
 */

export interface RulesPageCopy {
  badge: string;
  title: string;
  /** Legal entity name(s) and registration number, in the script of the page language. */
  legalLine: string;
  address: string;
  versionLabel: string;
  tocLabel: string;
  loading: string;
  /** Shown to non-Hebrew visitors explaining Clause 23.5 on how language versions are construed. */
  translationNotice: string | null;
  ageBadge: string;
  ageTitle: string;
  ageDesc: string;
  arrivalBadge: string;
  arrivalTitle: string;
  arrivalDesc: string;
  natureBadge: string;
  natureTitle: string;
  natureDesc: string;
  contactQuestion: string;
  privacyLink: string;
}

export interface PrivacyPageCopy {
  badge: string;
  title: string;
  /** Legal entity name(s) and registration number, in the script of the page language. */
  legalLine: string;
  address: string;
  versionLabel: string;
  tocLabel: string;
  loading: string;
  contactOfficer: string;
  rulesLink: string;
}

const { companyRegistrationNumber: REG, legalNameHe, legalNameEn, address, contact } = FACILITY_INFO;

/** The Hebrew name appears only on the Hebrew page; every other language shows the Latin-script legal name. */
const legalLineHe = `${legalNameHe} • ${legalNameEn} • ח.פ. ${REG}`;
const legalLineLatin = `${legalNameEn} • Reg. ${REG}`;
const legalLineRu = `${legalNameEn} • Рег. номер: ${REG}`;
const legalLineFr = `${legalNameEn} • N° d'enregistrement : ${REG}`;
const legalLineAr = `${legalNameEn} • رقم التسجيل: ${REG}`;
const legalLineEs = `${legalNameEn} • Registro: ${REG}`;
const legalLineDe = `${legalNameEn} • Reg.-Nr.: ${REG}`;
const LEGAL_LINES = { he: legalLineHe, en: legalLineLatin, ru: legalLineRu, fr: legalLineFr, ar: legalLineAr, es: legalLineEs, de: legalLineDe };

export const RULES_PAGE_COPY: Record<LegalLanguage, RulesPageCopy> = {
  en: {
    badge: 'OFFICIAL FACILITY RULES & TERMS OF USE',
    title: 'Facility Rules, Terms & Conditions — Sim Dream Israel',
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
    arrivalTitle: 'Arrive 5 Minutes Before Slot',
    arrivalDesc:
      'Delays over 10 minutes may result in a shortened session (without refund for lost time) or rescheduling fees.',
    natureBadge: 'Nature of Service',
    natureTitle: 'Experiential & Training Simulator Facility',
    natureDesc:
      'Session duration includes pre-flight briefing. The facility provides recreational experiences and professional simulator preparation; it does not grant aviation authority flight hours or pilot licensing.',
    contactQuestion: 'Questions Regarding Facility Rules or an Existing Booking?',
    privacyLink: 'View Privacy Policy →',
  },
  he: {
    badge: 'תקנון ותנאי שימוש רשמיים • SIM DREAM ISRAEL',
    title: 'תקנון ותנאי שימוש – סימדרים ישראל',
    legalLine: LEGAL_LINES.he,
    address: `כתובת המרכז: ${address.streetHe}, ${address.cityHe} | אתרים רשמיים: www.simdream.co.il, gift.simdream.co.il`,
    versionLabel: 'גרסה',
    tocLabel: 'תוכן העניינים',
    loading: 'טוען את הנוסח המלא…',
    translationNotice: null,
    ageBadge: 'גילאים וליווי מבוגר',
    ageTitle: 'כניסה לסימולטור מגיל 10+',
    ageDesc: 'ילדים בגילאי 10–15 מחויבים בליווי מבוגר. ביצוע הזמנה ותשלום באתר מגיל 18 ומעלה.',
    arrivalBadge: 'הגעה ואיחורים',
    arrivalTitle: 'הגעה 5 דקות לפני תחילת הסשן',
    arrivalDesc:
      'איחור העולה על 10 דקות עלול לגרור קיצור של זמן הסשן (ללא החזר כספי) או דחיית המועד בכפוף לדמי שינוי.',
    natureBadge: 'אופי השירות והתדריך',
    natureTitle: 'מרכז סימולציית טיסה חווייתי ומקצועי',
    natureDesc:
      'משך השירות כולל תדריך מקדים בתא הטייס. המרכז מספק חוויות טיסה והכנה מקצועית בסימולטור, ואינו מעניק שעות טיסה מוכרות או רישוי תעופתי.',
    contactQuestion: 'שאלות לגבי התקנון או הזמנה קיימת?',
    privacyLink: 'למדיניות הפרטיות ←',
  },
  ru: {
    badge: 'ОФИЦИАЛЬНЫЙ РЕГЛАМЕНТ И ПРАВИЛА • SIM DREAM ISRAEL',
    title: 'Правила и условия посещения — Sim Dream Israel',
    legalLine: LEGAL_LINES.ru,
    address: `Адрес: ${address.streetEn}, Тель-Авив | Официальные сайты: www.simdream.co.il, gift.simdream.co.il`,
    versionLabel: 'Версия',
    tocLabel: 'Содержание',
    loading: 'Загрузка полного текста…',
    translationNotice:
      'Настоящий перевод предназначен для удобного ознакомления с условиями договора. Согласно пункту 23.5, любые расхождения между языковыми версиями оцениваются с учётом условий, представленных потребителю, обстоятельств заключения договора и применимого права, и не могут использоваться для лишения потребителя права, которое было ему представлено или обещано.',
    ageBadge: 'Возрастные ограничения',
    ageTitle: 'Вход в симулятор: от 10 лет и старше',
    ageDesc: 'Посетители от 10 до 15 лет допускаются в сопровождении взрослого. Онлайн-бронирование — с 18 лет.',
    arrivalBadge: 'Время прибытия',
    arrivalTitle: 'Прибытие за 5 минут до начала сессии',
    arrivalDesc:
      'Опоздание более чем на 10 минут может привести к сокращению времени сессии или переносу слота.',
    natureBadge: 'Формат услуги',
    natureTitle: 'Центр развлекательной и профессиональной симуляции',
    natureDesc:
      'Включает предполётный брифинг. Центр предлагает развлекательные полёты и профессиональную подготовку на симуляторе, но не засчитывает лётные часы и не выдаёт авиационных лицензий.',
    contactQuestion: 'Вопросы по регламенту посещения или существующей брони?',
    privacyLink: 'Политика конфиденциальности →',
  },
  fr: {
    badge: 'RÈGLEMENT OFFICIEL DU CENTRE • SIM DREAM ISRAEL',
    title: 'Règlement Intérieur et Conditions Générales — Sim Dream Israel',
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
    badge: 'اللائحة الرسمية وشروط الاستخدام • SIM DREAM ISRAEL',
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
    badge: 'NORMAS OFICIALES Y CONDICIONES DE USO • SIM DREAM ISRAEL',
    title: 'Normas del centro y condiciones de uso — Sim Dream Israel',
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
    badge: 'OFFIZIELLE NUTZUNGSBEDINGUNGEN & REGELN • SIM DREAM ISRAEL',
    title: 'Hausordnung & Nutzungsbedingungen — Sim Dream Israel',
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
    title: 'Privacy & Cookie Policy — Sim Dream Israel',
    legalLine: LEGAL_LINES.en,
    address: `Address: ${address.streetEn}, ${address.cityEn} | Privacy Contact: ${contact.email}`,
    versionLabel: 'Version',
    tocLabel: 'Contents',
    loading: 'Loading the full text…',
    contactOfficer: 'Privacy & Data Protection Contact',
    rulesLink: 'View Facility Rules & Terms →',
  },
  he: {
    badge: 'מדיניות פרטיות וקובצי COOKIE • SIM DREAM ISRAEL',
    title: 'מדיניות פרטיות ואבטחת מידע – סימדרים ישראל',
    legalLine: LEGAL_LINES.he,
    address: `כתובת: ${address.streetHe}, ${address.cityHe} | דוא״ל פרטיות: ${contact.email}`,
    versionLabel: 'גרסה',
    tocLabel: 'תוכן העניינים',
    loading: 'טוען את הנוסח המלא…',
    contactOfficer: 'יצירת קשר בנושאי פרטיות ואבטחת מידע',
    rulesLink: 'לתקנון ותנאי השימוש ←',
  },
  ru: {
    badge: 'ПОЛИТИКА КОНФИДЕНЦИАЛЬНОСТИ И COOKIE • SIM DREAM ISRAEL',
    title: 'Политика конфиденциальности и защита данных — Sim Dream Israel',
    legalLine: LEGAL_LINES.ru,
    address: `Адрес: ${address.streetEn}, Тель-Авив | Контакт по данным: ${contact.email}`,
    versionLabel: 'Версия',
    tocLabel: 'Содержание',
    loading: 'Загрузка полного текста…',
    contactOfficer: 'Служба защиты персональных данных',
    rulesLink: 'Регламент и правила посещения →',
  },
  fr: {
    badge: 'POLITIQUE DE CONFIDENTIALITÉ & COOKIES • SIM DREAM ISRAEL',
    title: 'Protection des Données et Confidentialité — Sim Dream Israel',
    legalLine: LEGAL_LINES.fr,
    address: `Adresse : ${address.streetEn}, Tel Aviv | Contact : ${contact.email}`,
    versionLabel: 'Version',
    tocLabel: 'Sommaire',
    loading: 'Chargement du texte complet…',
    contactOfficer: 'Contact protection des données',
    rulesLink: 'Consulter le règlement intérieur →',
  },
  ar: {
    badge: 'سياسة الخصوصية وملفات تعريف الارتباط • SIM DREAM ISRAEL',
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
    badge: 'POLÍTICA OFICIAL DE PRIVACIDAD Y COOKIES • SIM DREAM ISRAEL',
    title: 'Política de privacidad y cookies — Sim Dream Israel',
    legalLine: LEGAL_LINES.es,
    address: `Dirección: ${address.streetEn}, ${address.cityEn} | Privacidad: ${contact.email}`,
    versionLabel: 'Versión',
    tocLabel: 'Contenido',
    loading: 'Cargando el texto completo…',
    contactOfficer: 'Contacto de privacidad y protección de datos',
    rulesLink: 'Ver normas y condiciones del centro →',
  },
  de: {
    badge: 'OFFIZIELLE DATENSCHUTZ- & COOKIE-RICHTLINIE • SIM DREAM ISRAEL',
    title: 'Datenschutz- & Cookie-Richtlinie — Sim Dream Israel',
    legalLine: LEGAL_LINES.de,
    address: `Adresse: ${address.streetEn}, ${address.cityEn} | Datenschutz: ${contact.email}`,
    versionLabel: 'Version',
    tocLabel: 'Inhalt',
    loading: 'Vollständiger Text wird geladen…',
    contactOfficer: 'Kontakt für Datenschutz und Datensicherheit',
    rulesLink: 'Nutzungsbedingungen & Regeln ansehen →',
  },
};
