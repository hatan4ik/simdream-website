import { FACILITY_INFO } from '@/lib/config/facility-info';
import { getBlogCategoryLabel, loadBlogPosts } from '@/lib/data/blog-posts';
import { resolveShortSlug } from '@/lib/data/blog-short-slugs';
import { blogPostPath, siteUrl } from '@/lib/seo/site-routes';

const BASE_URL = FACILITY_INFO.primaryDomain;

function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function toRfc822Date(isoDate: string): string {
  const parsed = Date.parse(isoDate);
  if (Number.isNaN(parsed)) return new Date('2026-10-25T00:00:00Z').toUTCString();
  return new Date(parsed).toUTCString();
}

export async function GET(): Promise<Response> {
  const posts = (await loadBlogPosts()).toSorted((a, b) =>
    b.datePublished.localeCompare(a.datePublished)
  );
  const feedUrl = `${BASE_URL}/rss.xml`;
  const blogUrl = `${BASE_URL}/blog`;
  const lastBuildDate = posts[0]?.datePublished
    ? toRfc822Date(posts[0].dateModified ?? posts[0].datePublished)
    : new Date('2026-12-18T00:00:00Z').toUTCString();

  const itemsXml = posts
    .map((post) => {
      const shortSlug = post.shortSlug || resolveShortSlug(post.slug);
      const url = siteUrl(BASE_URL, blogPostPath(shortSlug, 'he'));
      const category = getBlogCategoryLabel(post.category, 'he') || post.category;
      const description = post.seoDescription || post.excerpt;
      return [
        '    <item>',
        `      <title>${escapeXml(post.title)}</title>`,
        `      <link>${escapeXml(url)}</link>`,
        `      <guid isPermaLink="true">${escapeXml(url)}</guid>`,
        `      <pubDate>${toRfc822Date(post.datePublished)}</pubDate>`,
        `      <category>${escapeXml(category)}</category>`,
        `      <description>${escapeXml(description)}</description>`,
        '    </item>',
      ].join('\n');
    })
    .join('\n');

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    '  <channel>',
    `    <title>${escapeXml('SimDream Israel — Flight Deck Journal | יומן הטיסה')}</title>`,
    `    <link>${escapeXml(blogUrl)}</link>`,
    `    <atom:link href="${escapeXml(feedUrl)}" rel="self" type="application/rss+xml" />`,
    `    <description>${escapeXml('Boeing 737 MAX cockpit guides, airline assessment prep, FAA Ground School insights, and fear-of-flying coaching from licensed pilot instructors in Tel Aviv.')}</description>`,
    '    <language>he-IL</language>',
    `    <lastBuildDate>${lastBuildDate}</lastBuildDate>`,
    itemsXml,
    '  </channel>',
    '</rss>',
    '',
  ].join('\n');

  return new Response(xml, {
    status: 200,
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
    },
  });
}
