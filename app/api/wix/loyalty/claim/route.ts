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
import { requireAuthenticatedUser } from '@/lib/auth/request-auth';
import { SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { readJsonBody } from '@/lib/http/read-json-body';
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
import { packageAllowsAddons, packagePriceForSlot } from '@/lib/scheduler/mission-calculator';
import { rejectCrossOrigin } from '@/lib/security/same-origin';
import { wixServiceIdFor } from '@/lib/wix/catalog';
import { throttleWixCheckoutStart } from '@/lib/wix/checkout-start-throttle';
import {
  adjustWixLoyaltyPoints,
  formatTaggedLoyaltyDescription,
  getWixLoyaltyAccountByContactId,
  WixLoyaltyUpstreamError,
} from '@/lib/wix/loyalty';
import { isWixLoyaltyFlagEnabled } from '@/lib/wix/loyalty-config';
import { formatLoyaltyHoldDescription } from '@/lib/wix/loyalty-hold-reconcile';
import { WixMemberAuthUnavailableError } from '@/lib/wix/member-auth';

export const dynamic = 'force-dynamic';

const MAX_BODY_BYTES = 8 * 1024;
const PRIVATE_NO_STORE = { 'Cache-Control': 'private, no-store' };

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
  const [year, month, day] = flightDate.split('-').map(Number);
  const [hour, minute] = startTime.split(':').map(Number);
  if (month < 1 || month > 12 || day < 1 || day > 31 || hour < 0 || hour > 23 || minute < 0 || minute > 59) {
    return null;
  }
  const utc = new Date(Date.UTC(year, month - 1, day));
  if (utc.getUTCFullYear() !== year || utc.getUTCMonth() !== month - 1 || utc.getUTCDate() !== day) {
    return null;
  }
  const isSaturday = utc.getUTCDay() === 6;
  return { isPrimeTime: isSaturday || hour >= 18 };
}

/**
 * Places a Flight Credits checkout hold and issues a contact-bound, short-lived HMAC claim
 * consumed by the Wix Bookings Pricing Integration provider.
 */
export async function POST(request: Request) {
  const crossOrigin = rejectCrossOrigin(request);
  if (crossOrigin) {
    crossOrigin.headers.set('Cache-Control', 'private, no-store');
    return crossOrigin;
  }

  const throttle = await throttleWixCheckoutStart(request, 'wix-loyalty-claim-ip');
  if (!throttle.allowed) {
    return NextResponse.json(
      { error: 'Too many Crew Club redemption requests. Please wait and try again.' },
      {
        status: 429,
        headers: {
          'Retry-After': String(throttle.retryAfterSeconds),
          ...PRIVATE_NO_STORE,
        },
      }
    );
  }

  let authenticated;
  try {
    authenticated = await requireAuthenticatedUser(request);
  } catch (error) {
    if (error instanceof WixMemberAuthUnavailableError) {
      return NextResponse.json(
        { error: 'Member authentication is temporarily unavailable.' },
        { status: 503, headers: PRIVATE_NO_STORE }
      );
    }
    console.error('Crew Club claim auth failed', error instanceof Error ? error.name : 'unknown');
    return NextResponse.json(
      { error: 'Crew Club redemption is temporarily unavailable.' },
      { status: 503, headers: PRIVATE_NO_STORE }
    );
  }

  if (!authenticated) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401, headers: PRIVATE_NO_STORE });
  }
  if (!authenticated.emailVerified) {
    return NextResponse.json(
      { error: 'Confirm your email address to redeem Flight Points.' },
      { status: 403, headers: PRIVATE_NO_STORE }
    );
  }

  const config = getWixBirthdayPricingProviderConfig();
  if (!isWixLoyaltyFlagEnabled() || !config) {
    return NextResponse.json(
      { error: 'Crew Club redemption is temporarily unavailable.' },
      { status: 503, headers: PRIVATE_NO_STORE }
    );
  }

  const body = await readJsonBody(request, { maxBytes: MAX_BODY_BYTES, requireJsonContentType: true });
  if (!body.ok) {
    body.response.headers.set('Cache-Control', 'private, no-store');
    return body.response;
  }

  const parsed = claimRequestSchema.safeParse(body.body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Provide a valid flight selection, redemption amount, and contact email.' },
      { status: 400, headers: PRIVATE_NO_STORE }
    );
  }

  const { packageId, flightDate, startTime, email } = parsed.data;
  if (normalizeMemberEmail(email) !== normalizeMemberEmail(authenticated.email)) {
    return NextResponse.json(
      { error: 'Sign in with the same email address used for this booking to redeem Flight Points.' },
      { status: 400, headers: PRIVATE_NO_STORE }
    );
  }
  const upgradeId: OffPeakUpgradeId | undefined = parsed.data.upgradeId;
  const redeemIls: number | undefined = parsed.data.redeemIls;
  const selectedAddonIds: readonly string[] =
    'selectedAddonIds' in parsed.data && parsed.data.selectedAddonIds ? parsed.data.selectedAddonIds : [];
  const slotTariff = parseSlotTariff(flightDate, startTime);
  const pkg = SIMULATOR_PACKAGES.find((candidate) => candidate.id === packageId);
  const serviceId = wixServiceIdFor(packageId);
  if (!slotTariff || !pkg || !serviceId || !isEligibleLoyaltyPackage(packageId)) {
    return NextResponse.json(
      { error: 'Selected package or departure is not eligible for Crew Club Flight Points.' },
      { status: 400, headers: PRIVATE_NO_STORE }
    );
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
    return NextResponse.json(
      { error: 'Selected upgrade is not eligible for this package, add-on selection, or departure slot.' },
      { status: 400, headers: PRIVATE_NO_STORE }
    );
  }

  if (!authenticated.contactId) {
    return NextResponse.json(
      { error: 'Insufficient Flight Points balance.' },
      { status: 409, headers: PRIVATE_NO_STORE }
    );
  }

  const basePriceIls = packagePriceForSlot(pkg, slotTariff.isPrimeTime);

  let account;
  try {
    account = await getWixLoyaltyAccountByContactId(authenticated.contactId);
  } catch (error) {
    console.error('Crew Club claim account read failed', error instanceof Error ? error.name : 'unknown');
    return NextResponse.json(
      { error: 'Crew Club redemption is temporarily unavailable.' },
      { status: 503, headers: PRIVATE_NO_STORE }
    );
  }

  let pointsToHold: number;
  let discountIls: number;
  if (upgradeSpec) {
    if (!account || account.balanceIls < upgradeSpec.creditsCostIls) {
      return NextResponse.json(
        { error: 'Insufficient Flight Points balance.' },
        { status: 409, headers: PRIVATE_NO_STORE }
      );
    }
    pointsToHold = upgradeSpec.creditsCostIls;
    discountIls = upgradeSpec.retailValueMinIls;
  } else {
    if (!account || account.balanceIls < REDEEM_MIN_POINTS) {
      return NextResponse.json(
        { error: 'Insufficient Flight Points balance.' },
        { status: 409, headers: PRIVATE_NO_STORE }
      );
    }

    const maxRedeemable = calculateMaxRedeemableIls({
      subtotalIls: basePriceIls,
      availableBalanceIls: account.balanceIls,
      isOffPeak,
      packageId,
      hasOtherOfferApplied: false,
    });
    if (maxRedeemable < REDEEM_MIN_ILS) {
      return NextResponse.json({ applied: false }, { headers: PRIVATE_NO_STORE });
    }
    if ((redeemIls ?? 0) > maxRedeemable) {
      return NextResponse.json(
        { error: 'Requested Flight Points exceed available balance or order cap.' },
        { status: 409, headers: PRIVATE_NO_STORE }
      );
    }
    pointsToHold = pointsRequiredForDirectRedeemIls(redeemIls!);
    discountIls = redeemIls!;
  }

  const holdId = crypto.randomUUID().slice(0, 16);
  let adjusted;
  try {
    adjusted = await adjustWixLoyaltyPoints({
      accountId: account.accountId,
      amount: -pointsToHold,
      description: formatLoyaltyHoldDescription(packageId, flightDate, holdId),
      idempotencyKey: `loyalty-claim:${authenticated.id}:${holdId}`,
      revision: account.revision,
      requireRevision: true,
    });
  } catch (error) {
    if (error instanceof WixLoyaltyUpstreamError && error.status === 409) {
      return NextResponse.json(
        { error: 'Your Flight Points balance changed. Please try again.' },
        { status: 409, headers: PRIVATE_NO_STORE }
      );
    }
    console.error('Crew Club claim point hold failed', error instanceof Error ? error.name : 'unknown');
    return NextResponse.json(
      { error: 'Crew Club redemption is temporarily unavailable.' },
      { status: 503, headers: PRIVATE_NO_STORE }
    );
  }

  try {
    const { fieldId, token } = await issueWixLoyaltyPricingClaimToken({
      packageId,
      serviceId,
      flightDate,
      discountIls,
      holdId,
      ...(upgradeId ? { upgradeId } : {}),
      identityContacts: [{ email: authenticated.email }],
      config,
    });
    return NextResponse.json(
      {
        applied: true,
        fieldId,
        token,
        discountIls,
        creditsChargedIls: pointsToHold,
        ...(upgradeId ? { upgradeId } : {}),
        remainingBalanceIls: adjusted.newBalanceIls,
      },
      { headers: PRIVATE_NO_STORE }
    );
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
          console.error(
            'Crew Club claim hold rollback failed',
            retryError instanceof Error ? retryError.name : 'unknown'
          );
        }
      } else {
        console.error(
          'Crew Club claim hold rollback failed',
          rollbackError instanceof Error ? rollbackError.name : 'unknown'
        );
      }
    }
    console.error('Crew Club claim minting failed', error instanceof Error ? error.name : 'unknown');
    return NextResponse.json(
      { error: 'Crew Club redemption is temporarily unavailable.' },
      { status: 503, headers: PRIVATE_NO_STORE }
    );
  }
}
