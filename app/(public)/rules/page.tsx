import React from 'react';
import type { Metadata } from 'next';
import { buildLocalizedPageMetadata } from '@/lib/seo/request-locale';
import { RulesContentView } from '@/components/legal/RulesContentView';
import { RulesBodyHebrew } from '@/components/legal/rules/RulesBodyHebrew';

export async function generateMetadata(): Promise<Metadata> {
  return buildLocalizedPageMetadata('rules');
}

export default function RulesPage() {
  return <RulesContentView hebrewBody={<RulesBodyHebrew />} />;
}

