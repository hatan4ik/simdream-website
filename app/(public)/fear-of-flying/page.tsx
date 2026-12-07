import React from 'react';
import type { Metadata } from 'next';
import { buildLocalizedPageMetadata } from '@/lib/seo/request-locale';
import { FearOfFlyingView } from '@/components/fear-of-flying/FearOfFlyingView';

export async function generateMetadata(): Promise<Metadata> {
  return buildLocalizedPageMetadata('fearOfFlying');
}

export default function FearOfFlyingPage() {
  return <FearOfFlyingView />;
}
