import 'server-only';

import { z } from 'zod';
import { normalizeMemberEmail } from '@/lib/auth/member-ownership';
import { createTtlCache } from '@/lib/cache/ttl-cache';
import { cancelResponseBody, UPSTREAM_READ_TIMEOUT_MS } from '@/lib/http/timeouts';
import { splitWixContactName } from './checkout-prefill';
import { fetchManagedWixApi, fetchManagedWixJson, getManagedWixAppAuthEpoch } from './managed-app-auth';
import { phoneDigitVariants } from './loyalty-referral-wix';

const WIX_CONTACTS_URL = 'https://www.wixapis.com/contacts/v4/contacts';
const WIX_CONTACTS_QUERY_URL = 'https://www.wixapis.com/contacts/v4/contacts/query';
const WIX_CONTACTS_LABELS_URL = 'https://www.wixapis.com/contacts/v4/labels';
const WINGMAN_REFERRED_LABEL_DISPLAY_NAME = 'Wingman Referred';

const labelResponseSchema = z
  .object({ label: z.object({ key: z.string().min(1) }).loose().optional() })
  .loose();
const queryContactsResponseSchema = z
  .object({
    contacts: z
      .array(
        z
          .object({
            id: z.string().optional(),
            _id: z.string().optional(),
            info: z
              .object({
                labelKeys: z.object({ items: z.array(z.string()).default([]) }).loose().optional(),
              })
              .loose()
              .optional(),
          })
          .loose()
      )
      .default([]),
  })
  .loose();
const createContactResponseSchema = z
  .object({ contact: z.object({ id: z.string().optional(), _id: z.string().optional() }).loose().optional() })
  .loose();

const contactLabelKeyCache = createTtlCache<string, string>({
  maxEntries: 16,
  ttlMs: Infinity,
  epoch: getManagedWixAppAuthEpoch,
});

/** Test seam: resets the per-isolate cached Wix Contacts V4 label keys. */
export function resetWingmanContactLabelCacheForTests(): void {
  contactLabelKeyCache.clear();
}

interface UpsertWingmanFriendContactResult {
  contactId: string;
  created: boolean;
  labeled: boolean;
}

function isIsraeliPhone(phone: string): boolean {
  return phoneDigitVariants(phone).some((digits) => digits.startsWith('972') && !digits.startsWith('9720') && digits.length >= 11);
}

/** Finds or creates a Wix Contacts V4 label by `displayName` with auth-epoch-scoped caching. Never throws. */
export async function findOrCreateWixContactLabelKey(
  displayName: string,
  timeoutMs: number = UPSTREAM_READ_TIMEOUT_MS
): Promise<string | null> {
  const trimmedName = displayName.trim();
  if (!trimmedName) return null;
  const cached = contactLabelKeyCache.get(trimmedName);
  if (cached) return cached;
  const epoch = getManagedWixAppAuthEpoch();
  try {
    const parsed = await fetchManagedWixJson(WIX_CONTACTS_LABELS_URL, {
      method: 'POST',
      body: { displayName: trimmedName },
      readOnly: false,
      timeoutMs,
      operation: 'Wix Contacts label lookup',
      parse: (raw) => labelResponseSchema.safeParse(raw),
    });
    const key = parsed.success ? parsed.data.label?.key.trim() : '';
    if (!key) return null;
    contactLabelKeyCache.set(trimmedName, key, { epoch });
    return key;
  } catch {
    return null;
  }
}

/** Builds a Wix filter predicate using `$eq` for 1 value or `$in` for multiple values. */
export const eqOrIn = (field: string, vals: readonly string[]): Record<string, unknown> =>
  vals.length === 1 ? { [field]: { $eq: vals[0] } } : { [field]: { $in: [...vals] } };

/** Queries Wix Contacts V4 with `filter` and returns the first matching contact ID, or `null` (fails soft). */
export async function queryFirstWixContactId(filter: Record<string, unknown>): Promise<string | null> {
  try {
    const parsed = await fetchManagedWixJson(WIX_CONTACTS_QUERY_URL, {
      method: 'POST',
      body: { query: { filter, paging: { limit: 1 } } },
      readOnly: true,
      operation: 'Wix Contacts query',
      parse: queryContactsResponseSchema,
    });
    for (const contact of parsed.contacts) {
      const id = (contact.id ?? contact._id ?? '').trim();
      if (id) return id;
    }
    return null;
  } catch {
    return null;
  }
}

const findExistingContactIdByEmail = (normalizedEmail: string): Promise<string | null> =>
  queryFirstWixContactId({ 'primaryInfo.email': { $eq: normalizedEmail } });

/** Best-effort Wix Contacts V4 label attachment. Never throws. */
export async function attachWixContactLabel(
  contactId: string,
  labelKey: string,
  timeoutMs: number = UPSTREAM_READ_TIMEOUT_MS
): Promise<boolean> {
  try {
    const res = await fetchManagedWixApi(`${WIX_CONTACTS_URL}/${encodeURIComponent(contactId)}/labels`, {
      method: 'POST',
      body: { labelKeys: [labelKey] },
      readOnly: false,
      timeoutMs,
    });
    const ok = res.ok;
    await cancelResponseBody(res);
    return ok;
  } catch {
    return false;
  }
}

interface WixReferralPhoneContactsMatch {
  contactIds: string[];
  hasWingmanReferredLabel: boolean;
}

/** Builds a Wix Contacts V4 filter matching candidate E.164 and/or local plain phone strings via `$or`. */
export function buildPhoneQueryFilter(phoneCandidates: readonly string[]): Record<string, unknown> | null {
  const e164Phones = [...new Set(phoneCandidates.filter((p) => p.startsWith('+')))];
  const plainPhones = [...new Set(phoneCandidates.filter((p) => p.length > 0 && !p.startsWith('+')))];
  if (e164Phones.length === 0 && plainPhones.length === 0) return null;
  return e164Phones.length > 0 && plainPhones.length > 0
    ? { $or: [eqOrIn('info.phones.e164Phone', e164Phones), eqOrIn('info.phones.phone', plainPhones)] }
    : e164Phones.length > 0
      ? eqOrIn('info.phones.e164Phone', e164Phones)
      : eqOrIn('info.phones.phone', plainPhones);
}

/**
 * Resolves Wix Contacts V4 records matching candidate phone numbers (E.164 and/or local plain format).
 * Returns deduplicated contact IDs (so callers can filter Bookings Reader V2 by `booking.contactDetails.contactId`,
 * since `booking.contactDetails.phone` is a non-filterable PII field) plus whether any match already carries
 * the `"Wingman Referred"` label. Fails closed by throwing on HTTP error, malformed payload, or network failure.
 */
export async function findWixReferralContactsByPhone(
  phoneCandidates: readonly string[]
): Promise<WixReferralPhoneContactsMatch> {
  const filter = buildPhoneQueryFilter(phoneCandidates);
  if (!filter) return { contactIds: [], hasWingmanReferredLabel: false };

  const parsed = await fetchManagedWixJson(WIX_CONTACTS_QUERY_URL, {
    method: 'POST',
    body: { query: { filter, paging: { limit: 25 } } },
    readOnly: true,
    operation: 'Wix Contacts phone query',
    parse: queryContactsResponseSchema,
  });

  const contactIdSet = new Set<string>();
  let hasWingmanReferredLabel = false;
  for (const contact of parsed.contacts) {
    const id = (contact.id ?? contact._id ?? '').trim();
    if (id) contactIdSet.add(id);
    if (
      !hasWingmanReferredLabel &&
      (contact.info?.labelKeys?.items ?? []).some((key) => key.toLowerCase().includes('wingman-referred'))
    ) {
      hasWingmanReferredLabel = true;
    }
  }
  return { contactIds: [...contactIdSet], hasWingmanReferredLabel };
}

/**
 * Best-effort Wix Contacts V4 upsert for an invited Wingman friend:
 * - Creates the friend in Wix Contacts (with name, primary email, mobile phone, and
 *   `"Wingman Referred"` label) so they appear immediately in Wix Dashboard → Contacts.
 * - If a contact with that email already exists (with 0 prior bookings), labels them
 *   with `"Wingman Referred"` instead of creating a duplicate.
 * - Never throws or blocks coupon issuance if Contacts write scopes are not enabled yet.
 */
export async function upsertWixWingmanFriendContact(input: {
  friendEmail: string;
  friendPhone: string;
  friendName?: string;
}): Promise<UpsertWingmanFriendContactResult | null> {
  const normalizedEmail = normalizeMemberEmail(input.friendEmail);
  const trimmedPhone = input.friendPhone.trim();
  if (!normalizedEmail) return null;

  try {
    const [existingId, labelKey] = await Promise.all([
      findExistingContactIdByEmail(normalizedEmail).catch(() => null),
      findOrCreateWixContactLabelKey(WINGMAN_REFERRED_LABEL_DISPLAY_NAME),
    ]);

    if (existingId) {
      const labeled = labelKey ? await attachWixContactLabel(existingId, labelKey) : false;
      return { contactId: existingId, created: false, labeled };
    }

    const splitName = input.friendName
      ? splitWixContactName(input.friendName, { optionalLastName: true, maxLength: 100 })
      : null;
    const name = splitName
      ? { first: splitName.firstName, ...(splitName.lastName ? { last: splitName.lastName } : {}) }
      : undefined;
    const baseInfo: Record<string, unknown> = {
      ...(name ? { name } : {}),
      emails: { items: [{ tag: 'MAIN', email: normalizedEmail, primary: true }] },
      ...(trimmedPhone
        ? {
            phones: {
              items: [
                {
                  tag: 'MOBILE',
                  ...(isIsraeliPhone(trimmedPhone) ? { countryCode: 'IL' } : {}),
                  phone: trimmedPhone,
                  primary: true,
                },
              ],
            },
          }
        : {}),
    };

    const createOnce = async (includeLabel: boolean): Promise<Response> =>
      fetchManagedWixApi(WIX_CONTACTS_URL, {
        method: 'POST',
        body: {
          info: includeLabel && labelKey ? { ...baseInfo, labelKeys: { items: [labelKey] } } : baseInfo,
          allowDuplicates: false,
        },
        readOnly: false,
      });

    let labeled = Boolean(labelKey);
    let res = await createOnce(Boolean(labelKey));
    if (!res.ok && labelKey && (res.status === 400 || res.status === 403)) {
      await cancelResponseBody(res);
      labeled = false;
      res = await createOnce(false);
    }
    if (!res.ok) {
      await cancelResponseBody(res);
      return null;
    }
    const parsed = createContactResponseSchema.safeParse(await res.json());
    const contactId = parsed.success ? (parsed.data.contact?.id ?? parsed.data.contact?._id ?? '').trim() : '';
    if (!contactId) return null;
    return { contactId, created: true, labeled };
  } catch {
    return null;
  }
}
