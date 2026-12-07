import React from 'react';
import type { Metadata } from 'next';
import { buildLocalizedPageMetadata } from '@/lib/seo/request-locale';

export async function generateMetadata(): Promise<Metadata> {
  return buildLocalizedPageMetadata('contact');
}

export default function ContactLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}

