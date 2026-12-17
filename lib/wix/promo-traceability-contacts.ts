import 'server-only';

import { z } from 'zod';
import { createTtlCache } from '@/lib/cache/ttl-cache';
import { cancelResponseBody } from '@/lib/http/timeouts';
import {
  fetchManagedWixApi,
  fetchManagedWixJson,
  getManagedWixAppAuthEpoch,
  getManagedWixAppCredentials,
  WixUpstreamError,
} from './managed-app-auth';
import { PROMO_CONTACT_FIELD_NAMES } from './promo-traceability-schema';

export interface ContactPromoTraceabilityStamp {
  referredBy?: string;
  wingmanCodeIssued?: string;
  wingmanStatus?: string;
  lastPromoUsed?: string;
  lastGiftCardUsed?: string;
}

const WIX_EXTENDED_FIELDS_QUERY_URL = 'https://www.wixapis.com/contacts/v4/extended-fields/query';
const WIX_CONTACTS_BASE_URL = 'https://www.wixapis.com/contacts/v4/contacts';
const EXTENDED_FIELDS_CACHE_TTL_MS = 5 * 60_000;

const extendedFieldItemSchema = z.object({ key: z.string().optional(), displayName: z.string().optional() }).loose();
const extendedFieldsQueryResponseSchema = z
  .object({
    fields: z.array(extendedFieldItemSchema).optional(),
    extendedFields: z.array(extendedFieldItemSchema).optional(),
  })
  .loose();
const contactGetResponseSchema = z
  .object({
    contact: z.object({ revision: z.union([z.number(), z.string()]).optional() }).loose().optional(),
    revision: z.union([z.number(), z.string()]).optional(),
  })
  .loose();

const extendedFieldKeysCache = createTtlCache<string, Record<string, string>>({
  maxEntries: 1,
  ttlMs: EXTENDED_FIELDS_CACHE_TTL_MS,
  epoch: getManagedWixAppAuthEpoch,
});

/** Test seam: clears the per-isolate Contacts V4 extended-field key cache. */
export function resetPromoTraceabilityCachesForTests(): void {
  extendedFieldKeysCache.clear();
}

function parseContactRevision(raw: unknown): number | null {
  if (raw === undefined || raw === null) return null;
  const str = typeof raw === 'string' ? raw.trim() : '';
  const num = typeof raw === 'number' ? raw : str ? Number(str) : NaN;
  return Number.isFinite(num) && num >= 0 ? Math.trunc(num) : null;
}

function resolveContactExtendedFieldKeys(): Promise<Record<string, string>> {
  return extendedFieldKeysCache.getOrLoad('default', async () => {
    const parsed = await fetchManagedWixJson(WIX_EXTENDED_FIELDS_QUERY_URL, {
      method: 'POST',
      body: { query: { paging: { limit: 100 } } },
      readOnly: true,
      operation: 'Wix Contacts extended-fields query',
      parse: extendedFieldsQueryResponseSchema,
    });
    const keysByDisplayName: Record<string, string> = {};
    for (const field of parsed.fields ?? parsed.extendedFields ?? []) {
      const key = field.key?.trim();
      const displayName = field.displayName?.trim();
      if (key && displayName) keysByDisplayName[displayName] = key;
    }
    return keysByDisplayName;
  });
}

/**
 * Best-effort Contacts V4 extended-field stamper. Resolves custom field keys dynamically
 * by `displayName` using a `workerd`-safe TTL cache, passes integer `revision` in the
 * JSON body, and retries once on HTTP 409 conflict. Never throws.
 */
export async function stampContactPromoTraceability(
  contactId: string,
  stamp: ContactPromoTraceabilityStamp
): Promise<boolean> {
  const trimmedContactId = contactId.trim();
  if (!trimmedContactId || !getManagedWixAppCredentials()) return false;

  const requested: Array<[string, string]> = [];
  const entries: Array<[string, string | undefined]> = [
    [PROMO_CONTACT_FIELD_NAMES.referredBy, stamp.referredBy],
    [PROMO_CONTACT_FIELD_NAMES.wingmanCodeIssued, stamp.wingmanCodeIssued],
    [PROMO_CONTACT_FIELD_NAMES.wingmanStatus, stamp.wingmanStatus],
    [PROMO_CONTACT_FIELD_NAMES.lastPromoUsed, stamp.lastPromoUsed],
    [PROMO_CONTACT_FIELD_NAMES.lastGiftCardUsed, stamp.lastGiftCardUsed],
  ];
  for (const [name, val] of entries) if (val?.trim()) requested.push([name, val.trim()]);
  if (requested.length === 0) return false;

  try {
    const keysByDisplayName = await resolveContactExtendedFieldKeys();
    const items: Record<string, string> = {};
    for (const [displayName, value] of requested) {
      const key = keysByDisplayName[displayName];
      if (key) items[key] = value;
    }
    if (Object.keys(items).length === 0) return false;

    const contactUrl = `${WIX_CONTACTS_BASE_URL}/${encodeURIComponent(trimmedContactId)}`;
    const fetchRevision = async (): Promise<number | null> => {
      try {
        const parsedContact = await fetchManagedWixJson(contactUrl, {
          method: 'GET',
          readOnly: true,
          operation: 'Promo traceability contact revision lookup',
          parse: contactGetResponseSchema,
        });
        return parseContactRevision(parsedContact.contact?.revision ?? parsedContact.revision);
      } catch (error) {
        console.warn('Promo traceability contact revision lookup failed', {
          status: error instanceof WixUpstreamError ? error.status : undefined,
        });
        return null;
      }
    };
    const patchOnce = async (revision: number): Promise<{ ok: boolean; status: number }> => {
      const patchRes = await fetchManagedWixApi(contactUrl, {
        method: 'PATCH',
        body: { revision, info: { extendedFields: { items } } },
        readOnly: false,
      });
      const result = { ok: patchRes.ok, status: patchRes.status };
      await cancelResponseBody(patchRes);
      return result;
    };

    let revision = await fetchRevision();
    if (revision === null) return false;
    let attempt = await patchOnce(revision);
    if (!attempt.ok && attempt.status === 409) {
      revision = await fetchRevision();
      if (revision === null) return false;
      attempt = await patchOnce(revision);
    }
    if (!attempt.ok) console.warn('Promo traceability contact patch failed', { status: attempt.status });
    return attempt.ok;
  } catch (error) {
    console.warn('Promo traceability contact stamp failed', error instanceof Error ? error.name : 'unknown');
    return false;
  }
}
