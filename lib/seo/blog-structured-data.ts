import { FACILITY_INFO } from '@/lib/config/facility-info';
import { getBlogAuthor } from '@/lib/data/blog-authors';
import type { BlogPost } from '@/lib/data/blog-categories';
import { isBlogSeoLang, type BlogSeoLang } from '@/lib/data/blog-short-slugs';
import { localizeInternalHref } from '@/lib/i18n/locale-routing';
import { blogPostPath, siteUrl } from './site-routes';

/**
 * JSON-LD for `/post/[slug]` and `/post/[lang]/[slug]`: the `BlogPosting` with a
 * `Person` author from the byline registry and a `BreadcrumbList` (Home → Blog → article)
 * localized to the article's language.
 */

export const BLOG_LANGUAGE_LOCALES: Record<BlogSeoLang, string> = {
  he: 'he-IL',
  en: 'en-US',
  ru: 'ru-RU',
  fr: 'fr-FR',
  es: 'es-ES',
  ar: 'ar-EG',
  de: 'de-DE',
};

export const BLOG_BREADCRUMB_LABELS: Record<BlogSeoLang, { home: string; blog: string }> = {
  he: { home: 'ראשי', blog: 'יומן הטיסה' },
  en: { home: 'Home', blog: 'Flight Deck Journal' },
  ru: { home: 'Главная', blog: 'Бортовой журнал' },
  fr: { home: 'Accueil', blog: 'Journal de bord' },
  es: { home: 'Inicio', blog: 'Diario de cabina' },
  ar: { home: 'الرئيسية', blog: 'يومية قمرة القيادة' },
  de: { home: 'Startseite', blog: 'Cockpit-Journal' },
};

const BASE_URL = FACILITY_INFO.primaryDomain;

function resolveLang(lang?: string): BlogSeoLang {
  return isBlogSeoLang(lang) ? lang : 'he';
}

export function blogPostCanonicalUrl(
  post: Pick<BlogPost, 'slug' | 'shortSlug' | 'language'>
): string {
  const lang = resolveLang(post.language);
  return siteUrl(BASE_URL, blogPostPath(post.shortSlug || post.slug, lang));
}

const AUTHOR_KNOWS_ABOUT = [
  'Boeing 737 MAX',
  'Commercial Aviation Operations',
  'Flight Simulation',
  'Airline Pilot Assessment Preparation',
  'Fear of Flying Coaching',
  'Aviation Safety',
] as const;

const BLOG_CATEGORY_SECTION_EN: Record<BlogPost['category'], string> = {
  airline_prep: 'Airline Interview & Assessment Preparation',
  cockpit_skills: 'Boeing 737 Cockpit Skills & Procedures',
  gifts_and_events: 'Flight Gifts & Cockpit Experiences',
  fear_of_flying: 'Overcoming Fear of Flying',
  aviation_knowledge: 'Commercial Aviation Knowledge',
};

function countBlogPostWords(nodes: BlogPost['contentNodes']): number {
  let total = 0;
  for (const node of nodes) {
    const chunks = node.type === 'list' ? node.items : [node.text];
    for (const chunk of chunks) {
      const trimmed = chunk.trim();
      if (trimmed) total += trimmed.split(/\s+/).length;
    }
  }
  return total;
}

/** `Person` entity for the post's byline; `sameAs` lists only official Sim Dream profiles. */
function buildBlogAuthorJsonLd(post: Pick<BlogPost, 'authorId'>) {
  const author = getBlogAuthor(post.authorId);
  return {
    '@type': 'Person',
    '@id': `${author.url}#${author.id}`,
    name: author.nameHe,
    alternateName: author.nameEn,
    jobTitle: author.roleEn,
    description: author.roleHe,
    url: author.url,
    knowsAbout: [...AUTHOR_KNOWS_ABOUT],
    sameAs: [...author.sameAs],
    worksFor: {
      '@type': 'Organization',
      '@id': `${BASE_URL}/#localbusiness`,
      name: FACILITY_INFO.legalNameEn,
      url: BASE_URL,
    },
  };
}

/**
 * `BlogPosting` for the article. `dateModified` is present only when the corpus records a
 * real modification date; mirroring `datePublished` would be a false freshness signal.
 */
export function buildBlogPostingJsonLd(post: BlogPost) {
  const lang = resolveLang(post.language);
  const inLanguage = BLOG_LANGUAGE_LOCALES[lang];
  const canonicalUrl = blogPostCanonicalUrl(post);
  const wordCount = countBlogPostWords(post.contentNodes);
  return {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: post.title,
    description: post.seoDescription || post.excerpt,
    image: [post.coverImage],
    datePublished: post.datePublished,
    ...(post.dateModified ? { dateModified: post.dateModified } : {}),
    inLanguage,
    articleSection: BLOG_CATEGORY_SECTION_EN[post.category],
    ...(wordCount > 0 ? { wordCount } : {}),
    ...(post.seoKeywords?.length ? { keywords: post.seoKeywords.join(', ') } : {}),
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': canonicalUrl,
    },
    author: buildBlogAuthorJsonLd(post),
    publisher: {
      '@type': 'Organization',
      '@id': `${BASE_URL}/#localbusiness`,
      name: 'Sim Dream LTD',
      url: BASE_URL,
      logo: {
        '@type': 'ImageObject',
        url: `${BASE_URL}/brand/simdream-logo.png`,
      },
    },
  };
}

/** `BreadcrumbList`: Home → Blog → article title, in the article's language. */
export function buildBlogBreadcrumbJsonLd(
  post: Pick<BlogPost, 'slug' | 'shortSlug' | 'title' | 'language'>
) {
  const lang = resolveLang(post.language);
  const inLanguage = BLOG_LANGUAGE_LOCALES[lang];
  const labels = BLOG_BREADCRUMB_LABELS[lang];
  const trail = [
    { name: labels.home, item: siteUrl(BASE_URL, localizeInternalHref('/', lang)) },
    { name: labels.blog, item: siteUrl(BASE_URL, localizeInternalHref('/blog', lang)) },
    { name: post.title, item: blogPostCanonicalUrl(post) },
  ];
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    inLanguage,
    itemListElement: trail.map((crumb, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: crumb.name,
      item: crumb.item,
    })),
  };
}
