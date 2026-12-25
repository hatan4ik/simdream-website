'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowUpRight, Gift, Share2, UserPlus } from 'lucide-react';
import { useLocalizedInternalHref } from '@/components/layout/navbar/use-localized-internal-href';
import { SOCIAL_CHANNELS } from '@/components/layout/social-channels';
import { Badge } from '@/components/ui/Badge';
import { BidiText } from '@/components/ui/BidiText';
import { useLanguage } from '@/lib/i18n/language-context';
import { useNamespaceCopyForLanguage } from '@/lib/i18n/use-namespace-copy';
import {
  POINTS_GUIDE_COPY_HE,
  type PointsGuideCopy,
  type PointsGuideTriggerId,
} from '@/lib/loyalty/points-guide-he';

type BonusTriggerId = Extract<PointsGuideTriggerId, 'signup' | 'socials' | 'birthday_wingman'>;
type IconComponent = React.ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>;

const BONUS_TRIGGER_IDS: readonly BonusTriggerId[] = ['signup', 'socials', 'birthday_wingman'];

const TRIGGER_ICONS: Record<BonusTriggerId, IconComponent> = {
  signup: UserPlus,
  socials: Share2,
  birthday_wingman: Gift,
};

/**
 * Balanced 3-card Bonus strip embedded inside `#earn` directly below `CrewClubEarnCalculator`:
 * Free Sign-Up (+50 pts), Follow Socials (+50 × 3 = 150 pts, claimed in `/dashboard`), and
 * Birthday & Wingman. Eliminates the former 3× repetitive 11-card `#earn` wall.
 */
export function CrewClubPointsGuideSection({ guideCopy }: { guideCopy?: PointsGuideCopy } = {}) {
  const { language } = useLanguage();
  const localHref = useLocalizedInternalHref();
  const copy = useNamespaceCopyForLanguage(
    'points-guide',
    language,
    guideCopy ? undefined : 'he',
    guideCopy ?? POINTS_GUIDE_COPY_HE
  );

  const bonusTriggers = BONUS_TRIGGER_IDS.map((id) => copy.triggers.find((item) => item.id === id)).filter(
    (item): item is (typeof copy.triggers)[number] & { id: BonusTriggerId } => Boolean(item)
  );

  return (
    <div className="space-y-3">
      <h3 className="text-sm font-semibold text-slate-300">
        <BidiText text={copy.calculator.bonusStripTitle} />
      </h3>
      <div className="grid gap-4 md:grid-cols-3" data-crew-triggers-grid>
        {bonusTriggers.map((trigger) => {
          const Icon = TRIGGER_ICONS[trigger.id];
          return (
            <article
              key={trigger.id}
              data-crew-trigger={trigger.id}
              className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 flex flex-col justify-between gap-4 sd-card-lift"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-sky-500/20 bg-sky-500/10 text-sky-400">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <Badge variant="sky" className="tabular-nums normal-case whitespace-nowrap">
                    <BidiText text={trigger.reward} />
                  </Badge>
                </div>
                <div className="space-y-1.5">
                  <h4 className="text-base font-bold text-white leading-snug">
                    <BidiText text={trigger.title} />
                  </h4>
                  <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                    <BidiText text={trigger.detail} />
                  </p>
                </div>
              </div>

              {trigger.id === 'socials' && (
                <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-800">
                  <span className="inline-flex items-center gap-2" aria-label={copy.socialLinksLabel}>
                    {SOCIAL_CHANNELS.map(({ name, icon: SocialIcon, iconClassName }) => (
                      <SocialIcon
                        key={name}
                        className={`h-4 w-4 shrink-0 ${iconClassName}`}
                        aria-hidden="true"
                      />
                    ))}
                  </span>
                  <Link
                    href={localHref('/dashboard')}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-sky-400 hover:underline whitespace-nowrap"
                  >
                    <span><BidiText text={copy.calculator.claimInDeckCta} /></span>
                    <ArrowUpRight className="h-3.5 w-3.5 rtl:-scale-x-100 shrink-0" aria-hidden="true" />
                  </Link>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
