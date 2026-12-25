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
import { buttonClassName } from '@/components/ui/Button';
import {
  BLOG_CTA_NAMESPACE_COPY_HE,
  buildServiceHubLinks,
  type BlogCtaNamespaceCopy,
} from './blog-cta-he';
import { BlogContentRenderer, extractBlogHeadings } from './BlogContentRenderer';
import { BlogConversionCta } from './BlogConversionCta';
import { BlogCard } from './BlogCard';
import { BlogPostLanguageSync } from './BlogPostLanguageSync';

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
  const resolvedNamespaceCopy = initialCtaCopy ?? BLOG_CTA_NAMESPACE_COPY_HE;
  const uiLabels = resolvedNamespaceCopy.article;
  const headings = extractBlogHeadings(post.contentNodes);
  const serviceHubLinks = buildServiceHubLinks(post.category, uiLabels.serviceHubLabels);
  const visibleFaqs = post.faq?.filter((item) => item.question.trim() && item.answer.trim()) ?? [];

  const shortSlug = post.shortSlug || resolveShortSlug(post.translationId || post.slug);
  const siblingPaths: Record<string, string> = {};
  for (const l of BLOG_SEO_LANGS) {
    siblingPaths[l] = blogPostPath(shortSlug, l);
  }

  const readTimeSuffix = uiLabels.readTimeLabel;
  const backToBlogText = uiLabels.backToBlogLabel;
  const relatedTitle = uiLabels.relatedPostsTitle;
  const BackArrow = isRTL ? ArrowRight : ArrowLeft;
  const authorName =
    lang === 'he' ? author.nameHe : lang === 'ru' && author.nameRu ? author.nameRu : author.nameEn;
  const authorRole =
    lang === 'he' ? author.roleHe : lang === 'ru' && author.roleRu ? author.roleRu : author.roleEn;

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
            aria-label={uiLabels.breadcrumbNavLabel}
            className="flex items-center gap-2 text-xs text-slate-400 mb-8"
          >
            <Link href={localizeInternalHref('/', lang)} className="hover:text-white transition-colors">
              {breadcrumbLabels.home}
            </Link>
            <span aria-hidden="true">/</span>
            <Link href={localizeInternalHref('/blog', lang)} className="hover:text-white transition-colors">
              {breadcrumbLabels.blog}
            </Link>
            <span aria-hidden="true">/</span>
            <span aria-current="page" className="text-slate-300 font-medium truncate max-w-[200px] sm:max-w-none">
              {categoryLabel || categoryMeta.labelEn}
            </span>
          </nav>

          <header className="mb-10 space-y-5">
            <div className="flex flex-wrap items-center gap-3">
              <span
                className={`px-3 py-1 rounded-full text-xs font-mono font-bold border ${categoryMeta.badgeColor}`}
              >
                {categoryLabel || categoryMeta.labelEn}
              </span>
              <span className="flex items-center gap-1.5 text-xs text-slate-400">
                <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {post.readingTimeMinutes} {readTimeSuffix}
                </span>
              </span>
              <span aria-hidden="true" className="text-slate-600">•</span>
              <span className="flex items-center gap-1.5 text-xs text-slate-400">
                <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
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
                <UserCheck className="w-5 h-5" aria-hidden="true" />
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
              <p className="text-xs font-mono font-bold uppercase tracking-wider rtl:tracking-normal text-sky-400 mb-2">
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
              <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider rtl:tracking-normal text-slate-400 mb-3">
                <ListOrdered className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
                <span>{uiLabels.tocTitle}</span>
              </div>
              <ol className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1 text-sm">
                {headings.map((heading, idx) => (
                  <li key={heading.id} className="min-w-0">
                    <a
                      href={`#${heading.id}`}
                      className="flex min-h-11 items-center gap-2 rounded-md text-slate-300 hover:text-sky-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 transition-colors"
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
                <HelpCircle className="w-5 h-5 text-sky-400 shrink-0" aria-hidden="true" />
                <h2 className="text-2xl font-bold text-white">{uiLabels.faqTitle}</h2>
              </div>
              <div className="space-y-3">
                {visibleFaqs.map((item, idx) => (
                  <details
                    key={`faq-${idx}`}
                    className="rounded-2xl border border-slate-800 bg-slate-900/60 px-5 py-2"
                  >
                    <summary className="cursor-pointer min-h-11 py-2.5 leading-snug rounded-md font-semibold text-white text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400">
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
            <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider rtl:tracking-normal text-slate-400 mb-3">
              <Compass className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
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
              data-ui-control="button"
              data-button-variant="secondary"
              className={buttonClassName('secondary', 'md')}
            >
              <BackArrow className="w-4 h-4" aria-hidden="true" />
              <span>{backToBlogText}</span>
            </Link>
          </div>

          {relatedPosts.length > 0 && (
            <aside aria-label={relatedTitle} className="mt-16 pt-12 border-t border-slate-800">
              <h2 className="text-2xl font-bold text-white mb-8">{relatedTitle}</h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {relatedPosts.map((related) => (
                  <BlogCard key={related.id} post={related} cardCopy={resolvedNamespaceCopy.card} />
                ))}
              </div>
            </aside>
          )}
        </div>
      </article>
    </>
  );
}
