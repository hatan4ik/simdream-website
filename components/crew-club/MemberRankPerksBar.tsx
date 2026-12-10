'use client';

import { ShieldCheck } from 'lucide-react';
import type { Language } from '@/lib/i18n/translations';
import { useLocalizedCopy } from '@/lib/i18n/use-localized-copy';
import type { CrewRankSpec } from '@/lib/loyalty/loyalty-rules';
import { loadCrewClubPhase2Copy } from '@/lib/loyalty/load-phase2-copy';
import { CREW_CLUB_PHASE2_COPY_EN } from '@/lib/loyalty/phase2-copy/en';
import { BidiText } from './BidiText';

interface MemberRankPerksBarProps {
  rank: CrewRankSpec;
  language: Language;
}

export function MemberRankPerksBar({ rank, language }: MemberRankPerksBarProps) {
  const copy = useLocalizedCopy(language, 'en', CREW_CLUB_PHASE2_COPY_EN, loadCrewClubPhase2Copy).perks;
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
      className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-800/80"
      data-crew-rank-perks-bar
    >
      <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-400 me-1">
        <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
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
