import React from 'react';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Sign In | SimDream',
  robots: { index: false, follow: false },
  alternates: { canonical: null },
};

export default function WixMemberCallbackLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
