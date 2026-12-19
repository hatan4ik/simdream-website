import React from 'react';
import type { Metadata } from 'next';
import { buildLocalizedPageMetadata } from '@/lib/seo/request-locale';
import { AccessibilityView } from '@/components/legal/AccessibilityView';

export async function generateMetadata(): Promise<Metadata> {
  return buildLocalizedPageMetadata('accessibility');
}

export default function AccessibilityPage() {
  return <AccessibilityView />;
}
