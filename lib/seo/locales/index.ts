import type { Language } from '@/lib/i18n/languages';
import { SEO_COPY_AR } from './ar';
import { SEO_COPY_DE } from './de';
import { SEO_COPY_EN } from './en';
import { SEO_COPY_ES } from './es';
import { SEO_COPY_FR } from './fr';
import { SEO_COPY_HE } from './he';
import { SEO_COPY_RU } from './ru';
import type { LocaleSeoDictionary, SeoPageKey } from './types';

export { SEO_REGISTRY_FACTS, type LocaleSeoDictionary, type SeoPageKey } from './types';

export const LOCALIZED_SEO_COPY: Record<Language, LocaleSeoDictionary> = {
  he: SEO_COPY_HE,
  en: SEO_COPY_EN,
  ru: SEO_COPY_RU,
  fr: SEO_COPY_FR,
  ar: SEO_COPY_AR,
  es: SEO_COPY_ES,
  de: SEO_COPY_DE,
};

export const OG_LOCALE_BY_LANGUAGE: Record<Language, string> = {
  he: 'he_IL',
  en: 'en_US',
  ru: 'ru_RU',
  fr: 'fr_FR',
  ar: 'ar_IL',
  es: 'es_ES',
  de: 'de_DE',
};

export const SITE_NAME_BY_LANGUAGE: Record<Language, string> = {
  he: 'סימדרים',
  en: 'SimDream',
  ru: 'SimDream',
  fr: 'SimDream',
  ar: 'SimDream',
  es: 'SimDream',
  de: 'SimDream',
};

interface OgImageSpec {
  path: string;
  width: number;
  height: number;
  alt: Record<Language, string>;
}

const COCKPIT_ALPINE_IMAGE: OgImageSpec = {
  path: '/media/og/alpine-approach.jpg',
  width: 1200,
  height: 630,
  alt: {
    he: 'קוקפיט סימולטור בואינג 737 MAX 1:1 של סימדרים בתל אביב',
    en: 'SimDream 1:1 Boeing 737 MAX flight simulator cockpit in Tel Aviv',
    ru: 'Кабина авиасимулятора Boeing 737 MAX 1:1 SimDream в Тель-Авиве',
    fr: 'Cockpit du simulateur de vol Boeing 737 MAX 1:1 SimDream à Tel-Aviv',
    ar: 'قمرة قيادة محاكي Boeing 737 MAX بمقياس 1:1 في SimDream تل أبيب',
    es: 'Cabina del simulador de vuelo Boeing 737 MAX 1:1 de SimDream en Tel Aviv',
    de: '1:1 Boeing 737 MAX Flugsimulator-Cockpit von SimDream in Tel Aviv',
  },
};

const COCKPIT_MENTORSHIP_IMAGE: OgImageSpec = {
  path: '/media/og/captain-mentorship.jpg',
  width: 1200,
  height: 630,
  alt: {
    he: 'הדרכה אישית 1-על-1 עם טייס מדריך בתא הטייס של בואינג 737 MAX בתל אביב',
    en: '1-on-1 licensed pilot instructor mentorship inside the Boeing 737 MAX cockpit in Tel Aviv',
    ru: 'Индивидуальное сопровождение капитана в кабине Boeing 737 MAX в Тель-Авиве',
    fr: 'Accompagnement individuel par un commandant dans le cockpit Boeing 737 MAX à Tel-Aviv',
    ar: 'إرشاد فردي من طيار مرخص داخل قمرة Boeing 737 MAX في تل أبيب',
    es: 'Acompañamiento 1 a 1 con piloto instructor con licencia en la cabina Boeing 737 MAX en Tel Aviv',
    de: '1:1-Betreuung durch einen lizenzierten Piloten und Fluglehrer im Boeing 737 MAX Cockpit in Tel Aviv',
  },
};

const COCKPIT_DAYLIGHT_IMAGE: OgImageSpec = {
  path: '/media/og/captain-seat-daylight.jpg',
  width: 1200,
  height: 630,
  alt: {
    he: 'מושב הקברניט המואר בסימולטור בואינג 737 MAX של סימדרים בתל אביב',
    en: 'Bright Captain’s seat view inside the SimDream Boeing 737 MAX cockpit in Tel Aviv',
    ru: 'Светлая кабина Boeing 737 MAX SimDream в Тель-Авиве',
    fr: 'Siège commandant lumineux du simulateur Boeing 737 MAX SimDream à Tel-Aviv',
    ar: 'مقعد القبطان المضيء داخل محاكي Boeing 737 MAX في SimDream تل أبيب',
    es: 'Cabina luminosa del simulador Boeing 737 MAX de SimDream en Tel Aviv',
    de: 'Helles Cockpit des Boeing 737 MAX Simulators von SimDream in Tel Aviv',
  },
};

const PRO_IFR_IMAGE: OgImageSpec = {
  path: '/media/og/pro-ifr.jpg',
  width: 1200,
  height: 630,
  alt: {
    he: 'גישת מכשירים ILS למסלול גשום — הכנה למיוני טייסים PRO בסימדרים תל אביב',
    en: 'Low-visibility ILS runway approach — SimDream PRO airline screening preparation in Tel Aviv',
    ru: 'Заход по приборам ILS на полосу — подготовка пилотов PRO в SimDream Тель-Авив',
    fr: 'Approche aux instruments ILS — préparation aux sélections pilotes SimDream PRO à Tel-Aviv',
    ar: 'اقتراب آلي ILS نحو المدرج — تحضير اختبارات الطيارين SimDream PRO في تل أبيب',
    es: 'Aproximación instrumental ILS — preparación de aerolíneas SimDream PRO en Tel Aviv',
    de: 'Instrumentenanflug ILS auf die Landebahn — Airline-Assessment-Training SimDream PRO in Tel Aviv',
  },
};

const WORLD_TRIOS_IMAGE: OgImageSpec = {
  path: '/media/og/world-trios.jpg',
  width: 1200,
  height: 630,
  alt: {
    he: 'מסלול נחיתה אלפיני — 39 שלישיות שדות בעולם בסימולטור סימדרים תל אביב',
    en: 'Alpine mountain runway — 39 curated World Trio simulator routes at SimDream Tel Aviv',
    ru: 'Альпийская полоса в горах — 39 мировых троек аэропортов в авиасимуляторе SimDream',
    fr: 'Piste alpine en montagne — 39 trios d’aéroports mondiaux chez SimDream Tel-Aviv',
    ar: 'مدرج جبلي في الألب — 39 مسار ثلاثيات مطارات عالمية في محاكي SimDream تل أبيب',
    es: 'Pista alpina entre montañas — 39 tríos de aeropuertos mundiales en SimDream Tel Aviv',
    de: 'Alpiner Gebirgsflugplatz — 39 kuratierte Welt-Trio-Routen im SimDream Simulator Tel Aviv',
  },
};

const WORLD_TOUR_IMAGE: OgImageSpec = {
  path: '/media/og/world-tour.jpg',
  width: 1200,
  height: 630,
  alt: {
    he: 'טיסה מעל איים באוקיינוס — מסלולי טיסה ומנוי מסביב לעולם ב-80 יום בסימדרים',
    en: 'Oceanic island approach — SimDream multi-session Flight Tracks & 80-Day World Tour',
    ru: 'Полёт над островами океана — лётные абонементы и кругосветный тур SimDream',
    fr: 'Survol d’îles océaniques — parcours de vol et Tour du Monde SimDream à Tel-Aviv',
    ar: 'تحليق فوق جزر المحيط — مسارات الطيران وجولة حول العالم في SimDream تل أبيب',
    es: 'Vuelo sobre islas oceánicas — programas de vuelo y Vuelta al Mundo SimDream',
    de: 'Flug über Ozeaninseln — SimDream Flugprogramme und Weltreise in 80 Tagen',
  },
};

const CREW_CLUB_IMAGE: OgImageSpec = {
  path: '/media/og/crew-club.jpg',
  width: 1200,
  height: 630,
  alt: {
    he: 'יומן טיסה, עט וכנפי צוות — מועדון הצוות SimDream Crew Club בתל אביב',
    en: 'Pilot logbook and crew wings — SimDream Crew Club loyalty points and ranks in Tel Aviv',
    ru: 'Лётная книжка и крылья экипажа — клуб пилотов SimDream Crew Club в Тель-Авиве',
    fr: 'Carnet de vol et ailes d’équipage — programme fidélité SimDream Crew Club à Tel-Aviv',
    ar: 'سجل الطيران وأجنحة الطاقم — نادي الطاقم SimDream Crew Club في تل أبيب',
    es: 'Cuaderno de vuelo y alas de tripulación — SimDream Crew Club en Tel Aviv',
    de: 'Flugbuch und Crew-Schwingen — SimDream Crew Club Treueprogramm in Tel Aviv',
  },
};

const FLIGHT_JOURNAL_IMAGE: OgImageSpec = {
  path: '/media/og/flight-journal.jpg',
  width: 1200,
  height: 630,
  alt: {
    he: 'שקיעה מעל שכבת העננים — יומן הטיסה ומדריכי תעופה מאת קברניטי סימדרים',
    en: 'Sunset above the cloud deck — SimDream Flight Deck Journal aviation guides by experienced pilot instructors',
    ru: 'Закат над облаками — Бортжурнал SimDream и статьи опытных пилотов-инструкторов',
    fr: 'Coucher de soleil au-dessus des nuages — Journal de bord et guides aviation SimDream',
    ar: 'غروب فوق السحب — يومية قمرة القيادة وأدلة الطيران من قباطنة SimDream',
    es: 'Atardecer sobre las nubes — Diario de cabina y guías de aviación de SimDream',
    de: 'Sonnenuntergang über den Wolken — SimDream Cockpit-Journal von erfahrenen Piloten & Instruktoren',
  },
};

const GROUND_SCHOOL_IMAGE: OgImageSpec = {
  path: '/media/og/ground-school.jpg',
  width: 1200,
  height: 630,
  alt: {
    he: 'מדריך הטיסה הראשי עידן אייזנברג — לימודי קרקע FAA בישראל (PPL, IFR ו-CPL) בסימדרים',
    en: 'Chief Ground Instructor Edan A. Eisenberg — SimDream FAA Ground School in Israel (PPL, IFR, CPL)',
    ru: 'Главный инструктор Эдан Айзенберг — наземная подготовка FAA в Израиле (PPL, IFR, CPL) SimDream',
    fr: 'Instructeur chef Edan A. Eisenberg — École au sol FAA en Israël (PPL, IFR, CPL) chez SimDream',
    ar: 'المدرب الرئيسي عيدان آيزنبرغ — المدرسة الأرضية FAA في إسرائيل (PPL وIFR وCPL) في SimDream',
    es: 'Instructor jefe Edan A. Eisenberg — Escuela en tierra FAA en Israel (PPL, IFR, CPL) en SimDream',
    de: 'Chef-Fluglehrer Edan A. Eisenberg — SimDream FAA Ground School in Israel (PPL, IFR, CPL)',
  },
};

export const OG_IMAGE_BY_PAGE: Record<SeoPageKey, OgImageSpec> = {
  home: COCKPIT_ALPINE_IMAGE,
  book: COCKPIT_ALPINE_IMAGE,
  experiences: WORLD_TRIOS_IMAGE,
  subscriptions: WORLD_TOUR_IMAGE,
  offers: COCKPIT_ALPINE_IMAGE,
  crewClub: CREW_CLUB_IMAGE,
  blog: FLIGHT_JOURNAL_IMAGE,
  about: COCKPIT_MENTORSHIP_IMAGE,
  pro: PRO_IFR_IMAGE,
  groundSchool: GROUND_SCHOOL_IMAGE,
  fearOfFlying: COCKPIT_DAYLIGHT_IMAGE,
  workshops: COCKPIT_MENTORSHIP_IMAGE,
  vouchers: COCKPIT_DAYLIGHT_IMAGE,
  contact: COCKPIT_ALPINE_IMAGE,
  rules: COCKPIT_ALPINE_IMAGE,
  privacy: COCKPIT_ALPINE_IMAGE,
  accessibility: COCKPIT_ALPINE_IMAGE,
};
