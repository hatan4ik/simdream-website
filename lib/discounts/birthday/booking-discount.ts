import { parseIsoDate } from './civil-date';
import { DEFAULT_BIRTHDAY_POLICY, getBirthdayDiscountPercent, type BirthdayPolicy } from './constants';
import { getBirthdayPackageEligibility, type BirthdayPackageBlockReason } from './eligibility';
import { evaluateBirthdayDiscount, type BirthdayDateError, type BirthdayReason } from './evaluate';
import { applyBirthdayDiscount } from './money';

export const WIX_PATH_CAN_ENFORCE_BIRTHDAY_DISCOUNT = false;

interface BirthdayCapabilityOptions {
  wixAuthoritative?: boolean;
  wixPathCanEnforce?: boolean;
}

/** True when the active checkout path can enforce the birthday discount server-side. */
export function isBirthdayDiscountEnforceableOnActivePath({
  wixAuthoritative = false,
  wixPathCanEnforce = WIX_PATH_CAN_ENFORCE_BIRTHDAY_DISCOUNT,
}: BirthdayCapabilityOptions = {}): boolean {
  return wixAuthoritative ? wixPathCanEnforce : true;
}

export interface BirthdayMonthDay {
  month: number;
  day: number;
}

/** Data minimisation: strips the birth year after validation so only month/day may be stored. */
export function toBirthdayMonthDay(birthDate: string): BirthdayMonthDay | null {
  const parsed = parseIsoDate(birthDate);
  return parsed ? { month: parsed.month, day: parsed.day } : null;
}

export type BookingBirthdayBlock = BirthdayPackageBlockReason | 'checkout_path';

export interface BookingBirthdayInput {
  birthDate: string;
  flightDate: string;
  packageId: string;
  subtotalIls: number;
  isSubscriptionRedemption?: boolean;
  wixAuthoritative?: boolean;
  today?: string;
  policy?: BirthdayPolicy;
}

type BookingBirthdayResult =
  | { ok: false; error: BirthdayDateError }
  | {
      ok: true;
      applied: boolean;
      reason: BirthdayReason;
      blockedBy?: BookingBirthdayBlock;
      birthday: BirthdayMonthDay;
      percent: number;
      subtotalIls: number;
      discountIls: number;
      totalIls: number;
    };

/** Validates the pilot's birth date, decides eligibility, and prices the birthday discount in whole shekels. */
export function resolveBookingBirthday(input: BookingBirthdayInput): BookingBirthdayResult {
  const policy = input.policy ?? DEFAULT_BIRTHDAY_POLICY;
  const evaluation = evaluateBirthdayDiscount(
    { birthDate: input.birthDate, flightDate: input.flightDate, today: input.today },
    policy
  );
  const birthday = toBirthdayMonthDay(input.birthDate);
  if (!evaluation.valid || !birthday) {
    return { ok: false, error: evaluation.error ?? 'invalid_birth_date' };
  }

  const packageEligibility = getBirthdayPackageEligibility(input.packageId, {
    isSubscriptionRedemption: input.isSubscriptionRedemption,
  });
  const enforceable = isBirthdayDiscountEnforceableOnActivePath({ wixAuthoritative: input.wixAuthoritative });

  let blockedBy: BookingBirthdayBlock | undefined;
  if (evaluation.eligible) {
    if (!packageEligibility.applicable && packageEligibility.reason !== 'ok') blockedBy = packageEligibility.reason;
    else if (!enforceable) blockedBy = 'checkout_path';
  }

  const applied = evaluation.eligible && blockedBy === undefined;
  const packagePercent = input.policy ? evaluation.percent : getBirthdayDiscountPercent(input.packageId);
  const price = applyBirthdayDiscount(input.subtotalIls, applied ? packagePercent : 0);
  return {
    ok: true,
    applied,
    reason: evaluation.reason,
    blockedBy,
    birthday,
    percent: price.percent,
    subtotalIls: price.subtotalIls,
    discountIls: price.discountIls,
    totalIls: price.totalIls,
  };
}
