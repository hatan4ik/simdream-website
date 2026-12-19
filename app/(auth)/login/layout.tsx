import React from 'react';
import type { Metadata } from 'next';

// The login page had no metadata of its own and inherited the home page's title and description.
export const metadata: Metadata = {
  title: 'Pilot Login | SimDream Boeing 737 MAX Simulator',
  description: 'Sign in to your SimDream pilot account to view your flight bookings, receipts and logbook.',
  robots: { index: false, follow: true },
  alternates: { canonical: null },
};

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
