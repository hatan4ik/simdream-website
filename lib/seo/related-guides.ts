import 'server-only';

import { loadBlogPosts, type BlogPost } from '@/lib/data/blog-posts';
import { loadBlogSeoData, resolveShortSlug } from '@/lib/data/blog-seo';
import { TID_BY_SHORT_SLUG } from '@/lib/data/blog-short-slugs';
import { LANGUAGES, type Language } from '@/lib/i18n/languages';
import type { PageFaqKey } from '@/lib/seo/page-faqs/types';
import { blogPostPath } from '@/lib/seo/site-routes';

interface RelatedGuideLocaleText {
  href: string;
  title: string;
  description: string;
}

export interface RelatedGuideCard extends RelatedGuideLocaleText {
  slug: string;
  byLocale?: Readonly<Partial<Record<Language, RelatedGuideLocaleText>>>;
}

const BRAND_TITLE_SUFFIX_RE = /\s*\|\s*SimDream$/i;

/**
 * Each revenue page maps to exactly 3 topic-cluster blog slots. Multi-entry slots
 * prefer the newer pillar guide when present in the live corpus, falling back to
 * the previous article otherwise.
 */
const RELATED_GUIDE_SLOTS: Readonly<Record<PageFaqKey, readonly (readonly string[])[]>> = {
  experiences: [
    ['boeing-737-simulator-beginners'],
    ['flight-simulator-session-duration'],
    ['choose-airport-flight-simulator'],
  ],
  vouchers: [
    ['how-to-buy-flight-voucher'],
    ['birthday-gift-for-men-flight'],
    ['couples-flight-simulator-date'],
  ],
  fearOfFlying: [
    ['overcome-fear-of-flying-methods'],
    ['fly-simulator-no-experience'],
    ['fear-of-flying-cbt-exposure-737', 'does-autopilot-land-alone'],
  ],
  pro: [
    ['airline-interview-simulator-prep'],
    ['airline-pilot-interview-tips'],
    ['engine-failure-takeoff-737-guide'],
  ],
  groundSchool: [
    ['aircraft-systems-guide'],
    ['program-fmc-route-boeing-737'],
    ['faa-private-pilot-ground-school-israel', 'crosswind-landing-practice-737'],
  ],
  workshops: [
    ['corporate-team-building-flight-sim'],
    ['flight-simulator-tel-aviv-guide'],
    ['home-vs-pro-flight-simulator'],
  ],
};

function shortSlugOfPost(post: BlogPost): string {
  return post.shortSlug || resolveShortSlug(post.translationId || post.slug);
}

/**
 * Resolves 3 localized topic-cluster guide cards for a revenue page from a single
 * `blog-seo.json` load (only falling back to `blog-posts.json` if SEO data is missing).
 */
export async function getRelatedGuidesForPage(
  pageKey: PageFaqKey,
  language: Language
): Promise<readonly RelatedGuideCard[]> {
  const seoData = await loadBlogSeoData();

  const chosenSlugs = RELATED_GUIDE_SLOTS[pageKey].map(
    (candidates) =>
      candidates.find((candidate) => Boolean(TID_BY_SHORT_SLUG[candidate])) ??
      candidates[candidates.length - 1]!
  );

  const needsPostsFallback =
    !seoData ||
    chosenSlugs.some((slug) => {
      const tid = TID_BY_SHORT_SLUG[slug];
      const byLang = tid ? seoData[tid] : undefined;
      return !byLang || LANGUAGES.some(({ code }) => !byLang[code]);
    });

  let postsByShortSlug: Map<string, BlogPost> | undefined;
  if (needsPostsFallback) {
    const posts = await loadBlogPosts();
    postsByShortSlug = new Map<string, BlogPost>();
    for (const post of posts) {
      postsByShortSlug.set(shortSlugOfPost(post), post);
    }
  }

  return chosenSlugs.map((slug): RelatedGuideCard => {
    const tid = TID_BY_SHORT_SLUG[slug];
    const seoByLang = tid ? seoData?.[tid] : undefined;
    const post = postsByShortSlug?.get(slug);
    const localeEntries = LANGUAGES.map(({ code }): readonly [Language, RelatedGuideLocaleText] => {
      const tuple = seoByLang?.[code];
      const title = (tuple?.[0] ?? post?.title ?? slug).replace(BRAND_TITLE_SUFFIX_RE, '').trim();
      const description = (tuple?.[1] ?? post?.excerpt ?? '').trim();
      return [code, { href: blogPostPath(slug, code), title, description }] as const;
    });
    const byLocale = Object.fromEntries(localeEntries) as Record<Language, RelatedGuideLocaleText>;
    const primary = byLocale[language];
    return {
      slug,
      href: primary.href,
      title: primary.title,
      description: primary.description,
      byLocale,
    };
  });
}
