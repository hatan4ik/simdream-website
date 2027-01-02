import type { APIRoute } from '@wix/custom-extensions/types';
import { auth, httpClient } from '@wix/essentials';
import { jsonResponse } from '../../extensions/backend/shared/admin-customer-http.ts';
import { lookupCustomerSnapshot } from '../../extensions/backend/shared/admin-customer-lookup.ts';
import {
  classifyLookupInput,
  verifyAdminCallerPolicy,
  type TokenInfoLike,
} from '../../extensions/backend/shared/admin-customer-rules.ts';

export const POST: APIRoute = async ({ request }) => {
  let tokenInfo: TokenInfoLike;
  try {
    tokenInfo = await auth.getTokenInfo();
  } catch {
    return jsonResponse({ error: 'Authentication required.' }, 401);
  }

  const gate = verifyAdminCallerPolicy(tokenInfo, process.env.ADMIN_WIPE_ALLOWED_USER_IDS, {
    requireAllowlistMatch: true,
  });
  if (!gate.ok) return jsonResponse({ error: gate.error }, gate.status);

  let body: { query?: unknown; contactId?: unknown };
  try {
    body = (await request.json()) as { query?: unknown; contactId?: unknown };
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400);
  }

  const contactId = typeof body.contactId === 'string' && body.contactId.trim() ? body.contactId.trim() : undefined;
  const rawQuery = typeof body.query === 'string' ? body.query.trim() : '';
  const target = !contactId ? classifyLookupInput(rawQuery) : undefined;

  if (!contactId && !target) {
    return jsonResponse({ error: 'Enter a valid customer email address or phone number.' }, 400);
  }

  const snapshot = await lookupCustomerSnapshot({
    fetcher: (url, init) => httpClient.fetchWithAuth(url, init),
    environment: { siteId: gate.siteId, isStaging: gate.isStaging, callerUserId: gate.userId },
    ...(target ? { target } : {}),
    ...(contactId ? { contactId } : {}),
  });
  return jsonResponse(snapshot, 200);
};
