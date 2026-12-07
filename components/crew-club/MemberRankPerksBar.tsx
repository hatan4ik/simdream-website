'use client';

import { ShieldCheck } from 'lucide-react';
import type { Language } from '@/lib/i18n/translations';
import type { CrewRankSpec } from '@/lib/loyalty/loyalty-rules';
import { getCrewClubPhase2Copy } from '@/lib/loyalty/phase2-copy';
import { BidiText } from './BidiText';

interface MemberRankPerksBarProps {
  rank: CrewRankSpec;
  language: Language;
}

export function MemberRankPerksBar({ rank, language }: MemberRankPerksBarProps) {
  const copy = getCrewClubPhase2Copy(language).perks;
  const perks: string[] = [];

  if (rank.id === 'cadet') {
    perks.push(copy.welcomeJumpseat);
  } else {
    perks.push(copy.ongoingJumpseat);
  }

  if (rank.id === 'captain' || rank.id === 'fleet_captain') {
    const upgradeCount = Math.max(rank.id === 'fleet_captain' ? 2 : 1, rank.annualOffPeakUpgrades);
    perks.push(copy.annualUpgrades.replace('{count}', String(upgradeCount)));
  }

  if (rank.id === 'fleet_captain') {
    perks.push(copy.priorityAccess);
  }

  return (
    <div
      className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-2.5"
      data-crew-rank-perks-bar
    >
      <div className="flex items-center gap-2 text-xs font-semibold text-sky-400">
        <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>{copy.sectionTitle}</span>
      </div>
      <ul className="flex flex-wrap gap-2">
        {perks.map((perk) => (
          <li
            key={perk}
            className="inline-flex items-center rounded-full border border-slate-700 bg-slate-800 px-3 py-1 text-xs font-medium text-slate-200"
          >
            <BidiText text={perk} />
          </li>
        ))}
      </ul>
    </div>
  );
}
