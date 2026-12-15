import 'server-only';

import { z } from 'zod';
import { buildWixConsentNote } from '@/lib/booking/client/wix-consent-note';
import { GROUND_SCHOOL_TUITION_ILS } from '@/lib/ground-school/constants';
import { cancelResponseBody, UPSTREAM_READ_TIMEOUT_MS } from '@/lib/http/timeouts';
import type { GroundSchoolCheckoutCommand } from '@/lib/validation';
import { createWixCartHostedCheckout } from './cart-v2-server';
import { wixCatalogLineItem } from './cart-v2-shared';
import {
  WIX_GROUND_SCHOOL_CONTACT_LABEL,
  WIX_STORES_APP_ID,
  wixGroundSchoolFormId,
  wixGroundSchoolProductId,
} from './catalog';
import { normalizeWixPhone } from './checkout-prefill';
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
      timeoutMs: UPSTREAM_READ_TIMEOUT_MS,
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
        timeoutMs: UPSTREAM_READ_TIMEOUT_MS,
      }
    );
    const ok = res.ok;
    await cancelResponseBody(res);
    return ok;
  } catch {
    return false;
  }
}

function splitInquiryName(fullName: string): { firstName: string; lastName?: string } {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { firstName: 'SimDream' };
  if (parts.length === 1) return { firstName: parts[0]!.slice(0, 100) };
  return { firstName: parts[0]!.slice(0, 100), lastName: parts.slice(1).join(' ').slice(0, 100) };
}

function buildSubmissionPayload(input: GroundSchoolWixInquiryInput) {
  const name = splitInquiryName(input.fullName);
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
  const consentNote = buildWixConsentNote({
    language: input.consent.language,
    confirmedAtIso: input.consent.acceptedAt,
    birthday: null,
  });
  const cartNote = `${consentNote} | Ground School (8w/60h) | pathway=${input.pathway} | modality=${input.modality}`.slice(
    0,
    1_000
  );

  const { cartId, url } = await createWixCartHostedCheckout({
    catalogItems: [wixCatalogLineItem(WIX_STORES_APP_ID, wixGroundSchoolProductId())],
    customer: {
      fullName: input.fullName,
      email: input.email,
      phone: input.phone,
      note: cartNote,
    },
    requireCustomerPatch: true,
    logTag: '[wix:ground-school]',
    cartCreateErrorMessage: 'Wix did not create a Ground School checkout cart.',
    insecureUrlErrorMessage: 'Wix did not return a secure Ground School checkout URL.',
  });

  return {
    kind: 'wix',
    url,
    cartId,
    amountIls: GROUND_SCHOOL_TUITION_ILS,
  };
}
