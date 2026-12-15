import React from 'react';
import {
  Accessibility,
  AlertTriangle,
  Award,
  Briefcase,
  Building2,
  Camera,
  CheckSquare,
  Clock,
  CloudLightning,
  Copyright,
  FileEdit,
  FileText,
  Gavel,
  Gift,
  Globe,
  HeartHandshake,
  HeartPulse,
  Info,
  Layers,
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
import type { RulesPageCopy } from '@/lib/legal/page-copy-he';
import { RULES_HEADINGS_HE, type RulesHeadings } from '@/lib/legal/rules-headings-he';
import type { LegalBody, LegalLanguage, LegalSectionBody } from '@/lib/legal/types';
import { LEGAL_DOCUMENT_VERSION } from '@/lib/legal/versions';
import { LegalDocumentHeader, LegalSectionCard, LegalToc } from '../shared/LegalPagePrimitives';

const RULES_SECTION_ICONS: Record<RulesSectionId, LucideIcon> = {
  definitions: FileText,
  principles: Scale,
  booking: Clock,
  changes: Ticket,
  refunds: RotateCcw,
  vouchers: Gift,
  subscriptions: Layers,
  'pro-services': Briefcase,
  'fear-of-flying': HeartHandshake,
  corporate: Building2,
  safety: AlertTriangle,
  medical: HeartPulse,
  liability: ShieldCheck,
  'intellectual-property': Copyright,
  'media-release': Camera,
  promotions: Tag,
  website: Globe,
  'privacy-appendix': Lock,
  accessibility: Accessibility,
  'force-majeure': CloudLightning,
  consent: CheckSquare,
  disputes: Gavel,
  amendments: FileEdit,
  loyalty: Award,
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
        <div className="flex items-center gap-2 text-amber-400 font-mono text-xs font-bold">
          <UserCheck className="w-4 h-4" aria-hidden="true" />
          <span>{copy.ageBadge}</span>
        </div>
        <p className="text-sm font-bold text-white">{copy.ageTitle}</p>
        <p className="text-xs text-slate-300 leading-relaxed">{copy.ageDesc}</p>
      </Card>

      <Card borderAccent="sky" className="p-4 space-y-1.5">
        <div className="flex items-center gap-2 text-sky-400 font-mono text-xs font-bold">
          <Clock className="w-4 h-4" aria-hidden="true" />
          <span>{copy.arrivalBadge}</span>
        </div>
        <p className="text-sm font-bold text-white">{copy.arrivalTitle}</p>
        <p className="text-xs text-slate-300 leading-relaxed">{copy.arrivalDesc}</p>
      </Card>

      <Card borderAccent="emerald" className="p-4 space-y-1.5">
        <div className="flex items-center gap-2 text-emerald-400 font-mono text-xs font-bold">
          <ShieldCheck className="w-4 h-4" aria-hidden="true" />
          <span>{copy.natureBadge}</span>
        </div>
        <p className="text-sm font-bold text-white">{copy.natureTitle}</p>
        <p className="text-xs text-slate-300 leading-relaxed">{copy.natureDesc}</p>
      </Card>
    </section>
  );
}

/** Explains how translated language versions are construed alongside the Hebrew original (Clause 23.5). */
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
export function RulesToc({
  label,
  headings = RULES_HEADINGS_HE,
}: {
  label: string;
  headings?: RulesHeadings;
}) {
  const items = RULES_SECTIONS.map(({ id, number }) => ({ id, number, title: headings[id] }));
  return <LegalToc label={label} items={items} />;
}

interface RulesSectionsProps {
  language: LegalLanguage;
  /** Chapters 1 to 23 (2026.12 Terms), in `coreLanguage`. */
  core: LegalBody;
  coreLanguage: LegalLanguage;
  /** Chapter 24 (SimDream Crew Club), in the page language. */
  extra: LegalBody;
  /** Localized 24-chapter headings (defaults to Hebrew for SSR `RulesBodyHebrew`). */
  headings?: RulesHeadings;
}

/**
 * The rules in chapter order (Chapters 1 to 23 from the 2026.12 Terms body; Chapter 24 from the
 * per-language extras). The numbering and ids come from `RULES_SECTIONS`, matching every anchor
 * other modules link to.
 */
export function RulesSections({
  language,
  core,
  coreLanguage,
  extra,
  headings = RULES_HEADINGS_HE,
}: RulesSectionsProps) {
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
