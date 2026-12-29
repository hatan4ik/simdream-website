import { FACILITY_INFO, ROUTE_ORIGIN_PRESETS } from '@/lib/config/facility-info';
import { SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import type { Language } from '@/lib/i18n/languages';
import { LANGUAGE_CODES } from '@/lib/i18n/language-preference';
import { localizeInternalHref } from '@/lib/i18n/locale-routing';
import type { SimulatorPackage } from '@/types';
import { siteUrl } from './site-routes';
import {
  buildHeAmenities,
  LOCAL_BUSINESS_NAME_HE,
  localizePackageOfferHe,
} from './page-structured-data-he';
import {
  buildRuAmenities,
  LOCAL_BUSINESS_NAME_RU,
  localizePackageOfferRu,
} from './page-structured-data-ru';
import { MULTILINGUAL_ALTERNATE_NAMES, STRUCTURED_DATA_COPY } from './structured-data-copy';

/**
 * Schema.org JSON-LD builders (AGENTS.md §8).
 *
 * Every fact a search engine or an AI assistant can quote from here is derived from an
 * authoritative registry: prices from `SIMULATOR_PACKAGES`, hours, address, contact and
 * social profiles from `FACILITY_INFO`, languages from `LANGUAGE_CODES` (pinned to `LANGUAGES`;
 * see `lib/i18n/language-preference.ts`). Nothing in this file repeats a price, an hour or a
 * rating by hand, and `tests/unit/seo-integrity.test.ts` compares the emitted graph with those
 * registries.
 */

const LOCAL_BUSINESS_NAME = 'SimDream Israel — Boeing 737 Flight Simulator Center';

/** The city, region and country fields that complete `FACILITY_INFO.address` for schema.org. */
const POSTAL_ADDRESS = {
  '@type': 'PostalAddress',
  streetAddress: FACILITY_INFO.address.streetEn,
  addressLocality: 'Tel Aviv-Yafo',
  addressRegion: 'Tel Aviv District',
  postalCode: FACILITY_INFO.address.postalCode,
  addressCountry: 'IL',
} as const;

const ILS = (amount: number) => `₪${amount.toLocaleString('en-US')}`;

/** `₪450 - ₪7,900`: the cheapest and the most expensive catalogue package. */
function packagePriceRange(packages: readonly SimulatorPackage[] = SIMULATOR_PACKAGES): string {
  const prices = packages.map((pkg) => pkg.priceIls);
  return `${ILS(Math.min(...prices))} - ${ILS(Math.max(...prices))}`;
}

/**
 * schema.org `Time` has no 24:00. The operating window closes at midnight (`24:00`, 1440 min),
 * which Google's LocalBusiness guidance writes as `23:59` for an end-of-day close; every other
 * closing time is emitted unchanged.
 */
export function schemaClosingTime(close: string): string {
  return close === '24:00' ? '23:59' : close;
}

/** BCP-47 tags for all seven interface languages as spoken in Israel (`he-IL`, `en-IL`, …). */
function siteLanguageTags(): string[] {
  return LANGUAGE_CODES.map((code) => `${code}-IL`);
}

/** Maps, the alternate domain, WhatsApp and the three social profiles from the facility config. */
function sameAsProfiles(): string[] {
  return [
    FACILITY_INFO.googleMapsUrl,
    FACILITY_INFO.alternateDomain,
    FACILITY_INFO.contact.whatsappHref,
    FACILITY_INFO.social.instagramUrl,
    FACILITY_INFO.social.facebookUrl,
    FACILITY_INFO.social.youtubeUrl,
  ];
}

interface OfferSchema {
  '@type': 'Offer';
  name: string;
  description: string;
  price: string;
  priceCurrency: 'ILS';
  availability: 'https://schema.org/InStock';
  url: string;
}

function packageOffer(
  pkg: SimulatorPackage,
  baseUrl: string = FACILITY_INFO.primaryDomain,
  language: Language = 'he'
): OfferSchema {
  const localized =
    language === 'ru'
      ? localizePackageOfferRu(pkg)
      : language === 'he'
        ? localizePackageOfferHe(pkg)
        : { name: pkg.title, description: pkg.shortDesc };
  return {
    '@type': 'Offer',
    name: localized.name,
    description: localized.description,
    price: String(pkg.priceIls),
    priceCurrency: 'ILS',
    availability: 'https://schema.org/InStock',
    url: siteUrl(
      baseUrl,
      localizeInternalHref(
        pkg.category === 'corporate' ? '/workshops' : `/book?package=${pkg.slug}`,
        language
      )
    ),
  };
}

const CONSUMER_CATEGORIES: ReadonlyArray<SimulatorPackage['category']> = ['recreational', 'fear_of_flying'];
const PROFESSIONAL_CATEGORIES: ReadonlyArray<SimulatorPackage['category']> = ['training'];
const CORPORATE_CATEGORIES: ReadonlyArray<SimulatorPackage['category']> = ['corporate'];

const CONSUMER_OFFER_PACKAGES = SIMULATOR_PACKAGES.filter((pkg) => CONSUMER_CATEGORIES.includes(pkg.category));
/** The three PRO tiers (AGENTS.md §2). */
const PROFESSIONAL_OFFER_PACKAGES = SIMULATOR_PACKAGES.filter((pkg) => PROFESSIONAL_CATEGORIES.includes(pkg.category));
const CORPORATE_OFFER_PACKAGES = SIMULATOR_PACKAGES.filter((pkg) => CORPORATE_CATEGORIES.includes(pkg.category));

const SUPPORTED_LANGUAGE_NAMES = ['Hebrew', 'English', 'Russian', 'French', 'Arabic', 'Spanish', 'German'] as const;
const TOPICAL_AUTHORITY_TOPICS = [
  'Boeing 737 MAX Flight Simulation',
  'Commercial Aviation Cockpit Procedures',
  'Licensed Pilot Simulator Assessment Preparation',
  'FAA Private, Instrument and Commercial Ground School',
  'Fear of Flying Aviation Coaching',
  'Crew Resource Management (CRM)',
] as const;

function walkingMinutesFrom(presetId: string): number {
  const preset = ROUTE_ORIGIN_PRESETS.find((candidate) => candidate.id === presetId);
  if (!preset?.walkingMinutes) throw new Error(`Route preset ${presetId} has no walking time`);
  return preset.walkingMinutes;
}

/**
 * The site-wide knowledge graph rendered in the root layout: the local business, its
 * offer catalogues and the WebSite node, localized to the active request language.
 * It deliberately carries no FAQPage (FAQ markup belongs next to a visible FAQ via
 * `buildFaqPageStructuredData`) and no self-serving `aggregateRating` (AGENTS.md §8).
 */
export function buildSiteStructuredData(
  baseUrl: string = FACILITY_INFO.primaryDomain,
  language: Language = 'en'
) {
  const { requirements, hours } = FACILITY_INFO;
  const copy = STRUCTURED_DATA_COPY[language] ?? STRUCTURED_DATA_COPY.en;
  const languageTags = siteLanguageTags();
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': ['LocalBusiness', 'SportsActivityLocation', 'EntertainmentBusiness', 'TouristAttraction'],
        '@id': `${baseUrl}/#localbusiness`,
        name:
          language === 'ru'
            ? LOCAL_BUSINESS_NAME_RU
            : language === 'he'
              ? LOCAL_BUSINESS_NAME_HE
              : LOCAL_BUSINESS_NAME,
        alternateName: [...MULTILINGUAL_ALTERNATE_NAMES],
        legalName: FACILITY_INFO.legalNameEn,
        taxID: FACILITY_INFO.companyRegistrationNumber,
        identifier: FACILITY_INFO.companyRegistrationNumber,
        url: baseUrl,
        logo: `${baseUrl}/brand/simdream-logo.png`,
        image: [
          `${baseUrl}/media/cockpit/alpine-approach.webp`,
          `${baseUrl}/media/cockpit/captain-mentorship.webp`,
          `${baseUrl}/media/cockpit/captain-seat-daylight.webp`,
        ],
        sameAs: sameAsProfiles(),
        potentialAction: {
          '@type': 'ReserveAction',
          target: {
            '@type': 'EntryPoint',
            urlTemplate: siteUrl(baseUrl, localizeInternalHref('/book', language)),
            actionPlatform: [
              'http://schema.org/DesktopWebPlatform',
              'http://schema.org/MobileWebPlatform',
            ],
          },
          result: {
            '@type': 'Reservation',
            name:
              language === 'he'
                ? 'הזמנת טיסה בסימולטור בואינג 737 MAX'
                : language === 'ru'
                  ? 'Бронирование полёта на авиасимуляторе Boeing 737 MAX'
                  : 'Boeing 737 MAX Flight Simulator Session Reservation',
          },
        },
        telephone: FACILITY_INFO.contact.phoneInternational,
        email: FACILITY_INFO.contact.email,
        contactPoint: [
          {
            '@type': 'ContactPoint',
            telephone: FACILITY_INFO.contact.phoneInternational,
            email: FACILITY_INFO.contact.email,
            contactType: 'customer service',
            areaServed: 'IL',
            availableLanguage: [...SUPPORTED_LANGUAGE_NAMES],
          },
        ],
        knowsAbout: [...TOPICAL_AUTHORITY_TOPICS],
        priceRange: packagePriceRange(),
        currenciesAccepted: 'ILS',
        paymentAccepted: 'Credit Card, Apple Pay, Google Pay, Bit, Gift Card',
        knowsLanguage: languageTags,
        areaServed: [
          { '@type': 'City', name: 'Tel Aviv-Yafo' },
          { '@type': 'Country', name: 'Israel' },
        ],
        description: copy.businessDescription,
        address: POSTAL_ADDRESS,
        geo: {
          '@type': 'GeoCoordinates',
          latitude: FACILITY_INFO.coordinates.lat,
          longitude: FACILITY_INFO.coordinates.lng,
        },
        hasMap: FACILITY_INFO.googleMapsUrl,
        openingHoursSpecification: [
          {
            '@type': 'OpeningHoursSpecification',
            dayOfWeek: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday'],
            opens: hours.sunThu.open,
            closes: schemaClosingTime(hours.sunThu.close),
          },
          {
            '@type': 'OpeningHoursSpecification',
            dayOfWeek: ['Friday'],
            opens: hours.friday.open,
            closes: schemaClosingTime(hours.friday.close),
          },
          {
            '@type': 'OpeningHoursSpecification',
            dayOfWeek: ['Saturday'],
            opens: hours.saturday.open,
            closes: schemaClosingTime(hours.saturday.close),
          },
        ],
        amenityFeature:
          language === 'ru'
            ? buildRuAmenities({
                minAge: requirements.minimumAgeYears,
                adultRange: requirements.adultSupervisionAgeRange,
                maxGuests: requirements.maxJumpseatGuests,
                yehuditMin: walkingMinutesFrom('yehudit-lrt'),
                hashalomMin: walkingMinutesFrom('hashalom-train'),
              })
            : language === 'he'
              ? buildHeAmenities({
                  minAge: requirements.minimumAgeYears,
                  adultRange: requirements.adultSupervisionAgeRange,
                  maxGuests: requirements.maxJumpseatGuests,
                  yehuditMin: walkingMinutesFrom('yehudit-lrt'),
                  hashalomMin: walkingMinutesFrom('hashalom-train'),
                })
              : [
                {
                  '@type': 'LocationFeatureSpecification',
                  name: `Minimum Pilot Age ${requirements.minimumAgeYears}+ (Ages ${requirements.adultSupervisionAgeRange} with Adult Supervision)`,
                  value: true,
                },
                {
                  '@type': 'LocationFeatureSpecification',
                  name: `Free Cockpit Jumpseat Observers (Up to ${requirements.maxJumpseatGuests} Guests)`,
                  value: true,
                },
                {
                  '@type': 'LocationFeatureSpecification',
                  name: `${walkingMinutesFrom('yehudit-lrt')} Minutes Walk from Yehudit Light Rail Station (Red Line)`,
                  value: true,
                },
                {
                  '@type': 'LocationFeatureSpecification',
                  name: `${walkingMinutesFrom('hashalom-train')} Minutes Walk from Tel Aviv HaShalom Train Station`,
                  value: true,
                },
              ],
        hasOfferCatalog: [
          {
            '@type': 'OfferCatalog',
            name: copy.consumerCatalogName,
            url: siteUrl(baseUrl, localizeInternalHref('/experiences', language)),
            itemListElement: CONSUMER_OFFER_PACKAGES.map((pkg) => packageOffer(pkg, baseUrl, language)),
          },
          {
            '@type': 'OfferCatalog',
            name: copy.proCatalogName,
            url: siteUrl(baseUrl, localizeInternalHref('/pro', language)),
            itemListElement: PROFESSIONAL_OFFER_PACKAGES.map((pkg) => packageOffer(pkg, baseUrl, language)),
          },
          {
            '@type': 'OfferCatalog',
            name: copy.corporateCatalogName,
            url: siteUrl(baseUrl, localizeInternalHref('/workshops', language)),
            itemListElement: CORPORATE_OFFER_PACKAGES.map((pkg) => packageOffer(pkg, baseUrl, language)),
          },
        ],
      },
      {
        '@type': 'WebSite',
        '@id': `${baseUrl}/#website`,
        url: baseUrl,
        name: copy.websiteName,
        alternateName: [...copy.websiteAlternateNames],
        inLanguage: languageTags,
        publisher: {
          '@id': `${baseUrl}/#localbusiness`,
        },
        copyrightHolder: {
          '@id': `${baseUrl}/#localbusiness`,
        },
        copyrightNotice: copy.copyrightNotice,
        usageInfo: siteUrl(baseUrl, localizeInternalHref('/rules', language)),
      },
    ],
  };
}

export interface VisibleFaq {
  question: string;
  answer: string;
}

/**
 * FAQPage markup for one route, built from the very strings that route renders in the
 * visitor's language. Callers pass the same array they map over in JSX, so the markup can
 * never say something the page does not show (Google's structured-data content policy).
 */
export function buildFaqPageStructuredData(input: { url: string; language: Language; faqs: readonly VisibleFaq[] }) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    '@id': `${input.url}#faq`,
    url: input.url,
    inLanguage: input.language,
    mainEntity: input.faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: { '@type': 'Answer', text: faq.answer },
    })),
  };
}

/** Serialises JSON-LD for a `<script type="application/ld+json">` without an early `</script>` break. */
export function serializeJsonLd(value: unknown): string {
  return JSON.stringify(value).replace(/</g, '\\u003c');
}
