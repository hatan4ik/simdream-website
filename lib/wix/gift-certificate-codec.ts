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

/** Formats 8 bytes as an unambiguous Crockford Base32 `SDGC-<DUR>-<8-CHAR>` code. */
export function formatGiftCertificateCodeFromBytes(durationMinutes: number, bytes: Uint8Array): string {
  let suffix = '';
  for (let i = 0; i < 8; i++) {
    suffix += CROCKFORD_BASE32[(bytes[i] ?? 0) % CROCKFORD_BASE32.length];
  }
  return `SDGC-${Math.round(durationMinutes)}-${suffix}`;
}

/**
 * Generates a high-entropy, human-readable Flight Gift Certificate coupon code
 * (`SDGC-<DUR>-<8-CHAR>` using unambiguous Crockford Base32, ~40 bits entropy).
 */
export function generateGiftCertificateCode(durationMinutes: number): string {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  return formatGiftCertificateCodeFromBytes(durationMinutes, bytes);
}

function sliceCodePoints(value: string, maxChars: number): string {
  if (maxChars <= 0) return '';
  return Array.from(value).slice(0, maxChars).join('');
}

function serializeOrderNoteParams(fields: {
  pkg?: string;
  design?: string;
  hide?: boolean;
  lang?: string;
  toEmail?: string;
  fromEmail?: string;
  toName?: string;
  fromName?: string;
  msg?: string;
}): string {
  const params = new URLSearchParams();
  // Essential fulfillment fields first so critical routing metadata is never truncated.
  if (fields.pkg) params.set('pkg', fields.pkg);
  if (fields.design) params.set('design', fields.design);
  if (fields.hide) params.set('hide', '1');
  if (fields.lang) params.set('lang', fields.lang);
  if (fields.toEmail) params.set('toEmail', fields.toEmail);
  if (fields.fromEmail) params.set('fromEmail', fields.fromEmail);
  if (fields.toName) params.set('toName', fields.toName);
  if (fields.fromName) params.set('fromName', fields.fromName);
  if (fields.msg) params.set('msg', fields.msg);
  return `${GIFT_CERT_NOTE_PREFIX}${params.toString()}]`;
}

function trimFieldToFit(
  rawValue: string,
  maxLength: number,
  render: (candidate: string) => string
): string {
  const chars = Array.from(rawValue);
  let lo = 0;
  let hi = chars.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (render(chars.slice(0, mid).join('')).length <= maxLength) {
      lo = mid;
    } else {
      hi = mid - 1;
    }
  }
  return chars.slice(0, lo).join('').trim();
}

/**
 * Encodes compact, URL-safe Gift Certificate personalization metadata into `buyerNote`
 * so Wix eCommerce preserves it verbatim onto `order.buyerNote` for `ORDER_PAID` fulfillment.
 * When `maxLength` is provided, trims `msg` (then names) progressively so the complete
 * `GiftCert[...]` token including the closing `]` always fits within the byte/character budget.
 */
export function encodeGiftCertificateOrderNote(meta: GiftCertificateOrderMeta, maxLength?: number): string {
  const fields = {
    pkg: meta.packageId,
    design: meta.designId?.trim() || undefined,
    hide: meta.hidePrice,
    lang: meta.language?.trim() || undefined,
    toEmail: meta.recipientEmail?.trim().slice(0, 120) || undefined,
    fromEmail: meta.senderEmail?.trim().slice(0, 120) || undefined,
    toName: meta.recipientName?.trim() ? sliceCodePoints(meta.recipientName.trim(), 80) : undefined,
    fromName: meta.senderName?.trim() ? sliceCodePoints(meta.senderName.trim(), 80) : undefined,
    msg: meta.personalMessage?.trim() ? sliceCodePoints(meta.personalMessage.trim(), 200) : undefined,
  };

  let encoded = serializeOrderNoteParams(fields);
  if (maxLength === undefined || encoded.length <= maxLength) return encoded;

  // 1. Trim personal message first (preserving all emails, names, and package metadata).
  if (fields.msg) {
    fields.msg =
      trimFieldToFit(fields.msg, maxLength, (candidate) =>
        serializeOrderNoteParams({ ...fields, msg: candidate || undefined })
      ) || undefined;
    encoded = serializeOrderNoteParams(fields);
    if (encoded.length <= maxLength) return encoded;
  }

  // 2. If still over budget (e.g. long Hebrew/Arabic/Russian names), trim fromName then toName.
  for (const key of ['fromName', 'toName'] as const) {
    const current = fields[key];
    if (!current) continue;
    fields[key] =
      trimFieldToFit(current, maxLength, (candidate) =>
        serializeOrderNoteParams({ ...fields, [key]: candidate || undefined })
      ) || undefined;
    encoded = serializeOrderNoteParams(fields);
    if (encoded.length <= maxLength) return encoded;
  }

  // 3. Last resort for extreme tight budgets: drop non-essential presentation hints.
  for (const key of ['design', 'lang'] as const) {
    if (encoded.length <= maxLength) break;
    fields[key] = undefined;
    encoded = serializeOrderNoteParams(fields);
  }
  return encoded;
}

/**
 * Extracts structured Gift Certificate metadata previously embedded in `order.buyerNote`.
 * Tolerates legacy truncated notes that may be missing a closing `]`.
 */
export function parseGiftCertificateOrderNote(buyerNote: string | undefined): GiftCertificateOrderMeta | null {
  if (!buyerNote) return null;
  const start = buyerNote.indexOf(GIFT_CERT_NOTE_PREFIX);
  if (start < 0) return null;
  const end = buyerNote.indexOf(']', start + GIFT_CERT_NOTE_PREFIX.length);
  const raw = buyerNote.slice(
    start + GIFT_CERT_NOTE_PREFIX.length,
    end >= 0 ? end : buyerNote.length
  );
  const params = new URLSearchParams(raw);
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
