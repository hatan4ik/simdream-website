import { NextResponse } from 'next/server';
// First among the birthday modules, so this route shares the other birthday routes' server chunk
// instead of adding a second copy to the Wix worker (tests/unit/worker-bundle-rules.test.ts).
// Import sorters and "organize imports" must not move it below any other birthday import.
import {
  getWixBirthdayPricingProviderConfig,
  issueWixLoyaltyPricingClaimToken,
} from '@/lib/wix/birthday-pricing-server';
import { z } from 'zod';
import { normalizeMemberEmail } from '@/lib/auth/member-ownership';
import { SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { PRIVATE_NO_STORE, withPrivateJsonPost } from '@/lib/http/api-route';
import {
  calculateMaxRedeemableIls,
  isCrewClubOffPeakDeparture,
  isEligibleLoyaltyPackage,
  isUpgradeEligibleForSelection,
  OFFPEAK_UPGRADES,
  pointsRequiredForDirectRedeemIls,
  REDEEM_MIN_ILS,
  REDEEM_MIN_POINTS,
  type OffPeakUpgradeId,
} from '@/lib/loyalty/loyalty-rules';
import { BOOKING_HORIZON_MESSAGE, isBeyondBookingHorizon } from '@/lib/scheduler/booking-horizon';
import { israelToday, isPrimeTimeSlot } from '@/lib/scheduler/israel-clock';
import { packageAllowsAddons, packagePriceForSlot } from '@/lib/scheduler/mission-calculator';
import { isCalendarDate } from '@/lib/utils';
import { wixServiceIdFor } from '@/lib/wix/catalog';
import {
  adjustWixLoyaltyPoints,
  ensureWixLoyaltyAccountRevision,
  formatTaggedLoyaltyDescription,
  getWixLoyaltyAccountByContactId,
  WixLoyaltyUpstreamError,
} from '@/lib/wix/loyalty';
import { isWixLoyaltyFlagEnabled } from '@/lib/wix/loyalty-config';
import { formatLoyaltyHoldDescription } from '@/lib/wix/loyalty-hold-reconcile';

export const dynamic = 'force-dynamic';

const MAX_BODY_BYTES = 8 * 1024;

const baseClaimFields = {
  packageId: z.string().min(1).max(64),
  flightDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  email: z.string().trim().email().max(254),
  phone: z.string().trim().max(40).optional(),
};

const claimRequestSchema = z.union([
  z.object({
    ...baseClaimFields,
    redeemIls: z.number().int().min(REDEEM_MIN_ILS).max(5_000),
    upgradeId: z.undefined().optional(),
  }),
  z.object({
    ...baseClaimFields,
    upgradeId: z.enum(['extra_jumpseat', 'offpeak_plus_30m', 'offpeak_module']),
    selectedAddonIds: z.array(z.string().min(1).max(64)).max(16).optional(),
    redeemIls: z.undefined().optional(),
  }),
]);

function parseSlotTariff(flightDate: string, startTime: string): { isPrimeTime: boolean } | null {
  const [hour, minute] = startTime.split(':').map(Number);
  if (!isCalendarDate(flightDate) || hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
  return { isPrimeTime: isPrimeTimeSlot(flightDate, hour * 60 + minute) };
}

/**
 * Places a Flight Credits checkout hold and issues a contact-bound, short-lived HMAC claim
 * consumed by the Wix Bookings Pricing Integration provider.
 */
export function POST(request: Request) {
  let config: ReturnType<typeof getWixBirthdayPricingProviderConfig> = null;
  return withPrivateJsonPost(
    request,
    {
      scope: 'wix-loyalty-claim-ip',
      tooManyMessage: 'Too many Crew Club redemption requests. Please wait and try again.',
      maxBytes: MAX_BODY_BYTES,
      auth: {
        logContext: 'Crew Club claim auth failed',
        unavailableError: 'Crew Club redemption is temporarily unavailable.',
        unverifiedError: 'Confirm your email address to redeem Flight Points.',
      },
      checkReady: () => {
        config = getWixBirthdayPricingProviderConfig();
        return isWixLoyaltyFlagEnabled() && config
          ? null
          : NextResponse.json({ error: 'Crew Club redemption is temporarily unavailable.' }, { status: 503, headers: PRIVATE_NO_STORE });
      },
      schema: claimRequestSchema,
      invalidBodyMessage: 'Provide a valid flight selection, redemption amount, and contact email.',
    },
    async ({ data, user: authenticated, json }) => {
      const { packageId, flightDate, startTime, email } = data;
      if (normalizeMemberEmail(email) !== normalizeMemberEmail(authenticated.email)) {
        return json({ error: 'Sign in with the same email address used for this booking to redeem Flight Points.' }, 400);
      }
      const upgradeId: OffPeakUpgradeId | undefined = data.upgradeId;
      const redeemIls: number | undefined = data.redeemIls;
      const selectedAddonIds: readonly string[] =
        'selectedAddonIds' in data && data.selectedAddonIds ? data.selectedAddonIds : [];
      const slotTariff = parseSlotTariff(flightDate, startTime);
      const pkg = SIMULATOR_PACKAGES.find((candidate) => candidate.id === packageId);
      const serviceId = wixServiceIdFor(packageId);
      if (!slotTariff || !pkg || !serviceId || !isEligibleLoyaltyPackage(packageId)) {
        return json({ error: 'Selected package or departure is not eligible for Crew Club Flight Points.' }, 400);
      }
      const today = israelToday();
      if (flightDate < today) {
        return json({ error: 'Past dates cannot be booked.' }, 400);
      }
      if (isBeyondBookingHorizon(flightDate, today)) {
        return json({ error: BOOKING_HORIZON_MESSAGE }, 400);
      }

      const isOffPeak = isCrewClubOffPeakDeparture(flightDate, startTime);
      const upgradeSpec = upgradeId ? OFFPEAK_UPGRADES.find((item) => item.id === upgradeId) : undefined;
      if (
        upgradeId &&
        (!upgradeSpec ||
          !packageAllowsAddons(pkg) ||
          !isUpgradeEligibleForSelection({
            upgradeId,
            packageId,
            isOffPeak,
            selectedAddonIds,
          }))
      ) {
        return json({ error: 'Selected upgrade is not eligible for this package, add-on selection, or departure slot.' }, 400);
      }

      if (!authenticated.contactId) {
        return json({ error: 'Insufficient Flight Points balance.' }, 409);
      }

      const basePriceIls = packagePriceForSlot(pkg, slotTariff.isPrimeTime);

      let account;
      try {
        account = await getWixLoyaltyAccountByContactId(authenticated.contactId);
      } catch (error) {
        console.error('Crew Club claim account read failed', error instanceof Error ? error.name : 'unknown');
        return json({ error: 'Crew Club redemption is temporarily unavailable.' }, 503);
      }

      let pointsToHold: number;
      let discountIls: number;
      if (upgradeSpec) {
        if (!account || account.balanceIls < upgradeSpec.creditsCostIls) {
          return json({ error: 'Insufficient Flight Points balance.' }, 409);
        }
        pointsToHold = upgradeSpec.creditsCostIls;
        discountIls = upgradeSpec.retailValueMinIls;
      } else {
        if (!account || account.balanceIls < REDEEM_MIN_POINTS) {
          return json({ error: 'Insufficient Flight Points balance.' }, 409);
        }

        const maxRedeemable = calculateMaxRedeemableIls({
          subtotalIls: basePriceIls,
          availableBalanceIls: account.balanceIls,
          isOffPeak,
          packageId,
          hasOtherOfferApplied: false,
        });
        if (maxRedeemable < REDEEM_MIN_ILS) {
          return json({ applied: false });
        }
        if ((redeemIls ?? 0) > maxRedeemable) {
          return json({ error: 'Requested Flight Points exceed available balance or order cap.' }, 409);
        }
        pointsToHold = pointsRequiredForDirectRedeemIls(redeemIls!);
        discountIls = redeemIls!;
      }

      const holdId = crypto.randomUUID().slice(0, 16);
      let adjusted;
      try {
        const revision = await ensureWixLoyaltyAccountRevision(account.accountId, account.revision);
        adjusted = await adjustWixLoyaltyPoints({
          accountId: account.accountId,
          amount: -pointsToHold,
          description: formatLoyaltyHoldDescription(packageId, flightDate, holdId),
          idempotencyKey: `loyalty-claim:${authenticated.id}:${holdId}`,
          revision,
          requireRevision: true,
        });
      } catch (error) {
        if (error instanceof WixLoyaltyUpstreamError && error.status === 409) {
          return json({ error: 'Your Flight Points balance changed. Please try again.' }, 409);
        }
        console.error('Crew Club claim point hold failed', error instanceof Error ? error.name : 'unknown');
        return json({ error: 'Crew Club redemption is temporarily unavailable.' }, 503);
      }

      try {
        const { fieldId, token } = await issueWixLoyaltyPricingClaimToken({
          packageId,
          serviceId,
          flightDate,
          startTime,
          discountIls,
          holdId,
          ...(upgradeId ? { upgradeId } : {}),
          identityContacts: [{ email: authenticated.email }],
          config: config!,
        });
        return json({
          applied: true,
          fieldId,
          token,
          discountIls,
          creditsChargedIls: pointsToHold,
          ...(upgradeId ? { upgradeId } : {}),
          remainingBalanceIls: adjusted.newBalanceIls,
        });
      } catch (error) {
        const rollbackBase = {
          accountId: account.accountId,
          amount: pointsToHold,
          description: formatTaggedLoyaltyDescription(
            `Crew Club hold rollback (${packageId} ${flightDate})`,
            `[hold-release:${holdId}]`
          ),
          idempotencyKey: `loyalty-claim-rollback:${authenticated.id}:${holdId}`,
        };
        const errName = (err: unknown) => (err instanceof Error ? err.name : 'unknown');
        try {
          await adjustWixLoyaltyPoints({
            ...rollbackBase,
            ...(adjusted.revision !== undefined ? { revision: adjusted.revision } : {}),
          });
        } catch (rollbackError) {
          if (
            adjusted.revision !== undefined &&
            rollbackError instanceof WixLoyaltyUpstreamError &&
            rollbackError.status === 409
          ) {
            try {
              await adjustWixLoyaltyPoints(rollbackBase);
            } catch (retryError) {
              console.error('Crew Club claim hold rollback failed', errName(retryError));
            }
          } else {
            console.error('Crew Club claim hold rollback failed', errName(rollbackError));
          }
        }
        console.error('Crew Club claim minting failed', errName(error));
        return json({ error: 'Crew Club redemption is temporarily unavailable.' }, 503);
      }
    }
  );
}
