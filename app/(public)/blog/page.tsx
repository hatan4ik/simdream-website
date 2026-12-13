import React from 'react';
import type { Metadata } from 'next';
import { toBlogIndexPost } from '@/lib/data/blog-categories';
import { listWixBlogPosts } from '@/lib/wix/blog';
import { buildLocalizedPageMetadata, resolveRequestLanguage } from '@/lib/seo/request-locale';
import { BlogIndexView } from '@/components/blog/BlogIndexView';

export async function generateMetadata(): Promise<Metadata> {
  return buildLocalizedPageMetadata('blog');
}

export default async function BlogPage() {
  const initialLanguage = await resolveRequestLanguage();
  const posts = (await listWixBlogPosts({ language: initialLanguage })).map((post) =>
    toBlogIndexPost(post)
  );

  return (
    <div className="min-h-dvh bg-slate-950 pt-10 pb-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <BlogIndexView initialPosts={posts} initialLanguage={initialLanguage} />
      </div>
    </div>
  );
}

