import React from 'react';
import type { Metadata } from 'next';
import { toBlogIndexPost } from '@/lib/data/blog-categories';
import { getServerNamespaceCopy } from '@/lib/i18n/server-namespace';
import { listWixBlogPosts } from '@/lib/wix/blog';
import { buildLocalizedPageMetadata, resolveRequestLanguage } from '@/lib/seo/request-locale';
import { BlogIndexView } from '@/components/blog/BlogIndexView';

export async function generateMetadata(): Promise<Metadata> {
  return buildLocalizedPageMetadata('blog');
}

export default async function BlogPage() {
  const initialLanguage = await resolveRequestLanguage();
  const [rawPosts, initialBlogCopy] = await Promise.all([
    listWixBlogPosts({ language: initialLanguage }),
    getServerNamespaceCopy('blog-cta', initialLanguage),
  ]);
  const posts = rawPosts.map((post) => toBlogIndexPost(post));

  return (
    <div className="min-h-dvh bg-slate-950 pt-10 pb-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <BlogIndexView
          initialPosts={posts}
          initialLanguage={initialLanguage}
          initialBlogCopy={initialBlogCopy}
        />
      </div>
    </div>
  );
}

