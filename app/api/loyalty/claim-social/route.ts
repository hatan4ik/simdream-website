import { NextResponse } from 'next/server';
import { z } from 'zod';
import { PRIVATE_NO_STORE, withPrivateJsonPost } from '@/lib/http/api-route';
import {
  ENGAGEMENT_SOCIAL_FOLLOW_POINTS,
  extractClaimedSocialChannels,
  formatSocialFollowTag,
  SOCIAL_FOLLOW_CHANNELS,
  type SocialFollowChannel,
} from '@/lib/loyalty/loyalty-rules';
import {
  adjustWixLoyaltyPoints,
  formatTaggedLoyaltyDescription,
  getOrCreateWixLoyaltyAccountByContactId,
  getWixLoyaltyAccountByContactId,
  WixLoyaltyUpstreamError,
} from '@/lib/wix/loyalty';
import { isWixLoyaltyFlagEnabled } from '@/lib/wix/loyalty-config';

export const dynamic = 'force-dynamic';

const CHANNEL_LABELS: Record<SocialFollowChannel, string> = {
  instagram: 'Instagram',
  facebook: 'Facebook',
  youtube: 'YouTube',
};

const requestSchema = z.object({
  channel: z.enum(SOCIAL_FOLLOW_CHANNELS),
});

/**
 * Credits the one-time +50 Flight Points social-follow bonus for an authenticated,
 * email-verified Crew Club member on Instagram, Facebook, or YouTube. Strictly
 * idempotent via ledger tag inspection (`[social-follow:<channel>]`) and Wix
 * Loyalty `earn-points` `idempotencyKey`.
 */
export async function POST(request: Request) {
  return withPrivateJsonPost(
    request,
    {
      scope: 'wix-loyalty-claim-social-ip',
      tooManyMessage: 'Too many social bonus requests. Please wait and try again.',
      schema: requestSchema,
      invalidBodyMessage: 'Please select a valid SimDream social channel.',
      auth: {
        logContext: 'Crew Club social claim auth failed',
        unavailableError: 'Crew Club account is temporarily unavailable.',
        unverifiedError: 'Confirm your email address to claim social bonus points.',
      },
      checkReady: () =>
        isWixLoyaltyFlagEnabled()
          ? null
          : NextResponse.json(
              { error: 'Crew Club social bonuses are currently unavailable.' },
              { status: 503, headers: PRIVATE_NO_STORE }
            ),
    },
    async ({ data, user, json }) => {
      const contactId = user.contactId?.trim();
      if (!contactId) {
        return json({ error: 'Crew Club member contact is not provisioned yet.' }, 400);
      }

      const { channel } = data;
      try {
        let account = await getWixLoyaltyAccountByContactId(contactId, { maxPages: 4 });
        if (!account) {
          account = await getOrCreateWixLoyaltyAccountByContactId(contactId);
        }

        const existingClaimed = extractClaimedSocialChannels(account.transactions);
        if (existingClaimed.includes(channel)) {
          return json({
            channel,
            pointsAwarded: 0,
            alreadyClaimed: true,
            balanceIls: account.balanceIls,
            claimedChannels: existingClaimed,
          });
        }

        const description = formatTaggedLoyaltyDescription(
          `Social Follow Bonus (${CHANNEL_LABELS[channel]})`,
          formatSocialFollowTag(channel)
        );
        const earned = await adjustWixLoyaltyPoints({
          accountId: account.accountId,
          amount: ENGAGEMENT_SOCIAL_FOLLOW_POINTS,
          description,
          idempotencyKey: `social-follow:${contactId}:${channel}`,
          mode: 'earn',
        });

        const claimedChannels = SOCIAL_FOLLOW_CHANNELS.filter(
          (candidate) => candidate === channel || existingClaimed.includes(candidate)
        );
        return json({
          channel,
          pointsAwarded: ENGAGEMENT_SOCIAL_FOLLOW_POINTS,
          alreadyClaimed: false,
          balanceIls: earned.newBalanceIls,
          claimedChannels,
        });
      } catch (error) {
        const status = error instanceof WixLoyaltyUpstreamError && error.status === 409 ? 409 : 503;
        console.error('Crew Club social claim failed', error instanceof Error ? error.name : 'unknown');
        return json({ error: 'Unable to credit social bonus points right now. Please try again shortly.' }, status);
      }
    }
  );
}
