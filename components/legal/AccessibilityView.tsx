'use client';

import React from 'react';
import { Accessibility, Building2, CheckCircle2, PhoneCall, ShieldAlert } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { BidiText } from '@/components/ui/BidiText';
import { useLocalizedInternalHref } from '@/components/layout/navbar/use-localized-internal-href';
import { LegalContactBox, LegalDocumentHeader } from '@/components/legal/shared/LegalPagePrimitives';
import type { Language } from '@/lib/i18n/languages';
import { useNamespaceCopy } from '@/lib/i18n/use-namespace-copy';
import {
  ACCESSIBILITY_COPY_HE,
  ACCESSIBILITY_STATEMENT_VERSION,
  type AccessibilityCopy,
} from '@/lib/legal/accessibility-copy-he';

const SECTION_ICONS = [Accessibility, Building2, ShieldAlert, PhoneCall] as const;

export function AccessibilityView({
  initialLanguage,
  initialCopy,
}: {
  initialLanguage?: Language;
  initialCopy?: AccessibilityCopy;
} = {}) {
  const localHref = useLocalizedInternalHref();
  const copy = useNamespaceCopy(
    'accessibility',
    initialCopy ? (initialLanguage ?? 'he') : 'he',
    initialCopy ?? ACCESSIBILITY_COPY_HE
  );

  return (
    <div className="flex-1 w-full min-w-0 py-14 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto space-y-10">
      <LegalDocumentHeader
        badge={copy.badge}
        badgeVariant="emerald"
        title={copy.title}
        legalLine={copy.legalLine}
        address={copy.address}
        versionLabel={copy.versionLabel}
        version={ACCESSIBILITY_STATEMENT_VERSION}
      />

      <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-3xl">
        <BidiText text={copy.intro} />
      </p>

      <div className="space-y-6">
        {copy.sections.map((section, index) => {
          const Icon = SECTION_ICONS[index] ?? Accessibility;
          return (
            <Card key={section.id} id={section.id} className="p-6 space-y-4 scroll-mt-24">
              <h2 className="text-xl font-bold text-white flex items-center gap-2.5">
                <Icon className="w-5 h-5 shrink-0 text-sky-400" aria-hidden="true" />
                <span dir="ltr" className="shrink-0 font-mono text-sky-400">
                  {section.number}.
                </span>
                <span>{section.title}</span>
              </h2>
              <ul className="space-y-3 text-sm text-slate-300 leading-relaxed">
                {section.items.map((item, itemIdx) => (
                  <li key={itemIdx} className="flex items-start gap-2.5">
                    <CheckCircle2
                      className="w-4 h-4 shrink-0 text-emerald-400 mt-1"
                      aria-hidden="true"
                    />
                    <span>
                      <BidiText text={item} />
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          );
        })}
      </div>

      <LegalContactBox
        question={copy.contactQuestion}
        crossLinkHref={localHref('/rules#accessibility')}
        crossLinkLabel={copy.rulesLinkLabel}
      />
    </div>
  );
}
