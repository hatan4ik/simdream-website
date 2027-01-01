import 'server-only';

import { normalizeMemberEmail } from '@/lib/utils';
import { accountsQueryResponseSchema, resolveLiveWixAccountRank } from './loyalty';
import { listMemberWixLoyaltyCoupons } from './loyalty-coupon-convert';
import { buildPhoneQueryFilter, queryFirstWixContactId } from './loyalty-referral-contacts';
import { buildReferralPhoneQueryCandidates } from './loyalty-referral-wix';
import { fetchManagedWixJson } from './managed-app-auth';
import { parseNonNegativeIls } from './schemas';

const WIX_LOYALTY_ACCOUNTS_QUERY_URL = 'https://www.wixapis.com/loyalty-accounts/v1/accounts/query';

type GuestBenefitKind = 'points' | 'vouchers' | 'rank_perks';

interface GuestBenefitsCheckResult {
  hasBenefits: boolean;
  benefitKinds: GuestBenefitKind[];
}

const BENEFIT_KIND_ORDER: readonly GuestBenefitKind[] = ['points', 'vouchers', 'rank_perks'];
const EMPTY_RESULT: GuestBenefitsCheckResult = { hasBenefits: false, benefitKinds: [] };

async function resolvePrimaryContactId(email: string | undefined, phone: string | undefined): Promise<string | null> {
  const normalizedEmail = email?.trim() ? normalizeMemberEmail(email) : '';
  if (normalizedEmail) {
    const emailMatch = await queryFirstWixContactId({ 'info.emails.email': { $eq: normalizedEmail } });
    if (emailMatch) return emailMatch;
  }
  const rawPhone = phone?.trim();
  if (!rawPhone) return null;
  const phoneFilter = buildPhoneQueryFilter(buildReferralPhoneQueryCandidates(rawPhone));
  return phoneFilter ? queryFirstWixContactId(phoneFilter) : null;
}

async function fetchGuestLoyaltyAccount(contactId: string) {
  try {
    const parsed = await fetchManagedWixJson(WIX_LOYALTY_ACCOUNTS_QUERY_URL, {
      method: 'POST',
      body: { query: { filter: { contactId: { $eq: contactId } }, paging: { limit: 1 } } },
      readOnly: true,
      operation: 'Wix Loyalty accounts query',
      parse: accountsQueryResponseSchema,
    });
    return (parsed.loyaltyAccounts ?? parsed.accounts ?? [])[0] ?? null;
  } catch (error) {
    console.warn('Guest loyalty account lookup failed', error instanceof Error ? error.name : 'unknown');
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
    if ((parseNonNegativeIls(account.points?.balance) ?? 0) > 0) detected.add('points');

    const totalEarnedIls = parseNonNegativeIls(account.points?.earned ?? account.points?.totalEarned) ?? 0;
    const tierName = (account.tier?.name ?? account.tierName ?? '').trim();
    const tierPoints = parseNonNegativeIls(account.tier?.points);
    if (resolveLiveWixAccountRank({ tierName, tierPoints, lifetimeEarnedIls: totalEarnedIls }) !== 'cadet') {
      detected.add('rank_perks');
    }

    const coupons = await listMemberWixLoyaltyCoupons({ accountId: account.id, memberId: account.memberId, maxPages: 1, pageLimit: 20 }).catch((error) => {
      console.warn('Guest loyalty coupons lookup failed', error instanceof Error ? error.name : 'unknown');
      return [];
    });
    if (coupons.some((coupon) => coupon.status === 'ACTIVE')) detected.add('vouchers');

    const benefitKinds = BENEFIT_KIND_ORDER.filter((kind) => detected.has(kind));
    return { hasBenefits: benefitKinds.length > 0, benefitKinds };
  } catch (error) {
    console.warn('Guest loyalty benefits check failed', error instanceof Error ? error.name : 'unknown');
    return EMPTY_RESULT;
  }
}
