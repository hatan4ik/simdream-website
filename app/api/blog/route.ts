import { NextResponse } from 'next/server';
import { toBlogIndexPost } from '@/lib/data/blog-categories';
import { listWixBlogPosts } from '@/lib/wix/blog';
import { DEFAULT_LANGUAGE, isSupportedLanguage } from '@/lib/i18n/language-preference';
import { throttleRequest } from '@/lib/security/throttle';

export async function GET(request: Request) {
  try {
    const throttled = await throttleRequest(request, 'blog-read-ip', {
      tooManyMessage: 'Too many blog requests. Please wait and try again.',
    });
    if (throttled) return throttled;

    const { searchParams } = new URL(request.url);
    // `language` first; `lang` stays as a legacy alias (Wix Multilingual strips `?lang=he` at the edge).
    const requestedLang = searchParams.get('language') ?? searchParams.get('lang');
    const lang = isSupportedLanguage(requestedLang) ? requestedLang : DEFAULT_LANGUAGE;

    const rawPosts = await listWixBlogPosts({ language: lang });
    // Never pin a degraded Hebrew fallback into shared CDN caches under a non-Hebrew language URL.
    const isDegradedLocaleFallback = lang !== 'he' && rawPosts.some((post) => post.language !== lang);
    const posts = rawPosts.map((post) => toBlogIndexPost(post, { includeSlug: true }));

    return NextResponse.json(
      { posts, language: lang, count: posts.length },
      {
        headers: {
          'Cache-Control': isDegradedLocaleFallback
            ? 'no-store'
            : 'public, s-maxage=3600, stale-while-revalidate=86400',
        },
      }
    );
  } catch (error) {
    console.error('Blog catalog fetch failed', error instanceof Error ? error.name : 'unknown');
    return NextResponse.json(
      { error: 'Blog articles are temporarily unavailable.', posts: [] },
      { status: 503, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
