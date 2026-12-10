import type { Language } from '@/lib/i18n/translations';
import {
  FLIGHT_VOUCHER_BY_RANK,
  FRIEND_GIFTCARD_CONVERSION_ILS,
  PLAN_VOUCHER_BY_RANK,
  type CrewRankId,
  type TierVoucherSpec,
} from '@/lib/loyalty/loyalty-rules';
import type { CrewClubDashboardCopy } from '@/lib/loyalty/member-copy/types';
import type { ConverterShortLabels } from '@/lib/loyalty/points-unit';
import { formatCrewDate } from './format-crew-date';

export type VoucherScope = 'flight' | 'plan';

export interface CreatedVoucherResult {
  id?: string;
  code: string;
  amountIls: number;
  scope: VoucherScope;
}

export interface CreatedGiftCardResult {
  id: string;
  code: string;
  codeSuffix: string;
  codeObfuscated?: boolean;
  amountIls: number;
  recipientEmail?: string;
  recipientName?: string;
  emailSent: boolean;
  nextEligibleAt: string | null;
}

export interface GiftCardConvertPayloadInput {
  friendName?: string;
  friendEmail?: string;
  personalMessage?: string;
  idempotencyKey?: string;
}

export interface GiftCardConvertPayload {
  amountIls: typeof FRIEND_GIFTCARD_CONVERSION_ILS;
  idempotencyKey: string;
  friendName?: string;
  friendEmail?: string;
  personalMessage?: string;
}

export interface PendingIdempotencyState {
  actionKey: string;
  idempotencyKey: string;
}

export function makeIdempotencyKey(): string {
  return typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `crew-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/** Builds the exact request contract accepted by `POST /api/loyalty/convert-gift-card`. */
export function buildGiftCardConvertPayload(input: GiftCardConvertPayloadInput): GiftCardConvertPayload {
  const trimmedName = input.friendName?.trim() ?? '';
  const trimmedEmail = input.friendEmail?.trim() ?? '';
  const trimmedMessage = input.personalMessage?.trim() ?? '';
  return {
    amountIls: FRIEND_GIFTCARD_CONVERSION_ILS,
    idempotencyKey: input.idempotencyKey?.trim() || makeIdempotencyKey(),
    ...(trimmedName ? { friendName: trimmedName } : {}),
    ...(trimmedEmail ? { friendEmail: trimmedEmail } : {}),
    ...(trimmedMessage ? { personalMessage: trimmedMessage } : {}),
  };
}

/** Parses `POST /api/loyalty/convert-gift-card` responses and preserves submitted recipient metadata. */
export function parseGiftCardConvertResult(
  data: unknown,
  submitted?: { friendName?: string; friendEmail?: string }
): { result: CreatedGiftCardResult; remainingBalanceIls: number } | null {
  const parsed = data && typeof data === 'object' ? (data as Record<string, unknown>) : null;
  if (!parsed || typeof parsed.code !== 'string' || typeof parsed.remainingBalanceIls !== 'number') {
    return null;
  }
  const id =
    typeof parsed.giftCardId === 'string' && parsed.giftCardId.trim()
      ? parsed.giftCardId.trim()
      : typeof parsed.id === 'string' && parsed.id.trim()
        ? parsed.id.trim()
        : `gc-${Date.now()}`;
  const recipientEmail =
    typeof parsed.recipientEmail === 'string' && parsed.recipientEmail.trim()
      ? parsed.recipientEmail.trim()
      : submitted?.friendEmail?.trim() || undefined;
  const recipientName =
    typeof parsed.recipientName === 'string' && parsed.recipientName.trim()
      ? parsed.recipientName.trim()
      : submitted?.friendName?.trim() || undefined;
  const codeObfuscated = parsed.codeObfuscated === true || parsed.code.includes('*');
  return {
    remainingBalanceIls: parsed.remainingBalanceIls,
    result: {
      id,
      code: parsed.code,
      codeSuffix: typeof parsed.codeSuffix === 'string' && parsed.codeSuffix ? parsed.codeSuffix : parsed.code.slice(-4),
      ...(codeObfuscated ? { codeObfuscated: true } : {}),
      amountIls: typeof parsed.amountIls === 'number' ? parsed.amountIls : FRIEND_GIFTCARD_CONVERSION_ILS,
      ...(recipientEmail ? { recipientEmail } : {}),
      ...(recipientName ? { recipientName } : {}),
      emailSent: parsed.emailSent === true,
      nextEligibleAt: typeof parsed.nextEligibleAt === 'string' && parsed.nextEligibleAt.trim() ? parsed.nextEligibleAt : null,
    },
  };
}

/** Reuses the pending idempotency key for retries of the same action; rotates when switching scope/tier. */
export function acquirePendingIdempotencyKey(
  current: PendingIdempotencyState | null,
  actionKey: string,
  makeKey: () => string = makeIdempotencyKey
): PendingIdempotencyState {
  return current && current.actionKey === actionKey ? current : { actionKey, idempotencyKey: makeKey() };
}

/** Clears a pending idempotency key only on 2xx success or 4xx rejection; preserves it on network/5xx failures. */
export function shouldClearPendingIdempotencyKey(status: number | null): boolean {
  return status !== null && ((status >= 200 && status < 300) || (status >= 400 && status < 500));
}

export function resolveCoupon409Error(
  parsed: Record<string, unknown> | null,
  copy: Pick<CrewClubDashboardCopy, 'convertError' | 'insufficientBalanceError'>
): string {
  return parsed?.code === 'duplicate-request' || parsed?.code === 'tier-mismatch'
    ? copy.convertError
    : copy.insufficientBalanceError;
}

export const BASIC_EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmail(raw: string): boolean {
  return BASIC_EMAIL_PATTERN.test(raw.trim());
}

export async function clearUnauthorizedWixSession(): Promise<void> {
  const { isWixBrowserClientConfigured, clearWixMemberSession, notifyWixMemberSessionChanged } = await import(
    '@/lib/wix/member-client'
  );
  if (isWixBrowserClientConfigured()) {
    clearWixMemberSession();
    notifyWixMemberSessionChanged();
  }
}

export function formatPointsLabel(pts: number, ptsUnit: string): string {
  return `${pts.toLocaleString('en-US')} ${ptsUnit}`;
}

export function buildVoucherConverterOptions(
  rankId: CrewRankId,
  shortLabels: Pick<ConverterShortLabels, 'ptsUnit' | 'flightVoucherCta' | 'planVoucherCta'>
): Array<{ scope: VoucherScope; spec: TierVoucherSpec; label: string }> {
  const flightSpec = FLIGHT_VOUCHER_BY_RANK[rankId] ?? FLIGHT_VOUCHER_BY_RANK.cadet;
  const planSpec = PLAN_VOUCHER_BY_RANK[rankId] ?? PLAN_VOUCHER_BY_RANK.cadet;
  return [
    {
      scope: 'flight',
      spec: flightSpec,
      label: shortLabels.flightVoucherCta
        .replace('{pts}', formatPointsLabel(flightSpec.pointsCost, shortLabels.ptsUnit))
        .replace('{ils}', flightSpec.amountIls.toLocaleString('en-US')),
    },
    {
      scope: 'plan',
      spec: planSpec,
      label: shortLabels.planVoucherCta
        .replace('{pts}', formatPointsLabel(planSpec.pointsCost, shortLabels.ptsUnit))
        .replace('{ils}', planSpec.amountIls.toLocaleString('en-US')),
    },
  ];
}

export function parseCouponConvertResult(
  parsed: Record<string, unknown> | null,
  fallbackAmountIls: number,
  scope: VoucherScope
): { voucher: CreatedVoucherResult; remainingBalanceIls: number } | null {
  if (!parsed || typeof parsed.code !== 'string' || typeof parsed.remainingBalanceIls !== 'number') return null;
  const id = typeof parsed.id === 'string' ? parsed.id : typeof parsed.couponId === 'string' ? parsed.couponId : undefined;
  const amountIls =
    typeof parsed.amountIls === 'number' && Number.isFinite(parsed.amountIls) ? parsed.amountIls : fallbackAmountIls;
  return {
    remainingBalanceIls: parsed.remainingBalanceIls,
    voucher: { ...(id ? { id } : {}), code: parsed.code, amountIls, scope },
  };
}

export function resolveGiftCard409Error(
  parsed: Record<string, unknown> | null,
  copy: { insufficientBalanceError: string; giftCardError: string; cooldownNotice?: string },
  language: Language
): { message: string; cooldownAt?: string } {
  if (typeof parsed?.nextEligibleAt === 'string' && parsed.nextEligibleAt && copy.cooldownNotice) {
    return {
      cooldownAt: parsed.nextEligibleAt,
      message: copy.cooldownNotice.replace('{date}', formatCrewDate(parsed.nextEligibleAt, language)),
    };
  }
  return { message: parsed?.code === 'duplicate-request' ? copy.giftCardError : copy.insufficientBalanceError };
}
