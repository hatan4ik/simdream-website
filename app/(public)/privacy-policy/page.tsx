import React from 'react';
import type { Metadata } from 'next';
import { buildLocalizedPageMetadata } from '@/lib/seo/request-locale';
import { PrivacyPolicyContentView } from '@/components/legal/PrivacyPolicyContentView';
import { PrivacyBodyHebrew } from '@/components/legal/privacy/PrivacyBodyHebrew';

export async function generateMetadata(): Promise<Metadata> {
  return buildLocalizedPageMetadata('privacy');
}

export default function PrivacyPolicyPage() {
  return <PrivacyPolicyContentView hebrewBody={<PrivacyBodyHebrew />} />;
}

