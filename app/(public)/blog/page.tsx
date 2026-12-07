import React from 'react';
import type { Metadata } from 'next';
import { loadBlogPosts } from '@/lib/data/blog-posts';
import blogSlugMapJson from '@/lib/data/blog-slug-map.json';
import { resolveShortSlug } from '@/lib/data/blog-short-slugs';
import { blogPostPath } from '@/lib/seo/site-routes';
import { buildLocalizedPageMetadata } from '@/lib/seo/request-locale';
import { BlogIndexView } from '@/components/blog/BlogIndexView';

const slugBySlug = (blogSlugMapJson as { bySlug: Record<string, { translationId: string }> }).bySlug;

export async function generateMetadata(): Promise<Metadata> {
  return buildLocalizedPageMetadata('blog');
}

export default async function BlogPage() {
  const posts = (await loadBlogPosts())
    .toSorted((a, b) => b.datePublished.localeCompare(a.datePublished))
    .map((p) => {
      const entry = slugBySlug[p.slug];
      const shortSlug = resolveShortSlug(entry?.translationId || p.slug);
      return {
        ...p,
        contentNodes: [],
        shortSlug,
        canonicalPath: blogPostPath(shortSlug, 'he'),
        language: 'he',
      };
    });

  return (
    <div className="min-h-dvh bg-slate-950 pt-10 pb-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <BlogIndexView initialPosts={posts} />
      </div>
    </div>
  );
}

