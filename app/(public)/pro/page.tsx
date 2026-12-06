import React from 'react';
import type { Metadata } from 'next';
import { buildLocalizedPageMetadata } from '@/lib/seo/request-locale';
import { ProSessionsView } from '@/components/pro/ProSessionsView';

export async function generateMetadata(): Promise<Metadata> {
  return buildLocalizedPageMetadata('pro');
}

export default function ProPage() {
  return <ProSessionsView />;
}
