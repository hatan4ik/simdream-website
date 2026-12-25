import React from 'react';
import Link from 'next/link';
import { Mail, MapPin, Phone, type LucideIcon } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { buttonClassName } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { FACILITY_INFO } from '@/lib/config/facility-info';
import { languageDirection } from '@/lib/i18n/language-preference';
import type { LegalClause, LegalLanguage } from '@/lib/legal/types';
import { LegalClauseList } from './LegalClauseList';

interface LegalDocumentHeaderProps {
  badge: string;
  badgeVariant: 'sky' | 'emerald';
  title: string;
  /** Legal entity line (name and registration number), already in the script of the page language. */
  legalLine: string;
  address: string;
  versionLabel: string;
  version: string;
}

/** Title block shared by the rules and the privacy policy, with the document version stamp. */
export function LegalDocumentHeader({
  badge,
  badgeVariant,
  title,
  legalLine,
  address,
  versionLabel,
  version,
}: LegalDocumentHeaderProps) {
  return (
    <header className="space-y-4 border-b border-slate-800 pb-8">
      <Badge variant={badgeVariant}>{badge}</Badge>
      <h1 className="text-3xl sm:text-5xl font-bold text-white tracking-tight">{title}</h1>
      <p className="text-sm text-slate-300 font-mono">{legalLine}</p>
      <p className="text-xs text-slate-400">{address}</p>
      <p className="text-xs text-slate-400">
        {versionLabel}:{' '}
        <span dir="ltr" data-legal-version={version} className="font-mono text-slate-300">
          {version}
        </span>
      </p>
    </header>
  );
}

interface LegalTocItem {
  /** Anchor id of the section the entry jumps to. */
  id: string;
  /** Section number, or empty for unnumbered sections. */
  number: string;
  title: string;
}

interface LegalTocProps {
  label: string;
  items: readonly LegalTocItem[];
}

/** Table of contents: anchor links to every section, two columns from the `sm` breakpoint. */
export function LegalToc({ label, items }: LegalTocProps) {
  return (
    <nav aria-label={label} className="rounded-xl border border-slate-800 bg-slate-900/60 p-5">
      <p className="mb-3 font-mono text-xs font-bold text-slate-300">{label}</p>
      <ol className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-0.5 text-sm">
        {items.map((item) => (
          <li key={item.id}>
            <a
              href={`#${item.id}`}
              className="flex min-h-11 items-center gap-2 text-slate-300 hover:text-sky-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 rounded-md"
            >
              {item.number ? (
                <span dir="ltr" className="w-6 shrink-0 font-mono text-sky-400">
                  {item.number}
                </span>
              ) : null}
              <span>{item.title}</span>
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

interface LegalSectionCardProps {
  /** DOM id and anchor of the section. */
  id: string;
  /** Section number as in the original document, or empty for the appendix. */
  number: string;
  title: string;
  /** Optional lead paragraph (the recital of the media release, for example). */
  intro?: string;
  clauses: readonly LegalClause[];
  icon: LucideIcon;
  /** Language of the clause text when it differs from the page language (English body on a Russian page). */
  bodyLanguage?: LegalLanguage;
  pageLanguage: LegalLanguage;
}

/** One card per clause group: icon, numbered heading, optional intro and the clause list. */
export function LegalSectionCard({
  id,
  number,
  title,
  intro,
  clauses,
  icon: Icon,
  bodyLanguage,
  pageLanguage,
}: LegalSectionCardProps) {
  const foreignBody = bodyLanguage !== undefined && bodyLanguage !== pageLanguage;
  const bodyProps = foreignBody ? { lang: bodyLanguage, dir: languageDirection(bodyLanguage) } : {};

  return (
    <Card className="p-6 space-y-4 scroll-mt-[var(--site-chrome-offset)]" id={id}>
      <h2 className="text-xl font-bold text-white flex items-center gap-2">
        <Icon className="w-5 h-5 shrink-0 text-sky-400" aria-hidden="true" />
        {number ? (
          <span dir="ltr" className="shrink-0">
            {number}.
          </span>
        ) : null}
        <span>{title}</span>
      </h2>
      <div className="space-y-3" {...bodyProps}>
        {intro ? <p className="text-xs sm:text-sm leading-relaxed">{intro}</p> : null}
        <LegalClauseList clauses={clauses} />
      </div>
    </Card>
  );
}

/** Placeholder while a language's clause text loads; sized like a card so the page does not jump. */
export function LegalLoadingFallback({ label }: { label: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="min-h-64 rounded-xl border border-slate-800 bg-slate-900/40 p-6 text-sm text-slate-400"
    >
      {label}
    </div>
  );
}

interface LegalContactBoxProps {
  question: string;
  crossLinkHref: string;
  crossLinkLabel: string;
}

/** Contact details and a link to the sibling legal document, closing both legal pages. */
export function LegalContactBox({ question, crossLinkHref, crossLinkLabel }: LegalContactBoxProps) {
  const { contact, address } = FACILITY_INFO;
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-300">
      <div className="space-y-1">
        <p className="font-bold text-white">{question}</p>
        <div className="flex flex-wrap items-center gap-4 font-mono text-slate-400" dir="ltr">
          <span className="inline-flex items-center gap-1">
            <MapPin className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" />
            {address.streetEn}, Tel Aviv
          </span>
          <a href={contact.phoneHref} className="inline-flex min-h-11 sm:min-h-0 items-center gap-1 rounded-sm hover:text-sky-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400">
            <Phone className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" />
            {contact.phoneDisplay}
          </a>
          <a href={contact.emailHref} className="inline-flex min-h-11 sm:min-h-0 items-center gap-1 rounded-sm hover:text-sky-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400">
            <Mail className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" />
            {contact.email}
          </a>
        </div>
      </div>
      <Link
        href={crossLinkHref}
        className={buttonClassName('secondary', 'md', 'shrink-0')}
        data-ui-control="button"
        data-button-variant="secondary"
      >
        {crossLinkLabel}
      </Link>
    </div>
  );
}
