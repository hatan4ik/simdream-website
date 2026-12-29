import { FACILITY_INFO } from '@/lib/config/facility-info';
import type { Language } from '@/lib/i18n/languages';
import { localizeInternalHref } from '@/lib/i18n/locale-routing';
import type { SeoPageKey } from './locales';
import {
  buildBlogCollectionNode,
  buildExperiencesServiceNode,
  buildFearOfFlyingServiceNode,
  buildGiftsServiceNode,
  buildGroundSchoolCoursesNode,
  buildOffersCatalogNode,
  buildProServiceNode,
  buildSubscriptionsServiceNode,
  buildWorkshopsServiceNode,
} from './page-structured-data-nodes';
import { PAGE_SEO_PATHS } from './seo-config';
import { siteUrl } from './site-routes';

const BASE_URL = FACILITY_INFO.primaryDomain;
const LOCAL_BUSINESS_REF = { '@id': `${BASE_URL}/#localbusiness` } as const;

/**
 * Routes that render `<FaqAccordion>` (`data-faq-section`) alongside an `<h1>`.
 */
const FAQ_SPEAKABLE_PAGES: ReadonlySet<Exclude<SeoPageKey, 'home'>> = new Set([
  'subscriptions',
  'crewClub',
  'experiences',
  'vouchers',
  'fearOfFlying',
  'groundSchool',
  'pro',
  'workshops',
]);

const HOME_CRUMB_LABELS: Record<Language, string> = {
  he: 'ראשי',
  en: 'Home',
  ru: 'Главная',
  fr: 'Accueil',
  ar: 'الرئيسية',
  es: 'Inicio',
  de: 'Startseite',
};

const PATH_TO_SEO_PAGE_KEY = new Map<string, Exclude<SeoPageKey, 'home'>>(
  (Object.entries(PAGE_SEO_PATHS) as Array<[SeoPageKey, string]>)
    .filter((entry): entry is [Exclude<SeoPageKey, 'home'>, string] => entry[0] !== 'home')
    .map(([key, routePath]) => [routePath, key])
);

/** Resolves a locale-stripped pathname (e.g. `/ground-school`) to its non-home `SeoPageKey`, or `null`. */
export function seoPageKeyForPathname(pathname: string | null | undefined): Exclude<SeoPageKey, 'home'> | null {
  if (!pathname) return null;
  const normalized = pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;
  return PATH_TO_SEO_PAGE_KEY.get(normalized) ?? null;
}

type NonHomeSeoPageKey = Exclude<SeoPageKey, 'home'>;

const BREADCRUMB_LABELS: Record<Language, Record<NonHomeSeoPageKey, string>> = {
  he: {
    book: 'הזמנת טיסה',
    experiences: 'חבילות ומחירים',
    subscriptions: 'מסלולי טיסה',
    offers: 'הטבות ומבצעים',
    crewClub: 'מועדון הצוות',
    blog: 'יומן הטיסה',
    about: 'אודות',
    pro: 'הכנה למיונים PRO',
    groundSchool: 'לימודי קרקע FAA',
    fearOfFlying: 'חרדת טיסה',
    workshops: 'סדנאות CRM',
    vouchers: 'שוברי מתנה',
    contact: 'מיקום ויצירת קשר',
    rules: 'תקנון',
    privacy: 'פרטיות',
    accessibility: 'נגישות',
  },
  en: {
    book: 'Book Online',
    experiences: 'Packages & Pricing',
    subscriptions: 'Flight Tracks',
    offers: 'Deals & Offers',
    crewClub: 'Crew Club',
    blog: 'Flight Deck Journal',
    about: 'About',
    pro: 'Airline Prep PRO',
    groundSchool: 'FAA Ground School',
    fearOfFlying: 'Fear of Flying',
    workshops: 'Corporate CRM',
    vouchers: 'Gift Certificates',
    contact: 'Contact & Hours',
    rules: 'Rules & Terms',
    privacy: 'Privacy Policy',
    accessibility: 'Accessibility',
  },
  ru: {
    book: 'Бронирование',
    experiences: 'Программы и цены',
    subscriptions: 'Абонементы',
    offers: 'Акции и скидки',
    crewClub: 'Клуб пилотов',
    blog: 'Бортжурнал',
    about: 'О центре',
    pro: 'Отбор пилотов PRO',
    groundSchool: 'Теория FAA',
    fearOfFlying: 'Аэрофобия',
    workshops: 'Тренинги CRM',
    vouchers: 'Сертификаты',
    contact: 'Контакты и адрес',
    rules: 'Правила',
    privacy: 'Конфиденциальность',
    accessibility: 'Доступность',
  },
  fr: {
    book: 'Réservation',
    experiences: 'Formules & Prix',
    subscriptions: 'Parcours de vol',
    offers: 'Offres',
    crewClub: 'Crew Club',
    blog: 'Journal de bord',
    about: 'À propos',
    pro: 'Sélections PRO',
    groundSchool: 'École au sol FAA',
    fearOfFlying: 'Peur de l’avion',
    workshops: 'Ateliers CRM',
    vouchers: 'Bons cadeaux',
    contact: 'Accès & Horaires',
    rules: 'Règlement',
    privacy: 'Confidentialité',
    accessibility: 'Accessibilité',
  },
  ar: {
    book: 'حجز الرحلة',
    experiences: 'الباقات والأسعار',
    subscriptions: 'مسارات الطيران',
    offers: 'العروض',
    crewClub: 'نادي الطاقم',
    blog: 'يومية القمرة',
    about: 'عن المركز',
    pro: 'تدريب PRO',
    groundSchool: 'المدرسة الأرضية FAA',
    fearOfFlying: 'الخوف من الطيران',
    workshops: 'ورش CRM',
    vouchers: 'شهادات الهدايا',
    contact: 'الموقع والتواصل',
    rules: 'الشروط والأنظمة',
    privacy: 'الخصوصية',
    accessibility: 'إمكانية الوصول',
  },
  es: {
    book: 'Reservar',
    experiences: 'Paquetes y precios',
    subscriptions: 'Programas de vuelo',
    offers: 'Ofertas',
    crewClub: 'Crew Club',
    blog: 'Diario de cabina',
    about: 'Sobre nosotros',
    pro: 'Preparación PRO',
    groundSchool: 'Escuela FAA',
    fearOfFlying: 'Miedo a volar',
    workshops: 'Talleres CRM',
    vouchers: 'Certificados regalo',
    contact: 'Ubicación y horario',
    rules: 'Normas',
    privacy: 'Privacidad',
    accessibility: 'Accesibilidad',
  },
  de: {
    book: 'Buchen',
    experiences: 'Pakete & Preise',
    subscriptions: 'Flugprogramme',
    offers: 'Angebote',
    crewClub: 'Crew Club',
    blog: 'Cockpit-Journal',
    about: 'Über uns',
    pro: 'Assessment PRO',
    groundSchool: 'FAA Ground School',
    fearOfFlying: 'Flugangst',
    workshops: 'CRM-Workshops',
    vouchers: 'Gutscheine',
    contact: 'Standort & Zeiten',
    rules: 'AGB & Regeln',
    privacy: 'Datenschutz',
    accessibility: 'Barrierefreiheit',
  },
};

function shortBreadcrumbLabel(pageKey: NonHomeSeoPageKey, language: Language): string {
  return BREADCRUMB_LABELS[language]?.[pageKey] ?? BREADCRUMB_LABELS.en[pageKey];
}

/** 1-based localized `BreadcrumbList` (`Home → Page`) for any non-home indexable route. */
export function buildPageBreadcrumbJsonLd(
  pageKey: Exclude<SeoPageKey, 'home'>,
  language: Language,
  baseUrl: string = BASE_URL
) {
  const pagePath = PAGE_SEO_PATHS[pageKey];
  const canonicalUrl = siteUrl(baseUrl, localizeInternalHref(pagePath, language));
  const homeUrl = siteUrl(baseUrl, localizeInternalHref('/', language));
  return {
    '@type': 'BreadcrumbList',
    '@id': `${canonicalUrl}#breadcrumb`,
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: HOME_CRUMB_LABELS[language] ?? HOME_CRUMB_LABELS.en, item: homeUrl },
      { '@type': 'ListItem', position: 2, name: shortBreadcrumbLabel(pageKey, language), item: canonicalUrl },
    ],
  };
}

/**
 * Builds route-specific JSON-LD `@graph` combining localized `BreadcrumbList` with
 * domain entities (`Course`, `Service`, `OfferCatalog`, `Blog`/`CollectionPage`,
 * `ContactPage`, `AboutPage`) and `SpeakableSpecification` strictly on FAQ-enabled routes.
 */
export function buildPageGraphStructuredData(
  pageKey: Exclude<SeoPageKey, 'home'>,
  language: Language = 'he',
  baseUrl: string = BASE_URL
) {
  const graph: Array<Record<string, unknown>> = [buildPageBreadcrumbJsonLd(pageKey, language, baseUrl)];
  const canonicalUrl = siteUrl(baseUrl, localizeInternalHref(PAGE_SEO_PATHS[pageKey], language));

  if (pageKey === 'groundSchool') graph.push(buildGroundSchoolCoursesNode(language, baseUrl));
  else if (pageKey === 'experiences') graph.push(buildExperiencesServiceNode(language, baseUrl));
  else if (pageKey === 'pro') graph.push(buildProServiceNode(language, baseUrl));
  else if (pageKey === 'offers') graph.push(buildOffersCatalogNode(language, baseUrl));
  else if (pageKey === 'blog') graph.push(buildBlogCollectionNode(language, baseUrl));
  else if (pageKey === 'vouchers') graph.push(buildGiftsServiceNode(language, baseUrl));
  else if (pageKey === 'subscriptions') graph.push(buildSubscriptionsServiceNode(language, baseUrl));
  else if (pageKey === 'fearOfFlying') graph.push(buildFearOfFlyingServiceNode(language, baseUrl));
  else if (pageKey === 'workshops') graph.push(buildWorkshopsServiceNode(language, baseUrl));
  else if (pageKey === 'contact') {
    graph.push({ '@type': 'ContactPage', '@id': `${canonicalUrl}#webpage`, url: canonicalUrl, mainEntity: LOCAL_BUSINESS_REF });
  } else if (pageKey === 'about') {
    graph.push({ '@type': 'AboutPage', '@id': `${canonicalUrl}#webpage`, url: canonicalUrl, mainEntity: LOCAL_BUSINESS_REF });
  }

  if (FAQ_SPEAKABLE_PAGES.has(pageKey)) {
    graph.push({
      '@type': 'WebPage',
      '@id': `${canonicalUrl}#webpage`,
      url: canonicalUrl,
      inLanguage: language,
      speakable: {
        '@type': 'SpeakableSpecification',
        cssSelector: ['h1', '[data-faq-section]'],
      },
    });
  }

  return {
    '@context': 'https://schema.org',
    '@graph': graph,
  };
}
