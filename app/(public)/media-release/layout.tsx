import React from 'react';
import type { Metadata } from 'next';

// Deliberately unlisted direct-link waiver page shared via QR/tablet/email for on-site
// shoots, models, and minors. Excluded from search engines, sitemap, llms.txt, and navigation.
export const metadata: Metadata = {
  title: 'Media Release & Waiver | SimDream',
  description: 'Voluntary media release and waiver form for SimDream Israel.',
  robots: { index: false, follow: false },
  alternates: { canonical: null },
};

export default function MediaReleaseLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
