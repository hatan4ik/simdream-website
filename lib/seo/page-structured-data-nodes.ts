import { FLIGHT_ADDONS, SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { GIFT_CARD_DESIGNS } from '@/lib/catalog/gift-card-designs';
import {
  GIFT_CERTIFICATE_PACKAGE_IDS,
  giftCertificateAmount,
} from '@/lib/catalog/gift-voucher-packages';
import { FACILITY_INFO } from '@/lib/config/facility-info';
import {
  ADVENTURES_META,
  WORLD_ROUTES_META,
  countRouteAirports,
} from '@/lib/data/experience-routes-meta';
import {
  CONSUMER_SUBSCRIPTION_PASSES_META,
  PRO_SUBSCRIPTION_PASSES_META,
} from '@/lib/data/subscription-passes-meta';
import {
  BIRTHDAY_60M_DISCOUNT_PERCENT,
  BIRTHDAY_DISCOUNT_PERCENT,
  BIRTHDAY_MIN_DURATION_MINUTES,
} from '@/lib/discounts/birthday/constants';
import {
  GROUND_SCHOOL_COURSE_IDS,
  GROUND_SCHOOL_COURSES,
  GROUND_SCHOOL_INSTRUCTOR,
  GROUND_SCHOOL_ORAL_PREP,
} from '@/lib/ground-school/constants';
import { LANGUAGE_CODES } from '@/lib/i18n/language-preference';
import type { Language } from '@/lib/i18n/languages';
import { localizeInternalHref } from '@/lib/i18n/locale-routing';
import type { GroundSchoolCourseId, SimulatorPackage } from '@/types';
import { localizePackageOfferRu, RU_GROUND_SCHOOL_META, RU_PAGE_NODES_COPY as RU } from './page-structured-data-ru';
import { siteUrl } from './site-routes';

const LOCAL_BUSINESS_REF = { '@id': `${FACILITY_INFO.primaryDomain}/#localbusiness` } as const;
const ALL_LANGUAGE_CODES = [...LANGUAGE_CODES];

function packageOfferItem(pkg: SimulatorPackage, language: Language, baseUrl: string) {
  const localized = language === 'ru' ? localizePackageOfferRu(pkg) : { name: pkg.title, description: pkg.shortDesc };
  return {
    '@type': 'Offer',
    name: localized.name,
    description: localized.description,
    price: String(pkg.priceIls),
    priceCurrency: 'ILS',
    availability: 'https://schema.org/InStock',
    url: siteUrl(baseUrl, localizeInternalHref(`/book?package=${pkg.slug}`, language)),
  };
}

function giftCertificateOffers(giftsUrl: string, language: Language) {
  const isRu = language === 'ru';
  return GIFT_CERTIFICATE_PACKAGE_IDS.map((pkgId) => {
    const pkg = SIMULATOR_PACKAGES.find((candidate) => candidate.id === pkgId);
    if (!pkg) return null;
    const title = isRu ? localizePackageOfferRu(pkg).name : pkg.title;
    return {
      '@type': 'Offer',
      name: isRu ? RU.giftCertOfferName(title, pkg.durationMinutes) : `Flight Gift Certificate — ${pkg.title} (${pkg.durationMinutes}m)`,
      description: isRu
        ? RU.giftCertOfferDesc(pkg.durationMinutes, FACILITY_INFO.requirements.maxJumpseatGuests)
        : `${pkg.durationMinutes}-minute price-locked Boeing 737 MAX Flight Gift Certificate valid for 2 years with up to ${FACILITY_INFO.requirements.maxJumpseatGuests} free cockpit guests.`,
      price: String(giftCertificateAmount(pkg)),
      priceCurrency: 'ILS',
      availability: 'https://schema.org/InStock',
      url: giftsUrl,
    };
  }).filter((item): item is NonNullable<typeof item> => item !== null);
}

function giftCardAggregateOffer(giftsUrl: string, language: Language) {
  const amounts = GIFT_CARD_DESIGNS.map((design) => design.amountIls);
  return {
    '@type': 'AggregateOffer',
    name: language === 'ru' ? RU.giftCardsAggregateName : 'Flexible Digital Gift Cards (5-year validity)',
    lowPrice: String(Math.min(...amounts)),
    highPrice: String(Math.max(...amounts)),
    offerCount: amounts.length,
    priceCurrency: 'ILS',
    availability: 'https://schema.org/InStock',
    url: giftsUrl,
  };
}

const GROUND_SCHOOL_COURSE_META: Record<
  GroundSchoolCourseId,
  { name: string; educationalLevel: string; describe: (weeks: number, hours: number) => string }
> = {
  ppl: {
    name: 'FAA Private Pilot Ground School (PPL)',
    educationalLevel: 'Private Pilot',
    describe: (weeks, hours) =>
      `${weeks}-week, ${hours}-hour FAA Private Pilot (14 CFR Part 61) theory & oral preparation program taught live in Tel Aviv, online, or hybrid.`,
  },
  ifr: {
    name: 'FAA Instrument Rating Ground School (IFR)',
    educationalLevel: 'Instrument Rating',
    describe: (weeks, hours) =>
      `${weeks}-week, ${hours}-hour FAA Instrument Rating theory program covering IFR charts, holding, approaches, weather, and oral readiness.`,
  },
  cpl: {
    name: 'FAA Commercial Pilot Ground School (CPL)',
    educationalLevel: 'Commercial Pilot',
    describe: (weeks, hours) =>
      `${weeks}-week, ${hours}-hour FAA Commercial Pilot ground theory program covering complex systems, commercial regulations, and performance.`,
  },
};

function buildCourseListItem(
  position: number,
  course: { id: string; name: string; description: string; courseCode: string; educationalLevel: string; hours: number; courseMode: string[]; tuitionIls: number; offerUrl: string },
) {
  return {
    '@type': 'ListItem',
    position,
    item: {
      '@type': 'Course',
      '@id': course.id,
      name: course.name,
      description: course.description,
      courseCode: course.courseCode,
      educationalLevel: course.educationalLevel,
      inLanguage: ALL_LANGUAGE_CODES,
      timeRequired: `PT${course.hours}H`,
      provider: LOCAL_BUSINESS_REF,
      hasCourseInstance: {
        '@type': 'CourseInstance',
        courseMode: course.courseMode,
        courseWorkload: `PT${course.hours}H`,
        instructor: { '@type': 'Person', name: GROUND_SCHOOL_INSTRUCTOR.name, jobTitle: GROUND_SCHOOL_INSTRUCTOR.credentials },
      },
      offers: { '@type': 'Offer', price: String(course.tuitionIls), priceCurrency: 'ILS', availability: 'https://schema.org/InStock', url: course.offerUrl },
    },
  };
}

export function buildGroundSchoolCoursesNode(language: Language, baseUrl: string) {
  const isRu = language === 'ru';
  const coursePageUrl = siteUrl(baseUrl, localizeInternalHref('/ground-school', language));
  const oral = GROUND_SCHOOL_ORAL_PREP;
  const courseMeta = isRu ? RU_GROUND_SCHOOL_META : GROUND_SCHOOL_COURSE_META;
  const items = [
    ...GROUND_SCHOOL_COURSE_IDS.map((courseId, index) => {
      const meta = GROUND_SCHOOL_COURSES[courseId];
      const copy = courseMeta[courseId];
      return buildCourseListItem(index + 1, {
        id: `${coursePageUrl}#course-${courseId}`,
        name: copy.name,
        description: copy.describe(meta.durationWeeks, meta.academicHours),
        courseCode: meta.examCode,
        educationalLevel: copy.educationalLevel,
        hours: meta.academicHours,
        courseMode: ['onsite', 'online', 'blended'],
        tuitionIls: meta.tuitionIls,
        offerUrl: coursePageUrl,
      });
    }),
    buildCourseListItem(GROUND_SCHOOL_COURSE_IDS.length + 1, {
      id: `${coursePageUrl}#course-${oral.id}`,
      name: isRu ? RU.oralPrepName : 'FAA Private Pilot Oral Exam Preparation (1-on-1)',
      description: isRu
        ? RU.oralPrepDesc(oral.totalHours, oral.sessionCount, oral.hoursPerSession, oral.acsCode)
        : `${oral.totalHours}-hour (${oral.sessionCount} × ${oral.hoursPerSession}-hour) 1-on-1 FAA Private Pilot checkride oral exam coaching mapped to ${oral.acsCode}, live online or in Tel Aviv.`,
      courseCode: oral.acsCode,
      educationalLevel: isRu ? RU.oralPrepLevel : 'Private Pilot',
      hours: oral.totalHours,
      courseMode: ['onsite', 'online'],
      tuitionIls: oral.tuitionIls,
      offerUrl: `${coursePageUrl}#oral-exam-prep`,
    }),
  ];
  return {
    '@type': 'ItemList',
    '@id': `${coursePageUrl}#courses`,
    name: isRu ? RU.groundSchoolListName : 'SimDream FAA Ground School Courses (PPL, IFR, CPL & Private Pilot Oral Exam Prep)',
    inLanguage: ALL_LANGUAGE_CODES,
    itemListElement: items,
  };
}

export function buildExperiencesServiceNode(language: Language, baseUrl: string) {
  const isRu = language === 'ru';
  const experiencesUrl = siteUrl(baseUrl, localizeInternalHref('/experiences', language));
  const consumerPackages = SIMULATOR_PACKAGES.filter((pkg) => pkg.category === 'recreational');
  const airportCount = countRouteAirports(WORLD_ROUTES_META);
  return {
    '@type': 'Service',
    '@id': `${experiencesUrl}#experiences-service`,
    name: isRu ? RU.experiencesServiceName : 'Boeing 737 MAX Experience Flights — SimDream Tel Aviv',
    description: isRu
      ? RU.experiencesServiceDesc(FACILITY_INFO.requirements.maxJumpseatGuests, WORLD_ROUTES_META.length, airportCount, ADVENTURES_META.length)
      : `1:1 Boeing 737 MAX flight simulator experiences guided 1-on-1 by an active airline captain with up to ${FACILITY_INFO.requirements.maxJumpseatGuests} free cockpit guests, ${WORLD_ROUTES_META.length} curated World Trio routes across ${airportCount} airports, and ${ADVENTURES_META.length} scenario adventures.`,
    provider: LOCAL_BUSINESS_REF,
    areaServed: { '@type': 'Country', name: 'Israel' },
    url: experiencesUrl,
    hasOfferCatalog: {
      '@type': 'OfferCatalog',
      name: isRu ? RU.experiencesCatalogName : 'Boeing 737 MAX Consumer Flight Packages',
      itemListElement: consumerPackages.map((pkg) => packageOfferItem(pkg, language, baseUrl)),
    },
  };
}

export function buildProServiceNode(language: Language, baseUrl: string) {
  const isRu = language === 'ru';
  const proUrl = siteUrl(baseUrl, localizeInternalHref('/pro', language));
  const proPackages = SIMULATOR_PACKAGES.filter((pkg) => pkg.category === 'training');
  const proTrackOffers = PRO_SUBSCRIPTION_PASSES_META.map((pass) => ({
    '@type': 'Offer',
    name: isRu ? RU.proTrackOfferName(pass.sessions, pass.sessionMinutes, pass.id) : `Airline Interview Prep Track ${pass.sessions} × ${pass.sessionMinutes}m (${pass.id})`,
    price: String(pass.priceIls),
    priceCurrency: 'ILS',
    availability: 'https://schema.org/InStock',
    url: `${proUrl}#pro-tracks`,
  }));
  return {
    '@type': 'Service',
    '@id': `${proUrl}#pro-service`,
    name: isRu ? RU.proServiceName : 'Airline Interview & Simulator Assessment Preparation (PRO)',
    serviceType: isRu ? RU.proServiceType : 'Professional Boeing 737 MAX simulator training and airline screening preparation',
    provider: LOCAL_BUSINESS_REF,
    areaServed: { '@type': 'Country', name: 'Israel' },
    url: proUrl,
    hasOfferCatalog: {
      '@type': 'OfferCatalog',
      name: isRu ? RU.proCatalogName : 'PRO Single Sessions & Multi-Session Assessment Tracks',
      itemListElement: [
        ...proPackages.map((pkg) => packageOfferItem(pkg, language, baseUrl)),
        ...proTrackOffers,
      ],
    },
  };
}

export function buildOffersCatalogNode(language: Language, baseUrl: string) {
  const isRu = language === 'ru';
  const offersUrl = siteUrl(baseUrl, localizeInternalHref('/offers', language));
  const subsUrl = siteUrl(baseUrl, localizeInternalHref('/subscriptions', language));
  const giftsUrl = siteUrl(baseUrl, localizeInternalHref('/gifts', language));
  const promoPkg = SIMULATOR_PACKAGES.find((pkg) => pkg.id === 'pkg-promo-45');
  const consumerTrackPrices = CONSUMER_SUBSCRIPTION_PASSES_META.map((pass) => pass.priceIls);
  const certPrices = giftCertificateOffers(giftsUrl, language).map((offer) => Number(offer.price));
  return {
    '@type': 'OfferCatalog',
    '@id': `${offersUrl}#offers-catalog`,
    name: isRu ? RU.offersCatalogName : 'SimDream Flight Offers, Tracks & Gift Options',
    url: offersUrl,
    itemListElement: [
      ...(promoPkg ? [packageOfferItem(promoPkg, language, baseUrl)] : []),
      {
        '@type': 'Offer',
        name: isRu ? RU.birthdayOfferName : 'Birthday Flight Discount',
        description: isRu
          ? RU.birthdayOfferDesc(BIRTHDAY_60M_DISCOUNT_PERCENT, BIRTHDAY_MIN_DURATION_MINUTES, BIRTHDAY_DISCOUNT_PERCENT)
          : `${BIRTHDAY_60M_DISCOUNT_PERCENT}% off ${BIRTHDAY_MIN_DURATION_MINUTES}-minute recreational flights and ${BIRTHDAY_DISCOUNT_PERCENT}% off 90-minute and 120-minute recreational flights (one offer per booking, no stacking).`,
        availability: 'https://schema.org/InStock',
        url: offersUrl,
      },
      {
        '@type': 'AggregateOffer',
        name: isRu ? RU.consumerTracksAggregateName : 'Multi-Session Consumer Flight Tracks',
        lowPrice: String(Math.min(...consumerTrackPrices)),
        highPrice: String(Math.max(...consumerTrackPrices)),
        offerCount: consumerTrackPrices.length,
        priceCurrency: 'ILS',
        availability: 'https://schema.org/InStock',
        url: subsUrl,
      },
      ...(certPrices.length > 0
        ? [{
            '@type': 'AggregateOffer',
            name: isRu ? RU.giftCertsAggregateName : 'Flight Gift Certificates (2-year validity)',
            lowPrice: String(Math.min(...certPrices)),
            highPrice: String(Math.max(...certPrices)),
            offerCount: certPrices.length,
            priceCurrency: 'ILS',
            availability: 'https://schema.org/InStock',
            url: giftsUrl,
          }]
        : []),
      giftCardAggregateOffer(giftsUrl, language),
    ],
  };
}

export function buildBlogCollectionNode(language: Language, baseUrl: string) {
  const isRu = language === 'ru';
  const blogUrl = siteUrl(baseUrl, localizeInternalHref('/blog', language));
  return {
    '@type': ['Blog', 'CollectionPage'],
    '@id': `${blogUrl}#blog`,
    name: isRu ? RU.blogCollectionName : 'Flight Deck Journal — SimDream Israel',
    url: blogUrl,
    inLanguage: ALL_LANGUAGE_CODES,
    publisher: LOCAL_BUSINESS_REF,
    subjectOf: {
      '@type': 'DataFeed',
      name: isRu ? RU.blogRssName : 'Flight Deck Journal RSS Feed',
      encodingFormat: 'application/rss+xml',
      url: siteUrl(baseUrl, '/rss.xml'),
    },
  };
}

export function buildGiftsServiceNode(language: Language, baseUrl: string) {
  const isRu = language === 'ru';
  const giftsUrl = siteUrl(baseUrl, localizeInternalHref('/gifts', language));
  return {
    '@type': 'Service',
    '@id': `${giftsUrl}#gifts-service`,
    name: isRu ? RU.giftsServiceName : 'SimDream Boeing 737 MAX Flight Gift Certificates & Digital Gift Cards',
    provider: LOCAL_BUSINESS_REF,
    areaServed: { '@type': 'Country', name: 'Israel' },
    url: giftsUrl,
    hasOfferCatalog: {
      '@type': 'OfferCatalog',
      name: isRu ? RU.giftsCatalogName : 'Flight Gift Certificates & Digital Gift Cards',
      itemListElement: [...giftCertificateOffers(giftsUrl, language), giftCardAggregateOffer(giftsUrl, language)],
    },
  };
}

export function buildSubscriptionsServiceNode(language: Language, baseUrl: string) {
  const isRu = language === 'ru';
  const subsUrl = siteUrl(baseUrl, localizeInternalHref('/subscriptions', language));
  return {
    '@type': 'Service',
    '@id': `${subsUrl}#flight-tracks`,
    name: isRu ? RU.subsServiceName : 'SimDream Boeing 737 MAX Multi-Session Flight Tracks',
    provider: LOCAL_BUSINESS_REF,
    areaServed: { '@type': 'Country', name: 'Israel' },
    url: subsUrl,
    hasOfferCatalog: {
      '@type': 'OfferCatalog',
      name: isRu ? RU.subsCatalogName : 'Boeing 737 MAX Flight Tracks (5 & 10 Sessions)',
      itemListElement: CONSUMER_SUBSCRIPTION_PASSES_META.map((pass) => ({
        '@type': 'Offer',
        name: isRu ? RU.subsOfferName(pass.sessions, pass.sessionMinutes, pass.id) : `Flight Track ${pass.sessions} × ${pass.sessionMinutes}m (${pass.id})`,
        price: String(pass.priceIls),
        priceCurrency: 'ILS',
        availability: 'https://schema.org/InStock',
        url: subsUrl,
      })),
    },
  };
}

export function buildFearOfFlyingServiceNode(language: Language, baseUrl: string) {
  const isRu = language === 'ru';
  const fofUrl = siteUrl(baseUrl, localizeInternalHref('/fear-of-flying', language));
  const fofPkg = SIMULATOR_PACKAGES.find((pkg) => pkg.id === 'pkg-fear-of-flying-90');
  const cbtAddon = FLIGHT_ADDONS.find((addon) => addon.id === 'addon-cbt-therapist');
  return {
    '@type': 'Service',
    '@id': `${fofUrl}#fear-of-flying-service`,
    name: isRu ? RU.fofServiceName : 'Fear of Flying Aviation Coaching & Graduated Cockpit Exposure',
    serviceType: isRu ? RU.fofServiceType : 'Non-clinical aviation coaching and graduated Boeing 737 MAX simulator exposure',
    provider: LOCAL_BUSINESS_REF,
    areaServed: { '@type': 'Country', name: 'Israel' },
    url: fofUrl,
    offers: [
      ...(fofPkg ? [packageOfferItem(fofPkg, language, baseUrl)] : []),
      ...(cbtAddon
        ? [{
            '@type': 'Offer',
            name: isRu ? RU.cbtAddonName : cbtAddon.name,
            description: isRu ? RU.cbtAddonDesc : cbtAddon.description,
            price: String(cbtAddon.priceIls),
            priceCurrency: 'ILS',
            availability: 'https://schema.org/InStock',
            url: fofUrl,
          }]
        : []),
    ],
  };
}

export function buildWorkshopsServiceNode(language: Language, baseUrl: string) {
  const isRu = language === 'ru';
  const workshopsUrl = siteUrl(baseUrl, localizeInternalHref('/workshops', language));
  const crmPkg = SIMULATOR_PACKAGES.find((pkg) => pkg.id === 'pkg-corporate-crm');
  const localized = crmPkg && isRu ? localizePackageOfferRu(crmPkg) : null;
  return {
    '@type': 'Service',
    '@id': `${workshopsUrl}#corporate-crm-service`,
    name: localized?.name ?? (isRu ? RU.workshopsServiceName : crmPkg?.title ?? 'Corporate CRM Leadership Workshop'),
    description: localized?.description ?? crmPkg?.shortDesc,
    serviceType: isRu ? RU.workshopsServiceType : 'Corporate Crew Resource Management (CRM) & Executive Team Decision-Making Workshop',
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
            priceSpecification: {
              '@type': 'UnitPriceSpecification',
              price: String(crmPkg.priceIls),
              priceCurrency: 'ILS',
              valueAddedTaxIncluded: false,
            },
          },
        }
      : {}),
  };
}
