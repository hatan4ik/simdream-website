import 'server-only';

import { z } from 'zod';
import { normalizeMemberEmail } from '@/lib/auth/member-ownership';
import { cancelResponseBody } from '@/lib/http/timeouts';
import { resolveLiveWixAccountRank } from './loyalty';
import { listMemberWixLoyaltyCoupons } from './loyalty-coupon-convert';
import { phoneDigitVariants } from './loyalty-referral-wix';
import { fetchManagedWixApi } from './managed-app-auth';

const WIX_CONTACTS_QUERY_URL = 'https://www.wixapis.com/contacts/v4/contacts/query';
const WIX_LOYALTY_ACCOUNTS_QUERY_URL = 'https://www.wixapis.com/loyalty-accounts/v1/accounts/query';
const CONTACTS_QUERY_LIMIT = 1;

export type GuestBenefitKind = 'points' | 'vouchers' | 'rank_perks';

export interface GuestBenefitsCheckResult {
  hasBenefits: boolean;
  benefitKinds: GuestBenefitKind[];
}

const BENEFIT_KIND_ORDER: readonly GuestBenefitKind[] = ['points', 'vouchers', 'rank_perks'];
const EMPTY_RESULT: GuestBenefitsCheckResult = { hasBenefits: false, benefitKinds: [] };

const numericLike = z.union([z.number(), z.string()]);
const contactsQueryResponseSchema = z
  .object({
    contacts: z
      .array(
        z
          .object({
            id: z.string().optional(),
            _id: z.string().optional(),
          })
          .loose()
      )
      .default([]),
  })
  .loose();

const guestLoyaltyAccountSchema = z
  .object({
    id: z.string().min(1),
    tierName: z.string().optional(),
    tier: z.object({ id: z.string().optional(), name: z.string().optional(), points: numericLike.optional() }).loose().optional(),
    points: z
      .object({
        balance: numericLike.optional(),
        earned: numericLike.optional(),
        totalEarned: numericLike.optional(),
      })
      .loose()
      .optional(),
  })
  .loose();

const guestLoyaltyAccountsResponseSchema = z
  .object({
    loyaltyAccounts: z.array(guestLoyaltyAccountSchema).optional(),
    accounts: z.array(guestLoyaltyAccountSchema).optional(),
  })
  .loose();

function parseNonNegativeInt(value: number | string | undefined): number {
  const numeric = typeof value === 'number' ? value : typeof value === 'string' && value.trim() ? Number(value) : NaN;
  return Number.isFinite(numeric) ? Math.max(0, Math.round(numeric)) : 0;
}

function buildPhoneQueryCandidates(rawPhone: string | undefined): string[] {
  const trimmed = rawPhone?.trim() ?? '';
  if (!trimmed) return [];
  const candidates = new Set<string>();
  const digitVariants = phoneDigitVariants(trimmed);
  for (const digits of digitVariants) {
    if (digits.startsWith('972') && digits.length >= 11) {
      candidates.add(`+${digits}`);
    } else if (trimmed.startsWith('+') && digits.length >= 8) {
      candidates.add(`+${digits}`);
    }
    candidates.add(digits);
  }
  if (trimmed.startsWith('+')) {
    const compact = `+${trimmed.replace(/\D/g, '')}`;
    if (compact.length >= 8) candidates.add(compact);
  }
  return [...candidates];
}

async function queryFirstContactId(filter: Record<string, unknown>): Promise<string | null> {
  try {
    const response = await fetchManagedWixApi(WIX_CONTACTS_QUERY_URL, {
      method: 'POST',
      body: { query: { filter, paging: { limit: CONTACTS_QUERY_LIMIT } } },
      readOnly: true,
    });
    if (!response.ok) {
      await cancelResponseBody(response);
      return null;
    }
    const parsed = contactsQueryResponseSchema.parse(await response.json());
    for (const contact of parsed.contacts) {
      const id = (contact.id ?? contact._id ?? '').trim();
      if (id) return id;
    }
    return null;
  } catch {
    return null;
  }
}

async function resolvePrimaryContactId(email: string | undefined, phone: string | undefined): Promise<string | null> {
  const normalizedEmail = email?.trim() ? normalizeMemberEmail(email) : '';
  if (normalizedEmail) {
    const emailMatch = await queryFirstContactId({ 'info.emails.email': { $eq: normalizedEmail } });
    if (emailMatch) return emailMatch;
  }
  const phoneCandidates = buildPhoneQueryCandidates(phone);
  const e164Phones = phoneCandidates.filter((candidate) => candidate.startsWith('+'));
  if (e164Phones.length > 0) {
    const phoneFilter =
      e164Phones.length === 1
        ? { 'info.phones.e164Phone': { $eq: e164Phones[0] } }
        : { 'info.phones.e164Phone': { $in: e164Phones } };
    return queryFirstContactId(phoneFilter);
  }
  if (phoneCandidates.length > 0) {
    const phoneFilter =
      phoneCandidates.length === 1
        ? { 'info.phones.phone': { $eq: phoneCandidates[0] } }
        : { 'info.phones.phone': { $in: phoneCandidates } };
    return queryFirstContactId(phoneFilter);
  }
  return null;
}

async function fetchGuestLoyaltyAccount(contactId: string) {
  try {
    const response = await fetchManagedWixApi(WIX_LOYALTY_ACCOUNTS_QUERY_URL, {
      method: 'POST',
      body: { query: { filter: { contactId: { $eq: contactId } }, paging: { limit: 1 } } },
      readOnly: true,
    });
    if (!response.ok) {
      await cancelResponseBody(response);
      return null;
    }
    const parsed = guestLoyaltyAccountsResponseSchema.parse(await response.json());
    return (parsed.loyaltyAccounts ?? parsed.accounts ?? [])[0] ?? null;
  } catch {
    return null;
  }
}

/**
 * Privacy-preserving anonymous benefit check for guest checkout:
 * detects whether an email or phone matches a primary Wix Contact with Crew Club Flight Points,
 * active loyalty vouchers, or non-Cadet rank perks — returning booleans/kinds ONLY
 * (never contactId, names, exact balances, or voucher codes). Bounded to <= 3 upstream reads
 * (contact + loyalty account + coupons; zero Pricing Plans / Bookings fan-out). Always fails soft.
 */
export async function checkGuestLoyaltyBenefits(
  input: { email?: string; phone?: string },
  _now: Date = new Date()
): Promise<GuestBenefitsCheckResult> {
  void _now;
  try {
    const contactId = await resolvePrimaryContactId(input.email, input.phone);
    if (!contactId) return EMPTY_RESULT;

    const account = await fetchGuestLoyaltyAccount(contactId);
    if (!account) return EMPTY_RESULT;

    const detected = new Set<GuestBenefitKind>();
    const balanceIls = parseNonNegativeInt(account.points?.balance);
    if (balanceIls > 0) {
      detected.add('points');
    }

    const totalEarnedIls = parseNonNegativeInt(account.points?.earned ?? account.points?.totalEarned);
    const tierName = (account.tier?.name ?? account.tierName ?? '').trim();
    const rawTierPoints = account.tier?.points;
    const parsedTierPoints =
      typeof rawTierPoints === 'number'
        ? rawTierPoints
        : typeof rawTierPoints === 'string' && rawTierPoints.trim()
          ? Number(rawTierPoints)
          : NaN;
    const tierPoints = Number.isFinite(parsedTierPoints) ? Math.max(0, Math.round(parsedTierPoints)) : undefined;
    if (resolveLiveWixAccountRank({ tierName, tierPoints, lifetimeEarnedIls: totalEarnedIls }) !== 'cadet') {
      detected.add('rank_perks');
    }

    const coupons = await listMemberWixLoyaltyCoupons({ accountId: account.id }).catch(() => []);
    if (coupons.some((coupon) => coupon.status === 'ACTIVE')) {
      detected.add('vouchers');
    }

    const benefitKinds = BENEFIT_KIND_ORDER.filter((kind) => detected.has(kind));
    return { hasBenefits: benefitKinds.length > 0, benefitKinds };
  } catch {
    return EMPTY_RESULT;
  }
}
