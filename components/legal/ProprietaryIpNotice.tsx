'use client';

import React from 'react';
import Link from 'next/link';
import { Copyright } from 'lucide-react';
import { useLanguage } from '@/lib/i18n/language-context';
import { localizeInternalHref } from '@/lib/i18n/locale-routing';
import { LEGAL_PATHS } from '@/lib/legal/anchors';

interface ProprietaryIpNoticeProps {
  className?: string;
}

/**
 * Tier 2 understated proprietary IP footnote for high-value catalog pages
 * (`/experiences`, `/subscriptions`, `/ground-school`, `/workshops`, `/gifts`).
 * Pulls localized text from the already-loaded `t.footer` dictionary (zero extra bundle cost)
 * and links directly to `/rules#intellectual-property`.
 */
export function ProprietaryIpNotice({ className = '' }: ProprietaryIpNoticeProps) {
  const { t, language } = useLanguage();

  return (
    <aside
      aria-label={t.footer.ipNoticeLink}
      data-proprietary-ip-notice="true"
      className={`border-t border-slate-800/60 pt-5 text-xs leading-relaxed text-slate-400 ${className}`.trim()}
    >
      <p className="flex items-start gap-2 max-w-4xl mx-auto">
        <Copyright className="w-3.5 h-3.5 mt-0.5 shrink-0 text-slate-500" aria-hidden="true" />
        <span>
          {t.footer.catalogIpFootnote}{' '}
          <Link
            href={localizeInternalHref(LEGAL_PATHS.intellectualProperty, language)}
            className="text-sky-400 underline underline-offset-2 hover:text-sky-300 transition-colors whitespace-nowrap"
          >
            {t.footer.ipNoticeLink}
          </Link>
        </span>
      </p>
    </aside>
  );
}
