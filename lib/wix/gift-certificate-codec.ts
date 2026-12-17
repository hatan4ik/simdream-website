import {
  giftCertificateAmount,
  giftCertificatePackageById,
  type GiftCertificatePackageId,
} from '@/lib/catalog/gift-voucher-packages';

const CROCKFORD_BASE32 = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
const GIFT_CERT_NOTE_PREFIX = 'GiftCert[';

export interface GiftCertificateOrderMeta {
  packageId?: GiftCertificatePackageId;
  designId?: string;
  hidePrice: boolean;
  language?: string;
  recipientName?: string;
  recipientEmail?: string;
  senderName?: string;
  senderEmail?: string;
  personalMessage?: string;
}

export interface MemberGiftCertificateRecord {
  id: string;
  code: string;
  packageId?: string;
  durationMinutes?: number;
  status: 'ISSUED' | 'REDEEMED' | 'REVERSED';
  recipientName?: string;
  expiresAtIso?: string;
  createdAt: string;
  orderNumber?: string;
}

/**
 * Generates a high-entropy, human-readable Flight Gift Certificate coupon code
 * (`SDGC-<DUR>-<8-CHAR>` using unambiguous Crockford Base32, ~40 bits entropy).
 */
export function generateGiftCertificateCode(durationMinutes: number): string {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  let suffix = '';
  for (const byte of bytes) {
    suffix += CROCKFORD_BASE32[byte % CROCKFORD_BASE32.length];
  }
  return `SDGC-${Math.round(durationMinutes)}-${suffix}`;
}

/**
 * Encodes compact, URL-safe Gift Certificate personalization metadata into `buyerNote`
 * so Wix eCommerce preserves it verbatim onto `order.buyerNote` for `ORDER_PAID` fulfillment.
 */
export function encodeGiftCertificateOrderNote(meta: GiftCertificateOrderMeta): string {
  const params = new URLSearchParams();
  if (meta.packageId) params.set('pkg', meta.packageId);
  if (meta.designId) params.set('design', meta.designId);
  if (meta.hidePrice) params.set('hide', '1');
  if (meta.language) params.set('lang', meta.language);
  if (meta.recipientName?.trim()) params.set('toName', meta.recipientName.trim().slice(0, 80));
  if (meta.recipientEmail?.trim()) params.set('toEmail', meta.recipientEmail.trim().slice(0, 120));
  if (meta.senderName?.trim()) params.set('fromName', meta.senderName.trim().slice(0, 80));
  if (meta.senderEmail?.trim()) params.set('fromEmail', meta.senderEmail.trim().slice(0, 120));
  if (meta.personalMessage?.trim()) params.set('msg', meta.personalMessage.trim().slice(0, 200));
  return `${GIFT_CERT_NOTE_PREFIX}${params.toString()}]`;
}

/** Extracts structured Gift Certificate metadata previously embedded in `order.buyerNote`. */
export function parseGiftCertificateOrderNote(buyerNote: string | undefined): GiftCertificateOrderMeta | null {
  if (!buyerNote) return null;
  const start = buyerNote.indexOf(GIFT_CERT_NOTE_PREFIX);
  if (start < 0) return null;
  const end = buyerNote.indexOf(']', start + GIFT_CERT_NOTE_PREFIX.length);
  if (end < 0) return null;
  const params = new URLSearchParams(buyerNote.slice(start + GIFT_CERT_NOTE_PREFIX.length, end));
  const matchedPkg = giftCertificatePackageById(params.get('pkg')?.trim());
  return {
    ...(matchedPkg ? { packageId: matchedPkg.id as GiftCertificatePackageId } : {}),
    ...(params.get('design')?.trim() ? { designId: params.get('design')!.trim() } : {}),
    hidePrice: params.get('hide') === '1',
    ...(params.get('lang')?.trim() ? { language: params.get('lang')!.trim() } : {}),
    ...(params.get('toName')?.trim() ? { recipientName: params.get('toName')!.trim() } : {}),
    ...(params.get('toEmail')?.trim() ? { recipientEmail: params.get('toEmail')!.trim() } : {}),
    ...(params.get('fromName')?.trim() ? { senderName: params.get('fromName')!.trim() } : {}),
    ...(params.get('fromEmail')?.trim() ? { senderEmail: params.get('fromEmail')!.trim() } : {}),
    ...(params.get('msg')?.trim() ? { personalMessage: params.get('msg')!.trim() } : {}),
  };
}

export function parseLedgerNoteTag(notes: string | undefined, key: string): string | undefined {
  if (!notes) return undefined;
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = new RegExp(`(?:^|[;|]\\s*)${escaped}:([^;|]+)`, 'i').exec(notes);
  return match?.[1]?.trim() || undefined;
}

/** Projects member Flight Gift Certificates into `/dashboard` wallet voucher rows. */
export function toMemberGiftCertificateVouchers(certs: readonly MemberGiftCertificateRecord[]) {
  return certs.map((cert) => {
    const pkg = giftCertificatePackageById(cert.packageId);
    return {
      id: cert.id,
      code: cert.code,
      name: pkg ? `Flight Gift Certificate (${pkg.durationMinutes}m)` : 'Flight Gift Certificate',
      amountIls: pkg ? giftCertificateAmount(pkg) : 0,
      scope: 'flight' as const,
      status:
        cert.status === 'ISSUED'
          ? ('ACTIVE' as const)
          : cert.status === 'REDEEMED'
            ? ('APPLIED' as const)
            : ('ARCHIVED' as const),
      createdAt: cert.createdAt,
      ...(cert.packageId ? { packageId: cert.packageId } : {}),
    };
  });
}
