'use client';

import React from 'react';
import { ExternalLink, Gift, Layers, Plane, Share2, UserPlus, Zap } from 'lucide-react';
import { SOCIAL_CHANNELS } from '@/components/layout/social-channels';
import { Badge } from '@/components/ui/Badge';
import { useLanguage } from '@/lib/i18n/language-context';
import { useNamespaceCopyForLanguage } from '@/lib/i18n/use-namespace-copy';
import {
  POINTS_GUIDE_COPY_HE,
  type PointsGuideCopy,
  type PointsGuideTriggerId,
} from '@/lib/loyalty/points-guide-he';
import { BidiText } from '@/components/ui/BidiText';

type IconComponent = React.ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>;

const TRIGGER_ICONS: Record<PointsGuideTriggerId, IconComponent> = {
  signup: UserPlus,
  socials: Share2,
  single_flight: Plane,
  return_90d: Zap,
  flight_track: Layers,
  birthday_wingman: Gift,
};

/**
 * 6-trigger Flight Points earning grid embedded directly inside `#earn` on `/crew-club`.
 * Keeps interactive official social follow links in the `socials` card and eliminates
 * the duplicate table, highlight chips, and mid-page CTA block.
 */
export function CrewClubPointsGuideSection({ guideCopy }: { guideCopy?: PointsGuideCopy } = {}) {
  const { language } = useLanguage();
  const copy = useNamespaceCopyForLanguage(
    'points-guide',
    language,
    guideCopy ? undefined : 'he',
    guideCopy ?? POINTS_GUIDE_COPY_HE
  );

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" data-crew-triggers-grid>
      {copy.triggers.map((trigger) => {
        const Icon = TRIGGER_ICONS[trigger.id];
        const isHighlight = trigger.id === 'return_90d' || trigger.id === 'flight_track';
        return (
          <article
            key={trigger.id}
            data-crew-trigger={trigger.id}
            className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 sd-card-lift ${
              isHighlight ? 'border-orange-500/30 bg-slate-900/80' : 'border-slate-800 bg-slate-900/60'
            }`}
          >
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${
                    isHighlight
                      ? 'border-orange-500/30 bg-orange-500/10 text-orange-400'
                      : 'border-sky-500/20 bg-sky-500/10 text-sky-400'
                  }`}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <Badge variant={isHighlight ? 'orange' : 'sky'} className="tabular-nums normal-case">
                  <BidiText text={trigger.reward} />
                </Badge>
              </div>
              <div className="space-y-1.5">
                <h3 className="text-base sm:text-lg font-bold text-white leading-snug">
                  <BidiText text={trigger.title} />
                </h3>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  <BidiText text={trigger.detail} />
                </p>
              </div>
            </div>

            {trigger.id === 'socials' && (
              <ul className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-800" aria-label={copy.socialLinksLabel}>
                {SOCIAL_CHANNELS.map(({ name, href, icon: SocialIcon, iconClassName, hoverClassName }) => (
                  <li key={name}>
                    <a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`${name} — SimDream`}
                      className={`inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950/60 px-2.5 py-1.5 text-xs font-semibold text-slate-300 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${hoverClassName}`}
                    >
                      <SocialIcon className={`h-3.5 w-3.5 shrink-0 ${iconClassName}`} aria-hidden="true" />
                      <span>{name}</span>
                      <ExternalLink className="h-3 w-3 shrink-0 text-slate-400" aria-hidden="true" />
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </article>
        );
      })}
    </div>
  );
}
