import type { MetadataRoute } from 'next';
import { FACILITY_INFO } from '@/lib/config/facility-info';
import blogSitemapEntries from '@/lib/data/blog-sitemap-entries.json';
import { BLOG_SEO_LANGS, resolveShortSlug } from '@/lib/data/blog-short-slugs';
import { LANGUAGE_CODES } from '@/lib/i18n/language-preference';
import { localizeInternalHref } from '@/lib/i18n/locale-routing';
import { PUBLIC_SITE_ROUTES, SITE_CONTENT_LAST_MODIFIED, blogPostPath, siteUrl } from '@/lib/seo/site-routes';

interface BlogSitemapEntry {
  slug: string;
  datePublished: string;
  dateModified?: string;
}

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = FACILITY_INFO.primaryDomain;
  const blogList = blogSitemapEntries as BlogSitemapEntry[];
  const latestBlogMs = blogList.reduce(
    (max, post) => Math.max(max, Date.parse(post.dateModified ?? post.datePublished) || 0),
    0
  );
  const staticLastModified = new Date(Math.max(Date.parse(SITE_CONTENT_LAST_MODIFIED), latestBlogMs));

  // The static route list is shared with the generated llms.txt (lib/seo/site-routes.ts).
  // Every public route is published in all 7 supported languages (`he` at root + `x-default`,
  // and `/en`, `/ru`, `/fr`, `/ar`, `/es`, `/de` prefixes) with complete reciprocal hreflang alternates.
  const staticEntries: MetadataRoute.Sitemap = PUBLIC_SITE_ROUTES.flatMap((route) => {
    const languages: Record<string, string> = {};
    for (const lang of LANGUAGE_CODES) {
      languages[lang] = siteUrl(baseUrl, localizeInternalHref(route.path, lang));
    }
    languages['x-default'] = siteUrl(baseUrl, route.path);

    return LANGUAGE_CODES.map((lang) => ({
      url: siteUrl(baseUrl, localizeInternalHref(route.path, lang)),
      lastModified: staticLastModified,
      changeFrequency: route.changeFrequency,
      priority: lang === 'he' ? route.priority : Math.max(0.4, Number((route.priority - 0.05).toFixed(2))),
      alternates: { languages },
    }));
  });

  const blogEntries: MetadataRoute.Sitemap = blogList.flatMap((post) => {
    const shortSlug = resolveShortSlug(post.slug);
    const lastModified = new Date(post.dateModified ?? post.datePublished);
    const heUrl = siteUrl(baseUrl, blogPostPath(shortSlug, 'he'));
    const languages: Record<string, string> = {};
    for (const lang of BLOG_SEO_LANGS) {
      languages[lang] = siteUrl(baseUrl, blogPostPath(shortSlug, lang));
    }
    languages['x-default'] = heUrl;

    return BLOG_SEO_LANGS.map((lang) => ({
      url: siteUrl(baseUrl, blogPostPath(shortSlug, lang)),
      lastModified,
      changeFrequency: 'monthly' as const,
      priority: lang === 'he' ? 0.7 : 0.65,
      alternates: { languages },
    }));
  });

  return [...staticEntries, ...blogEntries];
}
