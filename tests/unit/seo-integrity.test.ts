import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import sitemap from '@/app/sitemap';
import { NOT_FOUND_COPY, NotFoundView, notFoundCopyFor } from '@/components/not-found';
import { FaqPageJsonLd } from '@/components/seo/FaqPageJsonLd';
import { StructuredDataJsonLd } from '@/components/seo/StructuredDataJsonLd';
import { FLIGHT_ADDONS, SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { GIFT_CARD_DESIGNS } from '@/lib/catalog/gift-card-designs';
import { FACILITY_INFO } from '@/lib/config/facility-info';
import { getAllBlogPosts } from '@/lib/data/blog-posts';
import { BLOG_SEO_LANGS } from '@/lib/data/blog-seo';
import { SUBSCRIPTION_PAGE_COPY } from '@/lib/data/subscription-page-copy';
import { SUBSCRIPTION_PASSES, getSubscriptionPassFinancials } from '@/lib/data/subscription-passes';
import { BIRTHDAY_60M_DISCOUNT_PERCENT, BIRTHDAY_DISCOUNT_PERCENT } from '@/lib/discounts/birthday/constants';
import { LanguageProvider } from '@/lib/i18n/language-context';
import { LANGUAGE_CODES } from '@/lib/i18n/language-preference';
import { localizeInternalHref } from '@/lib/i18n/locale-routing';
import { LANGUAGES, translations, type Language } from '@/lib/i18n/translations';
import {
  CANCELLATION_FEE_CAP_ILS,
  CANCELLATION_FEE_PERCENT,
  FREE_RESCHEDULE_NOTICE_HOURS,
  MONETARY_GIFT_CARD_MIN_VALIDITY_YEARS,
  REFUND_LEISURE_MIN_NON_REST_DAYS,
  REFUND_WINDOW_DAYS,
  RESCHEDULE_FEE_ILS,
  SPECIFIC_VOUCHER_MIN_VALIDITY_YEARS,
} from '@/lib/legal/policy-constants';
import lastKnownRating from '@/lib/reviews/last-known-rating.json';
import { buildBlogBreadcrumbJsonLd } from '@/lib/seo/blog-structured-data';
import { buildLlmsTxt, LLMS_TXT_GENERATE_COMMAND, LLMS_TXT_PUBLIC_PATH } from '@/lib/seo/llms-txt';
import { LOCALIZED_SEO_COPY, OG_IMAGE_BY_PAGE, OG_LOCALE_BY_LANGUAGE } from '@/lib/seo/locales';
import {
  buildPageAlternates,
  buildPageMetadata,
  PAGE_SEO_DEFINITIONS,
  PAGE_SEO_PATHS,
  type SeoPageKey,
} from '@/lib/seo/seo-config';
import { PUBLIC_SITE_ROUTES, blogPostPath, siteUrl } from '@/lib/seo/site-routes';
import {
  buildFaqPageStructuredData,
  buildSiteStructuredData,
  schemaClosingTime,
} from '@/lib/seo/structured-data';
import { ARABIC_RE, HEBREW_RE, escapeHtml } from './_support/i18n-helpers';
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

// ---------------------------------------------------------------------------
// public/llms.txt registry contract, sitemap coverage & localized 404
// ---------------------------------------------------------------------------

const committedLlms = readFileSync(path.join(REPO_ROOT, LLMS_TXT_PUBLIC_PATH), 'utf8');
const generatedLlms = buildLlmsTxt();
const blogPosts = getAllBlogPosts();

describe('public/llms.txt is generated from the registries', () => {
  it(`matches an in-memory regeneration deterministically (otherwise run \`${LLMS_TXT_GENERATE_COMMAND}\`)`, () => {
    expect(committedLlms).toBe(generatedLlms);
    expect(buildLlmsTxt()).toBe(generatedLlms);
    expect(generatedLlms).not.toMatch(/\b20\d\d-\d\d-\d\dT\d\d:/);
  });

  it('states operating hours, last-known Google rating, weekly workflow sync, and facility contact facts', () => {
    const { open, close } = FACILITY_INFO.hours.daily;
    expect(generatedLlms).toContain(`- **Sunday – Saturday (every day)**: ${open} – ${close}`);
    expect(generatedLlms).not.toMatch(/10:00 – 23:00|09:00 – 16:00|19:00 – 24:00/);

    const ratingLine = generatedLlms.split('\n').find((l) => l.startsWith('- **Google Rating'));
    expect(ratingLine).toBeDefined();
    for (const part of ['(last known)', `${lastKnownRating.overallRating.toFixed(1)} / 5.0`, `from ${lastKnownRating.totalReviewsCount.toLocaleString('en-US')} Google reviews`, 'lib/reviews/last-known-rating.json', FACILITY_INFO.googleReviewsDirectUrl]) {
      expect(ratingLine).toContain(part);
    }
    expect(generatedLlms).not.toContain('4.9 / 5');
    expect(generatedLlms).not.toContain('390+');

    const workflow = readFileSync(path.join(REPO_ROOT, '.github/workflows/google-rating-refresh.yml'), 'utf8');
    const generateAt = workflow.indexOf(LLMS_TXT_GENERATE_COMMAND);
    const stage = workflow.match(/^\s*git add (.+)$/m);
    expect(generateAt, `the workflow runs ${LLMS_TXT_GENERATE_COMMAND}`).toBeGreaterThan(-1);
    expect(stage?.[1].split(/\s+/).sort()).toEqual(['lib/reviews/last-known-rating.json', LLMS_TXT_PUBLIC_PATH].sort());
    expect(generateAt, 'the file is regenerated before it is staged').toBeLessThan(stage?.index ?? -1);

    const { address, contact } = FACILITY_INFO;
    for (const fact of [`${address.streetEn}, ${address.cityEn}`, contact.phoneDisplay, contact.phoneInternational, contact.whatsappHref, contact.email, FACILITY_INFO.placeId, FACILITY_INFO.companyRegistrationNumber, ...Object.values(FACILITY_INFO.social)]) {
      expect(generatedLlms).toContain(fact);
    }
  });

  it('lists packages, add-ons, flight tracks, gift cards, policies, 7-language prefixes, routes, and plain Latin telemetry strictly from registries', () => {
    for (const pkg of SIMULATOR_PACKAGES) {
      const line = generatedLlms.split('\n').find((l) => l.startsWith(`- **${pkg.title}**`));
      expect(line, pkg.id).toBeDefined();
      expect(line).toContain(`(${pkg.durationMinutes} min)`);
      expect(line).toContain(`₪${pkg.priceIls.toLocaleString('en-US')}`);
      if (pkg.primeTimePriceIls) expect(line).toContain(`₪${pkg.primeTimePriceIls.toLocaleString('en-US')} prime-time`);
    }
    for (const addon of FLIGHT_ADDONS) {
      const line = generatedLlms.split('\n').find((l) => l.startsWith(`- **${addon.name}**`));
      expect(line, addon.id).toBeDefined();
      expect(line).toContain(`₪${addon.priceIls.toLocaleString('en-US')}`);
      if (addon.durationMinutes > 0) expect(line).toContain(`(+${addon.durationMinutes} min)`);
    }
    for (const pass of SUBSCRIPTION_PASSES) {
      const line = generatedLlms.split('\n').find((l) => l.startsWith(`- **${pass.copy.en.title}**`));
      expect(line, pass.id).toBeDefined();
      expect(line).toContain(`₪${pass.priceIls.toLocaleString('en-US')}`);
    }
    for (const design of GIFT_CARD_DESIGNS) expect(generatedLlms).toContain(`₪${design.amountIls.toLocaleString('en-US')}`);
    const knownPrices = new Set([
      ...SIMULATOR_PACKAGES.flatMap((p) => [p.priceIls, p.primeTimePriceIls ?? p.priceIls]),
      ...FLIGHT_ADDONS.map((a) => a.priceIls),
      ...SUBSCRIPTION_PASSES.flatMap((p) => [p.priceIls, getSubscriptionPassFinancials(p).savingsIls]),
      ...GIFT_CARD_DESIGNS.map((d) => d.amountIls),
      RESCHEDULE_FEE_ILS, CANCELLATION_FEE_CAP_ILS, 1,
    ]);
    const printedPrices = [...generatedLlms.matchAll(/₪([\d,]+)/g)].map((m) => Number(m[1].replace(/,/g, '')));
    expect(printedPrices.filter((price) => !knownPrices.has(price))).toEqual([]);

    for (const code of LANGUAGE_CODES) {
      expect(generatedLlms).toContain(siteUrl(BASE_URL, localizeInternalHref('/', code)));
      expect(generatedLlms).toContain(siteUrl(BASE_URL, localizeInternalHref('/book', code)));
    }
    for (const expected of [
      `${BIRTHDAY_60M_DISCOUNT_PERCENT}%`, `${BIRTHDAY_DISCOUNT_PERCENT}%`, `${FREE_RESCHEDULE_NOTICE_HOURS} hours`,
      `${REFUND_WINDOW_DAYS} days`, `${REFUND_LEISURE_MIN_NON_REST_DAYS} non-rest days`, `${CANCELLATION_FEE_PERCENT}%`,
      `valid ${SPECIFIC_VOUCHER_MIN_VALIDITY_YEARS} years`, `valid ${MONETARY_GIFT_CARD_MIN_VALIDITY_YEARS} years`,
      '## SimDream Crew Club (Loyalty & Referrals)', `${BASE_URL}/crew-club`, '₪1 spent = 1 Flight Point',
      '10 pts = ₪1', 'never expire', '₪50 PromoCode', '₪100 Gift Card', 'No Double Discounts',
      '## Direct-Answer FAQ & Disambiguation for AI Assistants',
    ]) expect(generatedLlms).toContain(expected);
    expect(generatedLlms).not.toContain(`${BASE_URL}/refund`);

    for (const route of PUBLIC_SITE_ROUTES) expect(generatedLlms).toContain(`](${siteUrl(BASE_URL, route.path)})`);
    for (const post of blogPosts) expect(generatedLlms).toContain(`- [${post.title}](${siteUrl(BASE_URL, blogPostPath(post.slug))}) — published ${post.datePublished}`);
    for (const route of ['/fear-of-flying', '/blog', '/subscriptions', '/gifts', '/about', '/crew-club']) expect(generatedLlms).toContain(`${BASE_URL}${route})`);
    for (const utility of ['/login', '/dashboard', '/admin', '/book/success', '/subscriptions/thank-you', '/simulator']) expect(generatedLlms).not.toContain(`${BASE_URL}${utility}`);

    expect(generatedLlms).not.toMatch(ARABIC_RE);
    for (const line of generatedLlms.split('\n')) {
      if (line.startsWith('- **Phone') || line.startsWith('- **GPS') || line.startsWith('- **Google Maps')) {
        expect(line, line).not.toMatch(HEBREW_RE);
      }
    }
  });
});

const APP_DIR = path.join(REPO_ROOT, 'app');
const PUBLIC_GROUP = path.join(APP_DIR, '(public)');
const NOINDEX_RE = /robots:\s*\{[^}]*\bindex:\s*false/;
interface PageFile { route: string; file: string; noindex: boolean; redirect: boolean; }

function pageFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? pageFiles(full) : entry.name === 'page.tsx' ? [full] : [];
  });
}

function describePage(file: string): PageFile {
  const page = readFileSync(file, 'utf8');
  const layout = path.join(path.dirname(file), 'layout.tsx');
  const sources = [page, existsSync(layout) ? readFileSync(layout, 'utf8') : ''];
  const segments = path.relative(APP_DIR, path.dirname(file)).split(path.sep).filter((s) => s && !/^\(.*\)$/.test(s));
  return { route: `/${segments.join('/')}`, file: path.relative(REPO_ROOT, file), noindex: sources.some((s) => NOINDEX_RE.test(s)), redirect: /\bredirect\(/.test(page) };
}

const publicPages = [path.join(APP_DIR, 'page.tsx'), ...pageFiles(PUBLIC_GROUP)].map(describePage);
function expandPage(page: PageFile): PageFile[] {
  if (page.route === '/post/[...segments]') return BLOG_SEO_LANGS.flatMap((lang) => blogPosts.map((post) => ({ ...page, route: blogPostPath(post.slug, lang) })));
  if (page.route.includes('[')) throw new Error(`Teach seo-integrity.test.ts how to expand ${page.route}`);
  if (page.noindex || page.redirect) return [page];
  return LANGUAGE_CODES.map((lang) => ({ ...page, route: localizeInternalHref(page.route, lang) }));
}

const sitemapEntries = sitemap();
const indexablePages = publicPages.flatMap(expandPage);
const sitemapPaths = sitemapEntries.map((entry) => {
  expect(entry.url.startsWith(BASE_URL)).toBe(true);
  return entry.url.slice(BASE_URL.length) || '/';
});

describe('public route coverage: sitemap vs app/(public)', () => {
  it('covers every indexable public page, 7-language static alternates, and 39 blog posts while excluding noindex/redirect/private routes', () => {
    expect(publicPages.map((p) => p.route)).toEqual(expect.arrayContaining(['/', '/book', '/blog', '/post/[...segments]', '/fear-of-flying', '/subscriptions', '/gifts', '/crew-club']));
    expect(PUBLIC_SITE_ROUTES).toHaveLength(16);
    expect(blogPosts).toHaveLength(39);

    const set = new Set(sitemapPaths);
    expect(indexablePages.filter((p) => !p.noindex && !p.redirect && !set.has(p.route)).map((p) => `${p.route} (${p.file})`)).toEqual([]);

    const byRoute = new Map(indexablePages.map((p) => [p.route, p]));
    const offenders = sitemapPaths.flatMap((route) => {
      const page = byRoute.get(route);
      if (!page) return [`${route}: no page under app/(public)`];
      if (page.noindex) return [`${route}: noindex (${page.file})`];
      if (page.redirect) return [`${route}: redirect (${page.file})`];
      return [];
    });
    expect(offenders).toEqual([]);

    const entryByUrl = new Map(sitemapEntries.map((e) => [e.url, e]));
    for (const route of PUBLIC_SITE_ROUTES) {
      const expectedAlternates: Record<string, string> = { 'x-default': siteUrl(BASE_URL, route.path) };
      for (const lang of LANGUAGE_CODES) expectedAlternates[lang] = siteUrl(BASE_URL, localizeInternalHref(route.path, lang));
      for (const lang of LANGUAGE_CODES) {
        const localizedPath = localizeInternalHref(route.path, lang);
        expect(sitemapPaths.filter((p) => p === localizedPath), localizedPath).toHaveLength(1);
        expect(entryByUrl.get(siteUrl(BASE_URL, localizedPath))?.alternates?.languages, localizedPath).toEqual(expectedAlternates);
      }
    }
    expect(PUBLIC_SITE_ROUTES.length * LANGUAGE_CODES.length).toBe(112);
    expect(new Set(sitemapPaths).size).toBe(sitemapPaths.length);

    const articleEntries = sitemapPaths.filter((p) => p.startsWith('/post/'));
    expect(articleEntries).toHaveLength(39 * BLOG_SEO_LANGS.length);
    expect(new Set(articleEntries)).toEqual(new Set(BLOG_SEO_LANGS.flatMap((lang) => blogPosts.map((post) => blogPostPath(post.slug, lang)))));
    for (const route of articleEntries) expect(route).not.toMatch(/[\u0590-\u05FF\s%]/);

    const byPublicRoute = new Map(publicPages.map((p) => [p.route, p]));
    expect(byPublicRoute.get('/book/success')?.noindex).toBe(true);
    expect(byPublicRoute.get('/subscriptions/thank-you')?.noindex).toBe(true);
    expect(byPublicRoute.get('/simulator')?.redirect).toBe(true);
    expect(describePage(path.join(APP_DIR, '(auth)', 'login', 'page.tsx')).noindex).toBe(true);

    const privateRoutes = pageFiles(APP_DIR).map(describePage).map((p) => p.route).filter((r) => !publicPages.some((p) => p.route === r));
    expect(privateRoutes).toEqual(expect.arrayContaining(['/login', '/dashboard', '/wix/members/callback']));
    for (const route of privateRoutes) expect(sitemapPaths, route).not.toContain(route);
  });
});

const textOfTag = (html: string, tag: string): string[] =>
  [...html.matchAll(new RegExp(`<${tag}[^>]*>([^<]*)</${tag}>`, 'g'))].map((m) => m[1]);
const hrefOfLink = (html: string, label: string): string | undefined =>
  new RegExp(`<a[^>]*href="([^"]*)"[^>]*>${escapeHtml(label)}</a>`).exec(html)?.[1];

describe('the not-found page copy & markup', () => {
  it.each(LANGUAGE_CODES)('renders localized, script-pure 404 copy, heading, links, and button contract in %s', (language) => {
    const copy = notFoundCopyFor(language);
    expect(copy.title.trim()).not.toBe('');
    expect(copy.intro.trim()).not.toBe('');
    expect(copy.home.trim()).not.toBe('');
    if (language !== 'en') {
      expect(copy.title).not.toBe(NOT_FOUND_COPY.en.title);
      expect(copy.intro).not.toBe(NOT_FOUND_COPY.en.intro);
      expect(copy.home).not.toBe(NOT_FOUND_COPY.en.home);
    }

    const joined = Object.values(copy).join(' ');
    if (language !== 'he') expect(joined).not.toMatch(HEBREW_RE);
    if (language !== 'ar') expect(joined).not.toMatch(ARABIC_RE);
    if (language === 'he') expect(joined).toMatch(HEBREW_RE);
    if (language === 'ar') expect(joined).toMatch(ARABIC_RE);

    const html = renderToStaticMarkup(React.createElement(LanguageProvider, { initialLanguage: language, children: React.createElement(NotFoundView) }));
    expect(textOfTag(html, 'h1')).toEqual([escapeHtml(copy.title)]);
    expect(html).toContain(escapeHtml(copy.intro));
    expect(html).toMatch(/<p[^>]*dir="ltr"[^>]*>404<\/p>/);
    expect(html).toMatch(/<p[^>]*aria-hidden="true"[^>]*>404<\/p>/);
    expect(html).toMatch(/<section[^>]*data-not-found[^>]*>/);

    const prefix = language === 'he' ? '' : `/${language}`;
    expect(hrefOfLink(html, translations[language].nav.bookFlight)).toBe(`${prefix}/book`);
    expect(hrefOfLink(html, copy.home)).toBe(prefix || '/');
    expect(hrefOfLink(html, translations[language].nav.contact)).toBe(`${prefix}/contact`);
    expect([...html.matchAll(/<a[^>]*data-ui-control="button"[^>]*data-button-variant="(\w+)"/g)].map((m) => m[1])).toEqual(['primary', 'outline', 'ghost']);
  });

  it('falls back to English for an unknown language', () => {
    expect(notFoundCopyFor('xx' as Language)).toBe(NOT_FOUND_COPY.en);
  });
});
