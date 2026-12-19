import type { Metadata } from 'next';
import { FACILITY_INFO } from '@/lib/config/facility-info';
import type { Language } from '@/lib/i18n/languages';
import { DEFAULT_LANGUAGE, LANGUAGE_CODES } from '@/lib/i18n/language-preference';
import { localizeInternalHref } from '@/lib/i18n/locale-routing';
import {
  LOCALIZED_SEO_COPY,
  OG_IMAGE_BY_PAGE,
  OG_LOCALE_BY_LANGUAGE,
  SITE_NAME_BY_LANGUAGE,
  type SeoPageKey,
} from './locales';
import { siteUrl } from './site-routes';

export type { SeoPageKey };

interface PageSeoDefinition {
  path: string;
  title: string;
  description: string;
  keywords: string[];
}

const BASE_URL = FACILITY_INFO.primaryDomain;

export const PAGE_SEO_PATHS: Record<SeoPageKey, string> = {
  home: '/',
  book: '/book',
  experiences: '/experiences',
  subscriptions: '/subscriptions',
  offers: '/offers',
  crewClub: '/crew-club',
  blog: '/blog',
  about: '/about',
  pro: '/pro',
  groundSchool: '/ground-school',
  fearOfFlying: '/fear-of-flying',
  workshops: '/workshops',
  vouchers: '/gifts',
  contact: '/contact',
  rules: '/rules',
  privacy: '/privacy-policy',
  accessibility: '/accessibility',
};

const COMMON_GEO_AND_BUSINESS_META: Record<string, string> = {
  'geo.region': 'IL-TA',
  'geo.placename': 'Tel Aviv-Yafo, Israel',
  'geo.position': `${FACILITY_INFO.coordinates.lat};${FACILITY_INFO.coordinates.lng}`,
  ICBM: `${FACILITY_INFO.coordinates.lat}, ${FACILITY_INFO.coordinates.lng}`,
  'business:contact_data:street_address': FACILITY_INFO.address.streetEn,
  'business:contact_data:locality': 'Tel Aviv-Yafo',
  'business:contact_data:postal_code': FACILITY_INFO.address.postalCode,
  'business:contact_data:country_name': 'Israel',
  'business:contact_data:email': FACILITY_INFO.contact.email,
  'business:contact_data:phone_number': FACILITY_INFO.contact.phoneInternational,
  'business:contact_data:website': BASE_URL,
};

/**
 * Canonical English SEO definitions per page (backwards-compatible export for unit tests
 * and callers inspecting paths or English descriptions). All 7 locales live in `LOCALIZED_SEO_COPY`.
 */
export const PAGE_SEO_DEFINITIONS: Record<SeoPageKey, PageSeoDefinition> = Object.fromEntries(
  (Object.keys(PAGE_SEO_PATHS) as SeoPageKey[]).map((key) => [
    key,
    {
      path: PAGE_SEO_PATHS[key],
      ...LOCALIZED_SEO_COPY.en[key],
    },
  ])
) as Record<SeoPageKey, PageSeoDefinition>;

/**
 * Builds self-referencing canonical URL and complete 7-language `hreflang` alternates
 * (`he` at root + `x-default`, and `/en`, `/ru`, `/fr`, `/ar`, `/es`, `/de` prefixes).
 */
export function buildPageAlternates(
  path: string,
  language: Language = DEFAULT_LANGUAGE,
  baseUrl: string = BASE_URL
): { canonical: string; languages: Record<string, string> } {
  const canonical = siteUrl(baseUrl, localizeInternalHref(path, language));
  const languages: Record<string, string> = {};
  for (const code of LANGUAGE_CODES) {
    languages[code] = siteUrl(baseUrl, localizeInternalHref(path, code));
  }
  languages['x-default'] = siteUrl(baseUrl, path);
  return { canonical, languages };
}

export function buildPageMetadata(
  pageKey: SeoPageKey,
  language: Language = DEFAULT_LANGUAGE
): Metadata {
  const path = PAGE_SEO_PATHS[pageKey];
  const localized = LOCALIZED_SEO_COPY[language]?.[pageKey] ?? LOCALIZED_SEO_COPY.he[pageKey];
  const alternates = buildPageAlternates(path, language);
  const ogImage = OG_IMAGE_BY_PAGE[pageKey];
  const ogImageUrl = siteUrl(BASE_URL, ogImage.path);
  const ogImageAlt = ogImage.alt[language] ?? ogImage.alt.en;
  const ogLocale = OG_LOCALE_BY_LANGUAGE[language] ?? OG_LOCALE_BY_LANGUAGE.he;
  const alternateLocale = LANGUAGE_CODES.filter((code) => code !== language).map(
    (code) => OG_LOCALE_BY_LANGUAGE[code]
  );

  return {
    metadataBase: new URL(BASE_URL),
    title: localized.title,
    description: localized.description,
    keywords: localized.keywords,
    authors: [{ name: FACILITY_INFO.legalNameEn, url: BASE_URL }],
    creator: FACILITY_INFO.legalNameEn,
    publisher: FACILITY_INFO.legalNameEn,
    category: 'Aviation & Entertainment Simulation',
    alternates,
    openGraph: {
      title: localized.title,
      description: localized.description,
      url: alternates.canonical,
      siteName: SITE_NAME_BY_LANGUAGE[language] ?? SITE_NAME_BY_LANGUAGE.he,
      locale: ogLocale,
      alternateLocale,
      type: 'website',
      images: [
        {
          url: ogImageUrl,
          width: ogImage.width,
          height: ogImage.height,
          type: 'image/jpeg',
          alt: ogImageAlt,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: localized.title,
      description: localized.description,
      images: [{ url: ogImageUrl, alt: ogImageAlt }],
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        'max-video-preview': -1,
        'max-image-preview': 'large',
        'max-snippet': -1,
      },
    },
    other: COMMON_GEO_AND_BUSINESS_META,
  };
}
