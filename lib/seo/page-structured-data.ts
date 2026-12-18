import { FLIGHT_ADDONS, SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { GIFT_CARD_DESIGNS } from '@/lib/catalog/gift-card-designs';
import {
  GIFT_CERTIFICATE_PACKAGE_IDS,
  giftCertificateAmount,
} from '@/lib/catalog/gift-voucher-packages';
import { FACILITY_INFO } from '@/lib/config/facility-info';
import { CONSUMER_SUBSCRIPTION_PASSES_META } from '@/lib/data/subscription-passes-meta';
import {
  GROUND_SCHOOL_COURSE_IDS,
  GROUND_SCHOOL_COURSES,
  GROUND_SCHOOL_INSTRUCTOR,
} from '@/lib/ground-school/constants';
import type { Language } from '@/lib/i18n/languages';
import { localizeInternalHref } from '@/lib/i18n/locale-routing';
import type { GroundSchoolCourseId } from '@/types';
import { LOCALIZED_SEO_COPY, type SeoPageKey } from './locales';
import { PAGE_SEO_PATHS } from './seo-config';
import { siteUrl } from './site-routes';

const BASE_URL = FACILITY_INFO.primaryDomain;
const LOCAL_BUSINESS_REF = { '@id': `${BASE_URL}/#localbusiness` } as const;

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

function shortBreadcrumbLabel(pageKey: Exclude<SeoPageKey, 'home'>, language: Language): string {
  const title = LOCALIZED_SEO_COPY[language]?.[pageKey]?.title ?? LOCALIZED_SEO_COPY.en[pageKey].title;
  return title.split(/\s*[|—]\s*/)[0]?.trim() || title;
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

const GROUND_SCHOOL_COURSE_TITLES: Record<GroundSchoolCourseId, { name: string; description: string }> = {
  ppl: {
    name: 'FAA Private Pilot Ground School (PPL · PAR)',
    description:
      '8-week, 60-hour FAA Private Pilot (14 CFR Part 61 / PAR) theory & oral preparation program taught live in Tel Aviv, online, or hybrid.',
  },
  ifr: {
    name: 'FAA Instrument Rating Ground School (IFR · IRA)',
    description:
      '6-week, 50-hour FAA Instrument Rating (IRA) theory program covering IFR charts, holding, approaches, weather, and oral readiness.',
  },
  cpl: {
    name: 'FAA Commercial Pilot Ground School (CPL · CAX)',
    description:
      '4-week, 40-hour FAA Commercial Pilot (CAX) ground theory program covering complex systems, commercial regulations, and performance.',
  },
};

function buildGroundSchoolCoursesNode(language: Language, baseUrl: string) {
  const coursePageUrl = siteUrl(baseUrl, localizeInternalHref('/ground-school', language));
  return {
    '@type': 'ItemList',
    '@id': `${coursePageUrl}#courses`,
    name: 'SimDream FAA Ground School Courses (PPL, IFR, CPL)',
    itemListElement: GROUND_SCHOOL_COURSE_IDS.map((courseId, index) => {
      const meta = GROUND_SCHOOL_COURSES[courseId];
      const copy = GROUND_SCHOOL_COURSE_TITLES[courseId];
      return {
        '@type': 'ListItem',
        position: index + 1,
        item: {
          '@type': 'Course',
          '@id': `${coursePageUrl}#course-${courseId}`,
          name: copy.name,
          description: copy.description,
          courseCode: meta.examCode,
          timeRequired: `PT${meta.academicHours}H`,
          provider: LOCAL_BUSINESS_REF,
          hasCourseInstance: {
            '@type': 'CourseInstance',
            courseMode: ['onsite', 'online', 'blended'],
            courseWorkload: `PT${meta.academicHours}H`,
            instructor: {
              '@type': 'Person',
              name: GROUND_SCHOOL_INSTRUCTOR.name,
              jobTitle: GROUND_SCHOOL_INSTRUCTOR.credentials,
            },
          },
          offers: {
            '@type': 'Offer',
            price: String(meta.tuitionIls),
            priceCurrency: 'ILS',
            availability: 'https://schema.org/InStock',
            url: coursePageUrl,
          },
        },
      };
    }),
  };
}

function buildGiftsServiceNode(language: Language, baseUrl: string) {
  const giftsUrl = siteUrl(baseUrl, localizeInternalHref('/gifts', language));
  const certOffers = GIFT_CERTIFICATE_PACKAGE_IDS.map((pkgId) => {
    const pkg = SIMULATOR_PACKAGES.find((candidate) => candidate.id === pkgId);
    if (!pkg) return null;
    return {
      '@type': 'Offer',
      name: `Flight Gift Certificate — ${pkg.title} (${pkg.durationMinutes}m)`,
      description: `${pkg.durationMinutes}-minute price-locked Boeing 737 MAX Flight Gift Certificate valid for 2 years with up to 2 free cockpit guests.`,
      price: String(giftCertificateAmount(pkg)),
      priceCurrency: 'ILS',
      availability: 'https://schema.org/InStock',
      url: giftsUrl,
    };
  }).filter((item): item is NonNullable<typeof item> => item !== null);

  const giftCardAmounts = GIFT_CARD_DESIGNS.map((d) => d.amountIls);
  return {
    '@type': 'Service',
    '@id': `${giftsUrl}#gifts-service`,
    name: 'Sim Dream Boeing 737 MAX Flight Gift Certificates & Digital Gift Cards',
    provider: LOCAL_BUSINESS_REF,
    areaServed: { '@type': 'Country', name: 'Israel' },
    url: giftsUrl,
    hasOfferCatalog: {
      '@type': 'OfferCatalog',
      name: 'Flight Gift Certificates & Digital Gift Cards',
      itemListElement: [
        ...certOffers,
        {
          '@type': 'AggregateOffer',
          name: 'Flexible Digital Gift Cards (5-year validity)',
          lowPrice: String(Math.min(...giftCardAmounts)),
          highPrice: String(Math.max(...giftCardAmounts)),
          offerCount: giftCardAmounts.length,
          priceCurrency: 'ILS',
          availability: 'https://schema.org/InStock',
          url: giftsUrl,
        },
      ],
    },
  };
}

function buildSubscriptionsServiceNode(language: Language, baseUrl: string) {
  const subsUrl = siteUrl(baseUrl, localizeInternalHref('/subscriptions', language));
  return {
    '@type': 'Service',
    '@id': `${subsUrl}#flight-tracks`,
    name: 'Sim Dream Boeing 737 MAX Multi-Session Flight Tracks',
    provider: LOCAL_BUSINESS_REF,
    areaServed: { '@type': 'Country', name: 'Israel' },
    url: subsUrl,
    hasOfferCatalog: {
      '@type': 'OfferCatalog',
      name: 'Boeing 737 MAX Flight Tracks (5 & 10 Sessions)',
      itemListElement: CONSUMER_SUBSCRIPTION_PASSES_META.map((pass) => ({
        '@type': 'Offer',
        name: `Flight Track ${pass.sessions} × ${pass.sessionMinutes}m (${pass.id})`,
        price: String(pass.priceIls),
        priceCurrency: 'ILS',
        availability: 'https://schema.org/InStock',
        url: subsUrl,
      })),
    },
  };
}

function buildFearOfFlyingServiceNode(language: Language, baseUrl: string) {
  const fofUrl = siteUrl(baseUrl, localizeInternalHref('/fear-of-flying', language));
  const fofPkg = SIMULATOR_PACKAGES.find((p) => p.id === 'pkg-fear-of-flying-90');
  const cbtAddon = FLIGHT_ADDONS.find((a) => a.id === 'addon-cbt-therapist');
  const offers = [
    ...(fofPkg
      ? [
          {
            '@type': 'Offer',
            name: fofPkg.title,
            description: fofPkg.shortDesc,
            price: String(fofPkg.priceIls),
            priceCurrency: 'ILS',
            availability: 'https://schema.org/InStock',
            url: siteUrl(baseUrl, localizeInternalHref(`/book?package=${fofPkg.slug}`, language)),
          },
        ]
      : []),
    ...(cbtAddon
      ? [
          {
            '@type': 'Offer',
            name: cbtAddon.name,
            description: cbtAddon.description,
            price: String(cbtAddon.priceIls),
            priceCurrency: 'ILS',
            availability: 'https://schema.org/InStock',
            url: fofUrl,
          },
        ]
      : []),
  ];

  return {
    '@type': 'Service',
    '@id': `${fofUrl}#fear-of-flying-service`,
    name: 'Fear of Flying Aviation Coaching & Graduated Cockpit Exposure',
    serviceType: 'Non-clinical aviation coaching and graduated Boeing 737 MAX simulator exposure',
    provider: LOCAL_BUSINESS_REF,
    areaServed: { '@type': 'Country', name: 'Israel' },
    url: fofUrl,
    offers,
  };
}

function buildWorkshopsServiceNode(language: Language, baseUrl: string) {
  const workshopsUrl = siteUrl(baseUrl, localizeInternalHref('/workshops', language));
  const crmPkg = SIMULATOR_PACKAGES.find((p) => p.id === 'pkg-corporate-crm');
  return {
    '@type': 'Service',
    '@id': `${workshopsUrl}#corporate-crm-service`,
    name: crmPkg?.title ?? 'Corporate CRM Leadership Workshop',
    description: crmPkg?.shortDesc,
    serviceType: 'Corporate Crew Resource Management (CRM) & Executive Team Decision-Making Workshop',
    provider: LOCAL_BUSINESS_REF,
    areaServed: { '@type': 'Country', name: 'Israel' },
    url: workshopsUrl,
    ...(crmPkg
      ? {
          offers: {
            '@type': 'Offer',
            price: String(crmPkg.priceIls),
            priceCurrency: 'ILS',
            availability: 'https://schema.org/InStock',
            url: workshopsUrl,
          },
        }
      : {}),
  };
}

/**
 * Builds route-specific JSON-LD `@graph` combining localized `BreadcrumbList` with
 * domain entities (`Course`, `Service`, `OfferCatalog`, `ContactPage`, `AboutPage`).
 */
export function buildPageGraphStructuredData(
  pageKey: Exclude<SeoPageKey, 'home'>,
  language: Language = 'he',
  baseUrl: string = BASE_URL
) {
  const graph: Array<Record<string, unknown>> = [buildPageBreadcrumbJsonLd(pageKey, language, baseUrl)];
  const canonicalUrl = siteUrl(baseUrl, localizeInternalHref(PAGE_SEO_PATHS[pageKey], language));

  if (pageKey === 'groundSchool') graph.push(buildGroundSchoolCoursesNode(language, baseUrl));
  else if (pageKey === 'vouchers') graph.push(buildGiftsServiceNode(language, baseUrl));
  else if (pageKey === 'subscriptions') graph.push(buildSubscriptionsServiceNode(language, baseUrl));
  else if (pageKey === 'fearOfFlying') graph.push(buildFearOfFlyingServiceNode(language, baseUrl));
  else if (pageKey === 'workshops') graph.push(buildWorkshopsServiceNode(language, baseUrl));
  else if (pageKey === 'contact') {
    graph.push({ '@type': 'ContactPage', '@id': `${canonicalUrl}#webpage`, url: canonicalUrl, mainEntity: LOCAL_BUSINESS_REF });
  } else if (pageKey === 'about') {
    graph.push({ '@type': 'AboutPage', '@id': `${canonicalUrl}#webpage`, url: canonicalUrl, mainEntity: LOCAL_BUSINESS_REF });
  }

  return {
    '@context': 'https://schema.org',
    '@graph': graph,
  };
}
