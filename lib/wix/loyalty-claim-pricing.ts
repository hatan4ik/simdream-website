import 'server-only';

import { FLIGHT_ADDONS, SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import type { SimulatorPackage } from '@/types';
import { WIX_ADDON_PRODUCT_IDS } from './catalog';
import { WIX_NATIVE_ADDON_ENTRIES } from './native-addons';

type MoneyLikeValue = number | string | { amount?: number | string };

const ADDON_PRICE_BY_SIMDREAM_ID = new Map<string, number>(
  FLIGHT_ADDONS.map((addon) => [addon.id, addon.priceIls])
);

const ADDON_PRICE_BY_ANY_ID = new Map<string, number>();
for (const addon of FLIGHT_ADDONS) {
  ADDON_PRICE_BY_ANY_ID.set(addon.id, addon.priceIls);
}
for (const [simdreamId, nativeEntry] of Object.entries(WIX_NATIVE_ADDON_ENTRIES)) {
  const price = ADDON_PRICE_BY_SIMDREAM_ID.get(simdreamId);
  if (price !== undefined) ADDON_PRICE_BY_ANY_ID.set(nativeEntry.id, price);
}
for (const [simdreamId, storeProductId] of Object.entries(WIX_ADDON_PRODUCT_IDS)) {
  const price = ADDON_PRICE_BY_SIMDREAM_ID.get(simdreamId);
  if (price !== undefined && storeProductId) ADDON_PRICE_BY_ANY_ID.set(storeProductId, price);
}

function parseNonNegativeMoney(value: unknown): number | undefined {
  if (value === undefined || value === null) return undefined;
  const raw = typeof value === 'object' ? (value as { amount?: unknown }).amount : value;
  const num = typeof raw === 'number' ? raw : typeof raw === 'string' && raw.trim() ? Number(raw) : NaN;
  return Number.isFinite(num) && num >= 0 ? Math.round(num) : undefined;
}

function parseAddOnQuantity(value: unknown): number | null {
  if (value === undefined || value === null) return 1;
  const num = typeof value === 'number' ? value : typeof value === 'string' && value.trim() ? Number(value) : NaN;
  return Number.isInteger(num) && num >= 1 ? num : null;
}

/**
 * Computes the exact undiscounted ILS total for Wix `booking.bookedAddOns` using explicit
 * payload prices (if present) or SimDream's authoritative add-on catalog (by Wix native add-on ID,
 * Wix Stores product ID, or SimDream add-on ID). Returns `null` if any booked add-on cannot be
 * priced reliably so callers fail safe instead of misclassifying a discounted booking.
 */
function resolveBookedAddOnsTotalIls(bookedAddOns: readonly unknown[] | undefined): number | null {
  if (!bookedAddOns || bookedAddOns.length === 0) return 0;
  let totalIls = 0;

  for (const rawEntry of bookedAddOns) {
    if (!rawEntry || typeof rawEntry !== 'object') return null;
    const entry = rawEntry as {
      id?: unknown;
      _id?: unknown;
      addOnId?: unknown;
      quantity?: unknown;
      totalPrice?: MoneyLikeValue;
      price?: MoneyLikeValue;
      unitPrice?: MoneyLikeValue;
      priceDetails?: { price?: MoneyLikeValue; totalPrice?: MoneyLikeValue };
    };

    const explicitTotal =
      parseNonNegativeMoney(entry.totalPrice) ?? parseNonNegativeMoney(entry.priceDetails?.totalPrice);
    if (explicitTotal !== undefined) {
      totalIls += explicitTotal;
      continue;
    }

    const quantity = parseAddOnQuantity(entry.quantity);
    if (quantity === null) return null;

    const explicitUnit =
      parseNonNegativeMoney(entry.price) ??
      parseNonNegativeMoney(entry.unitPrice) ??
      parseNonNegativeMoney(entry.priceDetails?.price);
    if (explicitUnit !== undefined) {
      totalIls += explicitUnit * quantity;
      continue;
    }

    const rawId = [entry.id, entry._id, entry.addOnId].find(
      (candidate): candidate is string => typeof candidate === 'string' && candidate.trim().length > 0
    );
    const catalogPrice = rawId ? ADDON_PRICE_BY_ANY_ID.get(rawId.trim()) : undefined;
    if (catalogPrice === undefined) return null;
    totalIls += catalogPrice * quantity;
  }

  return totalIls;
}

/**
 * Returns true when a confirmed booking carrying a signed loyalty claim actually paid the exact
 * undiscounted full price (package base/prime price + booked add-ons), proving no Crew Club
 * discount or Cockpit Perk was applied (e.g., contact mismatch or peer hold replay).
 */
export function isUnappliedLoyaltyClaim(input: {
  claim: { promoKind?: string; packageId?: string; upgradeId?: string };
  paidPriceIls: number | undefined;
  pkg: SimulatorPackage | undefined;
  quantity?: number;
  bookedAddOns?: readonly unknown[];
}): boolean {
  const { claim, paidPriceIls, pkg, bookedAddOns } = input;
  if ((claim.promoKind && claim.promoKind !== 'loyalty') || paidPriceIls === undefined) return false;
  const targetPkg = pkg ?? (claim.packageId ? SIMULATOR_PACKAGES.find((c) => c.id === claim.packageId) : undefined);
  if (!targetPkg) return false;

  const addOnsTotalIls = resolveBookedAddOnsTotalIls(bookedAddOns);
  if (addOnsTotalIls === null) return false;

  // Add-on-backed Cockpit Perks (`extra_jumpseat`, `offpeak_module`) offset an add-on's price, so
  // when `bookedAddOns` is omitted from the booking payload, paying `pkg.priceIls` is ambiguous
  // with `(base - perk) + addon = base`. Require resolved add-ons before classifying as unapplied.
  if ((claim.upgradeId === 'extra_jumpseat' || claim.upgradeId === 'offpeak_module') && addOnsTotalIls <= 0) {
    return false;
  }

  const qty = Math.max(1, input.quantity ?? 1);
  const expectedStandardIls = targetPkg.priceIls * qty + addOnsTotalIls;
  const expectedPrimeIls = (targetPkg.primeTimePriceIls ?? targetPkg.priceIls) * qty + addOnsTotalIls;
  return paidPriceIls === expectedStandardIls || paidPriceIls === expectedPrimeIls;
}
