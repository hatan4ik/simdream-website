import 'server-only';

import { SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { getCertificateDesign, type GiftCardDesignId } from '@/lib/catalog/gift-card-designs';
import {
  giftCertificateAmount,
  giftCertificatePackageById,
  giftCertificatePackageIdForDuration,
  isGiftCertificateCode,
  parseGiftCertificateCodeDuration,
} from '@/lib/catalog/gift-voucher-packages';
import { resolvePublicSiteOrigin } from '@/lib/config/public-site-origin';
import type { Language } from '@/lib/i18n/languages';
import { localizeInternalHref } from '@/lib/i18n/locale-routing';
import { parseLedgerNoteTag } from './gift-certificate-codec';
import { queryPromoLedgerItems } from './promo-traceability-ledger';
import { verifyWixVoucherOrCouponCode } from './voucher-verify-server';

const VALID_REDEEM_CODE_RE = /^[A-Z0-9-]{4,32}$/;

interface PrintableGiftPassData {
  code: string;
  packageId: string;
  packageSlug: string;
  packageTitle: string;
  durationMinutes: number;
  amountIls: number;
  designId: GiftCardDesignId;
  hidePrice: boolean;
  recipientName: string;
  senderName: string;
  expiresAtIso?: string;
  qrTargetUrl: string;
  bookHref: string;
}

type GiftRedeemResolution =
  | { action: 'redirect'; href: string }
  | { action: 'pass'; pass: PrintableGiftPassData }
  | { action: 'inactive'; code: string }
  | { action: 'unavailable'; code: string }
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
 * Resolves a scanned `/r/[code]` QR redemption link against live Wix Coupons V2.
 * Strictly gated to `SDGC-*` Flight Gift Certificate codes so arbitrary promo or bearer
 * Gift Card codes never reach Wix APIs via `/r/[code]`.
 * - Active certificate → redirects straight to `/{lang}/book?package=<slug>&code=<CODE>`
 *   (or returns `{ action: 'pass' }` with recipient/sender display names and zero email/phone PII when `viewPass: true`).
 * - Redeemed / expired / revoked / unknown → renders a clear status screen before slot picking.
 * - Transient upstream outage → renders a retryable unavailable screen instead of redirecting unverified codes.
 */
export async function resolveGiftCertificateRedeemRedirect(
  rawCode: string,
  language: Language,
  options: { viewPass?: boolean; siteOrigin?: string } = {}
): Promise<GiftRedeemResolution> {
  const code = rawCode.trim().toUpperCase();
  if (!VALID_REDEEM_CODE_RE.test(code) || !isGiftCertificateCode(code)) {
    return { action: 'invalid' };
  }

  const inferredDuration = parseGiftCertificateCodeDuration(code);
  const inferredPackageId = inferredDuration ? giftCertificatePackageIdForDuration(inferredDuration) : null;

  try {
    const verified = await verifyWixVoucherOrCouponCode(code, undefined, { skipGiftCards: true });
    if (!verified) {
      return { action: 'inactive', code };
    }
    const resolvedPackageId = verified.scopedPackageId ?? inferredPackageId;
    const bookHref = buildBookingTargetHref(code, resolvedPackageId, language);
    if (!options.viewPass) {
      return { action: 'redirect', href: bookHref };
    }

    const passPackageId = resolvedPackageId ?? 'pkg-captain-60';
    const pkg = giftCertificatePackageById(passPackageId);
    let designId: GiftCardDesignId = getCertificateDesign(undefined).id;
    let hidePrice = false;
    let recipientName = '';
    let senderName = '';
    let expiresAtIso = verified.expiryDate;
    try {
      const ledgerRows = await queryPromoLedgerItems(
        { code: { $eq: code }, instrumentKind: { $eq: 'GIFT_CERTIFICATE' } },
        5
      );
      const row = ledgerRows[0]?.data;
      if (row) {
        const notes = String(row.notes ?? '');
        designId = getCertificateDesign(parseLedgerNoteTag(notes, 'design')).id;
        hidePrice = parseLedgerNoteTag(notes, 'hide') === '1';
        recipientName = String(row.customerName ?? '').trim();
        senderName = (parseLedgerNoteTag(notes, 'from') ?? String(row.referrerName ?? '')).trim();
        expiresAtIso = expiresAtIso ?? parseLedgerNoteTag(notes, 'expiresAt') ?? undefined;
      }
    } catch {
      // Non-fatal: still render the live printable Boarding Pass with verified coupon metadata.
    }

    const packageSlug = packageSlugForId(passPackageId) ?? 'captains-command-60';
    return {
      action: 'pass',
      pass: {
        code,
        packageId: passPackageId,
        packageSlug,
        packageTitle: pkg?.title ?? passPackageId,
        durationMinutes: pkg?.durationMinutes ?? inferredDuration ?? 60,
        amountIls: pkg ? giftCertificateAmount(pkg) : 0,
        designId,
        hidePrice,
        recipientName,
        senderName,
        ...(expiresAtIso ? { expiresAtIso } : {}),
        qrTargetUrl: `${resolvePublicSiteOrigin(options.siteOrigin)}${localizeInternalHref(`/r/${encodeURIComponent(code)}`, language)}`,
        bookHref,
      },
    };
  } catch {
    return { action: 'unavailable', code };
  }
}
