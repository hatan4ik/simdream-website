import type { Language } from '@/lib/i18n/languages';
import { SEO_COPY_AR } from './ar';
import { SEO_COPY_DE } from './de';
import { SEO_COPY_EN } from './en';
import { SEO_COPY_ES } from './es';
import { SEO_COPY_FR } from './fr';
import { SEO_COPY_HE } from './he';
import { SEO_COPY_RU } from './ru';
import type { LocaleSeoDictionary, SeoPageKey } from './types';

export { SEO_REGISTRY_FACTS, type LocaleSeoDictionary, type LocalizedPageSeoEntry, type SeoPageKey } from './types';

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
  he: 'סים דרים ישראל — מרכז סימולטור טיסה בואינג 737 MAX',
  en: 'Sim Dream Israel — Boeing 737 MAX Flight Simulator Center',
  ru: 'Sim Dream Израиль — Центр авиасимулятора Boeing 737 MAX',
  fr: 'Sim Dream Israël — Centre de simulateur de vol Boeing 737 MAX',
  ar: 'Sim Dream إسرائيل — مركز محاكي طيران Boeing 737 MAX',
  es: 'Sim Dream Israel — Centro de simulador de vuelo Boeing 737 MAX',
  de: 'Sim Dream Israel — Boeing 737 MAX Flugsimulator-Zentrum',
};

export interface OgImageSpec {
  path: string;
  width: number;
  height: number;
  alt: Record<Language, string>;
}

const COCKPIT_ALPINE_IMAGE: OgImageSpec = {
  path: '/media/cockpit/alpine-approach.webp',
  width: 1600,
  height: 901,
  alt: {
    he: 'קוקפיט סימולטור בואינג 737 MAX 1:1 של Sim Dream בתל אביב',
    en: 'Sim Dream 1:1 Boeing 737 MAX flight simulator cockpit in Tel Aviv',
    ru: 'Кабина авиасимулятора Boeing 737 MAX 1:1 Sim Dream в Тель-Авиве',
    fr: 'Cockpit du simulateur de vol Boeing 737 MAX 1:1 Sim Dream à Tel-Aviv',
    ar: 'قمرة قيادة محاكي Boeing 737 MAX بمقياس 1:1 في Sim Dream تل أبيب',
    es: 'Cabina del simulador de vuelo Boeing 737 MAX 1:1 de Sim Dream en Tel Aviv',
    de: '1:1 Boeing 737 MAX Flugsimulator-Cockpit von Sim Dream in Tel Aviv',
  },
};

const COCKPIT_MENTORSHIP_IMAGE: OgImageSpec = {
  path: '/media/cockpit/captain-mentorship.webp',
  width: 1200,
  height: 900,
  alt: {
    he: 'הדרכה אישית 1-על-1 עם קברניט בתא הטייס של בואינג 737 MAX בתל אביב',
    en: '1-on-1 airline captain mentorship inside the Boeing 737 MAX cockpit in Tel Aviv',
    ru: 'Индивидуальное сопровождение капитана в кабине Boeing 737 MAX в Тель-Авиве',
    fr: 'Accompagnement individuel par un commandant dans le cockpit Boeing 737 MAX à Tel-Aviv',
    ar: 'إرشاد فردي من قبطان طيران داخل قمرة Boeing 737 MAX في تل أبيب',
    es: 'Acompañamiento 1 a 1 con capitán de aerolínea en la cabina Boeing 737 MAX en Tel Aviv',
    de: '1:1-Betreuung durch einen Airline-Kapitän im Boeing 737 MAX Cockpit in Tel Aviv',
  },
};

const COCKPIT_DAYLIGHT_IMAGE: OgImageSpec = {
  path: '/media/cockpit/captain-seat-daylight.webp',
  width: 1200,
  height: 900,
  alt: {
    he: 'מושב הקברניט המואר בסימולטור בואינג 737 MAX של Sim Dream בתל אביב',
    en: 'Bright Captain’s seat view inside the Sim Dream Boeing 737 MAX cockpit in Tel Aviv',
    ru: 'Светлая кабина Boeing 737 MAX Sim Dream в Тель-Авиве',
    fr: 'Siège commandant lumineux du simulateur Boeing 737 MAX Sim Dream à Tel-Aviv',
    ar: 'مقعد القبطان المضيء داخل محاكي Boeing 737 MAX في Sim Dream تل أبيب',
    es: 'Cabina luminosa del simulador Boeing 737 MAX de Sim Dream en Tel Aviv',
    de: 'Helles Cockpit des Boeing 737 MAX Simulators von Sim Dream in Tel Aviv',
  },
};

export const OG_IMAGE_BY_PAGE: Record<SeoPageKey, OgImageSpec> = {
  home: COCKPIT_ALPINE_IMAGE,
  book: COCKPIT_ALPINE_IMAGE,
  experiences: COCKPIT_ALPINE_IMAGE,
  subscriptions: COCKPIT_MENTORSHIP_IMAGE,
  offers: COCKPIT_ALPINE_IMAGE,
  crewClub: COCKPIT_MENTORSHIP_IMAGE,
  blog: COCKPIT_ALPINE_IMAGE,
  about: COCKPIT_MENTORSHIP_IMAGE,
  pro: COCKPIT_ALPINE_IMAGE,
  groundSchool: COCKPIT_MENTORSHIP_IMAGE,
  fearOfFlying: COCKPIT_DAYLIGHT_IMAGE,
  workshops: COCKPIT_MENTORSHIP_IMAGE,
  vouchers: COCKPIT_DAYLIGHT_IMAGE,
  contact: COCKPIT_ALPINE_IMAGE,
  rules: COCKPIT_ALPINE_IMAGE,
  privacy: COCKPIT_ALPINE_IMAGE,
};
