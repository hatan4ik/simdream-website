'use client';

import { useState } from 'react';
import { CheckCircle2, ExternalLink, Share2 } from 'lucide-react';
import { SOCIAL_CHANNELS } from '@/components/layout/social-channels';
import { Badge } from '@/components/ui/Badge';
import { BidiText } from '@/components/ui/BidiText';
import type { Language } from '@/lib/i18n/languages';
import { useNamespaceCopyForLanguage } from '@/lib/i18n/use-namespace-copy';
import {
  extractClaimedSocialChannels,
  SOCIAL_FOLLOW_CHANNELS,
  type SocialFollowChannel,
} from '@/lib/loyalty/loyalty-rules';
import { CREW_CLUB_PHASE2_COPY_HE } from '@/lib/loyalty/phase2-copy/he';
import type { MemberLedgerTransaction } from './MemberLedgerList';

interface MemberSocialFollowCardProps {
  language: Language;
  transactions: readonly MemberLedgerTransaction[];
  getAuthHeaders: () => Promise<Record<string, string>>;
  onSocialClaimed: (channel: SocialFollowChannel, balanceIls: number, pointsAwarded: number) => void;
  onUnauthorized?: () => Promise<void> | void;
}

const CHANNEL_NAME_TO_ID: Record<(typeof SOCIAL_CHANNELS)[number]['name'], SocialFollowChannel> = {
  Instagram: 'instagram',
  Facebook: 'facebook',
  YouTube: 'youtube',
};

export function MemberSocialFollowCard({
  language,
  transactions,
  getAuthHeaders,
  onSocialClaimed,
  onUnauthorized,
}: MemberSocialFollowCardProps) {
  const copy = useNamespaceCopyForLanguage('crew-club-phase2', language, 'he', CREW_CLUB_PHASE2_COPY_HE).socialClaim;
  const [claimingChannel, setClaimingChannel] = useState<SocialFollowChannel | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);

  const claimed = new Set(extractClaimedSocialChannels(transactions));
  const allClaimed = SOCIAL_FOLLOW_CHANNELS.every((channel) => claimed.has(channel));

  if (allClaimed) {
    return (
      <div
        className="rounded-xl border border-slate-800 bg-slate-950/60 px-4 py-3 flex items-center justify-between gap-3"
        data-crew-social-claim-card="complete"
      >
        <div className="flex items-center gap-2 text-xs text-slate-300">
          <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
          <span><BidiText text={copy.allClaimedBadge} /></span>
        </div>
      </div>
    );
  }

  async function handleClaim(channel: SocialFollowChannel, href: string) {
    if (claimingChannel || claimed.has(channel)) return;
    if (typeof window !== 'undefined') {
      window.open(href, '_blank', 'noopener,noreferrer');
    }
    setClaimingChannel(channel);
    setErrorText(null);
    try {
      const headers = await getAuthHeaders();
      const response = await fetch('/api/loyalty/claim-social', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({ channel }),
      });
      if (response.status === 401) {
        await onUnauthorized?.();
        return;
      }
      const data = (await response.json().catch(() => null)) as {
        balanceIls?: number;
        pointsAwarded?: number;
      } | null;
      if (!response.ok || typeof data?.balanceIls !== 'number') {
        setErrorText(copy.errorMessage);
        return;
      }
      onSocialClaimed(channel, data.balanceIls, typeof data.pointsAwarded === 'number' ? data.pointsAwarded : 0);
    } catch {
      setErrorText(copy.errorMessage);
    } finally {
      setClaimingChannel(null);
    }
  }

  return (
    <div
      className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-3"
      data-crew-social-claim-card="active"
    >
      <div className="space-y-1">
        <h3 className="text-sm font-bold text-white flex items-center gap-2">
          <Share2 className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
          <span><BidiText text={copy.title} /></span>
        </h3>
        <p className="text-xs text-slate-300 leading-relaxed">
          <BidiText text={copy.subtitle} />
        </p>
      </div>

      <ul className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {SOCIAL_CHANNELS.map(({ name, href, icon: SocialIcon, iconClassName, hoverClassName }) => {
          const channelId = CHANNEL_NAME_TO_ID[name];
          const isClaimed = claimed.has(channelId);
          const isClaiming = claimingChannel === channelId;
          return (
            <li key={channelId}>
              {isClaimed ? (
                <div
                  data-crew-social-channel={channelId}
                  data-crew-social-status="claimed"
                  className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-900/60 px-3 py-2.5 text-xs"
                >
                  <span className="inline-flex items-center gap-1.5 font-semibold text-slate-300">
                    <SocialIcon className={`h-4 w-4 shrink-0 ${iconClassName}`} aria-hidden="true" />
                    <span>{name}</span>
                  </span>
                  <Badge variant="emerald" className="normal-case whitespace-nowrap">
                    <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span><BidiText text={copy.claimedBadge} /></span>
                  </Badge>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={claimingChannel !== null}
                  onClick={() => void handleClaim(channelId, href)}
                  data-crew-social-channel={channelId}
                  data-crew-social-status="available"
                  className={`w-full flex items-center justify-between gap-2 rounded-lg border border-slate-700 bg-slate-900/60 px-3 py-2.5 text-xs font-semibold text-slate-200 transition-colors disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${hoverClassName}`}
                >
                  <span className="inline-flex items-center gap-1.5 shrink-0">
                    <SocialIcon className={`h-4 w-4 shrink-0 ${iconClassName}`} aria-hidden="true" />
                    <span>{name}</span>
                  </span>
                  <span className="inline-flex items-center gap-1 text-sky-400 whitespace-nowrap">
                    <span><BidiText text={isClaiming ? copy.claimingLabel : copy.claimCta} /></span>
                    <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                  </span>
                </button>
              )}
            </li>
          );
        })}
      </ul>

      {errorText && (
        <p role="alert" className="text-xs text-amber-400" data-crew-social-claim-error>
          <BidiText text={errorText} />
        </p>
      )}
    </div>
  );
}
