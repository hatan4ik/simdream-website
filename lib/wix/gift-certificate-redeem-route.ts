import 'server-only';

import { SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import {
  giftCertificatePackageIdForDuration,
  isGiftCertificateCode,
  parseGiftCertificateCodeDuration,
} from '@/lib/catalog/gift-voucher-packages';
import type { Language } from '@/lib/i18n/languages';
import { localizeInternalHref } from '@/lib/i18n/locale-routing';
import { verifyWixVoucherOrCouponCode } from './voucher-verify-server';

const VALID_REDEEM_CODE_RE = /^[A-Z0-9-]{4,32}$/;

export type GiftRedeemResolution =
  | { action: 'redirect'; href: string }
  | { action: 'inactive'; code: string }
  | { action: 'invalid' };

function packageSlugForId(packageId: string | null | undefined): string | undefined {
  if (!packageId) return undefined;
  return SIMULATOR_PACKAGES.find((pkg) => pkg.id === packageId || pkg.slug === packageId)?.slug;
}

function buildBookingTargetHref(code: string, packageId: string | null | undefined, language: Language): string {
  const params = new URLSearchParams();
  const slug = packageSlugForId(packageId);
  if (slug) params.set('package', slug);
  params.set('code', code);
  return localizeInternalHref(`/book?${params.toString()}`, language);
}

/**
 * Resolves a scanned `/r/[code]` QR redemption link against live Wix Coupons V2 / Gift Cards V1.
 * - Active certificate → redirects straight to `/{lang}/book?package=<slug>&code=<CODE>`.
 * - Redeemed / expired / revoked / unknown → renders a clear status screen before slot picking.
 * - Transient upstream outage → falls through to `/book` with package inferred from `SDGC-<DUR>-*`
 *   so checkout's own authoritative Wix validation still runs.
 */
export async function resolveGiftCertificateRedeemRedirect(
  rawCode: string,
  language: Language
): Promise<GiftRedeemResolution> {
  const code = rawCode.trim().toUpperCase();
  if (!VALID_REDEEM_CODE_RE.test(code)) {
    return { action: 'invalid' };
  }

  const inferredDuration = isGiftCertificateCode(code) ? parseGiftCertificateCodeDuration(code) : null;
  const inferredPackageId = inferredDuration ? giftCertificatePackageIdForDuration(inferredDuration) : null;

  try {
    const verified = await verifyWixVoucherOrCouponCode(code);
    if (!verified) {
      return { action: 'inactive', code };
    }
    const resolvedPackageId =
      verified.kind === 'wix-coupon' && verified.scopedPackageId
        ? verified.scopedPackageId
        : inferredPackageId;
    return {
      action: 'redirect',
      href: buildBookingTargetHref(code, resolvedPackageId, language),
    };
  } catch {
    // Graceful fallback during temporary Wix read outage: carry the code into /book where
    // cart-level Wix validation remains the final pricing authority.
    return {
      action: 'redirect',
      href: buildBookingTargetHref(code, inferredPackageId, language),
    };
  }
}
