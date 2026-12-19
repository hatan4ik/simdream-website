import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Calendar, Clock, ArrowRight, ArrowLeft, UserCheck, ListOrdered, Compass, HelpCircle } from 'lucide-react';
import {
  getRelatedBlogPosts,
  BLOG_CATEGORIES,
  getBlogCategoryLabel,
  type BlogPost,
} from '@/lib/data/blog-posts';
import { getBlogAuthor } from '@/lib/data/blog-authors';
import { BLOG_SEO_LANGS, isBlogSeoLang, resolveShortSlug } from '@/lib/data/blog-short-slugs';
import {
  BLOG_BREADCRUMB_LABELS,
  buildBlogBreadcrumbJsonLd,
  buildBlogFaqJsonLd,
  buildBlogPostingJsonLd,
} from '@/lib/seo/blog-structured-data';
import { blogPostPath } from '@/lib/seo/site-routes';
import { serializeJsonLd } from '@/lib/seo/structured-data';
import { getLocalizedDateFormatter } from '@/lib/i18n/calendar-presentation';
import type { SupportedLanguage } from '@/lib/i18n/translations';
import { isSupportedLanguage } from '@/lib/i18n/language-preference';
import { localizeInternalHref } from '@/lib/i18n/locale-routing';
import { IntlText } from '@/components/ui/IntlText';
import { BLOG_ARTICLE_UI_LABELS, getServiceHubLinksForCategory } from './blog-article-ui';
import type { BlogCtaNamespaceCopy } from './blog-cta-he';
import { BlogContentRenderer, extractBlogHeadings } from './BlogContentRenderer';
import { BlogConversionCta } from './BlogConversionCta';
import { BlogCard } from './BlogCard';
import { BlogPostLanguageSync } from './BlogPostLanguageSync';

const READ_TIME_LABELS: Record<SupportedLanguage, string> = {
  he: 'דקות קריאה',
  en: 'min read',
  ru: 'мин чтения',
  fr: 'min de lecture',
  es: 'min de lectura',
  ar: 'دقائق قراءة',
  de: 'Min. Lesezeit',
};

const BACK_TO_BLOG_LABELS: Record<SupportedLanguage, string> = {
  he: 'חזרה לכל המאמרים ביומן הטיסה',
  en: 'Back to all articles in Flight Deck Journal',
  ru: 'Назад ко всем статьям в Бортовом журнале',
  fr: 'Retour à tous les articles du Journal de bord',
  es: 'Volver a todos los artículos del Diario de cabina',
  ar: 'العودة إلى جميع مقالات يومية قمرة القيادة',
  de: 'Zurück zu allen Artikeln im Cockpit-Journal',
};

const RELATED_POSTS_TITLES: Record<SupportedLanguage, string> = {
  he: 'מאמרים נוספים שיעניינו אותך',
  en: 'More articles you might like',
  ru: 'Другие статьи, которые могут вас заинтересовать',
  fr: 'Autres articles qui pourraient vous intéresser',
  es: 'Otros artículos que podrían interesarte',
  ar: 'مقالات أخرى قد تهمك',
  de: 'Weitere Artikel, die Sie interessieren könnten',
};

const BREADCRUMB_NAV_LABELS: Record<SupportedLanguage, string> = {
  he: 'נתיב ניווט',
  en: 'Breadcrumb navigation',
  ru: 'Навигационная цепочка',
  fr: "Fil d'Ariane",
  es: 'Ruta de navegación',
  ar: 'مسار التنقل',
  de: 'Brotkrümelnavigation',
};

interface BlogPostPageViewProps {
  post: BlogPost;
  corpus?: readonly BlogPost[];
  initialCtaCopy?: BlogCtaNamespaceCopy;
}

export function BlogPostPageView({ post, corpus, initialCtaCopy }: BlogPostPageViewProps) {
  const lang: SupportedLanguage =
    post.language && isSupportedLanguage(post.language) ? post.language : 'he';
  const seoLang = isBlogSeoLang(lang) ? lang : 'he';
  const isRTL = lang === 'he' || lang === 'ar';

  const categoryMeta =
    BLOG_CATEGORIES.find((c) => c.id === post.category) ?? BLOG_CATEGORIES[0]!;
  const categoryLabel = getBlogCategoryLabel(post.category, lang);

  const formattedDate = getLocalizedDateFormatter(lang, {
    month: 'long',
    timeZone: 'UTC',
  }).format(new Date(post.datePublished));

  const relatedPosts = getRelatedBlogPosts(post, 3, corpus).map((related) => ({
    ...related,
    canonicalPath: blogPostPath(related.shortSlug || related.slug, lang),
  }));
  const author = getBlogAuthor(post.authorId);

  const blogPostingJsonLd = buildBlogPostingJsonLd(post);
  const breadcrumbJsonLd = buildBlogBreadcrumbJsonLd(post);
  const faqJsonLd = buildBlogFaqJsonLd(post);
  const breadcrumbLabels = BLOG_BREADCRUMB_LABELS[seoLang];
  const uiLabels = BLOG_ARTICLE_UI_LABELS[lang];
  const headings = extractBlogHeadings(post.contentNodes);
  const serviceHubLinks = getServiceHubLinksForCategory(post.category, lang);
  const visibleFaqs = post.faq?.filter((item) => item.question.trim() && item.answer.trim()) ?? [];

  const shortSlug = post.shortSlug || resolveShortSlug(post.translationId || post.slug);
  const siblingPaths: Record<string, string> = {};
  for (const l of BLOG_SEO_LANGS) {
    siblingPaths[l] = blogPostPath(shortSlug, l);
  }

  const readTimeSuffix = READ_TIME_LABELS[lang];
  const backToBlogText = BACK_TO_BLOG_LABELS[lang];
  const relatedTitle = RELATED_POSTS_TITLES[lang];
  const BackArrow = isRTL ? ArrowRight : ArrowLeft;
  const authorName = lang === 'he' ? author.nameHe : author.nameEn;
  const authorRole = lang === 'he' ? author.roleHe : author.roleEn;

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(blogPostingJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(breadcrumbJsonLd) }}
      />
      {faqJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(faqJsonLd) }}
        />
      )}

      <BlogPostLanguageSync
        key={lang}
        siblingSlugs={post.siblingSlugs}
        siblingPaths={siblingPaths}
        currentLang={lang}
      />

      <article dir={isRTL ? 'rtl' : 'ltr'} lang={lang} className="min-h-dvh bg-slate-950 pt-8 pb-24">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <nav
            aria-label={BREADCRUMB_NAV_LABELS[lang]}
            className="flex items-center gap-2 text-xs text-slate-400 mb-8"
          >
            <Link href={localizeInternalHref('/', lang)} className="hover:text-white transition-colors">
              {breadcrumbLabels.home}
            </Link>
            <span>/</span>
            <Link href={localizeInternalHref('/blog', lang)} className="hover:text-white transition-colors">
              {breadcrumbLabels.blog}
            </Link>
            <span>/</span>
            <span className="text-slate-300 font-medium truncate max-w-[200px] sm:max-w-none">
              {categoryLabel || categoryMeta.labelHe}
            </span>
          </nav>

          <header className="mb-10 space-y-5">
            <div className="flex flex-wrap items-center gap-3">
              <span
                className={`px-3 py-1 rounded-full text-xs font-mono font-bold border ${categoryMeta.badgeColor}`}
              >
                {categoryLabel || categoryMeta.labelHe}
              </span>
              <span className="flex items-center gap-1.5 text-xs text-slate-400">
                <Clock className="w-3.5 h-3.5" />
                <span>
                  {post.readingTimeMinutes} {readTimeSuffix}
                </span>
              </span>
              <span className="text-slate-600">•</span>
              <span className="flex items-center gap-1.5 text-xs text-slate-400">
                <Calendar className="w-3.5 h-3.5" />
                <time dateTime={post.datePublished}>
                  <IntlText>{formattedDate}</IntlText>
                </time>
              </span>
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-white tracking-tight leading-tight">
              {post.title}
            </h1>

            <p className="text-slate-300 text-lg sm:text-xl leading-relaxed font-medium">
              {post.excerpt}
            </p>

            <div className="flex items-center gap-3 pt-4 border-t border-slate-800/80">
              <div className="w-10 h-10 rounded-full bg-sky-500/15 border border-sky-500/30 flex items-center justify-center text-sky-400">
                <UserCheck className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm font-bold text-white">{authorName}</p>
                <p className="text-xs text-slate-400">{authorRole}</p>
              </div>
            </div>
          </header>

          <div className="relative aspect-[16/9] w-full rounded-3xl overflow-hidden border border-slate-800 shadow-2xl mb-12 bg-slate-900">
            <Image
              src={post.coverImage}
              alt={post.title}
              fill
              priority
              sizes="(max-width: 1024px) 100vw, 896px"
              className="object-cover"
            />
          </div>

          {post.quickAnswer?.trim() && (
            <aside
              data-aeo-summary=""
              aria-label={uiLabels.quickAnswerBadge}
              className="mb-8 rounded-2xl border border-sky-500/30 bg-slate-900/80 p-5 sm:p-6"
            >
              <p className="text-xs font-mono font-bold uppercase tracking-wider text-sky-400 mb-2">
                {uiLabels.quickAnswerBadge}
              </p>
              <p className="text-slate-200 text-base leading-relaxed font-medium">
                {post.quickAnswer.trim()}
              </p>
            </aside>
          )}

          {headings.length >= 3 && (
            <nav
              aria-label={uiLabels.tocTitle}
              className="mb-10 rounded-2xl border border-slate-800 bg-slate-900/60 p-5"
            >
              <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider text-slate-400 mb-3">
                <ListOrdered className="w-4 h-4 text-sky-400 shrink-0" />
                <span>{uiLabels.tocTitle}</span>
              </div>
              <ol className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-sm">
                {headings.map((heading, idx) => (
                  <li key={heading.id} className="min-w-0">
                    <a
                      href={`#${heading.id}`}
                      className="text-slate-300 hover:text-sky-400 transition-colors inline-flex items-baseline gap-2"
                    >
                      <span className="text-xs font-mono text-sky-400 shrink-0">{idx + 1}.</span>
                      <span className="truncate">{heading.text}</span>
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
          )}

          <div className="prose prose-invert max-w-none">
            <BlogContentRenderer nodes={post.contentNodes} />
          </div>

          {visibleFaqs.length > 0 && (
            <section
              data-faq-section=""
              aria-label={uiLabels.faqTitle}
              className="mt-12 pt-8 border-t border-slate-800 space-y-4"
            >
              <div className="flex items-center gap-2">
                <HelpCircle className="w-5 h-5 text-sky-400 shrink-0" />
                <h2 className="text-2xl font-bold text-white">{uiLabels.faqTitle}</h2>
              </div>
              <div className="space-y-3">
                {visibleFaqs.map((item, idx) => (
                  <details
                    key={`faq-${idx}`}
                    className="rounded-2xl border border-slate-800 bg-slate-900/60 px-5 py-4"
                  >
                    <summary className="cursor-pointer font-semibold text-white text-base">
                      {item.question}
                    </summary>
                    <p className="mt-3 text-sm sm:text-base text-slate-300 leading-relaxed">
                      {item.answer}
                    </p>
                  </details>
                ))}
              </div>
            </section>
          )}

          <BlogConversionCta target={post.ctaTarget} language={lang} initialCopy={initialCtaCopy} />

          <nav
            aria-label={uiLabels.serviceHubTitle}
            className="my-8 rounded-2xl border border-slate-800 bg-slate-900/60 p-5"
          >
            <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider text-slate-400 mb-3">
              <Compass className="w-4 h-4 text-sky-400 shrink-0" />
              <span>{uiLabels.serviceHubTitle}</span>
            </div>
            <div className="flex flex-wrap gap-2.5">
              {serviceHubLinks.map((hub) => (
                <Link
                  key={hub.href}
                  href={localizeInternalHref(hub.href, lang)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-900 hover:bg-slate-800 px-4 py-2 text-xs sm:text-sm font-medium text-slate-200 hover:text-white transition-colors"
                >
                  <span>{hub.label}</span>
                </Link>
              ))}
            </div>
          </nav>

          <div className="my-10 text-center">
            <Link
              href={localizeInternalHref('/blog', lang)}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-slate-900 hover:bg-slate-800 border border-slate-700 text-sm font-bold text-white transition-colors"
            >
              <BackArrow className="w-4 h-4" />
              <span>{backToBlogText}</span>
            </Link>
          </div>

          {relatedPosts.length > 0 && (
            <aside aria-label={relatedTitle} className="mt-16 pt-12 border-t border-slate-800">
              <h2 className="text-2xl font-bold text-white mb-8">{relatedTitle}</h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {relatedPosts.map((related) => (
                  <BlogCard key={related.id} post={related} />
                ))}
              </div>
            </aside>
          )}
        </div>
      </article>
    </>
  );
}
