import 'server-only';

import { z } from 'zod';
import { buildWixConsentNote } from '@/lib/booking/client/wix-consent-note';
import {
  GROUND_SCHOOL_COURSES,
  GROUND_SCHOOL_ORAL_PREP,
  getGroundSchoolOfferingTuitionIls,
} from '@/lib/ground-school/constants';
import type { GroundSchoolOfferingId } from '@/types';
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
import { normalizeWixPhone, splitWixContactName } from './checkout-prefill';
import { createWixClient, wixPost } from './client';
import { attachWixContactLabel, findOrCreateWixContactLabelKey } from './loyalty-referral-contacts';
import { fetchManagedWixApi, getManagedWixAppCredentials } from './managed-app-auth';

const WIX_FORM_SUBMISSIONS_URL = 'https://www.wixapis.com/form-submission-service/v4/submissions';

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

interface GroundSchoolWixInquiryInput {
  courseId?: GroundSchoolOfferingId;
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

async function attachGroundSchoolLabel(
  contactId: string,
  timeoutMs: number = UPSTREAM_READ_TIMEOUT_MS
): Promise<boolean> {
  const labelKey = await findOrCreateWixContactLabelKey(WIX_GROUND_SCHOOL_CONTACT_LABEL, timeoutMs);
  return labelKey ? attachWixContactLabel(contactId, labelKey, timeoutMs) : false;
}

function buildSubmissionPayload(input: GroundSchoolWixInquiryInput) {
  const name = splitWixContactName(input.fullName, { optionalLastName: true, maxLength: 100 }) ?? {
    firstName: 'SimDream',
  };
  const phone = normalizeWixPhone(input.phone) ?? input.phone.trim();
  const courseTag = input.courseId
    ? input.courseId === 'ppl-oral'
      ? `PPL-ORAL (${GROUND_SCHOOL_ORAL_PREP.acsCode})`
      : `${input.courseId.toUpperCase()} (${GROUND_SCHOOL_COURSES[input.courseId].examCode})`
    : null;
  const submissions: Record<string, string> = {
    first_name: name.firstName,
    email: input.email.trim(),
    phone,
    pathway: courseTag ? `${input.pathway}:${courseTag}` : input.pathway,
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
        timeoutMs: UPSTREAM_READ_TIMEOUT_MS,
      });
      if (!response.ok) {
        await cancelResponseBody(response);
        return { attempted: true, ok: false };
      }
      rawResponse = await response.json().catch(() => null);
    } else {
      const client = createWixClient();
      rawResponse = await wixPost<unknown>(WIX_FORM_SUBMISSIONS_URL, payload, {
        client,
        timeoutMs: UPSTREAM_READ_TIMEOUT_MS,
      });
    }

    const parsed = formSubmissionResponseSchema.safeParse(rawResponse);
    const submissionId = parsed.success ? parsed.data.submission?.id : undefined;
    const contactId = parsed.success ? parsed.data.submission?.contactId : undefined;
    const labeled =
      hasManagedCreds && contactId ? await attachGroundSchoolLabel(contactId, UPSTREAM_READ_TIMEOUT_MS) : false;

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
  const offeringId: GroundSchoolOfferingId = input.courseId ?? 'ppl';
  const consentNote = buildWixConsentNote({
    language: input.consent.language,
    confirmedAtIso: input.consent.acceptedAt,
    birthday: null,
    ...(typeof input.consent.mediaReleaseAccepted === 'boolean'
      ? { mediaReleaseAccepted: input.consent.mediaReleaseAccepted }
      : {}),
  });
  const offeringMeta =
    offeringId === 'ppl-oral'
      ? `Ground School Oral Prep (${GROUND_SCHOOL_ORAL_PREP.totalHours}h / ${GROUND_SCHOOL_ORAL_PREP.sessionCount}x${GROUND_SCHOOL_ORAL_PREP.hoursPerSession}h) | course=${GROUND_SCHOOL_ORAL_PREP.id}/${GROUND_SCHOOL_ORAL_PREP.acsCode}`
      : `Ground School (${GROUND_SCHOOL_COURSES[offeringId].durationWeeks}w/${GROUND_SCHOOL_COURSES[offeringId].academicHours}h) | course=${offeringId}/${GROUND_SCHOOL_COURSES[offeringId].examCode}`;
  const cartNote = `${consentNote} | ${offeringMeta} | pathway=${input.pathway} | modality=${input.modality}`.slice(
    0,
    1_000
  );

  const { cartId, url } = await createWixCartHostedCheckout({
    catalogItems: [wixCatalogLineItem(WIX_STORES_APP_ID, wixGroundSchoolProductId(offeringId))],
    customer: {
      fullName: input.fullName,
      email: input.email,
      phone: input.phone,
      birthDate: input.birthDate,
      note: cartNote,
    },
    language: input.consent.language,
    prefillShippingContact: true,
    requireCustomerPatch: true,
    logTag: '[wix:ground-school]',
    cartCreateErrorMessage: 'Wix did not create a Ground School checkout cart.',
    insecureUrlErrorMessage: 'Wix did not return a secure Ground School checkout URL.',
  });

  return {
    kind: 'wix',
    url,
    cartId,
    amountIls: getGroundSchoolOfferingTuitionIls(offeringId),
  };
}
