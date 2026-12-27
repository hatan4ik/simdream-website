import { readFileSync } from 'node:fs';
import { expect, test } from '../support/e2e';
import { getBlogAuthor } from '../../lib/data/blog-authors';
import type { BlogPost } from '../../lib/data/blog-categories';
import { blogPostPath } from '../../lib/seo/site-routes';

/**
 * The served pages honour the SEO contract the unit tests check in source: the article page
 * carries the E-E-A-T structured data, the generated llms.txt is really published at
 * /llms.txt, and post-checkout confirmations tell crawlers not to index them.
 */

// Playwright's ESM loader cannot import the JSON corpus through lib/data/blog-posts.ts
// without import attributes, so the newest article is read straight from the file.
const corpus = JSON.parse(
  readFileSync(new URL('../../public/data/blog-posts.json', import.meta.url), 'utf8')
) as BlogPost[];
const post = [...corpus].sort((a, b) => b.datePublished.localeCompare(a.datePublished))[0]!;
const author = getBlogAuthor(post.authorId);

type JsonLd = Record<string, unknown> & { '@type'?: string };

async function readJsonLd(page: import('@playwright/test').Page): Promise<JsonLd[]> {
  const scripts = await page.locator('script[type="application/ld+json"]').allTextContents();
  return scripts.map((text) => JSON.parse(text) as JsonLd);
}

test.describe('blog article structured data', () => {
  test('BlogPosting names an E-E-A-T Organization/Person author without invented dateModified and BreadcrumbList follows Home → Blog → article in Hebrew', async ({
    page,
  }) => {
    await page.goto(blogPostPath(post.slug));
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(post.title);

    const jsonLd = await readJsonLd(page);
    const posting = jsonLd.find((entry) => entry['@type'] === 'BlogPosting');
    expect(posting).toBeDefined();
    expect(posting!.datePublished).toBe(post.datePublished);
    if (post.dateModified) expect(posting!.dateModified).toBe(post.dateModified);
    else expect(posting).not.toHaveProperty('dateModified');

    const authorNode = posting!.author as JsonLd;
    expect(authorNode['@type']).toBe(author.id === 'simdream-captains' ? 'Organization' : 'Person');
    expect(authorNode.name).toBe(author.nameHe);
    expect(authorNode.sameAs).toEqual([...author.sameAs]);
    // The visible byline and the schema come from the same registry entry.
    await expect(page.getByText(author.nameHe, { exact: true })).toBeVisible();

    const breadcrumb = jsonLd.find((entry) => entry['@type'] === 'BreadcrumbList');
    expect(breadcrumb).toBeDefined();
    const items = breadcrumb!.itemListElement as Array<{ position: number; name: string; item: string }>;
    expect(items.map((item) => item.position)).toEqual([1, 2, 3]);
    expect(items[2]!.name).toBe(post.title);
    expect(items[1]!.item).toMatch(/\/blog$/);
    const nav = page.getByRole('navigation', { name: 'נתיב ניווט' });
    await expect(nav.getByRole('link', { name: items[0]!.name })).toBeVisible();
    await expect(nav.getByRole('link', { name: items[1]!.name })).toBeVisible();
  });
});

test.describe('robots directives', () => {
  // Crawlers read the served HTML, so this checks the document rather than a hydrated page.
  async function robotsMeta(request: import('@playwright/test').APIRequestContext, route: string) {
    const response = await request.get(route);
    expect(response.status(), route).toBe(200);
    const html = await response.text();
    return [...html.matchAll(/<meta\s+name="robots"\s+content="([^"]*)"/g)].map((match) => match[1]!);
  }

  for (const route of ['/book/success', '/subscriptions/thank-you']) {
    test(`${route} is noindex while its parent page stays indexable`, async ({ request }) => {
      const confirmation = await robotsMeta(request, route);
      expect(confirmation.some((content) => /noindex/.test(content)), confirmation.join(' | ')).toBe(true);
      const parent = await robotsMeta(request, route.split('/').slice(0, 2).join('/'));
      expect(parent.length).toBeGreaterThan(0);
      expect(parent.every((content) => !/noindex/.test(content)), parent.join(' | ')).toBe(true);
    });
  }
});

test('llms.txt and sitemap.xml are served live from generated sources', async ({ request }) => {
  const [llmsRes, sitemapRes] = await Promise.all([request.get('/llms.txt'), request.get('/sitemap.xml')]);
  expect(llmsRes.status()).toBe(200);
  const body = await llmsRes.text();
  expect(body).toContain('## Multilingual Website Structure (7 Languages)');
  expect(body).toContain(blogPostPath(post.slug));

  expect(sitemapRes.status()).toBe(200);
  const xml = await sitemapRes.text();
  expect(xml).toContain('<loc>https://www.simdream.co.il/en</loc>');
  expect(xml).toContain('<loc>https://www.simdream.co.il/de/offers</loc>');
});

test.describe('served SSR metadata & hreflang smoke', () => {
  // Exhaustive 17-route x 7-language title/canonical/hreflang/OG/Course/sitemap assertions live in
  // tests/unit/seo-integrity.test.ts. Keep one live SSR HTTP check here to verify wire serialization.
  test('/en/experiences serves localized title, canonical, 7 hreflang alternates, og:image and BreadcrumbList', async ({ request }) => {
    const response = await request.get('/en/experiences');
    expect(response.status()).toBe(200);
    const html = await response.text();
    expect(/<title>([^<]+)<\/title>/.exec(html)?.[1] ?? '').toMatch(/Pilot for a Day — Packages (&|&amp;) Pricing/i);
    expect(html).toContain('<link rel="canonical" href="https://www.simdream.co.il/en/experiences"/>');
    for (const hreflang of ['he', 'en', 'ru', 'fr', 'ar', 'es', 'de', 'x-default']) {
      expect(html, `hreflang=${hreflang}`).toContain(`hrefLang="${hreflang}"`);
    }
    expect(html).toContain('property="og:locale" content="en_US"');
    expect(html).toContain('property="og:image" content="https://www.simdream.co.il/media/og/');
    expect(html).toContain('rel="alternate" type="text/markdown" href="/llms.txt"');
    expect(html).toContain('"@type":"BreadcrumbList"');
  });
});

test.describe('revenue page AEO FAQs, SpeakableSpecification, Related Guides & English SSR', () => {
  // Unit tests in tests/unit/seo-integrity.test.ts prove every FaqAccordion consumer emits FAQPage +
  // SpeakableSpecification and resolves 3 Related Guides across all 6 pages x 7 locales.
  // Keep one live DOM check here (/experiences) to avoid 5 redundant cold page loads.
  test('/experiences renders visible AEO FAQ + FAQPage JSON-LD, non-dangling SpeakableSpecification, and 3 Related Guides', async ({ page }) => {
    await page.goto('/experiences');
    await expect(page.locator('h1').first()).toBeVisible();
    await expect(page.locator('[data-faq-section]')).toBeVisible();

    const guidesNav = page.locator('nav[data-related-guides]');
    await expect(guidesNav).toBeVisible();
    await expect(guidesNav.locator('a[href^="/post/"]')).toHaveCount(3);

    const jsonLd = await readJsonLd(page);
    const faqNode = jsonLd.find((entry) => entry['@type'] === 'FAQPage');
    expect(faqNode, 'FAQPage').toBeDefined();
    expect(((faqNode!.mainEntity as unknown[]) ?? []).length).toBeGreaterThanOrEqual(4);

    const graphNodes = jsonLd.flatMap((entry) =>
      Array.isArray(entry['@graph']) ? (entry['@graph'] as JsonLd[]) : [entry]
    );
    const speakableHost = graphNodes.find((node) => node.speakable !== undefined);
    expect(speakableHost, 'SpeakableSpecification').toBeDefined();
    const selectors = ((speakableHost!.speakable as JsonLd).cssSelector as string[]) ?? [];
    expect(selectors).toEqual(['h1', '[data-faq-section]']);
    for (const selector of selectors) {
      await expect(page.locator(selector).first(), `selector ${selector}`).toBeAttached();
    }
  });

  test('/en/ground-school serves English H1, Oral Exam Prep, and English AEO FAQs in initial non-JS SSR HTML', async ({ request }) => {
    const response = await request.get('/en/ground-school');
    expect(response.status()).toBe(200);
    const html = await response.text();
    expect(html).toContain('FAA Private Pilot Ground School &amp; Knowledge Test Preparation');
    expect(html).toContain('id="oral-exam-prep"');
    expect(html).toContain('FAA Private Pilot Oral Exam Preparation');
    expect(html).toContain('FAA-S-ACS-6C');
    expect(html).toContain('data-faq-section');
    expect(html).toContain('"@type":"FAQPage"');
    expect(html).toContain('data-related-guides');
  });

  test('/ground-school?course=ppl-oral renders #oral-exam-prep and pre-selects the ₪3,000 Private Oral Prep checkout pill', async ({
    page,
  }) => {
    await page.goto('/ground-school?course=ppl-oral');
    await expect(page.locator('#oral-exam-prep')).toBeVisible();
    await expect(page.locator('[data-testid="ground-school-checkout-ppl-oral"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#register-checkout')).toContainText('3,000');
  });
});
