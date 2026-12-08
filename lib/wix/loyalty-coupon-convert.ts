import 'server-only';

import { z } from 'zod';
import {
  PLAN_VOUCHER_CONVERSION_TIERS,
  PLAN_VOUCHER_MIN_ORDER_ILS,
  PROMOCODE_CONVERSION_TIERS,
  PROMOCODE_MIN_ORDER_ILS,
} from '@/lib/loyalty/loyalty-rules';
import {
  adjustWixLoyaltyPoints,
  formatTaggedLoyaltyDescription,
  getWixLoyaltyAccountByContactId,
} from './loyalty';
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

export type LoyaltyVoucherScope = 'flight' | 'plan';

export interface ConvertLoyaltyCouponResult {
  code: string;
  amountIls: 200 | 800;
  scope: LoyaltyVoucherScope;
  minOrderIls: number;
  remainingBalanceIls: number;
}

interface ResolvedVoucherSpec {
  scope: LoyaltyVoucherScope;
  amountIls: 200 | 800;
  codePrefix: 'CREW-' | 'CREW-PLAN-';
  couponName: string;
  minOrderIls: number;
  wixNamespace: 'bookings' | 'pricingPlans';
  ledgerLabel: string;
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

export class WixLoyaltyDuplicateConversionError extends WixLoyaltyConversionError {
  readonly code = 'duplicate-request' as const;
  constructor(message = 'This voucher conversion request has already been processed.') {
    super(message, 409);
    this.name = 'WixLoyaltyDuplicateConversionError';
  }
}

async function conversionIdempotencyTag(reqKey: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(reqKey));
  const shortHex = Array.from(new Uint8Array(digest).slice(0, 6), (b) => b.toString(16).padStart(2, '0')).join('');
  return `[conv:${shortHex}]`;
}

function resolveVoucherSpec(scope: LoyaltyVoucherScope, amountIls: number): ResolvedVoucherSpec {
  if (scope === 'plan') {
    if (!(PLAN_VOUCHER_CONVERSION_TIERS as readonly number[]).includes(amountIls)) {
      throw new WixLoyaltyConversionError('Unsupported Crew Club Flight Track voucher conversion tier.', 400);
    }
    return {
      scope: 'plan',
      amountIls: amountIls as 800,
      codePrefix: 'CREW-PLAN-',
      couponName: `SimDream Crew Club ₪${amountIls} Flight Track Voucher`,
      minOrderIls: PLAN_VOUCHER_MIN_ORDER_ILS,
      wixNamespace: 'pricingPlans',
      ledgerLabel: `SimDream Crew Club ₪${amountIls} Flight Track voucher`,
    };
  }
  if (scope === 'flight') {
    if (!(PROMOCODE_CONVERSION_TIERS as readonly number[]).includes(amountIls)) {
      throw new WixLoyaltyConversionError('Unsupported Crew Club Flight voucher conversion tier.', 400);
    }
    return {
      scope: 'flight',
      amountIls: amountIls as 200,
      codePrefix: 'CREW-',
      couponName: `SimDream Crew Club ₪${amountIls} Flight Voucher`,
      minOrderIls: PROMOCODE_MIN_ORDER_ILS,
      wixNamespace: 'bookings',
      ledgerLabel: `SimDream Crew Club ₪${amountIls} voucher`,
    };
  }
  throw new WixLoyaltyConversionError('Unsupported Crew Club voucher scope.', 400);
}

function generateCrewCouponCode(prefix: 'CREW-' | 'CREW-PLAN-'): string {
  const bytes = new Uint8Array(COUPON_RANDOM_LENGTH);
  crypto.getRandomValues(bytes);
  let suffix = '';
  for (const byte of bytes) {
    suffix += COUPON_ALPHABET[byte & 31];
  }
  return `${prefix}${suffix}`;
}

async function createWixLoyaltyCoupon(
  code: string,
  spec: ResolvedVoucherSpec,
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
          name: spec.couponName,
          code,
          // Wix Coupons V2 requires `startTime` (epoch ms string) and strictly allows EITHER
          // `scope` OR `minimumSubtotal` (never both). Every SimDream booking is >= ₪450 and
          // every Flight Track plan is >= ₪2,565, so scoping by namespace enforces both floors.
          startTime: String(Date.now()),
          moneyOffAmount: spec.amountIls,
          usageLimit: 1,
          limitPerCustomer: 1,
          limitedToOneItem: true,
          ...(spec.scope === 'plan' ? { appliesToSubscriptions: true } : {}),
          active: true,
          scope: { namespace: spec.wixNamespace },
        },
      }),
    });
  } catch {
    throw new WixLoyaltyConversionError('Wix coupon creation request failed.', 502);
  }

  if (response.status === 401 && !forceRefresh) {
    invalidateManagedWixAppToken();
    return createWixLoyaltyCoupon(code, spec, true);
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
 * Atomically converts Crew Club Flight Credits into a single-use, transferable,
 * never-expiring Wix coupon:
 * - `scope: 'flight'` (default): ₪200 Wix Bookings coupon (`CREW-XXXXXXXX`, min ₪450).
 * - `scope: 'plan'`: ₪800 Wix Pricing Plans coupon (`CREW-PLAN-XXXXXXXX`, min ₪2,500).
 * Rolls back deducted points if coupon minting fails for any reason.
 */
export async function convertWixLoyaltyCreditsToCoupon(input: {
  memberId: string;
  contactId: string;
  amountIls: number;
  scope?: LoyaltyVoucherScope;
  idempotencyKey?: string;
}): Promise<ConvertLoyaltyCouponResult> {
  const spec = resolveVoucherSpec(input.scope ?? 'flight', input.amountIls);

  const account = await getWixLoyaltyAccountByContactId(input.contactId, { strict: true, maxPages: 4 });
  if (!account || account.balanceIls < spec.amountIls) {
    throw new WixLoyaltyInsufficientBalanceError();
  }

  const reqKey = input.idempotencyKey?.trim() || crypto.randomUUID();
  const convTag = await conversionIdempotencyTag(reqKey);
  if (input.idempotencyKey?.trim() && account.transactions.some((tx) => tx.description.includes(convTag))) {
    throw new WixLoyaltyDuplicateConversionError();
  }

  const adjusted = await adjustWixLoyaltyPoints({
    accountId: account.accountId,
    amount: -spec.amountIls,
    description: formatTaggedLoyaltyDescription(`${spec.ledgerLabel} conversion`, convTag),
    idempotencyKey: `convert-coupon:${input.memberId}:${reqKey}`,
    ...(account.revision !== undefined ? { revision: account.revision } : {}),
  });

  const code = generateCrewCouponCode(spec.codePrefix);
  try {
    await createWixLoyaltyCoupon(code, spec);
  } catch (error) {
    try {
      await adjustWixLoyaltyPoints({
        accountId: account.accountId,
        amount: spec.amountIls,
        description: formatTaggedLoyaltyDescription(`${spec.ledgerLabel} conversion rollback`, convTag),
        idempotencyKey: `convert-coupon-rollback:${input.memberId}:${reqKey}`,
        ...(adjusted.revision !== undefined ? { revision: adjusted.revision } : {}),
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
    amountIls: spec.amountIls,
    scope: spec.scope,
    minOrderIls: spec.minOrderIls,
    remainingBalanceIls: adjusted.newBalanceIls,
  };
}
