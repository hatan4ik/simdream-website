import React from 'react';
import {
  Camera,
  Cookie,
  Database,
  FileClock,
  FileText,
  Lock,
  ShieldCheck,
  Target,
  UserCheck,
  Users,
  type LucideIcon,
} from 'lucide-react';
import type { PrivacyPageCopy } from '@/lib/legal/page-copy';
import type { LegalLanguage, PrivacyBody } from '@/lib/legal/types';
import { LEGAL_DOCUMENT_VERSION } from '@/lib/legal/versions';
import { LegalDocumentHeader, LegalSectionCard, LegalToc } from '../shared/LegalPagePrimitives';

const PRIVACY_SECTION_ICONS: Record<string, LucideIcon> = {
  general: FileText,
  'information-and-consent': ShieldCheck,
  purposes: Target,
  'third-parties': Users,
  'your-rights': UserCheck,
  security: Lock,
  'checkout-data': Database,
  'photos-and-video': Camera,
  cookies: Cookie,
  version: FileClock,
};

export function PrivacyHeader({ copy }: { copy: PrivacyPageCopy }) {
  return (
    <LegalDocumentHeader
      badge={copy.badge}
      badgeVariant="emerald"
      title={copy.title}
      legalLine={copy.legalLine}
      address={copy.address}
      versionLabel={copy.versionLabel}
      version={LEGAL_DOCUMENT_VERSION}
    />
  );
}

interface PrivacySectionsProps {
  language: LegalLanguage;
  body: PrivacyBody;
  tocLabel: string;
}

/** Table of contents plus one card per privacy section, all in the visitor's language. */
export function PrivacySections({ language, body, tocLabel }: PrivacySectionsProps) {
  const toc = body.sections.map(({ id, number, title }) => ({ id, number, title }));
  return (
    <>
      <LegalToc label={tocLabel} items={toc} />
      <div className="space-y-6 text-sm text-slate-300 leading-relaxed">
        {body.sections.map((section) => (
          <LegalSectionCard
            key={section.id}
            id={section.id}
            number={section.number}
            title={section.title}
            intro={section.intro}
            clauses={section.clauses}
            icon={PRIVACY_SECTION_ICONS[section.id] ?? FileText}
            pageLanguage={language}
          />
        ))}
      </div>
    </>
  );
}
