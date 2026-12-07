import React from 'react';
import type { Metadata } from 'next';
import { buildLocalizedPageMetadata } from '@/lib/seo/request-locale';

export async function generateMetadata(): Promise<Metadata> {
  return buildLocalizedPageMetadata('workshops');
}

export default function WorkshopsLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}

