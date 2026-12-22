import { FACILITY_INFO } from '@/lib/config/facility-info';
import { getBlogAuthor } from '@/lib/data/blog-authors';
import { getBlogCategoryLabel, type BlogPost } from '@/lib/data/blog-categories';
import { isBlogSeoLang, type BlogSeoLang } from '@/lib/data/blog-short-slugs';
import { localizeInternalHref } from '@/lib/i18n/locale-routing';
import { blogPostPath, siteUrl } from './site-routes';

/**
 * JSON-LD for `/post/[slug]` and `/post/[lang]/[slug]`: the `BlogPosting` with an
 * `Organization` (team collective) or `Person` (named instructor) author from the byline
 * registry, conditional `SpeakableSpecification`, and a localized `BreadcrumbList`.
 */

const BLOG_LANGUAGE_LOCALES: Record<BlogSeoLang, string> = {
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
  ru: { home: 'Главная', blog: 'Бортжурнал' },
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

/** `Organization` for team collective bylines, `Person` for named human authors; `sameAs` lists only official Sim Dream profiles. */
function buildBlogAuthorJsonLd(post: Pick<BlogPost, 'authorId' | 'language'>) {
  const author = getBlogAuthor(post.authorId);
  const lang = resolveLang(post.language);
  const isHebrew = lang === 'he';
  const isRussian = lang === 'ru';
  const organizationRef = {
    '@type': 'Organization',
    '@id': `${BASE_URL}/#localbusiness`,
    name: FACILITY_INFO.legalNameEn,
    url: BASE_URL,
  };
  const shared = {
    '@id': `${author.url}#${author.id}`,
    name: isHebrew ? author.nameHe : isRussian ? (author.nameRu ?? author.nameEn) : author.nameEn,
    alternateName: isHebrew ? author.nameEn : isRussian ? author.nameEn : author.nameHe,
    description: isHebrew ? author.roleHe : isRussian ? (author.roleRu ?? author.roleEn) : author.roleEn,
    url: author.url,
    knowsAbout: [...author.knowsAbout],
    sameAs: [...author.sameAs],
  };
  if (author.id === 'simdream-captains') {
    return {
      '@type': 'Organization',
      ...shared,
      parentOrganization: organizationRef,
    };
  }
  return {
    '@type': 'Person',
    ...shared,
    jobTitle: isRussian ? (author.roleRu ?? author.roleEn) : author.roleEn,
    worksFor: organizationRef,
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
  const hasQuickAnswer = Boolean(post.quickAnswer?.trim());
  const hasFaq = post.faq?.some((item) => item.question.trim() && item.answer.trim()) ?? false;
  const cssSelector = [
    'h1',
    ...(hasQuickAnswer ? ['[data-aeo-summary]'] : []),
    ...(hasFaq ? ['[data-faq-section]'] : []),
  ];
  return {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: post.title,
    description: post.seoDescription || post.excerpt,
    image: [post.coverImage],
    datePublished: post.datePublished,
    ...(post.dateModified ? { dateModified: post.dateModified } : {}),
    inLanguage,
    articleSection: lang === 'ru' ? getBlogCategoryLabel(post.category, lang) : BLOG_CATEGORY_SECTION_EN[post.category],
    ...(wordCount > 0 ? { wordCount } : {}),
    ...(post.seoKeywords?.length ? { keywords: post.seoKeywords.join(', ') } : {}),
    speakable: {
      '@type': 'SpeakableSpecification',
      cssSelector,
    },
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

/** `FAQPage` JSON-LD emitted strictly beside a visible FAQ block on the article page. */
export function buildBlogFaqJsonLd(post: Pick<BlogPost, 'faq' | 'language'>) {
  const items = post.faq?.filter((item) => item.question.trim() && item.answer.trim()) ?? [];
  if (items.length === 0) return null;
  const lang = resolveLang(post.language);
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    inLanguage: BLOG_LANGUAGE_LOCALES[lang],
    mainEntity: items.map((item) => ({
      '@type': 'Question',
      name: item.question.trim(),
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.answer.trim(),
      },
    })),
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
