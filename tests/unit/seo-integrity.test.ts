import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { FACILITY_INFO } from '@/lib/config/facility-info';
import { SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { LANGUAGES, type Language } from '@/lib/i18n/translations';
import { LANGUAGE_CODES } from '@/lib/i18n/language-preference';
import { localizeInternalHref } from '@/lib/i18n/locale-routing';
import { SUBSCRIPTION_PAGE_COPY } from '@/lib/data/subscription-page-copy';
import { getAllBlogPosts } from '@/lib/data/blog-posts';
import {
  buildPageAlternates,
  buildPageMetadata,
  PAGE_SEO_DEFINITIONS,
  PAGE_SEO_PATHS,
  type SeoPageKey,
} from '@/lib/seo/seo-config';
import { LOCALIZED_SEO_COPY, OG_IMAGE_BY_PAGE, OG_LOCALE_BY_LANGUAGE } from '@/lib/seo/locales';
import { buildBlogBreadcrumbJsonLd } from '@/lib/seo/blog-structured-data';
import { siteUrl } from '@/lib/seo/site-routes';
import {
  buildFaqPageStructuredData,
  buildSiteStructuredData,
  schemaClosingTime,
} from '@/lib/seo/structured-data';
import { StructuredDataJsonLd } from '@/components/seo/StructuredDataJsonLd';
import { FaqPageJsonLd } from '@/components/seo/FaqPageJsonLd';
import { REPO_ROOT, sourceFiles } from './_support/source';

/**
 * SEO integrity (AGENTS.md §8): every fact in the structured data and 7-language page
 * metadata is the registry's fact. Graphs are rendered through the real components, exactly
 * as the layout and pages emit them, then parsed back from <script type="application/ld+json">.
 */

type JsonObject = Record<string, unknown>;

function renderJsonLd(element: React.ReactElement): JsonObject {
  const html = renderToStaticMarkup(element);
  const match = /<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/.exec(html);
  if (!match) throw new Error('No JSON-LD script rendered');
  return JSON.parse(match[1]) as JsonObject;
}

/** Depth-first walk over every object in the JSON-LD tree. */
function* objects(value: unknown): Generator<JsonObject> {
  if (Array.isArray(value)) {
    for (const item of value) yield* objects(item);
  } else if (value !== null && typeof value === 'object') {
    yield value as JsonObject;
    for (const child of Object.values(value as JsonObject)) yield* objects(child);
  }
}

const typesOf = (node: JsonObject) => (Array.isArray(node['@type']) ? (node['@type'] as string[]) : [node['@type'] as string]);
const nodesOfType = (graph: unknown, type: string) => [...objects(graph)].filter((node) => typesOf(node).includes(type));
const toMinutes = (hhmm: string) => {
  const [hours, minutes] = hhmm.split(':').map(Number);
  return hours * 60 + minutes;
};

const siteGraph = renderJsonLd(React.createElement(StructuredDataJsonLd, { nonce: 'test-nonce' }));
const graphNodes = siteGraph['@graph'] as JsonObject[];
const localBusiness = graphNodes.find((node) => typesOf(node).includes('LocalBusiness'))!;
const website = graphNodes.find((node) => typesOf(node).includes('WebSite'))!;
const packageBySlug = new Map(SIMULATOR_PACKAGES.map((pkg) => [pkg.slug, pkg]));
const BASE_URL = FACILITY_INFO.primaryDomain;

describe('site-wide JSON-LD graph', () => {
  it('is one schema.org graph with the local business and the website', () => {
    expect(siteGraph['@context']).toBe('https://schema.org');
    expect(localBusiness).toBeDefined();
    expect(website).toBeDefined();
    expect(website.publisher).toEqual({ '@id': localBusiness['@id'] });
  });

  it('includes logo, local cockpit images, areaServed, knowsLanguage and multilingual alternateName', () => {
    expect(localBusiness.logo).toBe(`${BASE_URL}/brand/simdream-logo.png`);
    const images = localBusiness.image as string[];
    expect(images.length).toBeGreaterThanOrEqual(3);
    for (const img of images) {
      expect(img.startsWith(`${BASE_URL}/`)).toBe(true);
      const localPath = path.join(REPO_ROOT, 'public', img.slice(BASE_URL.length));
      expect(existsSync(localPath), `Missing JSON-LD image ${localPath}`).toBe(true);
    }
    expect(localBusiness.areaServed).toEqual([
      { '@type': 'City', name: 'Tel Aviv-Yafo' },
      { '@type': 'Country', name: 'Israel' },
    ]);
    expect(localBusiness.knowsLanguage).toEqual(LANGUAGE_CODES.map((code) => `${code}-IL`));
    const alternates = localBusiness.alternateName as string[];
    expect(alternates.some((name) => /[\u0590-\u05FF]/.test(name))).toBe(true);
    expect(alternates.some((name) => /[\u0400-\u04FF]/.test(name))).toBe(true);
    expect(alternates.some((name) => /[\u0600-\u06FF]/.test(name))).toBe(true);
  });

  it('prices every Offer from the package registry and never invents one', () => {
    const offers = nodesOfType(siteGraph, 'Offer');
    expect(offers.length).toBeGreaterThan(0);
    for (const offer of offers) {
      const slug = new URL(offer.url as string).searchParams.get('package');
      const pkg = packageBySlug.get(slug ?? '');
      expect(pkg, `Offer ${offer.name} points at an unknown package ${slug}`).toBeDefined();
      expect(offer.price, `price of ${pkg!.id}`).toBe(String(pkg!.priceIls));
      expect(offer.priceCurrency).toBe('ILS');
      expect(offer.name).toBe(pkg!.title);
    }
  });

  it('offers the three PRO tiers at their registry prices', () => {
    const proPackages = SIMULATOR_PACKAGES.filter((pkg) => pkg.category === 'training');
    expect(proPackages).toHaveLength(3);
    const offers = nodesOfType(siteGraph, 'Offer');
    for (const pkg of proPackages) {
      const offer = offers.find((candidate) => (candidate.url as string).endsWith(`package=${pkg.slug}`));
      expect(offer, `no Offer for ${pkg.id}`).toBeDefined();
      expect(offer!.price).toBe(String(pkg.priceIls));
    }
  });

  it('derives the price range from the cheapest and most expensive package', () => {
    const prices = SIMULATOR_PACKAGES.map((pkg) => pkg.priceIls);
    const min = Math.min(...prices).toLocaleString('en-US');
    const max = Math.max(...prices).toLocaleString('en-US');
    expect(localBusiness.priceRange).toBe(`₪${min} - ₪${max}`);
  });

  it('opens and closes with the operating window (Sun–Sat 09:00–24:00)', () => {
    const specs = localBusiness.openingHoursSpecification as JsonObject[];
    expect(specs).toHaveLength(1);
    const [spec] = specs;
    expect(spec.dayOfWeek).toEqual(['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']);
    expect(toMinutes(spec.opens as string)).toBe(FACILITY_INFO.hours.daily.openMin);
    const closeMin = toMinutes(spec.closes as string);
    expect(FACILITY_INFO.hours.daily.closeMin === 1440 ? closeMin + 1 : closeMin).toBe(FACILITY_INFO.hours.daily.closeMin);
    expect(schemaClosingTime('24:00')).toBe('23:59');
    expect(schemaClosingTime('22:30')).toBe('22:30');
  });

  it('links the Google profile, the alternate domain, WhatsApp and the three social profiles (sameAs)', () => {
    expect(localBusiness.sameAs).toEqual(
      expect.arrayContaining([
        FACILITY_INFO.googleMapsUrl,
        FACILITY_INFO.alternateDomain,
        FACILITY_INFO.contact.whatsappHref,
        FACILITY_INFO.social.instagramUrl,
        FACILITY_INFO.social.facebookUrl,
        FACILITY_INFO.social.youtubeUrl,
      ])
    );
    expect(new Set(localBusiness.sameAs as string[]).size).toBe((localBusiness.sameAs as string[]).length);
  });

  it('takes contact and address facts from the facility config', () => {
    expect(localBusiness.telephone).toBe(FACILITY_INFO.contact.phoneInternational);
    expect(localBusiness.email).toBe(FACILITY_INFO.contact.email);
    expect(localBusiness.taxID).toBe(FACILITY_INFO.companyRegistrationNumber);
    const address = localBusiness.address as JsonObject;
    expect(address.streetAddress).toBe(FACILITY_INFO.address.streetEn);
    expect(address.postalCode).toBe(FACILITY_INFO.address.postalCode);
  });

  it('declares all seven interface languages, Spanish and German included', () => {
    const tags = website.inLanguage as string[];
    expect(tags).toHaveLength(LANGUAGES.length);
    for (const language of LANGUAGES) expect(tags).toContain(`${language.code}-IL`);
    expect(tags).toContain('es-IL');
    expect(tags).toContain('de-IL');
  });

  it.each(LANGUAGE_CODES)('localizes JSON-LD description, catalogs and Offer URLs cleanly for %s', (language) => {
    const rendered = renderJsonLd(React.createElement(StructuredDataJsonLd, { nonce: 'test-nonce', language }));
    expect(rendered).toEqual(buildSiteStructuredData(BASE_URL, language));
    const nodes = rendered['@graph'] as JsonObject[];
    const biz = nodes.find((node) => typesOf(node).includes('LocalBusiness'))!;
    const catalogs = biz.hasOfferCatalog as JsonObject[];
    expect(catalogs[0]!.url).toBe(siteUrl(BASE_URL, localizeInternalHref('/experiences', language)));
    expect(catalogs[1]!.url).toBe(siteUrl(BASE_URL, localizeInternalHref('/pro', language)));
    const offers = nodesOfType(rendered, 'Offer');
    const expectedBookPrefix = siteUrl(BASE_URL, localizeInternalHref('/book', language));
    for (const offer of offers) {
      expect((offer.url as string).startsWith(`${expectedBookPrefix}?package=`)).toBe(true);
    }
    expect(nodesOfType(rendered, 'FAQPage')).toEqual([]);
    for (const node of objects(rendered)) {
      expect(node).not.toHaveProperty('aggregateRating');
      expect(node).not.toHaveProperty('review');
    }
  });
});

describe('FAQPage markup', () => {
  const languagesWithCopy = Object.keys(SUBSCRIPTION_PAGE_COPY) as Language[];

  it.each(languagesWithCopy)('on /subscriptions repeats the visible %s questions and answers verbatim', (language) => {
    const copy = SUBSCRIPTION_PAGE_COPY[language]!;
    const url = `${FACILITY_INFO.primaryDomain}${PAGE_SEO_DEFINITIONS.subscriptions.path}`;
    const faqPage = renderJsonLd(React.createElement(FaqPageJsonLd, { url, language, faqs: copy.faqs }));
    expect(faqPage['@type']).toBe('FAQPage');
    expect(faqPage.url).toBe(url);
    expect(faqPage.inLanguage).toBe(language);
    const questions = faqPage.mainEntity as JsonObject[];
    expect(questions.map((question) => question.name)).toEqual(copy.faqs.map((faq) => faq.question));
    expect(questions.map((question) => (question.acceptedAnswer as JsonObject).text)).toEqual(copy.faqs.map((faq) => faq.answer));
    expect(buildFaqPageStructuredData({ url, language, faqs: copy.faqs })).toEqual(faqPage);
  });

  it('is emitted only by routes that render the same FAQ array they pass to it', () => {
    const jsonLdConsumers = sourceFiles('app', 'components')
      .filter((file) => !file.endsWith('FaqPageJsonLd.tsx'))
      .map((file) => [path.relative(REPO_ROOT, file), readFileSync(file, 'utf8')] as const)
      .filter(([, source]) => /FaqPageJsonLd|'FAQPage'/.test(source));
    expect(jsonLdConsumers.map(([file]) => file).sort()).toEqual([
      'components/ui/FaqAccordion.tsx',
    ]);
    for (const [file, source] of jsonLdConsumers) {
      expect(source, `${file} must pass faqs to FaqPageJsonLd`).toMatch(/faqs=\{faqs\}/);
      expect(source, `${file} must visibly map faqs`).toMatch(/faqs\.map\(/);
      expect(source).toMatch(/faq\.question/);
      expect(source).toMatch(/faq\.answer/);
    }

    const accordionConsumers = sourceFiles('app', 'components')
      .filter((file) => !file.endsWith('FaqAccordion.tsx'))
      .map((file) => [path.relative(REPO_ROOT, file), readFileSync(file, 'utf8')] as const)
      .filter(([, source]) => /<FaqAccordion\b/.test(source));
    expect(accordionConsumers.map(([file]) => file).sort()).toEqual([
      'components/crew-club/CrewClubView.tsx',
      'components/subscriptions/SubscriptionsView.tsx',
    ]);
    for (const [file, source] of accordionConsumers) {
      expect(source, `${file} must pass a localized FAQ array to FaqAccordion`).toMatch(/faqs=\{\w+\.faqs\}/);
    }
  });
});

describe('7-language SEO metadata, canonicals, hreflang & OG images', () => {
  const pageKeys = Object.keys(PAGE_SEO_PATHS) as SeoPageKey[];
  const HEBREW = /[\u0590-\u05FF]/;
  const CYRILLIC = /[\u0400-\u04FF]/;
  const ARABIC = /[\u0600-\u06FF]/;
  const ARABIC_INDIC = /[\u0660-\u0669]/;
  const FORBIDDEN_CLINICAL = /\b(therapy|терапия|terapia|therapie)\b|טיפול\s+רפואי|علاج\s+طبي/i;

  it('quotes package prices that match the registry', () => {
    const quoted = [...PAGE_SEO_DEFINITIONS.experiences.description.matchAll(/₪([\d,]+)/g)].map(([, amount]) => Number(amount.replace(/,/g, '')));
    expect(quoted.length).toBeGreaterThan(0);
    const registryPrices = new Set(SIMULATOR_PACKAGES.flatMap((pkg) => [pkg.priceIls, pkg.primeTimePriceIls ?? pkg.priceIls]));
    for (const amount of quoted) expect(registryPrices, `₪${amount} is not a registry price`).toContain(amount);
  });

  it('quotes the operating window and the facility contact details, never a stale copy', () => {
    const { description } = PAGE_SEO_DEFINITIONS.contact;
    expect(description).toContain(`${FACILITY_INFO.hours.daily.open}-${FACILITY_INFO.hours.daily.close}`);
    expect(description).toContain(FACILITY_INFO.contact.phoneDisplay);
    expect(description).toContain(FACILITY_INFO.contact.email);
  });

  it('registers /crew-club with fact-locked Flight Credit and Wingman Referral figures in all 7 languages', () => {
    expect(PAGE_SEO_PATHS.crewClub).toBe('/crew-club');
    for (const language of LANGUAGE_CODES) {
      const { description } = LOCALIZED_SEO_COPY[language].crewClub;
      expect(description, `${language}.crewClub ₪1`).toContain('₪1');
      expect(description, `${language}.crewClub ₪50`).toContain('₪50');
      expect(description, `${language}.crewClub ₪100`).toContain('₪100');
    }
  });

  it.each(LANGUAGE_CODES)('builds self-referencing canonical, all 7 hreflang alternates, OG image and clean copy for %s', (language) => {
    const titles = new Set<string>();
    const descriptions = new Set<string>();

    for (const key of pageKeys) {
      const meta = buildPageMetadata(key, language);
      const copy = LOCALIZED_SEO_COPY[language][key];
      const pagePath = PAGE_SEO_PATHS[key];
      const expectedAlternates = buildPageAlternates(pagePath, language);

      expect(meta.title, `${language}.${key}.title`).toBe(copy.title);
      expect(meta.description, `${language}.${key}.description`).toBe(copy.description);
      expect(copy.title.length, `${language}.${key}.title`).toBeGreaterThan(15);
      expect(copy.description.length, `${language}.${key}.description`).toBeGreaterThan(60);
      expect(titles.has(copy.title), `Duplicate title ${language}.${key}`).toBe(false);
      expect(descriptions.has(copy.description), `Duplicate description ${language}.${key}`).toBe(false);
      titles.add(copy.title);
      descriptions.add(copy.description);

      // Self-referencing canonical & complete reciprocal hreflang set + x-default
      expect(meta.alternates?.canonical).toBe(expectedAlternates.canonical);
      expect(meta.alternates?.languages).toEqual(expectedAlternates.languages);
      expect(Object.keys(meta.alternates?.languages ?? {}).sort()).toEqual([...LANGUAGE_CODES, 'x-default'].sort());

      // OpenGraph locale + local verified cockpit image
      const og = meta.openGraph as Record<string, unknown>;
      expect(og.locale).toBe(OG_LOCALE_BY_LANGUAGE[language]);
      expect(og.url).toBe(expectedAlternates.canonical);
      const ogImages = og.images as Array<{ url: string; alt: string }>;
      expect(ogImages).toHaveLength(1);
      const imgFile = path.join(REPO_ROOT, 'public', OG_IMAGE_BY_PAGE[key].path);
      expect(existsSync(imgFile), `Missing OG image ${imgFile}`).toBe(true);
      expect(ogImages[0]!.url).toBe(siteUrl(BASE_URL, OG_IMAGE_BY_PAGE[key].path));

      // Script purity & truthfulness guardrails
      const combined = `${copy.title} ${copy.description}`;
      expect(combined, `${language}.${key} forbidden Stripe`).not.toMatch(/\bstripe\b/i);
      expect(combined, `${language}.${key} forbidden Discounted Promotion`).not.toMatch(/discounted promotion/i);
      if (key === 'home') {
        expect(combined, `${language}.home 3DoF`).toMatch(/3dof/i);
        expect(combined, `${language}.home minAge`).not.toMatch(/מגיל 10|ages?\s*10|10\+|от 10|dès 10|من عمر 10|desde 10|ab 10/i);
      }
      if (key !== 'fearOfFlying') expect(combined, `${language}.${key} clinical`).not.toMatch(FORBIDDEN_CLINICAL);
      if (language === 'he') {
        expect(copy.title, `he.${key}`).toMatch(HEBREW);
        expect(combined, `he.${key} unhyphenated prefix`).not.toMatch(/(?:^|\s)[בלהמכ][0-9]/);
      } else {
        expect(combined, `${language}.${key} Hebrew ח.פ. leak`).not.toContain('ח.פ.');
      }
      if (language === 'en') {
        expect(combined, `en.${key} non-Latin leak`).not.toMatch(HEBREW);
        expect(combined, `en.${key} non-Latin leak`).not.toMatch(CYRILLIC);
        expect(combined, `en.${key} non-Latin leak`).not.toMatch(ARABIC);
      }
      if (language === 'ru') expect(copy.title, `ru.${key}`).toMatch(CYRILLIC);
      if (language === 'ar') {
        expect(copy.title, `ar.${key}`).toMatch(ARABIC);
        expect(combined, `ar.${key} Eastern Arabic numerals`).not.toMatch(ARABIC_INDIC);
      }
    }
  });

  it('localizes blog BreadcrumbList Home and Blog URLs for every supported language', () => {
    for (const lang of LANGUAGE_CODES) {
      const crumb = buildBlogBreadcrumbJsonLd({
        slug: 'test-article',
        shortSlug: 'test-article',
        title: 'Test Title',
        language: lang,
      });
      const items = crumb.itemListElement as Array<{ position: number; item: string }>;
      expect(items[0]!.item).toBe(siteUrl(BASE_URL, localizeInternalHref('/', lang)));
      expect(items[1]!.item).toBe(siteUrl(BASE_URL, localizeInternalHref('/blog', lang)));
    }
  });
});

describe('blog cover images and the CSP', () => {
  it('allows every blog cover host in img-src so the covers actually render', () => {
    const proxy = readFileSync(path.join(REPO_ROOT, 'proxy.ts'), 'utf8');
    const imgSrc = /"img-src ([^"]+)"/.exec(proxy)?.[1];
    expect(imgSrc).toBeDefined();
    const allowed = imgSrc!.split(/\s+/);
    const coverHosts = new Set(getAllBlogPosts().map((post) => new URL(post.coverImage).origin));
    expect(coverHosts.size).toBeGreaterThan(0);
    for (const host of coverHosts) expect(allowed, `${host} is blocked by the CSP`).toContain(host);
    expect(allowed.filter((source) => source.startsWith('https://')).sort()).toEqual(
      [...coverHosts, 'https://lh3.googleusercontent.com'].sort()
    );
  });

  it('allows only the approved Wix video host for optional marketing reels', () => {
    const proxy = readFileSync(path.join(REPO_ROOT, 'proxy.ts'), 'utf8');
    const mediaSrc = /"media-src ([^"]+)"/.exec(proxy)?.[1];

    expect(mediaSrc).toBeDefined();
    expect(mediaSrc!.split(/\s+/)).toEqual(["'self'", 'https://video.wixstatic.com']);
  });
});
