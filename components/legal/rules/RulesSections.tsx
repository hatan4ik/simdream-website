import React from 'react';
import {
  Accessibility,
  AlertTriangle,
  Award,
  Camera,
  CheckSquare,
  Clock,
  CloudLightning,
  FileText,
  Gavel,
  Globe,
  Info,
  Lock,
  RotateCcw,
  Scale,
  ShieldCheck,
  Tag,
  Ticket,
  UserCheck,
  type LucideIcon,
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { RULES_EXTRA_SECTION_IDS, RULES_SECTIONS, type RulesSectionId } from '@/lib/legal/anchors';
import type { RulesPageCopy } from '@/lib/legal/page-copy';
import { RULES_HEADINGS } from '@/lib/legal/rules-headings';
import type { LegalBody, LegalLanguage, LegalSectionBody } from '@/lib/legal/types';
import { LEGAL_DOCUMENT_VERSION } from '@/lib/legal/versions';
import { LegalDocumentHeader, LegalSectionCard, LegalToc } from '../shared/LegalPagePrimitives';

const RULES_SECTION_ICONS: Record<RulesSectionId, LucideIcon> = {
  definitions: FileText,
  principles: Scale,
  booking: Clock,
  changes: Ticket,
  liability: Scale,
  safety: AlertTriangle,
  disclaimer: ShieldCheck,
  promotions: Tag,
  website: Globe,
  accessibility: Accessibility,
  'force-majeure': CloudLightning,
  disputes: Gavel,
  refunds: RotateCcw,
  'media-release': Camera,
  consent: CheckSquare,
  loyalty: Award,
  'privacy-appendix': Lock,
};

const EXTRA_IDS: ReadonlySet<string> = new Set(RULES_EXTRA_SECTION_IDS);

export function RulesHeader({ copy }: { copy: RulesPageCopy }) {
  return (
    <LegalDocumentHeader
      badge={copy.badge}
      badgeVariant="sky"
      title={copy.title}
      legalLine={copy.legalLine}
      address={copy.address}
      versionLabel={copy.versionLabel}
      version={LEGAL_DOCUMENT_VERSION}
    />
  );
}

/** Three quick facts above the full text: age, arrival and the nature of the service. */
export function RulesHighlights({ copy }: { copy: RulesPageCopy }) {
  return (
    <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
      <Card borderAccent="amber" className="p-4 space-y-1.5">
        <div className="flex items-center gap-2 text-amber-400 font-mono text-xs font-bold uppercase">
          <UserCheck className="w-4 h-4" aria-hidden="true" />
          <span>{copy.ageBadge}</span>
        </div>
        <p className="text-sm font-bold text-white">{copy.ageTitle}</p>
        <p className="text-xs text-slate-300 leading-relaxed">{copy.ageDesc}</p>
      </Card>

      <Card borderAccent="sky" className="p-4 space-y-1.5">
        <div className="flex items-center gap-2 text-sky-400 font-mono text-xs font-bold uppercase">
          <Clock className="w-4 h-4" aria-hidden="true" />
          <span>{copy.arrivalBadge}</span>
        </div>
        <p className="text-sm font-bold text-white">{copy.arrivalTitle}</p>
        <p className="text-xs text-slate-300 leading-relaxed">{copy.arrivalDesc}</p>
      </Card>

      <Card borderAccent="emerald" className="p-4 space-y-1.5">
        <div className="flex items-center gap-2 text-emerald-400 font-mono text-xs font-bold uppercase">
          <ShieldCheck className="w-4 h-4" aria-hidden="true" />
          <span>{copy.natureBadge}</span>
        </div>
        <p className="text-sm font-bold text-white">{copy.natureTitle}</p>
        <p className="text-xs text-slate-300 leading-relaxed">{copy.natureDesc}</p>
      </Card>
    </section>
  );
}

/** Explains which parts of the rules are shown in the official English text (ru, fr, ar, es, de). */
export function RulesNotice({ text }: { text: string }) {
  return (
    <div
      role="note"
      className="flex items-start gap-3 p-4 rounded-xl border border-sky-500/30 bg-sky-950/20 text-xs text-slate-300 leading-relaxed"
    >
      <Info className="w-4 h-4 shrink-0 mt-0.5 text-sky-400" aria-hidden="true" />
      <p>{text}</p>
    </div>
  );
}

/** Table of contents of the rules: all sections, titled in the visitor's language. */
export function RulesToc({ language, label }: { language: LegalLanguage; label: string }) {
  const headings = RULES_HEADINGS[language];
  const items = RULES_SECTIONS.map(({ id, number }) => ({ id, number, title: headings[id] }));
  return <LegalToc label={label} items={items} />;
}

interface RulesSectionsProps {
  language: LegalLanguage;
  /** Clauses 1 to 12 and the appendix, in `coreLanguage`. */
  core: LegalBody;
  coreLanguage: LegalLanguage;
  /** Clauses 13 to 16, in the page language. */
  extra: LegalBody;
}

/**
 * The rules in section order. Clause groups 1 to 12 and the appendix are rendered from the long
 * body; 13 to 16 from the per-language extras. The numbering and ids come from `RULES_SECTIONS`,
 * so they match the original rules and the anchors other modules link to.
 */
export function RulesSections({ language, core, coreLanguage, extra }: RulesSectionsProps) {
  const headings = RULES_HEADINGS[language];
  const byId = new Map<string, { section: LegalSectionBody; bodyLanguage: LegalLanguage }>();
  for (const section of core.sections) byId.set(section.id, { section, bodyLanguage: coreLanguage });
  for (const section of extra.sections) byId.set(section.id, { section, bodyLanguage: language });

  return (
    <div className="space-y-6 text-sm text-slate-300 leading-relaxed">
      {RULES_SECTIONS.map(({ id, number }) => {
        const entry = byId.get(id);
        if (!entry) return null;
        return (
          <LegalSectionCard
            key={id}
            id={id}
            number={number}
            title={headings[id]}
            intro={entry.section.intro}
            clauses={entry.section.clauses}
            icon={RULES_SECTION_ICONS[id]}
            bodyLanguage={EXTRA_IDS.has(id) ? language : entry.bodyLanguage}
            pageLanguage={language}
          />
        );
      })}
    </div>
  );
}
