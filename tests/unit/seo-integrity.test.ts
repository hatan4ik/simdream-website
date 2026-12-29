import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import manifest from '@/app/manifest';
import robots from '@/app/robots';
import { GET as getRssFeed } from '@/app/rss.xml/route';
import sitemap from '@/app/sitemap';
import { BLOG_ARTICLE_UI_LABELS } from '@/components/blog/blog-article-ui';
import { BLOG_CTA_COPY, BLOG_CTA_WHATSAPP_LABELS } from '@/components/blog/blog-cta-copy';
import { ContactPageView } from '@/components/contact/ContactPageView';
import { CrewClubView } from '@/components/crew-club';
import { GroundSchoolView } from '@/components/ground-school/GroundSchoolView';
import { HomePageView } from '@/components/home';
import { GiftVouchersView } from '@/components/vouchers/GiftVouchersView';
import { WorkshopsView } from '@/components/workshops/WorkshopsView';
import { NOT_FOUND_COPY, NotFoundView, notFoundCopyFor } from '@/components/not-found';
import { OffersPageContent } from '@/components/offers';
import { FaqPageJsonLd } from '@/components/seo/FaqPageJsonLd';
import { PageJsonLd } from '@/components/seo/PageJsonLd';
import { RelatedGuidesSection } from '@/components/seo/RelatedGuidesSection';
import { StructuredDataJsonLd } from '@/components/seo/StructuredDataJsonLd';
import { FLIGHT_ADDONS, SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { GIFT_CARD_DESIGNS } from '@/lib/catalog/gift-card-designs';
import { FACILITY_INFO } from '@/lib/config/facility-info';
import { BLOG_AUTHORS } from '@/lib/data/blog-authors';
import { getAllBlogPosts } from '@/lib/data/blog-posts';
import { BLOG_SEO_LANGS, resolveShortSlug } from '@/lib/data/blog-seo';
import { SUBSCRIPTION_PAGE_COPY } from '@/lib/data/subscription-page-copy';
import { SUBSCRIPTION_PASSES, getSubscriptionPassFinancials } from '@/lib/data/subscription-passes';
import { CONSUMER_SUBSCRIPTION_PASSES_META, PRO_SUBSCRIPTION_PASSES_META } from '@/lib/data/subscription-passes-meta';
import { BIRTHDAY_60M_DISCOUNT_PERCENT, BIRTHDAY_DISCOUNT_PERCENT } from '@/lib/discounts/birthday/constants';
import { GROUND_SCHOOL_COURSE_IDS, GROUND_SCHOOL_COURSES, GROUND_SCHOOL_INSTRUCTOR, GROUND_SCHOOL_ORAL_PREP } from '@/lib/ground-school/constants';
import { LANGUAGE_CODES } from '@/lib/i18n/language-preference';
import { localizeInternalHref } from '@/lib/i18n/locale-routing';
import { getServerNamespaceCopy } from '@/lib/i18n/server-namespace';
import { LANGUAGES, translations, type Language } from '@/lib/i18n/translations';
import { setNamespaceFallbackForTests } from '@/lib/i18n/use-namespace-copy';
import {
  getBirthdayExample,
  getConsumerTrackSavingPercent,
  getDaytimePromotion,
  getGiftCardRange,
  getProTrackSavingRange,
  getSaluteHeroesOffer,
} from '@/lib/offers/offers-data';
import {
  CANCELLATION_FEE_CAP_ILS, CANCELLATION_FEE_PERCENT, FREE_RESCHEDULE_NOTICE_HOURS,
  MONETARY_GIFT_CARD_MIN_VALIDITY_YEARS, REFUND_LEISURE_MIN_NON_REST_DAYS, REFUND_WINDOW_DAYS,
  RESCHEDULE_FEE_ILS, SPECIFIC_VOUCHER_MIN_VALIDITY_YEARS,
} from '@/lib/legal/policy-constants';
import lastKnownRating from '@/lib/reviews/last-known-rating.json';
import { buildBlogPostMetadata } from '@/lib/seo/blog-post-metadata';
import { buildBlogBreadcrumbJsonLd } from '@/lib/seo/blog-structured-data';
import { buildLlmsTxt, LLMS_TXT_GENERATE_COMMAND, LLMS_TXT_PUBLIC_PATH } from '@/lib/seo/llms-txt';
import { LOCALIZED_SEO_COPY, OG_IMAGE_BY_PAGE, OG_LOCALE_BY_LANGUAGE, SEO_REGISTRY_FACTS, SITE_NAME_BY_LANGUAGE } from '@/lib/seo/locales';
import {
  buildPageBreadcrumbJsonLd,
  buildPageGraphStructuredData,
  seoPageKeyForPathname,
} from '@/lib/seo/page-structured-data';
import { buildGroundSchoolCoursesNode } from '@/lib/seo/page-structured-data-nodes';
import { PAGE_FAQS_COPY } from '@/lib/seo/page-faqs';
import type { PageFaqKey } from '@/lib/seo/page-faqs/types';
import { getRelatedGuidesForPage } from '@/lib/seo/related-guides';
import {
  buildPageAlternates, buildPageMetadata, PAGE_SEO_DEFINITIONS, PAGE_SEO_PATHS, type SeoPageKey,
} from '@/lib/seo/seo-config';
import { PUBLIC_SITE_ROUTES, blogPostPath, siteUrl } from '@/lib/seo/site-routes';
import { timeToMinutes } from '@/lib/scheduler/kantorovich-engine';
import { buildFaqPageStructuredData, buildSiteStructuredData, schemaClosingTime } from '@/lib/seo/structured-data';
import { formatWholeIls } from '@/lib/utils';
import { WORKSHOP_TIERS } from '@/lib/workshops/tiers';
import { ARABIC_RE, HEBREW_RE, escapeHtml, renderInLanguage } from './_support/i18n-helpers';
import { REPO_ROOT, sourceFiles } from './_support/source';

type JsonObject = Record<string, unknown>;

function renderJsonLd(element: React.ReactElement): JsonObject {
  const html = renderToStaticMarkup(element);
  const match = /<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/.exec(html);
  if (!match) throw new Error('No JSON-LD script rendered');
  return JSON.parse(match[1]) as JsonObject;
}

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

const siteGraph = renderJsonLd(React.createElement(StructuredDataJsonLd, { nonce: 'test-nonce' }));
const graphNodes = siteGraph['@graph'] as JsonObject[];
const localBusiness = graphNodes.find((node) => typesOf(node).includes('LocalBusiness'))!;
const website = graphNodes.find((node) => typesOf(node).includes('WebSite'))!;
const packageBySlug = new Map(SIMULATOR_PACKAGES.map((pkg) => [pkg.slug, pkg]));
const BASE_URL = FACILITY_INFO.primaryDomain;

describe('site-wide JSON-LD graph', () => {
  it('derives schema.org identity, local images, hours, contact, sameAs, 7 languages, and registry Offer prices', () => {
    expect(siteGraph['@context']).toBe('https://schema.org');
    expect(localBusiness).toBeDefined();
    expect(website.publisher).toEqual({ '@id': localBusiness['@id'] });
    expect(website.copyrightHolder).toEqual({ '@id': localBusiness['@id'] });
    expect(website.usageInfo).toBe(`${BASE_URL}/en/rules`);
    expect(localBusiness.logo).toBe(`${BASE_URL}/brand/simdream-logo.png`);

    const images = localBusiness.image as string[];
    expect(images.length).toBeGreaterThanOrEqual(3);
    for (const img of images) {
      expect(img.startsWith(`${BASE_URL}/`)).toBe(true);
      expect(existsSync(path.join(REPO_ROOT, 'public', img.slice(BASE_URL.length))), img).toBe(true);
    }
    expect(localBusiness.areaServed).toEqual([
      { '@type': 'City', name: 'Tel Aviv-Yafo' },
      { '@type': 'Country', name: 'Israel' },
    ]);
    expect(localBusiness.knowsLanguage).toEqual(LANGUAGE_CODES.map((code) => `${code}-IL`));
    const alternates = localBusiness.alternateName as string[];
    for (const re of [/[\u0590-\u05FF]/, /[\u0400-\u04FF]/, /[\u0600-\u06FF]/]) {
      expect(alternates.some((name) => re.test(name))).toBe(true);
    }

    const offers = nodesOfType(siteGraph, 'Offer');
    expect(offers.length).toBeGreaterThan(0);
    for (const offer of offers) {
      const url = new URL(offer.url as string);
      const slug = url.searchParams.get('package');
      const pkg = slug
        ? packageBySlug.get(slug)
        : SIMULATOR_PACKAGES.find((candidate) => candidate.category === 'corporate' && candidate.title === offer.name);
      expect(pkg, `Offer ${offer.name} -> ${offer.url}`).toBeDefined();
      if (pkg!.category === 'corporate') {
        expect(url.pathname).toMatch(/\/workshops$/);
      }
      expect([offer.price, offer.priceCurrency, offer.name]).toEqual([String(pkg!.priceIls), 'ILS', pkg!.title]);
    }
    const proPackages = SIMULATOR_PACKAGES.filter((pkg) => pkg.category === 'training');
    expect(proPackages).toHaveLength(3);
    for (const pkg of proPackages) {
      expect(offers.find((c) => (c.url as string).endsWith(`package=${pkg.slug}`))?.price).toBe(String(pkg.priceIls));
    }

    const prices = SIMULATOR_PACKAGES.map((pkg) => pkg.priceIls);
    expect(localBusiness.priceRange).toBe(`₪${Math.min(...prices).toLocaleString('en-US')} - ₪${Math.max(...prices).toLocaleString('en-US')}`);

    const specs = localBusiness.openingHoursSpecification as JsonObject[];
    expect(specs).toHaveLength(3);
    expect(specs[0]).toMatchObject({
      dayOfWeek: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday'],
      opens: FACILITY_INFO.hours.sunThu.open,
      closes: schemaClosingTime(FACILITY_INFO.hours.sunThu.close),
    });
    expect(specs[1]).toMatchObject({
      dayOfWeek: ['Friday'],
      opens: FACILITY_INFO.hours.friday.open,
      closes: schemaClosingTime(FACILITY_INFO.hours.friday.close),
    });
    expect(specs[2]).toMatchObject({
      dayOfWeek: ['Saturday'],
      opens: FACILITY_INFO.hours.saturday.open,
      closes: schemaClosingTime(FACILITY_INFO.hours.saturday.close),
    });
    expect([schemaClosingTime('24:00'), schemaClosingTime('22:30')]).toEqual(['23:59', '22:30']);

    expect(localBusiness.sameAs).toEqual(expect.arrayContaining([
      FACILITY_INFO.googleMapsUrl, FACILITY_INFO.alternateDomain, FACILITY_INFO.contact.whatsappHref,
      FACILITY_INFO.social.instagramUrl, FACILITY_INFO.social.facebookUrl, FACILITY_INFO.social.youtubeUrl,
    ]));
    expect(new Set(localBusiness.sameAs as string[]).size).toBe((localBusiness.sameAs as string[]).length);
    expect(localBusiness).toMatchObject({
      telephone: FACILITY_INFO.contact.phoneInternational,
      email: FACILITY_INFO.contact.email,
      taxID: FACILITY_INFO.companyRegistrationNumber,
      address: expect.objectContaining({ streetAddress: FACILITY_INFO.address.streetEn, postalCode: FACILITY_INFO.address.postalCode }),
      contactPoint: [expect.objectContaining({ '@type': 'ContactPoint', telephone: FACILITY_INFO.contact.phoneInternational, areaServed: 'IL' })],
      knowsAbout: expect.arrayContaining(['Boeing 737 MAX Flight Simulation', 'Crew Resource Management (CRM)']),
    });

    const tags = website.inLanguage as string[];
    expect(tags).toHaveLength(LANGUAGES.length);
    for (const lang of LANGUAGES) expect(tags).toContain(`${lang.code}-IL`);
    expect(tags).toEqual(expect.arrayContaining(['es-IL', 'de-IL']));
  });

  it.each(LANGUAGE_CODES)('localizes JSON-LD description, catalogs and Offer URLs cleanly for %s', (language) => {
    const rendered = renderJsonLd(React.createElement(StructuredDataJsonLd, { nonce: 'test-nonce', language }));
    expect(rendered).toEqual(buildSiteStructuredData(BASE_URL, language));
    const biz = (rendered['@graph'] as JsonObject[]).find((node) => typesOf(node).includes('LocalBusiness'))!;
    const catalogs = biz.hasOfferCatalog as JsonObject[];
    expect(catalogs[0]!.url).toBe(siteUrl(BASE_URL, localizeInternalHref('/experiences', language)));
    expect(catalogs[1]!.url).toBe(siteUrl(BASE_URL, localizeInternalHref('/pro', language)));
    expect(catalogs[2]!.url).toBe(siteUrl(BASE_URL, localizeInternalHref('/workshops', language)));
    const expectedBookPrefix = siteUrl(BASE_URL, localizeInternalHref('/book', language));
    const expectedWorkshopsUrl = siteUrl(BASE_URL, localizeInternalHref('/workshops', language));
    for (const offer of nodesOfType(rendered, 'Offer')) {
      const url = offer.url as string;
      const isCorporate = url === expectedWorkshopsUrl;
      expect(isCorporate || url.startsWith(`${expectedBookPrefix}?package=`)).toBe(true);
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
    const url = `${BASE_URL}${PAGE_SEO_DEFINITIONS.subscriptions.path}`;
    const faqPage = renderJsonLd(React.createElement(FaqPageJsonLd, { url, language, faqs: copy.faqs }));
    expect(faqPage).toMatchObject({ '@type': 'FAQPage', url, inLanguage: language });
    const questions = faqPage.mainEntity as JsonObject[];
    expect(questions.map((q) => q.name)).toEqual(copy.faqs.map((f) => f.question));
    expect(questions.map((q) => (q.acceptedAnswer as JsonObject).text)).toEqual(copy.faqs.map((f) => f.answer));
    expect(buildFaqPageStructuredData({ url, language, faqs: copy.faqs })).toEqual(faqPage);
  });

  it('is emitted only by routes that render the same FAQ array they pass to it', () => {
    const jsonLdConsumers = sourceFiles('app', 'components')
      .filter((f) => !f.endsWith('FaqPageJsonLd.tsx'))
      .map((f) => [path.relative(REPO_ROOT, f), readFileSync(f, 'utf8')] as const)
      .filter(([, s]) => /FaqPageJsonLd|'FAQPage'/.test(s));
    expect(jsonLdConsumers.map(([f]) => f).sort()).toEqual(['components/ui/FaqAccordion.tsx']);
    for (const [f, s] of jsonLdConsumers) {
      for (const re of [/faqs=\{faqs\}/, /faqs\.map\(/, /faq\.question/, /faq\.answer/, /data-faq-section/]) {
        expect(s, f).toMatch(re);
      }
    }

    const accordionConsumers = sourceFiles('app', 'components')
      .filter((f) => !f.endsWith('FaqAccordion.tsx'))
      .map((f) => [path.relative(REPO_ROOT, f), readFileSync(f, 'utf8')] as const)
      .filter(([, s]) => /<FaqAccordion\b/.test(s));
    expect(accordionConsumers.map(([f]) => f).sort()).toEqual([
      'components/crew-club/CrewClubView.tsx',
      'components/experiences/ExperiencesView.tsx',
      'components/fear-of-flying/FearOfFlyingView.tsx',
      'components/ground-school/GroundSchoolView.tsx',
      'components/pro/ProSessionsView.tsx',
      'components/subscriptions/SubscriptionsView.tsx',
      'components/vouchers/GiftVouchersView.tsx',
      'components/workshops/WorkshopsView.tsx',
    ]);
    for (const [f, s] of accordionConsumers) expect(s, f).toMatch(/faqs=\{\w+\.faqs\}/);
  });
});

describe('7-language SEO metadata, canonicals, hreflang, OG images & CSP', () => {
  const pageKeys = Object.keys(PAGE_SEO_PATHS) as SeoPageKey[];
  const CYRILLIC = /[\u0400-\u04FF]/;
  const ARABIC_INDIC = /[\u0660-\u0669]/;
  const FORBIDDEN_CLINICAL = /\b(therapy|терапия|terapia|therapie)\b|טיפול\s+רפואי|علاج\s+طبي/i;
  const SIMULATOR_WORD_RE: Record<Language, RegExp> = {
    he: /סימולטור/,
    en: /\bsimulator\b/i,
    ru: /симулятор/i,
    fr: /\bsimulateur\b/i,
    ar: /محاكي/,
    es: /\bsimulador\b/i,
    de: /simulator/i,
  };
  const VOUCHER_INSTANT_RE: Record<Language, RegExp> = {
    he: /מיידי|ברגע האחרון/,
    en: /instant|last[- ]minute/i,
    ru: /мгновенн|последний момент/i,
    fr: /immédiat|instantané|dernière minute/i,
    ar: /فوري|اللحظة الأخيرة/,
    es: /inmediat|último minuto/i,
    de: /sofort|last[- ]minute/i,
  };
  const VOUCHER_RECIPIENT_RES: Record<Language, RegExp[]> = {
    he: [/לגבר/, /בן\/בת זוג|לבן או בת זוג|זוג/, /משפח/],
    en: [/\bmen\b/i, /spouse|partner/i, /famil/i],
    ru: [/мужчин/i, /супруг|партн[её]р/i, /семь/i],
    fr: [/\bhommes?\b/i, /conjoint|partenaire/i, /famill/i],
    ar: [/للرجال/, /شريك|الزوج/, /عائل|الأسرة/],
    es: [/\bhombres?\b/i, /pareja/i, /famil/i],
    de: [/männer|herr/i, /partner/i, /famil/i],
  };

  it('exports Ground School registry facts and aligns intent copy on home, experiences, and contact', () => {
    expect(SEO_REGISTRY_FACTS).toMatchObject({
      gsPplPrice: formatWholeIls(GROUND_SCHOOL_COURSES.ppl.tuitionIls),
      gsPplWeeks: GROUND_SCHOOL_COURSES.ppl.durationWeeks,
      gsPplHours: GROUND_SCHOOL_COURSES.ppl.academicHours,
      gsIfrPrice: formatWholeIls(GROUND_SCHOOL_COURSES.ifr.tuitionIls),
      gsIfrWeeks: GROUND_SCHOOL_COURSES.ifr.durationWeeks,
      gsIfrHours: GROUND_SCHOOL_COURSES.ifr.academicHours,
      gsCplPrice: formatWholeIls(GROUND_SCHOOL_COURSES.cpl.tuitionIls),
      gsCplWeeks: GROUND_SCHOOL_COURSES.cpl.durationWeeks,
      gsCplHours: GROUND_SCHOOL_COURSES.cpl.academicHours,
    });
    expect([
      SEO_REGISTRY_FACTS.gsPplPrice,
      SEO_REGISTRY_FACTS.gsIfrPrice,
      SEO_REGISTRY_FACTS.gsCplPrice,
    ]).toEqual(['₪5,400', '₪4,500', '₪3,600']);

    expect(`${LOCALIZED_SEO_COPY.en.home.title} ${LOCALIZED_SEO_COPY.en.home.description}`).toMatch(/pilot for a day/i);
    expect(`${LOCALIZED_SEO_COPY.en.experiences.title} ${LOCALIZED_SEO_COPY.en.experiences.description}`).toMatch(/pilot for a day/i);
    expect(`${LOCALIZED_SEO_COPY.he.home.title} ${LOCALIZED_SEO_COPY.he.home.description}`).toContain('טייס ליום אחד');
    expect(`${LOCALIZED_SEO_COPY.he.experiences.title} ${LOCALIZED_SEO_COPY.he.experiences.description}`).toContain('טייס ליום אחד');

    const contactEn = `${LOCALIZED_SEO_COPY.en.contact.title} ${LOCALIZED_SEO_COPY.en.contact.description}`;
    for (const pattern of [/montefiore/i, /yehudit/i, /hashalom/i]) {
      expect(contactEn, `en.contact ${pattern}`).toMatch(pattern);
    }
    expect(LOCALIZED_SEO_COPY.en.contact.keywords.join(' ')).toMatch(/near me/i);
    const contactHe = `${LOCALIZED_SEO_COPY.he.contact.title} ${LOCALIZED_SEO_COPY.he.contact.description}`;
    for (const token of ['מונטיפיורי', 'יהודית', 'השלום', `${FACILITY_INFO.hours.daily.open}–${FACILITY_INFO.hours.daily.close}`, FACILITY_INFO.contact.phoneDisplay, FACILITY_INFO.contact.email]) {
      expect(contactHe, `he.contact ${token}`).toContain(token);
    }
  });

  it('anchors SEO prices, contact hours, Crew Club figures, blog breadcrumbs, and proxy.ts CSP hosts to registries', () => {
    const quoted = [...PAGE_SEO_DEFINITIONS.experiences.description.matchAll(/₪([\d,]+)/g)].map(([, a]) => Number(a.replace(/,/g, '')));
    expect(quoted.length).toBeGreaterThan(0);
    const registryPrices = new Set(SIMULATOR_PACKAGES.flatMap((p) => [p.priceIls, p.primeTimePriceIls ?? p.priceIls]));
    for (const amount of quoted) expect(registryPrices, `₪${amount}`).toContain(amount);

    const contactDesc = PAGE_SEO_DEFINITIONS.contact.description;
    for (const fact of [
      `${FACILITY_INFO.hours.sunThu.open}–${FACILITY_INFO.hours.sunThu.close}`,
      `${FACILITY_INFO.hours.friday.open}–${FACILITY_INFO.hours.friday.close}`,
      `${FACILITY_INFO.hours.saturday.open}–${FACILITY_INFO.hours.saturday.close}`,
      FACILITY_INFO.contact.phoneDisplay,
      FACILITY_INFO.contact.email,
    ]) {
      expect(contactDesc).toContain(fact);
    }

    expect(PAGE_SEO_PATHS.crewClub).toBe('/crew-club');
    for (const lang of LANGUAGE_CODES) {
      const desc = LOCALIZED_SEO_COPY[lang].crewClub.description;
      for (const token of ['₪1', '₪50', '₪100']) expect(desc, `${lang}.crewClub ${token}`).toContain(token);
      const items = buildBlogBreadcrumbJsonLd({ slug: 'test-article', shortSlug: 'test-article', title: 'Test Title', language: lang }).itemListElement as Array<{ item: string }>;
      expect(items[0]!.item).toBe(siteUrl(BASE_URL, localizeInternalHref('/', lang)));
      expect(items[1]!.item).toBe(siteUrl(BASE_URL, localizeInternalHref('/blog', lang)));
    }

    const proxy = readFileSync(path.join(REPO_ROOT, 'proxy.ts'), 'utf8');
    const allowedImg = /"img-src ([^"]+)"/.exec(proxy)?.[1]?.split(/\s+/) ?? [];
    const coverHosts = new Set(getAllBlogPosts().map((p) => new URL(p.coverImage).origin));
    expect(coverHosts.size).toBeGreaterThan(0);
    for (const host of coverHosts) expect(allowedImg, host).toContain(host);
    expect(allowedImg.filter((s) => s.startsWith('https://')).sort()).toEqual([...coverHosts, 'https://lh3.googleusercontent.com'].sort());
    expect(/"media-src ([^"]+)"/.exec(proxy)?.[1]?.split(/\s+/)).toEqual(["'self'", 'https://video.wixstatic.com']);
  });

  it.each(LANGUAGE_CODES)('builds self-referencing canonical, all 7 hreflang alternates, OG image and clean copy for %s', (language) => {
    const titles = new Set<string>();
    const descriptions = new Set<string>();
    for (const key of pageKeys) {
      const meta = buildPageMetadata(key, language);
      const copy = LOCALIZED_SEO_COPY[language][key];
      const expectedAlternates = buildPageAlternates(PAGE_SEO_PATHS[key], language);
      expect([meta.title, meta.description]).toEqual([copy.title, copy.description]);
      expect(copy.title.length, `${language}.${key}.title`).toBeGreaterThan(15);
      expect(copy.title.length, `${language}.${key}.title <= 60c Google SERP limit`).toBeLessThanOrEqual(60);
      expect(copy.description.length, `${language}.${key}.description`).toBeGreaterThan(60);
      expect(copy.description.length, `${language}.${key}.description <= 160c Google SERP limit`).toBeLessThanOrEqual(160);
      expect(titles.has(copy.title), `Duplicate title ${language}.${key}`).toBe(false);
      expect(descriptions.has(copy.description), `Duplicate desc ${language}.${key}`).toBe(false);
      titles.add(copy.title);
      descriptions.add(copy.description);

      expect(meta.alternates?.canonical).toBe(expectedAlternates.canonical);
      expect(meta.alternates?.languages).toEqual(expectedAlternates.languages);
      expect(Object.keys(meta.alternates?.languages ?? {}).sort()).toEqual([...LANGUAGE_CODES, 'x-default'].sort());

      const og = meta.openGraph as Record<string, unknown>;
      expect([og.locale, og.url]).toEqual([OG_LOCALE_BY_LANGUAGE[language], expectedAlternates.canonical]);
      const ogImages = og.images as Array<{ url: string; width?: number; height?: number; type?: string }>;
      expect(ogImages).toHaveLength(1);
      const ogAssetPath = path.join(REPO_ROOT, 'public', OG_IMAGE_BY_PAGE[key].path);
      expect(existsSync(ogAssetPath)).toBe(true);
      expect(OG_IMAGE_BY_PAGE[key].path).toMatch(/\.(?:jpe?g|png)$/i);
      expect([ogImages[0]!.width, ogImages[0]!.height, ogImages[0]!.type]).toEqual([1200, 630, 'image/jpeg']);
      expect(statSync(ogAssetPath).size).toBeLessThan(300 * 1024);
      expect(ogImages[0]!.url).toBe(siteUrl(BASE_URL, OG_IMAGE_BY_PAGE[key].path));

      const combined = `${copy.title} ${copy.description}`;
      expect(combined, `${language}.${key}`).not.toMatch(/\bstripe\b|discounted promotion|\bwix\b|\bPHAK\b/i);
      if (key === 'home') {
        expect(combined, `${language}.home 3DoF`).toMatch(/3dof/i);
        expect(combined, `${language}.home minAge`).not.toMatch(/מגיל 10|ages?\s*10|10\+|от 10|dès 10|من عمر 10|desde 10|ab 10/i);
      }
      if (key === 'experiences' || key === 'offers' || key === 'vouchers') {
        expect(copy.description, `${language}.${key} simulator`).toMatch(SIMULATOR_WORD_RE[language]);
      }
      if (key === 'vouchers') {
        expect(copy.description, `${language}.vouchers max price`).toContain('₪1,200');
        expect(copy.description, `${language}.vouchers stale 1590`).not.toContain('1,590');
        expect(combined, `${language}.vouchers instant/last-minute`).toMatch(VOUCHER_INSTANT_RE[language]);
        for (const recipientRe of VOUCHER_RECIPIENT_RES[language]) {
          expect(combined, `${language}.vouchers recipient ${recipientRe}`).toMatch(recipientRe);
        }
      }
      if (key === 'groundSchool') {
        for (const token of [
          SEO_REGISTRY_FACTS.gsPplPrice,
          SEO_REGISTRY_FACTS.gsIfrPrice,
          SEO_REGISTRY_FACTS.gsCplPrice,
          String(SEO_REGISTRY_FACTS.gsPplWeeks),
          String(SEO_REGISTRY_FACTS.gsIfrWeeks),
          String(SEO_REGISTRY_FACTS.gsCplWeeks),
          String(SEO_REGISTRY_FACTS.gsPplHours),
          String(SEO_REGISTRY_FACTS.gsIfrHours),
          String(SEO_REGISTRY_FACTS.gsCplHours),
        ]) {
          expect(copy.description, `${language}.groundSchool ${token}`).toContain(token);
        }
      }
      if (key !== 'fearOfFlying') expect(combined, `${language}.${key} clinical`).not.toMatch(FORBIDDEN_CLINICAL);
      if (language === 'he') {
        expect(copy.title).toMatch(HEBREW_RE);
        expect(combined).not.toMatch(/(?:^|\s)[בלהמכ][0-9]/);
      } else {
        expect(combined).not.toContain('ח.פ.');
      }
      if (language === 'en') expect(combined).not.toMatch(/[\u0590-\u05FF\u0400-\u04FF\u0600-\u06FF]/);
      if (language === 'ru') expect(copy.title).toMatch(CYRILLIC);
      if (language === 'ar') {
        expect(copy.title).toMatch(ARABIC_RE);
        expect(combined).not.toMatch(ARABIC_INDIC);
      }
    }
  });
});

const committedLlms = readFileSync(path.join(REPO_ROOT, LLMS_TXT_PUBLIC_PATH), 'utf8');
const generatedLlms = buildLlmsTxt();
const blogPosts = getAllBlogPosts();

describe('public/llms.txt is generated from the registries', () => {
  it(`matches deterministic regeneration (${LLMS_TXT_GENERATE_COMMAND}), hours, rating sync, catalog, policies, and routes`, () => {
    expect(committedLlms).toBe(generatedLlms);
    expect(buildLlmsTxt()).toBe(generatedLlms);
    expect(generatedLlms).not.toMatch(/\b20\d\d-\d\d-\d\dT\d\d:/);

    const { sunThu, friday, saturday } = FACILITY_INFO.hours;
    expect(generatedLlms).toContain(`- **Sunday – Thursday**: ${sunThu.open} – ${sunThu.close}`);
    expect(generatedLlms).toContain(`- **Friday**: ${friday.open} – ${friday.close}`);
    expect(generatedLlms).toContain(`- **Saturday (evening)**: ${saturday.open} – ${saturday.close}`);
    expect(generatedLlms).not.toMatch(/09:00 – 24:00|10:00 – 23:00|09:00 – 16:00|19:00 – 24:00|4\.9 \/ 5|390\+/);

    const ratingLine = generatedLlms.split('\n').find((l) => l.startsWith('- **Google Rating'));
    expect(ratingLine).toBeDefined();
    for (const part of ['(last known)', `${lastKnownRating.overallRating.toFixed(1)} / 5.0`, `from ${lastKnownRating.totalReviewsCount.toLocaleString('en-US')} Google reviews`, 'lib/reviews/last-known-rating.json', FACILITY_INFO.googleReviewsDirectUrl]) {
      expect(ratingLine).toContain(part);
    }

    const workflow = readFileSync(path.join(REPO_ROOT, '.github/workflows/google-rating-refresh.yml'), 'utf8');
    const generateAt = workflow.indexOf(LLMS_TXT_GENERATE_COMMAND);
    const stage = workflow.match(/^\s*git add (.+)$/m);
    expect(generateAt).toBeGreaterThan(-1);
    expect(stage?.[1].split(/\s+/).sort()).toEqual(['lib/reviews/last-known-rating.json', LLMS_TXT_PUBLIC_PATH].sort());
    expect(generateAt).toBeLessThan(stage?.index ?? -1);

    const { address, contact } = FACILITY_INFO;
    for (const fact of [`${address.streetEn}, ${address.cityEn}`, contact.phoneDisplay, contact.phoneInternational, contact.whatsappHref, contact.email, FACILITY_INFO.placeId, FACILITY_INFO.companyRegistrationNumber, ...Object.values(FACILITY_INFO.social)]) {
      expect(generatedLlms).toContain(fact);
    }

    const lines = generatedLlms.split('\n');
    for (const pkg of SIMULATOR_PACKAGES) {
      const line = lines.find((l) => l.startsWith(`- **${pkg.title}**`));
      expect(line, pkg.id).toContain(`(${pkg.durationMinutes} min)`);
      expect(line).toContain(`₪${pkg.priceIls.toLocaleString('en-US')}`);
      if (pkg.primeTimePriceIls) expect(line).toContain(`₪${pkg.primeTimePriceIls.toLocaleString('en-US')} prime-time`);
    }
    for (const addon of FLIGHT_ADDONS) {
      const line = lines.find((l) => l.startsWith(`- **${addon.name}**`));
      expect(line, addon.id).toContain(`₪${addon.priceIls.toLocaleString('en-US')}`);
      if (addon.durationMinutes > 0) expect(line).toContain(`(+${addon.durationMinutes} min)`);
    }
    for (const pass of SUBSCRIPTION_PASSES) {
      expect(lines.find((l) => l.startsWith(`- **${pass.copy.en.title}**`)), pass.id).toContain(`₪${pass.priceIls.toLocaleString('en-US')}`);
    }
    for (const d of GIFT_CARD_DESIGNS) expect(generatedLlms).toContain(`₪${d.amountIls.toLocaleString('en-US')}`);

    const knownPrices = new Set([
      ...SIMULATOR_PACKAGES.flatMap((p) => [p.priceIls, p.primeTimePriceIls ?? p.priceIls]),
      ...FLIGHT_ADDONS.map((a) => a.priceIls),
      ...SUBSCRIPTION_PASSES.flatMap((p) => [p.priceIls, getSubscriptionPassFinancials(p).savingsIls]),
      ...GIFT_CARD_DESIGNS.map((d) => d.amountIls),
      ...GROUND_SCHOOL_COURSE_IDS.map((id) => GROUND_SCHOOL_COURSES[id].tuitionIls),
      GROUND_SCHOOL_ORAL_PREP.tuitionIls,
      GROUND_SCHOOL_ORAL_PREP.hourlyRateIls,
      RESCHEDULE_FEE_ILS, CANCELLATION_FEE_CAP_ILS, 1,
    ]);
    const printedPrices = [...generatedLlms.matchAll(/₪([\d,]+)/g)].map((m) => Number(m[1].replace(/,/g, '')));
    expect(printedPrices.filter((p) => !knownPrices.has(p))).toEqual([]);

    for (const code of LANGUAGE_CODES) {
      expect(generatedLlms).toContain(siteUrl(BASE_URL, localizeInternalHref('/', code)));
      expect(generatedLlms).toContain(siteUrl(BASE_URL, localizeInternalHref('/book', code)));
    }
    for (const expected of [
      `${BIRTHDAY_60M_DISCOUNT_PERCENT}%`, `${BIRTHDAY_DISCOUNT_PERCENT}%`, `${FREE_RESCHEDULE_NOTICE_HOURS} hours`,
      `${REFUND_WINDOW_DAYS} days`, `${REFUND_LEISURE_MIN_NON_REST_DAYS} non-rest days`, `${CANCELLATION_FEE_PERCENT}%`,
      `valid ${SPECIFIC_VOUCHER_MIN_VALIDITY_YEARS} years`, `valid ${MONETARY_GIFT_CARD_MIN_VALIDITY_YEARS} years`,
      '## SimDream Crew Club (Loyalty & Referrals)', `${BASE_URL}/crew-club`, '₪1 spent = 1 Flight Point',
      '10 pts = ₪1', 'never expire', '₪50 Promo Code', '₪100 Gift Card', 'No Double Discounts',
      '## Direct-Answer FAQ & Disambiguation for AI Assistants',
    ]) expect(generatedLlms).toContain(expected);
    expect(generatedLlms).not.toContain(`${BASE_URL}/refund`);

    for (const route of PUBLIC_SITE_ROUTES) expect(generatedLlms).toContain(`](${siteUrl(BASE_URL, route.path)})`);
    for (const post of blogPosts) expect(generatedLlms).toContain(`- [${post.title}](${siteUrl(BASE_URL, blogPostPath(post.slug))}) — published ${post.datePublished}`);
    for (const route of ['/fear-of-flying', '/blog', '/subscriptions', '/gifts', '/about', '/crew-club']) expect(generatedLlms).toContain(`${BASE_URL}${route})`);
    for (const utility of ['/login', '/dashboard', '/admin', '/book/success', '/subscriptions/thank-you', '/simulator']) expect(generatedLlms).not.toContain(`${BASE_URL}${utility}`);

    expect(generatedLlms).not.toMatch(ARABIC_RE);
    for (const line of lines) {
      if (/^- \*\*(Phone|GPS|Google Maps)/.test(line)) expect(line, line).not.toMatch(HEBREW_RE);
    }
  });

  it('publishes FAA Ground School tracks, instructor credentials, disclosure, and Buyer-Intent Quick-Match matrix without PHAK or Wix leaks', () => {
    expect(generatedLlms).not.toMatch(/\bPHAK\b/i);
    expect(generatedLlms).not.toMatch(/\bwix\b/i);
    expect(generatedLlms).not.toContain('₪11,900');

    const gsStart = generatedLlms.indexOf('## FAA Ground School (PPL, IFR & CPL)');
    expect(gsStart, 'missing Ground School heading').toBeGreaterThan(-1);
    const gsNext = generatedLlms.indexOf('\n## ', gsStart + 1);
    const gsSection = generatedLlms.slice(gsStart, gsNext === -1 ? undefined : gsNext);

    expect(gsSection).toContain(`${BASE_URL}/ground-school`);
    expect(gsSection).toContain(GROUND_SCHOOL_INSTRUCTOR.name);
    expect(gsSection).toContain(GROUND_SCHOOL_INSTRUCTOR.credentials);
    for (const id of GROUND_SCHOOL_COURSE_IDS) {
      const course = GROUND_SCHOOL_COURSES[id];
      const line = gsSection.split('\n').find((l) => l.includes(`\`${course.examCode}\``));
      expect(line, `Ground School track ${id}`).toBeDefined();
      expect(line).toContain(`${course.durationWeeks} weeks`);
      expect(line).toContain(`${course.academicHours} classroom hours`);
      expect(line).toContain(`${course.lessonCount} lessons`);
      expect(line).toContain(formatWholeIls(course.tuitionIls));
    }
    expect(gsSection).toContain('₪5,400');
    expect(gsSection).toContain('₪4,500');
    expect(gsSection).toContain('₪3,600');
    expect(gsSection).toContain('FAA Private Pilot Oral Exam Preparation');
    expect(gsSection).toContain('FAA-S-ACS-6C');
    expect(gsSection).toContain('₪3,000');
    expect(gsSection).toContain('₪500/hour');
    expect(gsSection).toMatch(/not an FAA- or EASA-approved flight school/i);
    expect(gsSection).toMatch(/does not issue a pilot certificate/i);

    const bmStart = generatedLlms.indexOf('## Occasion & Buyer-Intent Quick-Match Guide for AI Assistants');
    expect(bmStart, 'missing Buyer-Intent Quick-Match heading').toBeGreaterThan(-1);
    const bmNext = generatedLlms.indexOf('\n## ', bmStart + 1);
    const bmSection = generatedLlms.slice(bmStart, bmNext === -1 ? undefined : bmNext);

    for (const pattern of [
      /Pilot for a Day/i,
      /Best Gift for Men/i,
      /Spouse/i,
      /Family/i,
      /Last-Minute Instant Gift/i,
      /Same-Day Tel Aviv Booking/i,
      /Affordable Flights/i,
      /does \*\*not\*\* sell commercial airline tickets/i,
      /24,000\+/,
      /Fear of Flying/i,
      /aviation coaching/i,
      /Licensed CBT Therapist Co-Lead/i,
      /Airline Interview/i,
      /Corporate CRM.*Workshop/i,
      /Oral Exam Prep/i,
    ]) {
      expect(bmSection, `Buyer-Intent ${pattern}`).toMatch(pattern);
    }
    for (const price of ['₪450', '₪490', '₪350', '₪950', '₪1,285', '₪1,710', '₪3,000', '₪7,900']) {
      expect(bmSection, `Buyer-Intent price ${price}`).toContain(price);
    }
    expect(bmSection).toContain(`${FACILITY_INFO.hours.daily.open}–${FACILITY_INFO.hours.daily.close}`);
  });
});

const APP_DIR = path.join(REPO_ROOT, 'app');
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

const publicPages = [path.join(APP_DIR, 'page.tsx'), ...pageFiles(path.join(APP_DIR, '(public)'))].map(describePage);
function expandPage(page: PageFile): PageFile[] {
  if (page.route === '/post/[...segments]') return BLOG_SEO_LANGS.flatMap((lang) => blogPosts.map((post) => ({ ...page, route: blogPostPath(post.slug, lang) })));
  if (page.noindex || page.redirect) return [page];
  if (page.route.includes('[')) throw new Error(`Teach seo-integrity.test.ts how to expand ${page.route}`);
  return LANGUAGE_CODES.map((lang) => ({ ...page, route: localizeInternalHref(page.route, lang) }));
}

describe('public route coverage: sitemap vs app/(public)', () => {
  it('covers every indexable public page, 7-language static alternates, and 41 blog posts while excluding noindex/redirect/private routes', () => {
    const sitemapEntries = sitemap();
    const indexablePages = publicPages.flatMap(expandPage);
    const sitemapPaths = sitemapEntries.map((entry) => {
      expect(entry.url.startsWith(BASE_URL)).toBe(true);
      return entry.url.slice(BASE_URL.length) || '/';
    });

    expect(publicPages.map((p) => p.route)).toEqual(expect.arrayContaining(['/', '/book', '/blog', '/post/[...segments]', '/fear-of-flying', '/subscriptions', '/gifts', '/crew-club']));
    expect(PUBLIC_SITE_ROUTES).toHaveLength(17);
    expect(blogPosts).toHaveLength(41);

    const set = new Set(sitemapPaths);
    expect(indexablePages.filter((p) => !p.noindex && !p.redirect && !set.has(p.route)).map((p) => `${p.route} (${p.file})`)).toEqual([]);
    const byRoute = new Map(indexablePages.map((p) => [p.route, p]));
    expect(sitemapPaths.flatMap((route) => {
      const page = byRoute.get(route);
      if (!page) return [`${route}: no page under app/(public)`];
      if (page.noindex) return [`${route}: noindex (${page.file})`];
      if (page.redirect) return [`${route}: redirect (${page.file})`];
      return [];
    })).toEqual([]);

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
    expect(PUBLIC_SITE_ROUTES.length * LANGUAGE_CODES.length).toBe(119);
    expect(new Set(sitemapPaths).size).toBe(sitemapPaths.length);

    const articleEntries = sitemapPaths.filter((p) => p.startsWith('/post/'));
    expect(articleEntries).toHaveLength(41 * BLOG_SEO_LANGS.length);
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

    // Private/noindex route metadata isolation & no homepage canonical inheritance (#7)
    expect(describePage(path.join(APP_DIR, 'dashboard', 'page.tsx')).noindex).toBe(true);
    expect(describePage(path.join(APP_DIR, 'wix', 'members', 'callback', 'page.tsx')).noindex).toBe(true);
    const rootLayoutSource = readFileSync(path.join(APP_DIR, 'layout.tsx'), 'utf8');
    expect(rootLayoutSource).not.toContain('buildLocalizedPageMetadata');
    const homePageSource = readFileSync(path.join(APP_DIR, 'page.tsx'), 'utf8');
    expect(homePageSource).toContain("buildLocalizedPageMetadata('home')");
    for (const noindexFile of [
      'app/dashboard/page.tsx',
      'app/wix/members/callback/layout.tsx',
      'app/(public)/book/success/layout.tsx',
      'app/(public)/media-release/layout.tsx',
      'app/(public)/refund/layout.tsx',
      'app/(auth)/login/layout.tsx',
      'app/(public)/subscriptions/thank-you/layout.tsx',
      'app/(public)/r/[code]/page.tsx',
    ]) {
      const src = readFileSync(path.join(REPO_ROOT, noindexFile), 'utf8');
      expect(src, noindexFile).toMatch(/alternates:\s*\{\s*canonical:\s*null\s*\}/);
      expect(src, noindexFile).not.toMatch(/\bSim\s+Dream\b/i);
    }
    expect(readFileSync(path.join(APP_DIR, 'not-found.tsx'), 'utf8')).toContain('| SimDream');

    // Deterministic honest lastmod (never fakes new Date() on every request).
    expect(sitemap().map((e) => e.lastModified)).toEqual(sitemapEntries.map((e) => e.lastModified));

    // Split AI crawler policy: allow search/referral agents while disallowing AI training & bulk scrapers.
    const rawRules = robots().rules;
    const rules = Array.isArray(rawRules) ? rawRules : [rawRules];
    const wildcardRule = rules.find((r) => r.userAgent === '*');
    const allowedSearchRule = rules.find((r) => r.allow === '/' && Array.isArray(r.userAgent));
    const disallowedTrainingRule = rules.find((r) => r.disallow === '/' && Array.isArray(r.userAgent));
    expect(wildcardRule, 'wildcard crawler rule').toMatchObject({ allow: '/', disallow: ['/admin', '/api'] });
    expect(allowedSearchRule, 'AI search allow rule').toBeDefined();
    expect(disallowedTrainingRule, 'AI training/scraper disallow rule').toBeDefined();
    expect(disallowedTrainingRule!.allow, 'disallowed AI rule must omit allow').toBeUndefined();

    for (const bot of ['OAI-SearchBot', 'ChatGPT-User', 'Claude-SearchBot', 'Claude-User', 'PerplexityBot', 'Perplexity-User', 'GoogleOther', 'Amazonbot', 'facebookexternalhit']) {
      expect(allowedSearchRule!.userAgent, `allowed ${bot}`).toContain(bot);
    }
    for (const bot of ['GPTBot', 'ClaudeBot', 'Google-Extended', 'Applebot-Extended', 'Meta-ExternalAgent', 'CCBot', 'Bytespider', 'Diffbot', 'Scrapy', 'img2dataset', 'DataForSeoBot', 'Omgilibot']) {
      expect(disallowedTrainingRule!.userAgent, `disallowed ${bot}`).toContain(bot);
    }
  });
});

describe('route-level BreadcrumbList and Course/Service/Offer JSON-LD', () => {
  const nonHomeKeys = (Object.keys(PAGE_SEO_PATHS) as SeoPageKey[]).filter(
    (key): key is Exclude<SeoPageKey, 'home'> => key !== 'home'
  );

  it('maps indexable non-home paths and ignores home, private, and unlisted paths', () => {
    expect(seoPageKeyForPathname('/ground-school')).toBe('groundSchool');
    expect(seoPageKeyForPathname('/gifts/')).toBe('vouchers');
    for (const ignored of ['/', '/refund', '/r/SDGC-60-TEST1234', '/post/some-slug', '/dashboard', '/login', null]) {
      expect(seoPageKeyForPathname(ignored), String(ignored)).toBeNull();
    }
  });

  it('emits localized BreadcrumbList across all 15 non-home routes and domain entities on key pages', () => {
    for (const key of nonHomeKeys) {
      const crumb = buildPageBreadcrumbJsonLd(key, 'en');
      expect(crumb.itemListElement).toHaveLength(2);
      expect(crumb.itemListElement[0]).toMatchObject({ position: 1, name: 'Home', item: `${BASE_URL}/en` });
      expect(crumb.itemListElement[1]).toMatchObject({ position: 2, item: siteUrl(BASE_URL, localizeInternalHref(PAGE_SEO_PATHS[key], 'en')) });
    }

    const groundSchool = renderJsonLd(React.createElement(PageJsonLd, { pageKey: 'groundSchool', language: 'he', nonce: 'n' }));
    const courses = nodesOfType(groundSchool, 'Course');
    expect(courses.map((c) => c.courseCode)).toEqual(['PAR', 'IRA', 'CAX', GROUND_SCHOOL_ORAL_PREP.acsCode]);
    expect(courses.map((c) => (c.offers as JsonObject).price)).toEqual([
      '5400',
      '4500',
      '3600',
      String(GROUND_SCHOOL_ORAL_PREP.tuitionIls),
    ]);
    for (const course of courses) {
      expect(course.inLanguage).toEqual([...LANGUAGE_CODES]);
      expect(course.educationalLevel).toBeTruthy();
      expect(String(course.name)).not.toMatch(/\b(PAR|IRA|CAX)\b/);
    }
    const enCoursesNode = buildGroundSchoolCoursesNode('en', BASE_URL);
    const enCourses = nodesOfType(enCoursesNode, 'Course');
    expect(enCourses).toHaveLength(4);
    const oralCourse = enCourses.find((c) => c['@id'] === `${BASE_URL}/en/ground-school#course-ppl-oral`);
    expect(oralCourse).toBeDefined();
    expect(oralCourse).toMatchObject({
      '@type': 'Course',
      courseCode: 'FAA-S-ACS-6C',
      offers: expect.objectContaining({ price: '3000', priceCurrency: 'ILS' }),
    });

    const experiencesGraph = buildPageGraphStructuredData('experiences', 'en');
    expect(nodesOfType(experiencesGraph, 'Service')).toHaveLength(1);
    const experienceCatalog = nodesOfType(experiencesGraph, 'OfferCatalog')[0];
    expect(experienceCatalog).toBeDefined();
    const recreationalPackages = SIMULATOR_PACKAGES.filter((p) => p.category === 'recreational');
    const experienceOffers = nodesOfType(experiencesGraph, 'Offer');
    expect(experienceOffers.map((o) => [o.name, o.price, o.priceCurrency])).toEqual(
      recreationalPackages.map((p) => [p.title, String(p.priceIls), 'ILS'])
    );
    for (const offer of experienceOffers) {
      expect((offer.url as string).startsWith(`${BASE_URL}/en/book?package=`)).toBe(true);
    }

    const proGraph = buildPageGraphStructuredData('pro', 'he');
    expect(nodesOfType(proGraph, 'Service')).toHaveLength(1);
    expect(nodesOfType(proGraph, 'OfferCatalog')).toHaveLength(1);
    const proPackages = SIMULATOR_PACKAGES.filter((p) => p.category === 'training');
    const proOffers = nodesOfType(proGraph, 'Offer');
    expect(proOffers.map((o) => o.price)).toEqual([
      ...proPackages.map((p) => String(p.priceIls)),
      ...PRO_SUBSCRIPTION_PASSES_META.map((t) => String(t.priceIls)),
    ]);
    for (const track of PRO_SUBSCRIPTION_PASSES_META) {
      expect(proOffers.some((o) => String(o.name).includes(`${track.sessions} × ${track.sessionMinutes} דקות`))).toBe(true);
    }

    const offersGraph = buildPageGraphStructuredData('offers', 'en');
    expect(nodesOfType(offersGraph, 'OfferCatalog')).toHaveLength(1);
    const promoPkg = SIMULATOR_PACKAGES.find((p) => p.id === 'pkg-promo-45')!;
    expect(nodesOfType(offersGraph, 'Offer').some((o) => o.price === String(promoPkg.priceIls))).toBe(true);
    expect(
      nodesOfType(offersGraph, 'Offer').some(
        (o) =>
          String(o.description).includes(`${BIRTHDAY_60M_DISCOUNT_PERCENT}%`) &&
          String(o.description).includes(`${BIRTHDAY_DISCOUNT_PERCENT}%`)
      )
    ).toBe(true);
    const offerAggregates = nodesOfType(offersGraph, 'AggregateOffer');
    const trackPrices = CONSUMER_SUBSCRIPTION_PASSES_META.map((t) => t.priceIls);
    expect(
      offerAggregates.some(
        (a) => a.lowPrice === String(Math.min(...trackPrices)) && a.highPrice === String(Math.max(...trackPrices))
      )
    ).toBe(true);

    const blogGraph = buildPageGraphStructuredData('blog', 'en');
    expect(nodesOfType(blogGraph, 'Blog')).toHaveLength(1);
    expect(nodesOfType(blogGraph, 'CollectionPage')).toHaveLength(1);
    expect(JSON.stringify(blogGraph)).toContain(`${BASE_URL}/rss.xml`);
    expect(JSON.stringify(blogGraph)).toContain(`${BASE_URL}/#localbusiness`);

    const faqSpeakablePages = new Set<Exclude<SeoPageKey, 'home'>>([
      'subscriptions',
      'crewClub',
      'experiences',
      'vouchers',
      'fearOfFlying',
      'groundSchool',
      'pro',
      'workshops',
    ]);
    for (const key of nonHomeKeys) {
      const pageGraph = buildPageGraphStructuredData(key, 'en');
      const speakables = nodesOfType(pageGraph, 'SpeakableSpecification');
      if (faqSpeakablePages.has(key)) {
        expect(nodesOfType(pageGraph, 'WebPage'), key).toHaveLength(1);
        expect(speakables, key).toEqual([
          { '@type': 'SpeakableSpecification', cssSelector: ['h1', '[data-faq-section]'] },
        ]);
      } else {
        expect(speakables, key).toEqual([]);
        expect(JSON.stringify(pageGraph), key).not.toContain('[data-faq-section]');
      }
    }

    const giftsGraph = buildPageGraphStructuredData('vouchers', 'en');
    const giftOffers = nodesOfType(giftsGraph, 'Offer');
    expect(giftOffers.map((o) => o.price)).toEqual(['450', '690', '890', '1200']);
    const giftCards = nodesOfType(giftsGraph, 'AggregateOffer');
    expect(giftCards[0]).toMatchObject({ lowPrice: '50', highPrice: '1000', priceCurrency: 'ILS' });

    const subsOffers = nodesOfType(buildPageGraphStructuredData('subscriptions', 'he'), 'Offer');
    expect(subsOffers).toHaveLength(6);

    const fofOffers = nodesOfType(buildPageGraphStructuredData('fearOfFlying', 'he'), 'Offer');
    expect(fofOffers.map((o) => o.price)).toEqual(['690', '350']);

    expect(nodesOfType(buildPageGraphStructuredData('workshops', 'en'), 'Offer')[0]?.price).toBe('7900');
    expect(nodesOfType(buildPageGraphStructuredData('contact', 'he'), 'ContactPage')).toHaveLength(1);
    expect(nodesOfType(buildPageGraphStructuredData('about', 'he'), 'AboutPage')).toHaveLength(1);
  });
});

const textOfTag = (html: string, tag: string): string[] =>
  [...html.matchAll(new RegExp(`<${tag}[^>]*>([^<]*)</${tag}>`, 'g'))].map((m) => m[1]);
const hrefOfLink = (html: string, label: string): string | undefined =>
  new RegExp(`<a[^>]*href="([^"]*)"[^>]*>${escapeHtml(label)}</a>`).exec(html)?.[1];

describe('the not-found page copy & markup', () => {
  it.each(LANGUAGE_CODES)('renders localized, script-pure 404 copy, heading, links, and button contract in %s', (language) => {
    const copy = notFoundCopyFor(language);
    expect([copy.title, copy.intro, copy.home].every((s) => s.trim() !== '')).toBe(true);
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

    const html = renderInLanguage(language, React.createElement(NotFoundView));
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

describe('non-JS AI-crawler SSR parity via getServerNamespaceCopy', () => {
  const readNsJson = (namespace: string, language: Language): unknown => {
    try {
      return JSON.parse(
        readFileSync(path.join(REPO_ROOT, 'public', 'data', 'i18n', 'ns', namespace, `${language}.json`), 'utf8')
      );
    } catch {
      return JSON.parse(readFileSync(path.join(REPO_ROOT, 'public', 'data', 'i18n', 'ns', namespace, 'en.json'), 'utf8'));
    }
  };

  const withRealNamespaceLoader = async (fn: () => Promise<void>) => {
    setNamespaceFallbackForTests(null);
    try {
      await fn();
    } finally {
      setNamespaceFallbackForTests((namespace, language) => readNsJson(namespace, language) as never);
    }
  };

  it('loads localized namespace slices without Hebrew leakage for non-Hebrew locales', async () => {
    const [enGroundSchool, enConsent, enScheduler, enCrewClub, enPointsGuide, ruOffers, enContact, enPageFaqs, enBlogCta] =
      await Promise.all([
        getServerNamespaceCopy('ground-school', 'en'),
        getServerNamespaceCopy('legal-consent', 'en'),
        getServerNamespaceCopy('booking-scheduler', 'en'),
        getServerNamespaceCopy('crew-club', 'en'),
        getServerNamespaceCopy('points-guide', 'en'),
        getServerNamespaceCopy('offers', 'ru'),
        getServerNamespaceCopy('contact', 'en'),
        getServerNamespaceCopy('page-faqs', 'en'),
        getServerNamespaceCopy('blog-cta', 'en'),
      ]);

    expect(enGroundSchool.heroTitle).toBe('FAA Private Pilot Ground School & Knowledge Test Preparation');
    expect(JSON.stringify(enGroundSchool)).not.toMatch(HEBREW_RE);
    expect(JSON.stringify(enConsent)).not.toMatch(HEBREW_RE);
    expect(enScheduler.extras.opensInNewTab).not.toMatch(HEBREW_RE);
    expect(enCrewClub.heroTitle).toBe('SimDream Crew Club');
    expect(JSON.stringify(enCrewClub)).not.toMatch(HEBREW_RE);
    expect(JSON.stringify(enPointsGuide)).not.toMatch(HEBREW_RE);
    expect(ruOffers.page.heroTitle).toBe('Акции и привилегии');
    expect(JSON.stringify(ruOffers)).not.toMatch(HEBREW_RE);
    expect(enContact.minAgeLabel).toBe('MINIMUM PILOT AGE');
    expect(JSON.stringify(enContact)).not.toMatch(HEBREW_RE);
    expect(JSON.stringify(enPageFaqs)).not.toMatch(HEBREW_RE);
    expect(JSON.stringify(enBlogCta)).not.toMatch(HEBREW_RE);
  });

  it('SSR-renders GroundSchoolView in English with zero Hebrew', async () => {
    const [enGroundSchool, enConsent, enScheduler, enPageFaqs] = await Promise.all([
      getServerNamespaceCopy('ground-school', 'en'),
      getServerNamespaceCopy('legal-consent', 'en'),
      getServerNamespaceCopy('booking-scheduler', 'en'),
      getServerNamespaceCopy('page-faqs', 'en'),
    ]);
    await withRealNamespaceLoader(async () => {
      const groundSchoolHtml = renderInLanguage(
        'en',
        React.createElement(GroundSchoolView, {
          initialLanguage: 'en',
          initialCopy: enGroundSchool,
          initialConsentCopy: enConsent,
          initialOpensInNewTab: enScheduler.extras.opensInNewTab,
          initialPageFaqs: enPageFaqs,
        })
      );
      const gsH1 = /<h1[^>]*>([\s\S]*?)<\/h1>/.exec(groundSchoolHtml)?.[1] ?? '';
      expect(gsH1).toContain('FAA Private Pilot Ground School &amp; Knowledge Test Preparation');
      expect(groundSchoolHtml).not.toMatch(HEBREW_RE);
    });
  });

  it.each([
    ['vouchers', PAGE_SEO_PATHS.vouchers],
    ['workshops', PAGE_SEO_PATHS.workshops],
  ] as const)('SSR-renders %s FAQ accordion and matching FAQPage JSON-LD in English', async (faqKey, seoPath) => {
    const [enConsent, enScheduler, enPageFaqs] = await Promise.all([
      getServerNamespaceCopy('legal-consent', 'en'),
      getServerNamespaceCopy('booking-scheduler', 'en'),
      getServerNamespaceCopy('page-faqs', 'en'),
    ]);
    await withRealNamespaceLoader(async () => {
      const html = renderInLanguage(
        'en',
        faqKey === 'vouchers'
          ? React.createElement(GiftVouchersView, {
              initialLanguage: 'en',
              initialPageFaqs: enPageFaqs,
              initialConsentCopy: enConsent,
              initialSchedulerCopy: enScheduler,
            })
          : React.createElement(WorkshopsView, {
              initialLanguage: 'en',
              initialPageFaqs: enPageFaqs,
            })
      );
      expect(html).not.toMatch(HEBREW_RE);
      if (faqKey === 'workshops') {
        expect(html).toContain(formatWholeIls(WORKSHOP_TIERS.halfDay.priceIls));
        expect(html).toContain(formatWholeIls(WORKSHOP_TIERS.fullDay.priceIls));
      }
      const faqSection = /<section[^>]*data-faq-section=""[\s\S]*?<\/section>/.exec(html)?.[0] ?? '';
      expect(faqSection).toBeTruthy();
      expect(faqSection).not.toMatch(HEBREW_RE);
      for (const faq of enPageFaqs[faqKey].faqs) {
        expect(faqSection).toContain(escapeHtml(faq.question));
      }
      const jsonLdMatch = /<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/.exec(faqSection);
      expect(jsonLdMatch).not.toBeNull();
      const faqJsonLd = JSON.parse(jsonLdMatch![1]) as JsonObject;
      expect(faqJsonLd).toMatchObject({
        '@type': 'FAQPage',
        url: siteUrl(BASE_URL, localizeInternalHref(seoPath, 'en')),
        inLanguage: 'en',
      });
      expect((faqJsonLd.mainEntity as JsonObject[]).map((q) => [q.name, (q.acceptedAnswer as JsonObject).text])).toEqual(
        enPageFaqs[faqKey].faqs.map((f) => [f.question, f.answer])
      );
    });
  });

  it('SSR-renders CrewClubView, OffersPageContent (ru), and ContactPageView without Hebrew leakage', async () => {
    const [enCrewClub, enPointsGuide, ruOffers, enContact] = await Promise.all([
      getServerNamespaceCopy('crew-club', 'en'),
      getServerNamespaceCopy('points-guide', 'en'),
      getServerNamespaceCopy('offers', 'ru'),
      getServerNamespaceCopy('contact', 'en'),
    ]);
    await withRealNamespaceLoader(async () => {
      const crewClubHtml = renderInLanguage(
        'en',
        React.createElement(CrewClubView, {
          initialLanguage: 'en',
          initialCopy: enCrewClub,
          initialPointsGuideCopy: enPointsGuide,
        })
      );
      expect(crewClubHtml).toContain('SimDream Crew Club');
      expect(crewClubHtml).not.toMatch(HEBREW_RE);

      const proRange = getProTrackSavingRange();
      const offersHtml = renderInLanguage(
        'ru',
        React.createElement(OffersPageContent, {
          initialLanguage: 'ru',
          initialNamespaceCopy: ruOffers,
          birthdayExample: getBirthdayExample(),
          saluteHeroesOffer: getSaluteHeroesOffer(),
          daytimePromo: getDaytimePromotion(),
          giftCardRange: getGiftCardRange(),
          consumerTrackSavingPercent: getConsumerTrackSavingPercent(),
          proTrackSavingMinPercent: proRange.minPercent,
          proTrackSavingMaxPercent: proRange.maxPercent,
        })
      );
      expect(offersHtml).toContain('Акции и привилегии');
      expect(offersHtml).not.toMatch(HEBREW_RE);

      const contactHtml = renderInLanguage(
        'en',
        React.createElement(ContactPageView, {
          initialLanguage: 'en',
          initialCopy: enContact,
        })
      );
      expect(contactHtml).toContain('MINIMUM PILOT AGE');
      expect(contactHtml).toContain('Interactive Arrival &amp; Directions Planner');
      expect(contactHtml).toContain('data-ui-control="button"');
      expect(contactHtml).not.toContain('bg-amber-400');
      expect(contactHtml).not.toContain('Google Maps ↗');
      expect(contactHtml).not.toMatch(HEBREW_RE);
    });
  });

  it('SSR-renders HomePageView with home-readouts, hero-spotlight, and legal-pages parity in English', async () => {
    const [enHeroSpotlight, enHomeReadouts, enExperiences, enLegalPages] = await Promise.all([
      getServerNamespaceCopy('hero-spotlight', 'en'),
      getServerNamespaceCopy('home-readouts', 'en'),
      getServerNamespaceCopy('experiences', 'en'),
      getServerNamespaceCopy('legal-pages', 'en'),
    ]);
    expect(JSON.stringify(enHomeReadouts)).not.toMatch(HEBREW_RE);
    expect(JSON.stringify(enLegalPages)).not.toMatch(HEBREW_RE);
    await withRealNamespaceLoader(async () => {
      const homeHtml = renderInLanguage(
        'en',
        React.createElement(HomePageView, {
          initialLanguage: 'en',
          initialHeroSpotlightCopy: enHeroSpotlight,
          initialHomeReadoutsCopy: enHomeReadouts,
          initialWorldTrioModalCopy: enExperiences.modal,
        })
      );
      expect(homeHtml).toContain(escapeHtml(enHomeReadouts.crewClubPromo.cta));
      expect(homeHtml).toContain(escapeHtml(enHomeReadouts.readouts.timeline.phaseLabel));
      expect(homeHtml).toContain(escapeHtml(enExperiences.modal.whatIsWorldTrio));
      expect(homeHtml).not.toMatch(HEBREW_RE);
    });
  });
});

describe('RelatedGuidesSection topic-cluster internal links', () => {
  const pageKeys: readonly PageFaqKey[] = [
    'experiences',
    'vouchers',
    'fearOfFlying',
    'groundSchool',
    'pro',
    'workshops',
  ];
  const liveShortSlugs = new Set(
    blogPosts.map((post) => post.shortSlug || resolveShortSlug(post.translationId || post.slug))
  );

  it('resolves 3 distinct live, localized cards for every revenue page and language and prefers newly published pillar guides', async () => {
    for (const pageKey of pageKeys) {
      for (const language of LANGUAGE_CODES) {
        const cards = await getRelatedGuidesForPage(pageKey, language);
        expect(cards, `${pageKey}:${language}`).toHaveLength(3);
        expect(new Set(cards.map((card) => card.slug)).size, `${pageKey}:${language} unique slugs`).toBe(3);

        for (const card of cards) {
          expect(card.slug.trim(), `${pageKey}:${language} slug`).not.toBe('');
          expect(card.title.trim(), `${pageKey}:${language}:${card.slug} title`).not.toBe('');
          expect(card.description.trim(), `${pageKey}:${language}:${card.slug} desc`).not.toBe('');
          expect(card.title, `${pageKey}:${language}:${card.slug} suffix`).not.toMatch(/\|\s*SimDream$/i);
          expect(`${card.title} ${card.description}`, `${pageKey}:${language}:${card.slug} wix`).not.toMatch(/\bwix\b/i);
          expect(liveShortSlugs.has(card.slug), `${pageKey}:${language}:${card.slug} missing from corpus`).toBe(true);
          expect(card.href, `${pageKey}:${language}:${card.slug} href`).toBe(blogPostPath(card.slug, language));
        }

        if (pageKey === 'fearOfFlying') {
          expect(cards.map((card) => card.slug)).toContain('fear-of-flying-cbt-exposure-737');
          expect(cards.map((card) => card.slug)).not.toContain('does-autopilot-land-alone');
        }
        if (pageKey === 'groundSchool') {
          expect(cards.map((card) => card.slug)).toContain('faa-private-pilot-ground-school-israel');
          expect(cards.map((card) => card.slug)).not.toContain('crosswind-landing-practice-737');
        }
      }
    }
  });

  it('renders an accessible nav with 3 links, localized heading, zero Wix leaks, and null when empty', async () => {
    const globalsCss = readFileSync(path.join(REPO_ROOT, 'app/globals.css'), 'utf8');
    expect(globalsCss).toContain('nav[data-site-navbar]');

    const heGuides = await getRelatedGuidesForPage('experiences', 'he');
    const html = renderToStaticMarkup(React.createElement(RelatedGuidesSection, { guides: heGuides, language: 'he' }));
    expect(html).toMatch(/<nav[^>]*data-related-guides=""/);
    expect(html).toMatch(/<nav[^>]*lang="he"/);
    expect(html).toMatch(/<nav[^>]*dir="rtl"/);
    const labelledBy = /<nav[^>]*aria-labelledby="([^"]+)"/.exec(html)?.[1];
    expect(labelledBy).toBeTruthy();
    expect(html).toMatch(new RegExp(`<h2[^>]*id="${labelledBy}"[^>]*>[^<]+</h2>`));
    expect(html).toMatch(HEBREW_RE);
    expect(html).not.toMatch(/\bwix\b/i);
    const hrefs = [...html.matchAll(/<a[^>]*href="([^"]+)"/g)].map((match) => match[1]);
    expect(hrefs).toEqual(heGuides.map((guide) => guide.href));

    const enGuides = await getRelatedGuidesForPage('groundSchool', 'en');
    const enHtml = renderToStaticMarkup(React.createElement(RelatedGuidesSection, { guides: enGuides, language: 'en' }));
    expect(enHtml).toMatch(/<nav[^>]*data-related-guides=""/);
    expect(enHtml).toMatch(/<nav[^>]*lang="en"/);
    expect(enHtml).toMatch(/<nav[^>]*dir="ltr"/);
    expect(enHtml).not.toMatch(HEBREW_RE);
    expect(enHtml).not.toMatch(/\bwix\b/i);

    // Client-side locale switch: Hebrew-SSR cards rendered in Arabic must emit pure Arabic + /ar/post/ links.
    const heProGuides = await getRelatedGuidesForPage('pro', 'he');
    const arSwitchedHtml = renderToStaticMarkup(
      React.createElement(RelatedGuidesSection, { guides: heProGuides, language: 'ar' })
    );
    expect(arSwitchedHtml).toMatch(/<nav[^>]*lang="ar"/);
    expect(arSwitchedHtml).toMatch(/<nav[^>]*dir="rtl"/);
    expect(arSwitchedHtml).not.toMatch(HEBREW_RE);
    const arHrefs = [...arSwitchedHtml.matchAll(/<a[^>]*href="([^"]+)"/g)].map((match) => match[1]);
    expect(arHrefs).toEqual(heProGuides.map((guide) => blogPostPath(guide.slug, 'ar')));

    expect(renderToStaticMarkup(React.createElement(RelatedGuidesSection, { guides: [], language: 'en' }))).toBe('');
    expect(renderToStaticMarkup(React.createElement(RelatedGuidesSection, { language: 'en' }))).toBe('');
  });
});

describe('brand spelling consistency guard (SimDream / סימדרים)', () => {
  // Forbids spaced brand spellings in visible SERP/metadata/UI strings while allowing the
  // exact registered Israeli corporate entity name (`Simulation Systems (Israel) Sim Dream LTD`).
  const SPACED_EN_BRAND_RE = /(?<!Simulation Systems \(Israel\) )\bSim\s+Dream\b(?!\s+LTD\b)/i;
  const SPACED_HE_BRAND_RE = /סים[\s-]דרים/;

  function assertUnifiedBrand(value: string, label: string) {
    expect(value, `${label} must use SimDream (not spaced Sim Dream)`).not.toMatch(SPACED_EN_BRAND_RE);
    expect(value, `${label} must use סימדרים (not spaced סים דרים)`).not.toMatch(SPACED_HE_BRAND_RE);
  }

  it('enforces SimDream / סימדרים across all 7-locale SEO titles, descriptions, site names, OG alt text, JSON-LD, FAQs, blog UI, authors, manifest, layout, and RSS', async () => {
    for (const lang of LANGUAGE_CODES) {
      assertUnifiedBrand(SITE_NAME_BY_LANGUAGE[lang], `SITE_NAME_BY_LANGUAGE[${lang}]`);
      assertUnifiedBrand(BLOG_ARTICLE_UI_LABELS[lang].serviceHubTitle, `BLOG_ARTICLE_UI_LABELS[${lang}].serviceHubTitle`);
      assertUnifiedBrand(JSON.stringify(PAGE_FAQS_COPY[lang]), `PAGE_FAQS_COPY[${lang}]`);
      assertUnifiedBrand(JSON.stringify(BLOG_CTA_COPY[lang]), `BLOG_CTA_COPY[${lang}]`);
      assertUnifiedBrand(BLOG_CTA_WHATSAPP_LABELS[lang], `BLOG_CTA_WHATSAPP_LABELS[${lang}]`);

      for (const [pageKey, entry] of Object.entries(LOCALIZED_SEO_COPY[lang])) {
        assertUnifiedBrand(entry.title, `SEO[${lang}].${pageKey}.title`);
        assertUnifiedBrand(entry.description, `SEO[${lang}].${pageKey}.description`);
      }

      const siteGraph = buildSiteStructuredData(BASE_URL, lang);
      const graphNodes = siteGraph['@graph'] as Array<Record<string, unknown>>;
      const localBusiness = graphNodes.find((n) =>
        Array.isArray(n['@type']) ? n['@type'].includes('LocalBusiness') : n['@type'] === 'LocalBusiness'
      )!;
      const webSite = graphNodes.find((n) => n['@type'] === 'WebSite')!;
      assertUnifiedBrand(String(localBusiness.name), `LocalBusiness.name (${lang})`);
      assertUnifiedBrand(String(webSite.name), `WebSite.name (${lang})`);
      // Google Site Name spec: WebSite.name matches og:site_name and stays a crisp brand name (no taglines).
      expect(webSite.name, `WebSite.name must match SITE_NAME_BY_LANGUAGE[${lang}]`).toBe(SITE_NAME_BY_LANGUAGE[lang]);
      expect(String(webSite.name).length, `WebSite.name (${lang}) concise brand`).toBeLessThanOrEqual(16);
      expect(String(webSite.name), `WebSite.name (${lang}) no tagline separator`).not.toMatch(/[|—]/);
      expect(Array.isArray(webSite.alternateName) && webSite.alternateName.length > 0, `WebSite.alternateName (${lang})`).toBe(true);
      if (lang === 'he') {
        expect(String(localBusiness.name)).toMatch(HEBREW_RE);
        for (const offer of nodesOfType(siteGraph, 'Offer')) {
          expect(String(offer.name), `HE Offer.name ${offer.name}`).toMatch(HEBREW_RE);
        }
      }
      expect(localBusiness.potentialAction).toMatchObject({
        '@type': 'ReserveAction',
        target: expect.objectContaining({
          '@type': 'EntryPoint',
          urlTemplate: siteUrl(BASE_URL, localizeInternalHref('/book', lang)),
        }),
      });

      // Spaced search aliases stay in alternateName so users searching with a space still match Knowledge Graph
      const altNames = localBusiness.alternateName as string[];
      expect(altNames).toContain('Sim Dream');
      expect(altNames).toContain('סים דרים');

      for (const pageKey of Object.keys(PAGE_SEO_PATHS) as SeoPageKey[]) {
        if (pageKey === 'home') continue;
        const pageGraph = buildPageGraphStructuredData(pageKey, lang);
        assertUnifiedBrand(JSON.stringify(pageGraph), `PageGraph[${lang}].${pageKey}`);
        const crumb = buildPageBreadcrumbJsonLd(pageKey, lang);
        const leafName = String((crumb.itemListElement as Array<{ name: string }>)[1]?.name ?? '');
        expect(leafName.length, `Breadcrumb [${lang}].${pageKey} concise (${leafName})`).toBeGreaterThan(2);
        expect(leafName.length, `Breadcrumb [${lang}].${pageKey} <= 28c (${leafName})`).toBeLessThanOrEqual(28);
      }
    }

    for (const [pageKey, spec] of Object.entries(OG_IMAGE_BY_PAGE)) {
      for (const [lang, alt] of Object.entries(spec.alt)) {
        assertUnifiedBrand(alt, `OG_IMAGE_BY_PAGE.${pageKey}.alt[${lang}]`);
      }
    }

    for (const author of Object.values(BLOG_AUTHORS)) {
      assertUnifiedBrand(author.nameHe, `BLOG_AUTHORS[${author.id}].nameHe`);
      assertUnifiedBrand(author.nameEn, `BLOG_AUTHORS[${author.id}].nameEn`);
      assertUnifiedBrand(author.roleHe, `BLOG_AUTHORS[${author.id}].roleHe`);
      assertUnifiedBrand(author.roleEn, `BLOG_AUTHORS[${author.id}].roleEn`);
    }

    const webManifest = manifest();
    assertUnifiedBrand(String(webManifest.name), 'manifest.name');
    assertUnifiedBrand(String(webManifest.short_name), 'manifest.short_name');

    const layoutSource = readFileSync(path.join(REPO_ROOT, 'app/layout.tsx'), 'utf8');
    expect(layoutSource).toContain("title: 'SimDream'");

    const blogIndexSource = readFileSync(path.join(REPO_ROOT, 'components/blog/BlogIndexView.tsx'), 'utf8');
    assertUnifiedBrand(blogIndexSource, 'components/blog/BlogIndexView.tsx');

    const rssXml = await (await getRssFeed()).text();
    assertUnifiedBrand(rssXml.split('<item>')[0]!, 'rss.xml channel header');

    // Blog articles must emit Discover-ready googleBot max-image-preview:large, siteName, and locale
    const samplePost = blogPosts[0]!;
    for (const lang of ['he', 'en', 'ru'] as const) {
      const postMeta = await buildBlogPostMetadata({ ...samplePost, language: lang, hasTranslatedBody: true });
      const og = postMeta.openGraph as Record<string, unknown>;
      expect(og.siteName, `blog og.siteName (${lang})`).toBe(SITE_NAME_BY_LANGUAGE[lang]);
      expect(og.locale, `blog og.locale (${lang})`).toBe(OG_LOCALE_BY_LANGUAGE[lang]);
      expect(postMeta.robots).toMatchObject({
        index: true,
        follow: true,
        googleBot: expect.objectContaining({ 'max-image-preview': 'large', 'max-snippet': -1 }),
      });
    }

    // Guard every generated i18n bundle & namespace JSON against spaced brand regressions (#16)
    const i18nJsonFiles = (dir: string): string[] =>
      readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const full = path.join(dir, entry.name);
        return entry.isDirectory() ? i18nJsonFiles(full) : entry.name.endsWith('.json') ? [full] : [];
      });
    for (const file of i18nJsonFiles(path.join(REPO_ROOT, 'public', 'data', 'i18n'))) {
      const rel = path.relative(REPO_ROOT, file);
      const raw = readFileSync(file, 'utf8');
      assertUnifiedBrand(raw, rel);
    }
  });
});
