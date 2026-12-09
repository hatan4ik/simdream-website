import 'server-only';

import { z } from 'zod';
import { normalizeMemberEmail } from '@/lib/auth/member-ownership';
import { parseWixTierRankName } from '@/lib/loyalty/loyalty-rules';
import { computeCrewClubRankState, getWixLoyaltyAccountByContactId } from './loyalty';
import { listMemberWixLoyaltyCoupons } from './loyalty-coupon-convert';
import { fetchMember24mRankHistory } from './loyalty-rank-history';
import { phoneDigitVariants } from './loyalty-referral-wix';
import { fetchManagedWixApi } from './managed-app-auth';

const WIX_CONTACTS_QUERY_URL = 'https://www.wixapis.com/contacts/v4/contacts/query';
const CONTACTS_QUERY_LIMIT = 5;
const MAX_MATCHED_CONTACTS = 3;

export type GuestBenefitKind = 'points' | 'vouchers' | 'rank_perks';

export interface GuestBenefitsCheckResult {
  hasBenefits: boolean;
  benefitKinds: GuestBenefitKind[];
}

const BENEFIT_KIND_ORDER: readonly GuestBenefitKind[] = ['points', 'vouchers', 'rank_perks'];
const EMPTY_RESULT: GuestBenefitsCheckResult = { hasBenefits: false, benefitKinds: [] };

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

async function queryContactIds(filter: Record<string, unknown>): Promise<string[]> {
  try {
    const response = await fetchManagedWixApi(WIX_CONTACTS_QUERY_URL, {
      method: 'POST',
      body: { query: { filter, paging: { limit: CONTACTS_QUERY_LIMIT } } },
      readOnly: true,
    });
    if (!response.ok) return [];
    const parsed = contactsQueryResponseSchema.parse(await response.json());
    const ids: string[] = [];
    for (const contact of parsed.contacts) {
      const id = (contact.id ?? contact._id ?? '').trim();
      if (id) ids.push(id);
    }
    return ids;
  } catch {
    return [];
  }
}

async function resolveMatchedContactIds(email: string | undefined, phone: string | undefined): Promise<string[]> {
  const normalizedEmail = email?.trim() ? normalizeMemberEmail(email) : '';
  const phoneCandidates = buildPhoneQueryCandidates(phone);
  const e164Phones = phoneCandidates.filter((candidate) => candidate.startsWith('+'));

  const queries: Array<Promise<string[]>> = [];
  if (normalizedEmail) {
    queries.push(queryContactIds({ 'info.emails.email': { $eq: normalizedEmail } }));
  }
  if (e164Phones.length > 0) {
    const phoneFilter =
      e164Phones.length === 1
        ? { 'info.phones.e164Phone': { $eq: e164Phones[0] } }
        : { 'info.phones.e164Phone': { $in: e164Phones } };
    queries.push(queryContactIds(phoneFilter));
  } else if (phoneCandidates.length > 0) {
    const phoneFilter =
      phoneCandidates.length === 1
        ? { 'info.phones.phone': { $eq: phoneCandidates[0] } }
        : { 'info.phones.phone': { $in: phoneCandidates } };
    queries.push(queryContactIds(phoneFilter));
  }

  if (queries.length === 0) return [];
  const results = await Promise.all(queries);
  const uniqueIds = new Set<string>();
  for (const batch of results) {
    for (const id of batch) {
      uniqueIds.add(id);
      if (uniqueIds.size >= MAX_MATCHED_CONTACTS) break;
    }
    if (uniqueIds.size >= MAX_MATCHED_CONTACTS) break;
  }
  return [...uniqueIds];
}

/**
 * Privacy-preserving anonymous benefit check for guest checkout:
 * detects whether an email or phone matches a Wix Contact with Crew Club Flight Points,
 * active loyalty vouchers, or non-Cadet rank perks — returning booleans/kinds ONLY
 * (never contactId, names, exact balances, or voucher codes). Always fails soft.
 */
export async function checkGuestLoyaltyBenefits(
  input: { email?: string; phone?: string },
  now: Date = new Date()
): Promise<GuestBenefitsCheckResult> {
  try {
    const contactIds = await resolveMatchedContactIds(input.email, input.phone);
    if (contactIds.length === 0) return EMPTY_RESULT;

    const detected = new Set<GuestBenefitKind>();
    for (const contactId of contactIds) {
      const account = await getWixLoyaltyAccountByContactId(contactId, { maxPages: 1 }).catch(() => null);
      if (account && account.balanceIls > 0) {
        detected.add('points');
      }

      if (account?.accountId && !detected.has('vouchers')) {
        const coupons = await listMemberWixLoyaltyCoupons({ accountId: account.accountId }).catch(() => []);
        if (coupons.some((coupon) => coupon.status === 'ACTIVE')) {
          detected.add('vouchers');
        }
      }

      if (!detected.has('rank_perks')) {
        const wixTierRank = parseWixTierRankName(account?.tierName);
        if (wixTierRank && wixTierRank !== 'cadet') {
          detected.add('rank_perks');
        } else {
          const quickRank = computeCrewClubRankState(
            account?.transactions ?? [],
            { qualifyingFlights24m: 0, qualifyingSpendIls24m: 0, hasFivePackTrack: false, hasTenPackTrack: false },
            now
          );
          if (quickRank.rank.id !== 'cadet') {
            detected.add('rank_perks');
          } else {
            const history = await fetchMember24mRankHistory(contactId, now);
            const fullRank = computeCrewClubRankState(account?.transactions ?? [], history, now);
            if (fullRank.rank.id !== 'cadet') {
              detected.add('rank_perks');
            }
          }
        }
      }

      if (detected.size === BENEFIT_KIND_ORDER.length) break;
    }

    const benefitKinds = BENEFIT_KIND_ORDER.filter((kind) => detected.has(kind));
    return { hasBenefits: benefitKinds.length > 0, benefitKinds };
  } catch {
    return EMPTY_RESULT;
  }
}
