import 'server-only';

import { z } from 'zod';
import { PROMOCODE_CONVERSION_TIERS, PROMOCODE_MIN_ORDER_ILS } from '@/lib/loyalty/loyalty-rules';
import { adjustWixLoyaltyPoints, getWixLoyaltyAccountByContactId } from './loyalty';
import {
  getManagedWixAppCredentials,
  getManagedWixAppToken,
  invalidateManagedWixAppToken,
  WixManagedAppAuthError,
} from './managed-app-auth';

const WIX_COUPONS_CREATE_URL = 'https://www.wixapis.com/stores/v2/coupons';
const COUPON_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 32 chars (power of 2 → zero modulo bias)
const COUPON_RANDOM_LENGTH = 8;

const createCouponResponseSchema = z
  .object({
    id: z.string().optional(),
    coupon: z.unknown().optional(),
  })
  .loose();

export interface ConvertLoyaltyCouponResult {
  code: string;
  amountIls: 100 | 200 | 300;
  minOrderIls: number;
  remainingBalanceIls: number;
}

export class WixLoyaltyInsufficientBalanceError extends Error {
  constructor(message = 'Insufficient Flight Credits for this voucher tier.') {
    super(message);
    this.name = 'WixLoyaltyInsufficientBalanceError';
  }
}

export class WixLoyaltyConversionError extends Error {
  constructor(
    message: string,
    readonly status?: number
  ) {
    super(message);
    this.name = 'WixLoyaltyConversionError';
  }
}

function generateCrewCouponCode(): string {
  const bytes = new Uint8Array(COUPON_RANDOM_LENGTH);
  crypto.getRandomValues(bytes);
  let suffix = '';
  for (const byte of bytes) {
    suffix += COUPON_ALPHABET[byte & 31];
  }
  return `CREW-${suffix}`;
}

async function createWixBookingsCoupon(
  code: string,
  amountIls: 100 | 200 | 300,
  forceRefresh = false
): Promise<void> {
  const creds = getManagedWixAppCredentials();
  if (!creds) {
    throw new WixLoyaltyConversionError('Wix managed app credentials are required to mint Crew Club coupons.', 503);
  }
  let token: string;
  try {
    token = await getManagedWixAppToken(creds, forceRefresh);
  } catch (error) {
    if (error instanceof WixManagedAppAuthError) {
      throw new WixLoyaltyConversionError(error.message, error.status);
    }
    throw new WixLoyaltyConversionError('Wix coupon authentication failed.', 503);
  }

  let response: Response;
  try {
    // Deliberately no abort timeout on mutating coupon creation POST.
    response = await fetch(WIX_COUPONS_CREATE_URL, {
      method: 'POST',
      headers: {
        Authorization: token,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        specification: {
          name: `SimDream Crew Club ₪${amountIls} Flight Voucher`,
          code,
          moneyOffAmount: amountIls,
          minimumSubtotal: PROMOCODE_MIN_ORDER_ILS,
          usageLimit: 1,
          limitPerCustomer: 1,
          limitedToOneItem: false,
          active: true,
          scope: { namespace: 'bookings' },
        },
      }),
    });
  } catch {
    throw new WixLoyaltyConversionError('Wix coupon creation request failed.', 502);
  }

  if (response.status === 401 && !forceRefresh) {
    invalidateManagedWixAppToken();
    return createWixBookingsCoupon(code, amountIls, true);
  }
  if (!response.ok) {
    throw new WixLoyaltyConversionError(`Wix coupon creation returned HTTP ${response.status}.`, response.status);
  }

  try {
    createCouponResponseSchema.parse(await response.json());
  } catch {
    throw new WixLoyaltyConversionError('Wix coupon creation returned a malformed payload.', 502);
  }
}

/**
 * Atomically converts Crew Club Flight Credits (₪100 / ₪200 / ₪300) into a single-use,
 * transferable, never-expiring Wix Bookings coupon (`CREW-XXXXXXXX`).
 * Rolls back deducted points if coupon minting fails for any reason.
 */
export async function convertWixLoyaltyCreditsToCoupon(input: {
  memberId: string;
  contactId: string;
  amountIls: 100 | 200 | 300;
  idempotencyKey?: string;
}): Promise<ConvertLoyaltyCouponResult> {
  if (!(PROMOCODE_CONVERSION_TIERS as readonly number[]).includes(input.amountIls)) {
    throw new WixLoyaltyConversionError('Unsupported Crew Club voucher conversion tier.', 400);
  }

  const account = await getWixLoyaltyAccountByContactId(input.contactId);
  if (!account || account.balanceIls < input.amountIls) {
    throw new WixLoyaltyInsufficientBalanceError();
  }

  const reqKey = input.idempotencyKey?.trim() || crypto.randomUUID();
  const adjusted = await adjustWixLoyaltyPoints({
    accountId: account.accountId,
    amount: -input.amountIls,
    description: `SimDream Crew Club ₪${input.amountIls} voucher conversion`,
    idempotencyKey: `convert-coupon:${input.memberId}:${reqKey}`,
    ...(account.revision ? { revision: account.revision } : {}),
  });

  const code = generateCrewCouponCode();
  try {
    await createWixBookingsCoupon(code, input.amountIls);
  } catch (error) {
    try {
      await adjustWixLoyaltyPoints({
        accountId: account.accountId,
        amount: input.amountIls,
        description: `SimDream Crew Club ₪${input.amountIls} voucher conversion rollback`,
        idempotencyKey: `convert-coupon-rollback:${input.memberId}:${reqKey}`,
        ...(adjusted.revision ? { revision: adjusted.revision } : {}),
      });
    } catch (rollbackError) {
      console.error(
        'Crew Club coupon conversion rollback failed',
        rollbackError instanceof Error ? rollbackError.name : 'unknown'
      );
    }
    if (error instanceof WixLoyaltyConversionError) throw error;
    throw new WixLoyaltyConversionError('Failed to mint Crew Club voucher coupon.', 503);
  }

  return {
    code,
    amountIls: input.amountIls,
    minOrderIls: PROMOCODE_MIN_ORDER_ILS,
    remainingBalanceIls: adjusted.newBalanceIls,
  };
}
