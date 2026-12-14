import 'server-only';

import { z } from 'zod';
import { CheckoutError } from './gift-cards';
import { buildWixConsentNote } from '@/lib/booking/client/wix-consent-note';
import { GROUND_SCHOOL_TUITION_ILS } from '@/lib/ground-school/constants';
import { cancelResponseBody, UPSTREAM_READ_TIMEOUT_MS } from '@/lib/http/timeouts';
import type { GroundSchoolCheckoutCommand } from '@/lib/validation';
import {
  WIX_CART_V2_URL,
  isHttpsCheckoutUrl,
  wixCartUrl,
  wixCatalogLineItem,
  wixCreateCartBody,
  type WixCartCreateResponse,
  type WixCheckoutUrlResponse,
} from './cart-v2-shared';
import {
  WIX_GROUND_SCHOOL_CONTACT_LABEL,
  WIX_STORES_APP_ID,
  wixGroundSchoolFormId,
  wixGroundSchoolProductId,
} from './catalog';
import { normalizeWixPhone, patchWixCartCustomerInfo, splitWixContactName } from './checkout-prefill';
import { createWixClient, wixPost } from './client';
import {
  fetchManagedWixApi,
  getManagedWixAppAuthEpoch,
  getManagedWixAppCredentials,
} from './managed-app-auth';

const WIX_FORM_SUBMISSIONS_URL = 'https://www.wixapis.com/form-submission-service/v4/submissions';
const WIX_CONTACTS_URL = 'https://www.wixapis.com/contacts/v4/contacts';
const WIX_CONTACTS_LABELS_URL = 'https://www.wixapis.com/contacts/v4/labels';

const formSubmissionResponseSchema = z
  .object({
    submission: z
      .object({
        id: z.string().optional(),
        contactId: z.string().optional(),
      })
      .loose()
      .optional(),
  })
  .loose();

const labelResponseSchema = z
  .object({
    label: z.object({ key: z.string().min(1) }).loose().optional(),
  })
  .loose();

let cachedGroundSchoolLabelKey: { epoch: number; key: string } | null = null;

interface GroundSchoolWixInquiryInput {
  fullName: string;
  email: string;
  phone: string;
  pathway: string;
  modality: string;
  focusTopics?: string;
}

interface GroundSchoolWixInquiryResult {
  attempted: boolean;
  ok: boolean;
  submissionId?: string;
  contactId?: string;
  labeled?: boolean;
}

async function findOrCreateGroundSchoolLabelKey(): Promise<string | null> {
  const epoch = getManagedWixAppAuthEpoch();
  if (cachedGroundSchoolLabelKey && cachedGroundSchoolLabelKey.epoch === epoch) {
    return cachedGroundSchoolLabelKey.key;
  }
  try {
    const res = await fetchManagedWixApi(WIX_CONTACTS_LABELS_URL, {
      method: 'POST',
      body: { displayName: WIX_GROUND_SCHOOL_CONTACT_LABEL },
      readOnly: false,
    });
    if (!res.ok) {
      await cancelResponseBody(res);
      return null;
    }
    const parsed = labelResponseSchema.safeParse(await res.json());
    const key = parsed.success ? parsed.data.label?.key.trim() : '';
    if (!key) return null;
    if (getManagedWixAppAuthEpoch() === epoch) {
      cachedGroundSchoolLabelKey = { epoch, key };
    }
    return key;
  } catch {
    return null;
  }
}

async function attachGroundSchoolLabel(contactId: string): Promise<boolean> {
  const labelKey = await findOrCreateGroundSchoolLabelKey();
  if (!labelKey) return false;
  try {
    const res = await fetchManagedWixApi(
      `${WIX_CONTACTS_URL}/${encodeURIComponent(contactId)}/labels`,
      {
        method: 'POST',
        body: { labelKeys: [labelKey] },
        readOnly: false,
      }
    );
    const ok = res.ok;
    await cancelResponseBody(res);
    return ok;
  } catch {
    return false;
  }
}

function buildSubmissionPayload(input: GroundSchoolWixInquiryInput) {
  const name = splitWixContactName(input.fullName) ?? { firstName: input.fullName.trim().slice(0, 100), lastName: '' };
  const phone = normalizeWixPhone(input.phone) ?? input.phone.trim();
  const submissions: Record<string, string> = {
    first_name: name.firstName,
    email: input.email.trim(),
    phone,
    pathway: input.pathway,
    modality: input.modality,
  };
  if (name.lastName) submissions.last_name = name.lastName;
  if (input.focusTopics?.trim()) submissions.focus_topics = input.focusTopics.trim();

  return {
    submission: {
      formId: wixGroundSchoolFormId(),
      submissions,
    },
  };
}

/**
 * Records a Ground School inquiry on the Wix backend via Form Submissions V4
 * (which automatically creates/updates the Wix CRM contact via field `contactMapping`)
 * and tags the resulting contact with the "Ground School" label when Managed App
 * credentials are available.
 */
export async function submitGroundSchoolWixInquiry(
  input: GroundSchoolWixInquiryInput
): Promise<GroundSchoolWixInquiryResult> {
  const hasManagedCreds = getManagedWixAppCredentials() !== null;
  const hasExplicitVisitorClient = Boolean(process.env.NEXT_PUBLIC_WIX_CLIENT_ID?.trim());

  if (!hasManagedCreds && !hasExplicitVisitorClient) {
    return { attempted: false, ok: false };
  }

  const payload = buildSubmissionPayload(input);

  try {
    let rawResponse: unknown;
    if (hasManagedCreds) {
      const response = await fetchManagedWixApi(WIX_FORM_SUBMISSIONS_URL, {
        method: 'POST',
        body: payload,
        readOnly: false,
      });
      if (!response.ok) {
        await cancelResponseBody(response);
        return { attempted: true, ok: false };
      }
      rawResponse = await response.json().catch(() => null);
    } else {
      const client = createWixClient();
      rawResponse = await wixPost<unknown>(WIX_FORM_SUBMISSIONS_URL, payload, { client });
    }

    const parsed = formSubmissionResponseSchema.safeParse(rawResponse);
    const submissionId = parsed.success ? parsed.data.submission?.id : undefined;
    const contactId = parsed.success ? parsed.data.submission?.contactId : undefined;
    const labeled = hasManagedCreds && contactId ? await attachGroundSchoolLabel(contactId) : false;

    return {
      attempted: true,
      ok: true,
      ...(submissionId ? { submissionId } : {}),
      ...(contactId ? { contactId } : {}),
      labeled,
    };
  } catch {
    return { attempted: true, ok: false };
  }
}

interface GroundSchoolCheckoutResult {
  kind: 'wix';
  url: string;
  cartId: string;
  amountIls: number;
}

/**
 * Creates a native Wix eCommerce Cart V2 for the Ground School course product,
 * stamps customer contact details and consent + cohort metadata onto Cart V2,
 * and returns a verified HTTPS Wix Hosted Checkout URL.
 */
export async function createGroundSchoolWixCheckout(
  input: GroundSchoolCheckoutCommand
): Promise<GroundSchoolCheckoutResult> {
  const normalizedPhone = normalizeWixPhone(input.phone);
  if (!normalizedPhone) {
    throw new CheckoutError('Enter a phone number with a country code, for example +972…');
  }

  const productId = wixGroundSchoolProductId();
  const client = createWixClient();
  const cartResponse = await wixPost<WixCartCreateResponse>(
    WIX_CART_V2_URL,
    wixCreateCartBody([wixCatalogLineItem(WIX_STORES_APP_ID, productId)]),
    { client }
  );

  const cartId = cartResponse.cart?.id;
  if (!cartId) {
    throw new Error('Wix did not create a Ground School checkout cart.');
  }

  const student = splitWixContactName(input.fullName) ?? { firstName: 'SimDream', lastName: 'Student' };
  const consentNote = buildWixConsentNote({
    language: input.consent.language,
    confirmedAtIso: input.consent.acceptedAt,
    birthday: null,
  });
  const cartNote = `${consentNote} | Ground School (8w/60h) | pathway=${input.pathway} | modality=${input.modality}`.slice(
    0,
    1_000
  );

  try {
    const patchResponse = await patchWixCartCustomerInfo(
      (req, init) => client.fetchWithAuth(req, init),
      cartId,
      {
        firstName: student.firstName,
        lastName: student.lastName,
        email: input.email.trim(),
        phone: normalizedPhone,
        note: cartNote,
      },
      UPSTREAM_READ_TIMEOUT_MS
    );
    const patchOk = patchResponse.ok;
    await cancelResponseBody(patchResponse);
    if (!patchOk) {
      throw new CheckoutError('Unable to record checkout confirmation. Please try again.', 503);
    }
  } catch (error) {
    if (error instanceof CheckoutError) throw error;
    throw new CheckoutError('Unable to record checkout confirmation. Please try again.', 503);
  }

  const checkoutResponse = await wixPost<WixCheckoutUrlResponse>(
    wixCartUrl(cartId, 'get-checkout-url'),
    {},
    { client, timeoutMs: UPSTREAM_READ_TIMEOUT_MS }
  );
  const checkoutUrl = checkoutResponse.checkoutUrl;
  let secure = false;
  if (checkoutUrl) {
    try {
      secure = isHttpsCheckoutUrl(checkoutUrl);
    } catch {
      secure = false;
    }
  }
  if (!checkoutUrl || !secure) {
    throw new Error('Wix did not return a secure Ground School checkout URL.');
  }

  return {
    kind: 'wix',
    url: checkoutUrl,
    cartId,
    amountIls: GROUND_SCHOOL_TUITION_ILS,
  };
}
