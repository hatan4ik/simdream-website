import type { SimulatorPackage } from '@/types';
import { SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { israelWallClock } from '@/lib/scheduler/israel-clock';

/**
 * Named gift certificates are deliberately limited to the public duration ladder.
 * Keep the order here so the voucher chooser cannot drift away from the catalogue.
 */
export const GIFT_CERTIFICATE_PACKAGE_IDS = [
  'pkg-discovery-30',
  'pkg-captain-60',
  'pkg-ultimate-90',
  'pkg-grand-120',
] as const;

export type GiftCertificatePackageId = (typeof GIFT_CERTIFICATE_PACKAGE_IDS)[number];

const DEFAULT_GIFT_CERTIFICATE_PACKAGE_ID: GiftCertificatePackageId = 'pkg-captain-60';

function isGiftCertificatePackageId(packageId: string): packageId is GiftCertificatePackageId {
  return (GIFT_CERTIFICATE_PACKAGE_IDS as readonly string[]).includes(packageId);
}

/** A voucher must cover every valid departure for the selected package. */
export function giftCertificateAmount(pkg: Pick<SimulatorPackage, 'priceIls' | 'primeTimePriceIls'>): number {
  return pkg.primeTimePriceIls ?? pkg.priceIls;
}

export function giftCertificatePackageById(packageId: string | undefined): SimulatorPackage | undefined {
  if (!packageId || !isGiftCertificatePackageId(packageId)) return undefined;
  return SIMULATOR_PACKAGES.find((pkg) => pkg.id === packageId);
}

const defaultGiftCertificatePackage = giftCertificatePackageById(DEFAULT_GIFT_CERTIFICATE_PACKAGE_ID);
if (!defaultGiftCertificatePackage) {
  throw new Error(`Default gift certificate package is missing: ${DEFAULT_GIFT_CERTIFICATE_PACKAGE_ID}`);
}

export const DEFAULT_GIFT_CERTIFICATE_AMOUNT = giftCertificateAmount(defaultGiftCertificatePackage);

/** Preview boarding-pass code matching the live Wix Coupons V2 format (`SDGC-<DUR>-<8-CHAR>`). */
export function giftCertificatePreviewCode(durationMinutes: number | undefined): string {
  const dur = durationMinutes && Number.isFinite(durationMinutes) ? Math.round(durationMinutes) : 60;
  return `SDGC-${dur}-PREVIEW`;
}

/** Extracts the embedded flight duration (`30|60|90|120`) from an `SDGC-<DUR>-<8-CHAR>` code. */
export function parseGiftCertificateCodeDuration(rawCode: string): number | null {
  const match = /^SDGC-(30|60|90|120)-[A-Z0-9]{6,12}$/i.exec(rawCode.trim());
  return match ? Number(match[1]) : null;
}

/** True when a customer-entered code follows SimDream's Flight Gift Certificate prefix (`SDGC-`). */
export function isGiftCertificateCode(rawCode: string): boolean {
  return /^SDGC-/i.test(rawCode.trim());
}

/** Calculates the 2-year validity date (`YYYY-MM-DD`) in Israel time from `now` (Feb 29 clamps to Feb 28). */
export function giftCertificateValidityDateYmd(now = new Date()): string {
  const { year, month, day } = israelWallClock(now);
  const targetYear = year + 2;
  const lastDayOfMonth = new Date(Date.UTC(targetYear, month, 0)).getUTCDate();
  const clampedDay = Math.min(day, lastDayOfMonth);
  return `${String(targetYear).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(clampedDay).padStart(2, '0')}`;
}

/** Resolves the Flight Gift Certificate package ID from an embedded duration (`30|60|90|120`). */
export function giftCertificatePackageIdForDuration(durationMinutes: number): GiftCertificatePackageId | null {
  switch (durationMinutes) {
    case 30: return 'pkg-discovery-30';
    case 60: return 'pkg-captain-60';
    case 90: return 'pkg-ultimate-90';
    case 120: return 'pkg-grand-120';
    default: return null;
  }
}

/**
 * Applies the canonical certificate order to either the source catalogue or its
 * localized projection. Missing packages are a programming error, not a UI fallback.
 */
export function orderGiftCertificatePackages<T extends Pick<SimulatorPackage, 'id'>>(packages: readonly T[]): T[] {
  return GIFT_CERTIFICATE_PACKAGE_IDS.map((packageId) => {
    const pkg = packages.find((candidate) => candidate.id === packageId);
    if (!pkg) throw new Error(`Gift certificate package is missing from the catalogue: ${packageId}`);
    return pkg;
  });
}
