import React from 'react';
import Link from 'next/link';
import { Clock, Calendar, ArrowLeft, ArrowRight } from 'lucide-react';
import {
  BLOG_CATEGORIES,
  getBlogCategoryLabel,
  type BlogIndexPost,
} from '@/lib/data/blog-categories';

interface BlogCardProps {
  post: BlogIndexPost;
  featured?: boolean;
  /** Reference `<BlogCardIconSprite />` symbols instead of inlining 3 Lucide SVGs per card. */
  useIconSprite?: boolean;
}

/** Shared SVG symbol sprite rendered once above a grid of `<BlogCard useIconSprite />` items. */
export function BlogCardIconSprite() {
  return (
    <svg aria-hidden="true" className="hidden" width="0" height="0">
      <symbol id="sd-bc-clock" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="10" />
        <path d="M12 6v6l4 2" />
      </symbol>
      <symbol id="sd-bc-cal" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M8 2v4" />
        <path d="M16 2v4" />
        <rect width="18" height="18" x="3" y="4" rx="2" />
        <path d="M3 10h18" />
      </symbol>
      <symbol id="sd-bc-ar" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M5 12h14" />
        <path d="m12 5 7 7-7 7" />
      </symbol>
      <symbol id="sd-bc-al" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="m12 19-7-7 7-7" />
        <path d="M19 12H5" />
      </symbol>
    </svg>
  );
}

const READ_TIME_LABELS: Record<string, string> = {
  he: 'דק׳ קריאה',
  en: 'min read',
  ru: 'мин чтения',
  fr: 'min de lecture',
  es: 'min de lectura',
  ar: 'دقائق قراءة',
  de: 'Min. Lesezeit',
};

const READ_MORE_LABELS: Record<string, { short: string; full: string }> = {
  he: { short: 'קראו עוד', full: 'לקריאת המאמר המלא' },
  en: { short: 'Read more', full: 'Read full article' },
  ru: { short: 'Подробнее', full: 'Читать статью полностью' },
  fr: { short: 'En savoir plus', full: "Lire l'article complet" },
  es: { short: 'Leer más', full: 'Leer artículo completo' },
  ar: { short: 'اقرأ المزيد', full: 'قراءة المقال بالكامل' },
  de: { short: 'Mehr lesen', full: 'Vollständigen Artikel lesen' },
};

const LOCALE_BY_LANG: Record<string, string> = {
  he: 'he-IL',
  en: 'en-US',
  ru: 'ru-RU',
  fr: 'fr-FR',
  es: 'es-ES',
  ar: 'ar-u-nu-latn',
  de: 'de-DE',
};

const blogDateFormatters = new Map<string, Intl.DateTimeFormat>();

function formatBlogDate(datePublished: string, lang: string): string {
  const locale = LOCALE_BY_LANG[lang] || 'he-IL';
  let formatter = blogDateFormatters.get(locale);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    });
    blogDateFormatters.set(locale, formatter);
  }
  return formatter.format(new Date(datePublished));
}

export function BlogCard({ post, featured = false, useIconSprite = false }: BlogCardProps) {
  const lang = post.language || 'he';
  const isRTL = lang === 'he' || lang === 'ar';
  const categoryMeta =
    BLOG_CATEGORIES.find((c) => c.id === post.category) ?? BLOG_CATEGORIES[0]!;
  const categoryLabel = getBlogCategoryLabel(post.category, lang);

  const formattedDate = formatBlogDate(post.datePublished, lang);

  const postUrl = post.canonicalPath || `/post/${encodeURIComponent(post.shortSlug || post.slug || post.id)}`;
  const readTimeLabel = READ_TIME_LABELS[lang] || READ_TIME_LABELS.he!;
  const readMore = READ_MORE_LABELS[lang] || READ_MORE_LABELS.he!;

  const ArrowIcon = isRTL ? ArrowLeft : ArrowRight;
  const arrowSpriteHref = isRTL ? '#sd-bc-al' : '#sd-bc-ar';
  const hoverTranslate = isRTL ? 'group-hover:-translate-x-1' : 'group-hover:translate-x-1';

  if (featured) {
    return (
      <article
        dir={isRTL ? 'rtl' : 'ltr'}
        className="group relative rounded-3xl bg-slate-900/80 border border-slate-800 hover:border-sky-500/50 overflow-hidden shadow-xl grid grid-cols-1 lg:grid-cols-12 sd-panel-lift"
      >
        <div className="relative aspect-[16/9] lg:aspect-auto lg:col-span-7 overflow-hidden min-h-[260px]">
          <img
            src={post.coverImage}
            alt={post.title}
            loading="eager"
            fetchPriority="high"
            decoding="async"
            className="sd-bc-img"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-transparent lg:hidden" />
        </div>

        <div className="p-6 sm:p-8 lg:p-10 lg:col-span-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3 mb-4">
              <span
                className={`px-3 py-1 rounded-full text-xs font-mono font-semibold uppercase tracking-wide border ${categoryMeta.badgeColor}`}
              >
                {categoryLabel}
              </span>
              <span className="flex items-center gap-1.5 text-xs text-slate-400">
                {useIconSprite ? (
                  <svg aria-hidden="true" className="w-3.5 h-3.5"><use href="#sd-bc-clock" /></svg>
                ) : (
                  <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>
                  {post.readingTimeMinutes} {readTimeLabel}
                </span>
              </span>
            </div>

            <h2 className="text-2xl sm:text-3xl font-bold text-white group-hover:text-sky-400 transition-colors leading-tight mb-3">
              <Link href={postUrl} className="focus:outline-none focus:underline">
                {post.title}
              </Link>
            </h2>

            <p className="text-slate-300 text-sm sm:text-base line-clamp-3 leading-relaxed mb-6">
              {post.excerpt}
            </p>
          </div>

          <div className="flex items-center justify-between pt-4 border-t border-slate-800/80">
            <span className="flex items-center gap-1.5 text-xs text-slate-400">
              {useIconSprite ? (
                <svg aria-hidden="true" className="w-3.5 h-3.5"><use href="#sd-bc-cal" /></svg>
              ) : (
                <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <time dateTime={post.datePublished}>{formattedDate}</time>
            </span>
            <Link
              href={postUrl}
              className="inline-flex items-center gap-1 text-sm font-bold text-sky-400 group-hover:text-sky-300 transition-colors"
            >
              <span>{readMore.short}</span>
              {useIconSprite ? (
                <svg aria-hidden="true" className={`w-4 h-4 transition-transform ${hoverTranslate}`}><use href={arrowSpriteHref} /></svg>
              ) : (
                <ArrowIcon className={`w-4 h-4 transition-transform ${hoverTranslate}`} aria-hidden="true" />
              )}
            </Link>
          </div>
        </div>
      </article>
    );
  }

  return (
    <article dir={isRTL ? 'rtl' : 'ltr'} className="group sd-bc sd-card-lift">
      <div className="sd-bc-m">
        <img src={post.coverImage} alt={post.title} loading="lazy" decoding="async" className="sd-bc-img" />
        <div className="sd-bc-tag-wrap">
          <span className={`sd-bc-tag ${categoryMeta.badgeColor}`}>{categoryLabel}</span>
        </div>
      </div>

      <div className="sd-bc-b">
        <div>
          <div className="sd-bc-meta">
            <span className="sd-bc-mi">
              {useIconSprite ? (
                <svg aria-hidden="true" className="w-3 h-3"><use href="#sd-bc-clock" /></svg>
              ) : (
                <Clock className="w-3 h-3" aria-hidden="true" />
              )}
              <span>{post.readingTimeMinutes} {readTimeLabel}</span>
            </span>
            <span>•</span>
            <span className="sd-bc-mi">
              {useIconSprite ? (
                <svg aria-hidden="true" className="w-3 h-3"><use href="#sd-bc-cal" /></svg>
              ) : (
                <Calendar className="w-3 h-3" aria-hidden="true" />
              )}
              <time dateTime={post.datePublished}>{formattedDate}</time>
            </span>
          </div>

          <h3 className="sd-bc-t">
            <Link href={postUrl}>{post.title}</Link>
          </h3>

          <p className="sd-bc-x">{post.excerpt}</p>
        </div>

        <div className="sd-bc-f">
          <Link href={postUrl} className="sd-bc-cta">
            <span>{readMore.full}</span>
            {useIconSprite ? (
              <svg aria-hidden="true" className="w-3.5 h-3.5 sd-bc-arr"><use href={arrowSpriteHref} /></svg>
            ) : (
              <ArrowIcon className="w-3.5 h-3.5 sd-bc-arr" aria-hidden="true" />
            )}
          </Link>
        </div>
      </div>
    </article>
  );
}
