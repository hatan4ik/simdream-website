import type { APIRoute } from '@wix/custom-extensions/types';
import { auth, httpClient } from '@wix/essentials';
import { asRecord, jsonResponse, str, wixRequestJson } from '../../extensions/backend/shared/admin-customer-http.ts';
import { contactPrimaryEmail } from '../../extensions/backend/shared/admin-customer-lookup.ts';
import {
  hasAnyWipeAction,
  validateWipeConfirmation,
  verifyAdminCallerPolicy,
  type TokenInfoLike,
  type WipeRequest,
} from '../../extensions/backend/shared/admin-customer-rules.ts';
import { executeCustomerWipe } from '../../extensions/backend/shared/admin-customer-wipe.ts';

const CONTACTS_BASE_URL = 'https://www.wixapis.com/contacts/v4/contacts';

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

  let body: Partial<WipeRequest>;
  try {
    body = (await request.json()) as Partial<WipeRequest>;
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400);
  }

  const contactId = typeof body.contactId === 'string' ? body.contactId.trim() : '';
  const confirmText = typeof body.confirmText === 'string' ? body.confirmText : '';
  const reason = typeof body.reason === 'string' ? body.reason : '';
  const actions = body.actions && typeof body.actions === 'object' ? body.actions : null;

  if (!contactId || !actions || !hasAnyWipeAction(actions)) {
    return jsonResponse({ error: 'Select a customer and at least one cleanup action.' }, 400);
  }

  const fetcher = (url: string, init?: RequestInit) => httpClient.fetchWithAuth(url, init);
  const contactRes = await wixRequestJson<{ contact?: unknown }>(fetcher, `${CONTACTS_BASE_URL}/${encodeURIComponent(contactId)}`, {
    method: 'GET',
    fallbackError: 'Failed to load target contact',
  });
  if (!contactRes.ok) {
    return jsonResponse({ error: contactRes.error ?? 'Target contact not found.' }, contactRes.status || 404);
  }
  const rawContact = asRecord(contactRes.data?.contact ?? contactRes.data);
  const contactEmail = contactPrimaryEmail(rawContact);
  const contactMemberId = str(asRecord(rawContact.source).wixMemberId) || str(asRecord(rawContact.memberInfo).memberId) || undefined;

  const confirmation = validateWipeConfirmation({
    isStaging: gate.isStaging,
    email: contactEmail,
    contactId,
    confirmText,
    reason,
  });
  if (!confirmation.ok) {
    return jsonResponse({ error: confirmation.error }, 400);
  }

  const response = await executeCustomerWipe({
    fetcher,
    environment: { siteId: gate.siteId, isStaging: gate.isStaging, callerUserId: gate.userId },
    contactEmail,
    ...(contactMemberId ? { contactMemberId } : {}),
    request: { contactId, confirmText, reason, actions },
    validatedReason: confirmation.reason,
  });
  return jsonResponse(response, 200);
};
