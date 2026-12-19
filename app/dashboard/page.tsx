import React from 'react';
import type { Metadata } from 'next';
import { DashboardView } from '@/components/dashboard/DashboardView';

export const metadata: Metadata = {
  title: 'Flight Deck | SimDream',
  robots: { index: false, follow: false },
  alternates: { canonical: null },
};

export default function DashboardPage() {
  return <DashboardView />;
}
