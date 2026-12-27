'use client';

import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Search, Compass, BookOpen, Loader2 } from 'lucide-react';
import {
  BLOG_CATEGORIES,
  getBlogCategoryLabel,
  type BlogIndexPost,
  type BlogCategory,
} from '@/lib/data/blog-categories';
import { useLanguage, type Language } from '@/lib/i18n/language-context';
import { useNamespaceCopyForLanguage } from '@/lib/i18n/use-namespace-copy';
import type { BlogCtaNamespaceCopy } from './blog-cta-he';
import { BlogCard, BlogCardIconSprite } from './BlogCard';

interface BlogIndexViewProps {
  initialPosts: readonly BlogIndexPost[];
  initialLanguage?: Language;
  initialBlogCopy?: BlogCtaNamespaceCopy;
}

const BLOG_LOAD_ERROR_COPY: Record<Language, { message: string; retry: string }> = {
  he: { message: 'לא הצלחנו לטעון את המאמרים בשפה שנבחרה. מוצגת הרשימה הקודמת.', retry: 'נסו שוב' },
  en: { message: 'Could not load articles in the selected language. Showing the previous list.', retry: 'Try again' },
  ru: { message: 'Не удалось загрузить статьи на выбранном языке. Показан предыдущий список.', retry: 'Повторить' },
  fr: { message: 'Impossible de charger les articles dans la langue choisie. Liste précédente affichée.', retry: 'Réessayer' },
  ar: { message: 'تعذر تحميل المقالات باللغة المختارة. يتم عرض القائمة السابقة.', retry: 'إعادة المحاولة' },
  es: { message: 'No se pudieron cargar los artículos en el idioma elegido. Se muestra la lista anterior.', retry: 'Reintentar' },
  de: { message: 'Artikel konnten in der gewählten Sprache nicht geladen werden. Vorherige Liste wird angezeigt.', retry: 'Erneut versuchen' },
};

export function BlogIndexView({ initialPosts, initialLanguage, initialBlogCopy }: BlogIndexViewProps) {
  const { language, languageResolved } = useLanguage();
  const [posts, setPosts] = useState<readonly BlogIndexPost[]>(initialPosts);
  const [selectedCategory, setSelectedCategory] = useState<BlogCategory | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoadingLanguage, setIsLoadingLanguage] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [retryNonce, setRetryNonce] = useState(0);
  const urlHydratedRef = useRef(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const cat = params.get('category');
    if (cat && BLOG_CATEGORIES.some((entry) => entry.id === cat)) {
      setSelectedCategory(cat as BlogCategory);
    }
    const q = params.get('q');
    if (q) setSearchQuery(q);
    urlHydratedRef.current = true;
  }, []);

  useEffect(() => {
    if (!urlHydratedRef.current || typeof window === 'undefined') return;
    const syncUrl = () => {
      const url = new URL(window.location.href);
      if (selectedCategory === 'all') url.searchParams.delete('category');
      else url.searchParams.set('category', selectedCategory);
      const q = searchQuery.trim();
      if (!q) url.searchParams.delete('q');
      else url.searchParams.set('q', q);
      const next = `${url.pathname}${url.search}${url.hash}`;
      const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
      if (next !== current) window.history.replaceState(window.history.state, '', next);
    };
    const timer = window.setTimeout(syncUrl, searchQuery ? 250 : 0);
    return () => window.clearTimeout(timer);
  }, [selectedCategory, searchQuery]);

  const lang = language || initialLanguage || 'he';
  const isRTL = lang === 'he' || lang === 'ar';
  const blogNamespaceCopy = useNamespaceCopyForLanguage('blog-cta', lang, initialLanguage, initialBlogCopy);
  const copy = blogNamespaceCopy.index;
  const hasInitialPostsInLanguage =
    Boolean(initialLanguage) &&
    initialPosts.length > 0 &&
    initialPosts.every((post) => (post.language || 'he') === initialLanguage);
  const loadedLanguageRef = useRef<Language | null>(hasInitialPostsInLanguage ? initialLanguage! : null);

  // When language preference is resolved or toggled, fetch the localized article catalog
  // unless SSR already provided posts in the active language.
  useEffect(() => {
    if (!languageResolved) return;
    if (loadedLanguageRef.current === lang) {
      setLoadError(false);
      return;
    }

    const controller = new AbortController();
    let cancelled = false;
    setIsLoadingLanguage(true);
    setLoadError(false);

    fetch(`/api/blog?language=${encodeURIComponent(lang)}`, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => {
        if (!cancelled && Array.isArray(data.posts) && data.posts.length > 0) {
          setPosts(data.posts);
          const matchesLang = data.posts.every((post: BlogIndexPost) => (post.language || 'he') === lang);
          loadedLanguageRef.current = matchesLang ? lang : null;
        }
      })
      .catch((err: unknown) => {
        if (err instanceof Error && err.name === 'AbortError') return;
        if (!cancelled) setLoadError(true);
      })
      .finally(() => {
        if (!cancelled) setIsLoadingLanguage(false);
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [lang, languageResolved, retryNonce]);

  const errorCopy = BLOG_LOAD_ERROR_COPY[lang] ?? BLOG_LOAD_ERROR_COPY.en;

  const trimmedSearch = searchQuery.trim();
  const featuredPost = posts[0];
  const showFeatured = selectedCategory === 'all' && !trimmedSearch && Boolean(featuredPost);

  const filteredPosts = useMemo(() => {
    const q = trimmedSearch.toLowerCase();
    return posts.filter((post) => {
      const matchesCategory =
        selectedCategory === 'all' || post.category === selectedCategory;
      const matchesSearch =
        !q ||
        post.title.toLowerCase().includes(q) ||
        post.excerpt.toLowerCase().includes(q);

      return matchesCategory && matchesSearch;
    });
  }, [posts, selectedCategory, trimmedSearch]);

  const gridPosts = showFeatured ? filteredPosts.slice(1) : filteredPosts;

  return (
    <div dir={isRTL ? 'rtl' : 'ltr'}>
      <BlogCardIconSprite />
      {/* Header Hero */}
      <header className="text-center max-w-3xl mx-auto mb-12">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-sky-500/10 border border-sky-500/30 text-sky-400 text-xs font-mono mb-4">
          <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{copy.heroBadge}</span>
        </div>
        <h1 className="text-3xl sm:text-5xl font-bold text-white tracking-tight mb-4">
          {copy.heroTitle}
        </h1>
        <p className="text-slate-400 text-base sm:text-lg leading-relaxed">
          {copy.heroSubtitle}
        </p>
      </header>

      {/* Interactive Blog Catalog */}
      <div className="space-y-12">
        {loadError && loadedLanguageRef.current !== lang ? (
          <div
            role="alert"
            className="flex flex-col sm:flex-row items-center justify-between gap-3 rounded-2xl border border-amber-500/40 bg-slate-900/60 px-5 py-3.5 text-sm text-slate-200"
          >
            <span>{errorCopy.message}</span>
            <button
              type="button"
              onClick={() => setRetryNonce((n) => n + 1)}
              className="shrink-0 rounded-xl bg-slate-800 hover:bg-slate-700 px-3.5 py-2 text-xs font-bold text-white transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
            >
              {errorCopy.retry}
            </button>
          </div>
        ) : null}
        {/* Featured Spotlight Article */}
      {showFeatured && featuredPost && (
        <section aria-label={copy.featuredBadge}>
          <div className="flex items-center gap-2 mb-4 text-xs font-mono font-semibold text-sky-400">
            <Compass className="w-4 h-4" aria-hidden="true" />
            <span>{copy.featuredBadge}</span>
            {isLoadingLanguage && <Loader2 className="w-3.5 h-3.5 animate-spin ms-2 text-slate-500" aria-hidden="true" />}
          </div>
          <BlogCard post={featuredPost} featured useIconSprite cardCopy={blogNamespaceCopy.card} />
        </section>
      )}

      {/* Interactive Category & Search Controls */}
      <section
        aria-label={copy.filterControlsLabel}
        className="p-5 sm:p-6 rounded-2xl bg-slate-900/60 border border-slate-800 space-y-4 shadow-md"
      >
        <div className="flex flex-col sm:flex-row gap-4 justify-between items-center">
          {/* Category Chips */}
          <div
            tabIndex={0}
            role="region"
            aria-label={copy.allArticles}
            className="flex items-center gap-2 overflow-x-auto snap-x snap-mandatory w-full sm:w-auto pb-2 sm:pb-0 scrollbar-none rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          >
            <button
              type="button"
              aria-pressed={selectedCategory === 'all'}
              onClick={() => setSelectedCategory('all')}
              className={`snap-start max-sm:min-h-11 px-4 py-2 rounded-xl text-xs font-bold transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                selectedCategory === 'all'
                  ? 'bg-sky-500 text-slate-950'
                  : 'bg-slate-950/60 border border-slate-800 text-slate-300 hover:border-slate-700'
              }`}
            >
              {copy.allArticles} ({posts.length})
            </button>
            {BLOG_CATEGORIES.map((cat) => {
              const count = posts.filter((p) => p.category === cat.id).length;
              const active = selectedCategory === cat.id;
              const label = getBlogCategoryLabel(cat.id, lang);
              return (
                <button
                  key={cat.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`snap-start max-sm:min-h-11 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                    active
                      ? 'bg-sky-500 text-slate-950'
                      : 'bg-slate-950/60 border border-slate-800 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  {label} ({count})
                </button>
              );
            })}
          </div>

          {/* Search Input */}
          <search className="relative w-full sm:w-72 shrink-0">
            <Search className="w-4 h-4 text-slate-400 absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
            <input
              type="search"
              name="q"
              aria-label={copy.searchPlaceholder}
              enterKeyHint="search"
              autoComplete="off"
              placeholder={copy.searchPlaceholder}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full ps-10 pe-4 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-base sm:text-sm placeholder:text-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
            />
          </search>
        </div>
      </section>

      {/* Articles Grid */}
      <section aria-label={copy.articlesGridLabel}>
        {filteredPosts.length === 0 ? (
          <div className="text-center py-16 px-4 rounded-3xl bg-slate-900/40 border border-slate-800">
            <BookOpen className="w-10 h-10 text-slate-500 mx-auto mb-3" aria-hidden="true" />
            <h3 className="text-lg font-bold text-white mb-1">{copy.noResultsTitle}</h3>
            <p className="text-sm text-slate-400 mb-4">{copy.noResultsText}</p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('all');
                setSearchQuery('');
              }}
              className="max-sm:min-h-11 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
            >
              {copy.resetSearch}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
            {gridPosts.map((post) => (
              <BlogCard key={post.id} post={post} useIconSprite cardCopy={blogNamespaceCopy.card} />
            ))}
          </div>
        )}
      </section>
      </div>
    </div>
  );
}
