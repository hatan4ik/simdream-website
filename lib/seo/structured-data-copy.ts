import { FACILITY_INFO } from '@/lib/config/facility-info';
import type { Language } from '@/lib/i18n/languages';

interface StructuredDataLocaleCopy {
  websiteName: string;
  websiteAlternateNames: readonly string[];
  businessDescription: string;
  consumerCatalogName: string;
  proCatalogName: string;
  corporateCatalogName: string;
  copyrightNotice: string;
}

const { streetEn, streetHe } = FACILITY_INFO.address;
const { minimumAgeYears: minAge, maxJumpseatGuests: maxGuests } = FACILITY_INFO.requirements;
const { companyRegistrationNumber: regNo, legalNameEn, legalNameHe } = FACILITY_INFO;

/**
 * Localized Schema.org entity copy for all 7 languages (AGENTS.md §8).
 * Keeps `lib/seo/structured-data.ts` free of `lib/i18n/translations.ts` imports
 * (`tests/unit/worker-bundle-rules.test.ts`) and derives every fact from `FACILITY_INFO`.
 */
export const STRUCTURED_DATA_COPY: Record<Language, StructuredDataLocaleCopy> = {
  he: {
    websiteName: 'סימדרים',
    websiteAlternateNames: ['סימדרים ישראל', 'SimDream', 'SimDream Israel'],
    businessDescription:
      `סימולטור טיסה בואינג 737 MAX בקנה מידה 1:1 בלב תל אביב (${streetHe}) בהדרכה אישית 1-על-1 עם טייסים ומדריכי טיסה בעלי רישיון. ` +
      `מתאים מגיל ${minAge}+ ללא ניסיון קודם, למשפחות, מתנות, אימון חרדת טיסה והכנה למיוני טייסים, עם עד ${maxGuests} אורחים חינם בקוקפיט.`,
    consumerCatalogName: 'חבילות סימולטור טיסה בואינג 737 MAX',
    proCatalogName: 'הדרכה מקצועית לטייסים והכנה למיוני חברות תעופה (PRO)',
    corporateCatalogName: 'סדנאות CRM ומנהיגות לארגונים בקוקפיט בואינג 737 MAX',
    copyrightNotice:
      `כל הזכויות שמורות ל-${legalNameHe} (ח.פ. ${regNo}). מסלולי הטיסה, מבני החבילות, הסילבוסים, העיצובים והתכנים בשבע השפות הם קניין רוחני בלעדי; כל שימוש ללא אישור מראש ובכתב אסור על פי דין.`,
  },
  en: {
    websiteName: 'SimDream',
    websiteAlternateNames: ['SimDream Israel', 'SimDream Tel Aviv'],
    businessDescription:
      `Experience flying a 1:1 scale Boeing 737 MAX cockpit in central Tel Aviv (${streetEn}) alongside licensed pilot instructor instructors. ` +
      `Suitable for ages ${minAge}+, first-time flyers, families, aviation enthusiasts, gifts, and non-clinical fear-of-flying coaching, with up to ${maxGuests} free cockpit guests.`,
    consumerCatalogName: 'Boeing 737 MAX Flight Simulator Packages',
    proCatalogName: 'Airline Interview & Assessment Preparation (PRO)',
    corporateCatalogName: 'Corporate CRM Leadership Workshops',
    copyrightNotice:
      `All rights reserved to ${legalNameEn} (Reg. No. ${regNo}). All curated flight routes, package structures, curricula, designs, and 7-language copy are proprietary IP; unauthorized use without prior written permission is prohibited by law.`,
  },
  ru: {
    websiteName: 'SimDream',
    websiteAlternateNames: ['SimDream Израиль', 'Сим Дрим'],
    businessDescription:
      `Полноразмерный авиасимулятор Boeing 737 MAX 1:1 в центре Тель-Авива (ул. Гершона Шаца, 36) с лицензированными пилотами-инструкторами авиалайнеров. ` +
      `Подходит от ${minAge} лет без опыта, для семей, подарков, преодоления аэрофобии и подготовки пилотов, до ${maxGuests} гостей в кабине бесплатно.`,
    consumerCatalogName: 'Программы полётов на симуляторе Boeing 737 MAX',
    proCatalogName: 'Профессиональная подготовка пилотов к отбору в авиакомпании (PRO)',
    corporateCatalogName: 'Корпоративные тренинги CRM для руководителей и команд',
    copyrightNotice:
      `Все права принадлежат ${legalNameEn} (рег. № ${regNo}). Авторские маршруты полётов, структура пакетов, учебные программы, дизайн и тексты на семи языках являются интеллектуальной собственностью; использование без письменного разрешения запрещено законом.`,
  },
  fr: {
    websiteName: 'SimDream',
    websiteAlternateNames: ['SimDream Israël'],
    businessDescription:
      `Simulateur de vol Boeing 737 MAX à l’échelle 1:1 au cœur de Tel-Aviv (${streetEn}), encadré individuellement par un pilote breveté actif. ` +
      `Dès ${minAge} ans sans expérience, pour familles, cadeaux, accompagnement peur de l’avion et sélection pilotes, jusqu’à ${maxGuests} invités gratuits.`,
    consumerCatalogName: 'Formules de vol simulateur Boeing 737 MAX',
    proCatalogName: 'Préparation aux sélections compagnies aériennes (PRO)',
    corporateCatalogName: 'Ateliers corporate CRM et leadership en cockpit',
    copyrightNotice:
      `Tous droits réservés à ${legalNameEn} (n° ${regNo}). Les itinéraires de vol, formules, programmes, designs et textes en sept langues sont une propriété intellectuelle exclusive ; toute utilisation sans autorisation écrite préalable est interdite par la loi.`,
  },
  ar: {
    websiteName: 'SimDream',
    websiteAlternateNames: ['SimDream إسرائيل', 'سيم دريم'],
    businessDescription:
      `محاكي طيران Boeing 737 MAX بمقياس 1:1 في وسط تل أبيب (${streetEn}) مع قباطنة طيران نشطين. ` +
      `مناسب من عمر ${minAge}+ دون خبرة سابقة، للعائلات والهدايا وإرشاد الخوف من الطيران وتدريب الطيارين، مع حتى ${maxGuests} ضيوف مجاناً في القمرة.`,
    consumerCatalogName: 'باقات محاكي طيران Boeing 737 MAX',
    proCatalogName: 'تدريب الطيارين والتحضير لاختبارات شركات الطيران (PRO)',
    corporateCatalogName: 'ورش عمل CRM والقيادة للشركات في قمرة القيادة',
    copyrightNotice:
      `جميع الحقوق محفوظة لشركة ${legalNameEn} (رقم التسجيل ${regNo}). مسارات الطيران وهيكليات الباقات والمناهج والتصاميم والنصوص بسبع لغات هي ملكية فكرية حصرية؛ يُحظر قانوناً أي استخدام دون إذن خطي مسبق.`,
  },
  es: {
    websiteName: 'SimDream',
    websiteAlternateNames: ['SimDream Israel'],
    businessDescription:
      `Simulador de vuelo Boeing 737 MAX a escala 1:1 en el centro de Tel Aviv (${streetEn}) con capitanes de aerolínea en activo. ` +
      `Desde ${minAge} años sin experiencia previa, para familias, regalos, miedo a volar y preparación de pilotos, con hasta ${maxGuests} acompañantes gratis.`,
    consumerCatalogName: 'Paquetes de simulador de vuelo Boeing 737 MAX',
    proCatalogName: 'Preparación de entrevistas y pruebas de aerolínea (PRO)',
    corporateCatalogName: 'Talleres corporativos de liderazgo CRM en cabina',
    copyrightNotice:
      `Todos los derechos reservados a ${legalNameEn} (Reg. N.º ${regNo}). Las rutas de vuelo, estructuras de paquetes, temarios, diseños y textos en siete idiomas son propiedad intelectual exclusiva; cualquier uso sin autorización previa por escrito está prohibido por la ley.`,
  },
  de: {
    websiteName: 'SimDream',
    websiteAlternateNames: ['SimDream Israel'],
    businessDescription:
      `1:1 Boeing 737 MAX Flugsimulator im Herzen von Tel Aviv (${streetEn}) mit erfahrenen Piloten & Instruktoren. ` +
      `Geeignet ab ${minAge} Jahren ohne Vorkenntnisse für Familien, Geschenke, Flugangst-Coaching und Piloten-Assessments, bis zu ${maxGuests} Begleitpersonen gratis.`,
    consumerCatalogName: 'Boeing 737 MAX Flugsimulator-Pakete',
    proCatalogName: 'Professionelle Airline-Assessment-Vorbereitung (PRO)',
    corporateCatalogName: 'Corporate CRM-Leadership-Workshops im Cockpit',
    copyrightNotice:
      `Alle Rechte vorbehalten: ${legalNameEn} (Reg.-Nr. ${regNo}). Kuratierte Flugrouten, Paketstrukturen, Lehrpläne, Designs und Texte in sieben Sprachen sind geistiges Eigentum; jede Nutzung ohne vorherige schriftliche Genehmigung ist gesetzlich untersagt.`,
  },
};

export const MULTILINGUAL_ALTERNATE_NAMES = [
  'SimDream',
  'סימדרים',
  'Sim Dream',
  'סים דרים',
  'Sim Dream LTD',
  FACILITY_INFO.legalNameEn,
  'סימדרים ישראל - סימולטור טיסה בואינג 737',
  FACILITY_INFO.legalNameHe,
  'Сим Дрим Израиль — авиасимулятор Boeing 737 MAX',
  'سيم دريم إسرائيل — محاكي طيران Boeing 737 MAX',
] as const;
