/**
 * Pure RBAC, lookup normalization, coupon-protection, and confirmation rules
 * for the SimDream Wix Dashboard "Customer Inspector & Reset" admin tool.
 *
 * Intentionally free of Wix SDK imports so root Vitest can verify every invariant.
 */

export const STAGING_SITE_ID = '317b0c6d-6608-499a-bb3c-b1c37650e460'; // gitleaks:allow public Wix staging metasite UUID
export const RETIRED_SITE_ID = '4c5e1c7a-163c-48ce-8278-cdc42e4deed4'; // gitleaks:allow public retired Wix metasite UUID
export const PROMO_LEDGER_COLLECTION_ID = 'PromoAndReferralLedger';

export const PROMO_CONTACT_FIELD_NAMES = [
  'Referred By',
  'Wingman Code Issued',
  'Wingman Status',
  'Last Promo / Voucher Used',
  'Last Gift Card Used',
] as const;

export const PROTECTED_COUPON_TAGS_ALLOW_WIPE = new Set([
  'gift-certificate',
  'wingman',
  'loyalty',
  'crew-club',
  'referral',
]);

export const MIN_REASON_LENGTH = 3;
export const MAX_REASON_LENGTH = 200;

export interface TokenInfoLike {
  active?: boolean;
  subjectType?: string;
  subjectId?: string;
  siteId?: string;
}

export interface CallerAuthCheck {
  ok: true;
  userId: string;
  siteId: string;
  isStaging: boolean;
}

export interface CallerAuthFailure {
  ok: false;
  status: 401 | 403;
  error: string;
}

export interface LookupTarget {
  kind: 'email' | 'phone';
  raw: string;
  email?: string;
  phoneVariants: string[];
}

export interface CustomerContactSummary {
  id: string;
  revision: number;
  fullName: string;
  email: string;
  phone: string;
  memberId?: string;
  createdDate?: string;
  extendedFields: Record<string, string>;
  extendedFieldKeysToClear: string[];
}

export interface AdminLoyaltySummary {
  accountId: string;
  memberId?: string;
  balanceIls: number;
  totalEarnedIls: number;
  tierName?: string;
  revision?: string;
  recentTransactions: Array<{
    id: string;
    type: string;
    amountIls: number;
    description: string;
    createdDate: string;
  }>;
}

export interface AdminCouponSummary {
  id: string;
  code: string;
  name?: string;
  active: boolean;
  expired: boolean;
  numberOfUsages: number;
  usageLimit?: number;
  tags: string[];
  protected: boolean;
  protectionReason?: string;
  source?: 'ledger' | 'loyalty';
  createdDate?: string;
  loyaltyCouponId?: string;
  loyaltyCouponRevision?: string;
}

export interface AdminGiftCardSummary {
  id: string;
  codeSuffix: string;
  maskedCode: string;
  initialValueIls: number;
  balanceIls: number;
  currency: string;
  source?: string;
  orderNumber?: string;
  createdDate?: string;
  expirationDate?: string | null;
  disabledDate?: string | null;
  disabled: boolean;
  recipientEmail?: string;
}

export interface AdminBookingSummary {
  id: string;
  serviceTitle: string;
  status: string;
  paymentStatus: string;
  startDate: string;
  endDate: string;
  revision: string;
  cancelable: boolean;
}

export interface AdminLedgerRowSummary {
  id: string;
  code: string;
  instrumentKind: string;
  status: string;
  orderId?: string;
  orderNumber?: string;
  bookingId?: string;
  discountIls?: number;
  giftCardPaidIls?: number;
  orderTotalIls?: number;
  notes?: string;
  claimedAt?: string;
  reversedAt?: string;
}

export interface SectionResult<T> { data: T; error?: string; status?: number; }

export interface CustomerLookupResponse {
  environment: { siteId: string; isStaging: boolean; callerUserId: string };
  matches: Array<{ id: string; fullName: string; email: string; phone: string }>;
  contact: CustomerContactSummary | null;
  loyalty: SectionResult<AdminLoyaltySummary | null>;
  coupons: SectionResult<AdminCouponSummary[]>;
  giftCards: SectionResult<AdminGiftCardSummary[]>;
  bookings: SectionResult<AdminBookingSummary[]>;
  ledger: SectionResult<AdminLedgerRowSummary[]>;
}

export interface WipeActionsInput {
  couponIdsToDeactivate?: string[];
  couponIdsToDelete?: string[];
  loyaltyCouponsToDelete?: Array<{ id: string; revision: string; code?: string }>;
  giftCardIdsToDisable?: string[];
  bookingIdsToCancel?: string[];
  cancelNotifyParticipants?: boolean;
  waiveCancellationFee?: boolean;
  ledgerIdsToReverse?: string[];
  ledgerIdsToDelete?: string[];
  clearContactFields?: boolean;
  zeroLoyalty?: boolean;
}

export interface WipeRequest {
  contactId: string;
  confirmText: string;
  reason: string;
  actions: WipeActionsInput;
}

export interface WipeActionResult {
  kind: 'coupon-deactivate' | 'coupon-delete' | 'loyalty-coupon-delete' | 'gift-card-disable' | 'booking-cancel' | 'ledger-reverse' | 'ledger-delete' | 'contact-fields-clear' | 'loyalty-zero';
  targetId: string;
  label: string;
  outcome: 'succeeded' | 'skipped' | 'failed';
  status?: number;
  message: string;
}

export interface WipeResponse {
  environment: { siteId: string; isStaging: boolean; callerUserId: string };
  contactId: string;
  auditLogged: boolean;
  auditError?: string;
  counts: { succeeded: number; skipped: number; failed: number };
  results: WipeActionResult[];
}

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

/** Expands an email or phone input into Wix Contacts V4 lookup candidates (Israeli & E.164). */
export function classifyLookupInput(rawInput: string): LookupTarget | null {
  const raw = rawInput.trim();
  if (!raw || raw.length > 254) return null;

  if (raw.includes('@')) {
    const email = normalizeEmail(raw);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
    return { kind: 'email', raw, email, phoneVariants: [] };
  }

  const digits = raw.replace(/\D/g, '');
  if (digits.length < 7 || digits.length > 15) return null;

  const variants = new Set<string>([raw, digits]);
  // Strip international prefix 00 -> bare country digits
  const noIntlPrefix = digits.startsWith('00') ? digits.slice(2) : digits;
  if (noIntlPrefix.startsWith('972') && noIntlPrefix.length >= 11) {
    let national = noIntlPrefix.slice(3);
    if (national.startsWith('0')) national = national.slice(1);
    if (national.length >= 8 && national.length <= 10) {
      variants.add(`+972${national}`);
      variants.add(`972${national}`);
      variants.add(`0${national}`);
      variants.add(`+9720${national}`);
      variants.add(`00972${national}`);
    }
  } else if (digits.startsWith('0') && digits.length >= 9 && digits.length <= 10) {
    const national = digits.slice(1);
    variants.add(`0${national}`);
    variants.add(`+972${national}`);
    variants.add(`972${national}`);
    variants.add(`00972${national}`);
  } else if (/^\+/.test(raw)) {
    variants.add(`+${digits}`);
  }

  return { kind: 'phone', raw, phoneVariants: [...variants] };
}

/** Enforces that only active Wix Dashboard USER tokens (plus optional allowlist) pass. */
export function verifyAdminCallerPolicy(
  tokenInfo: TokenInfoLike | null | undefined,
  allowedUserIdsCsv?: string,
  options?: { requireAllowlistMatch?: boolean }
): CallerAuthCheck | CallerAuthFailure {
  if (!tokenInfo || tokenInfo.active !== true) {
    return { ok: false, status: 401, error: 'Active Wix Dashboard session required.' };
  }
  const siteId = typeof tokenInfo.siteId === 'string' ? tokenInfo.siteId.trim() : '';
  const userId = typeof tokenInfo.subjectId === 'string' ? tokenInfo.subjectId.trim() : '';
  if (!siteId || siteId === RETIRED_SITE_ID) {
    return { ok: false, status: 403, error: 'This site is not permitted for customer reset operations.' };
  }
  if (tokenInfo.subjectType !== 'USER' || !userId) {
    return {
      ok: false,
      status: 403,
      error: 'Only authenticated Wix Dashboard Owners/Admins can access this tool.',
    };
  }
  const allowlist = (allowedUserIdsCsv ?? '')
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean);
  if (options?.requireAllowlistMatch) {
    if (allowlist.length === 0) {
      return {
        ok: false,
        status: 403,
        error: `ADMIN_WIPE_ALLOWED_USER_IDS is not configured; add your Wix user ID (${userId}) to enable Customer Inspector & Reset.`,
      };
    }
    if (!allowlist.includes(userId)) {
      return {
        ok: false,
        status: 403,
        error: 'Your Wix user ID is not on ADMIN_WIPE_ALLOWED_USER_IDS for Customer Inspector & Reset.',
      };
    }
  }
  return { ok: true, userId, siteId, isStaging: siteId === STAGING_SITE_ID };
}

/** Returns the exact confirmation phrase required before executing any wipe action. */
export function expectedConfirmationText(params: {
  isStaging: boolean;
  email: string;
  contactId: string;
}): string {
  const anchor = normalizeEmail(params.email) || params.contactId.trim();
  return params.isStaging ? anchor : `WIPE LIVE ${anchor}`;
}

export function validateWipeConfirmation(params: {
  isStaging: boolean;
  email: string;
  contactId: string;
  confirmText: string;
  reason: string;
}): { ok: true; reason: string } | { ok: false; error: string } {
  const expected = expectedConfirmationText(params);
  const actual = params.confirmText.trim();
  const matches = params.isStaging
    ? normalizeEmail(actual) === expected.toLowerCase()
    : actual.toUpperCase() === expected.toUpperCase();
  if (!matches) {
    return { ok: false, error: `Confirmation mismatch. Type exactly: ${expected}` };
  }
  const reason = params.reason.trim();
  if (reason.length < MIN_REASON_LENGTH || reason.length > MAX_REASON_LENGTH) {
    return {
      ok: false,
      error: `Reason must be between ${MIN_REASON_LENGTH} and ${MAX_REASON_LENGTH} characters.`,
    };
  }
  return { ok: true, reason };
}

/**
 * Shared/global promo coupons (like BRAVO15) must never be wiped from an account reset.
 * Only single-use account-issued coupons (SDGC-* or tagged gift-certificate/wingman/loyalty/referral)
 * are eligible for deactivation or deletion.
 */
export function getCouponProtectionReason(coupon: {
  code: string;
  usageLimit?: number;
  tags: readonly string[];
  source?: 'ledger' | 'loyalty';
}): string | undefined {
  const upperCode = coupon.code.trim().toUpperCase();
  if (typeof coupon.usageLimit !== 'number' || coupon.usageLimit !== 1) {
    return 'Shared or multi-use coupon (usageLimit is not 1).';
  }
  const hasAccountTag = coupon.tags.some((t) => PROTECTED_COUPON_TAGS_ALLOW_WIPE.has(t.trim().toLowerCase()));
  if (coupon.source !== 'loyalty' && !hasAccountTag && !upperCode.startsWith('SDGC-')) {
    return 'Coupon lacks an account-issued tag (gift-certificate / wingman / loyalty).';
  }
  return undefined;
}

const GIFT_CARD_ID_NOTE_RE = /(?:^|[;|]\s*)giftCardId:([^\s;|]+)/gi;

/** Extracts unique Gift Card IDs referenced across ledger `payoutGiftCardId` and `notes`. */
export function extractGiftCardIdsFromLedger(rows: ReadonlyArray<{ payoutGiftCardId?: string; notes?: string }>): string[] {
  const ids = new Set<string>();
  for (const row of rows) {
    const payout = row.payoutGiftCardId?.trim();
    if (payout) ids.add(payout);
    if (typeof row.notes === 'string') {
      GIFT_CARD_ID_NOTE_RE.lastIndex = 0;
      let match: RegExpExecArray | null;
      while ((match = GIFT_CARD_ID_NOTE_RE.exec(row.notes)) !== null) {
        const extracted = match[1]?.trim();
        if (extracted) ids.add(extracted);
      }
    }
  }
  return [...ids];
}

export function maskGiftCardCode(rawCode?: string, suffix?: string): string {
  const cleanSuffix = (suffix?.trim() ?? '').replace(/[^A-Za-z0-9]/g, '');
  const cleanCode = (rawCode?.trim() ?? '').replace(/[^A-Za-z0-9]/g, '');
  const src = cleanSuffix.length >= 4 ? cleanSuffix : cleanCode;
  return src.length >= 4 ? `****-${src.slice(-4).toUpperCase()}` : '****';
}

export function sanitizeAdminErrorMessage(status: number | undefined, fallback: string): string {
  if (status === 401) return 'Session expired. Reload the Wix Dashboard and try again.';
  if (status === 403) return 'Forbidden: your Wix role lacks permission for this action.';
  if (status === 404) return 'Record not found in Wix.';
  if (status === 409) return 'Conflict: record changed concurrently. Refresh and retry.';
  if (status === 429) return 'Rate-limited by Wix API. Wait a moment and retry.';
  return status ? `${fallback} (HTTP ${status}).` : fallback;
}

export function dedupeStrings(values: readonly string[] | undefined, maxItems = 100): string[] {
  if (!values) return [];
  return [...new Set(values.map((v) => v.trim()).filter(Boolean))].slice(0, maxItems);
}

export function hasAnyWipeAction(actions: WipeActionsInput): boolean {
  return (
    dedupeStrings(actions.couponIdsToDeactivate).length > 0 ||
    dedupeStrings(actions.couponIdsToDelete).length > 0 ||
    (Array.isArray(actions.loyaltyCouponsToDelete) && actions.loyaltyCouponsToDelete.length > 0) ||
    dedupeStrings(actions.giftCardIdsToDisable).length > 0 ||
    dedupeStrings(actions.bookingIdsToCancel).length > 0 ||
    dedupeStrings(actions.ledgerIdsToReverse).length > 0 ||
    dedupeStrings(actions.ledgerIdsToDelete).length > 0 ||
    actions.clearContactFields === true ||
    actions.zeroLoyalty === true
  );
}
