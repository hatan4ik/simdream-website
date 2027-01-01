import { z } from 'zod';
import { CHECKOUT_CONSENT_LANGUAGES, isoDate } from '@/lib/validation';
import { LEGAL_DOCUMENT_VERSION } from '@/lib/legal/versions';

const MAX_SIGNATURE_DATA_URL_LENGTH = 160_000;
const PNG_DATA_URL_RE = /^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/]+=*$/;
const ID_NUMBER_RE = /^[A-Za-z0-9\-/\s]{5,24}$/;
const SAFE_SIGNER_NAME_RE = /^(?!.*(?:https?:\/\/|www\.|[\r\n])).+$/i;

const signatureInputSchema = z
  .discriminatedUnion('mode', [
    z.object({
      mode: z.literal('draw'),
      dataUrl: z
        .string()
        .min(64, 'Signature image is empty.')
        .max(MAX_SIGNATURE_DATA_URL_LENGTH, 'Signature image is too large.')
        .regex(PNG_DATA_URL_RE, 'Signature must be a valid PNG image.'),
    }),
    z.object({
      mode: z.literal('type'),
      typedName: z.string().trim().min(2, 'Enter your full name to sign.').max(120).regex(SAFE_SIGNER_NAME_RE, 'Remove links or line breaks from name.'),
    }),
  ]);

export type SignatureInput = z.infer<typeof signatureInputSchema>;

const guardianSchema = z.object({
  fullName: z.string().trim().min(2).max(120).regex(SAFE_SIGNER_NAME_RE, 'Remove links or line breaks from name.'),
  idNumber: z.string().trim().regex(ID_NUMBER_RE, 'Enter a valid ID or passport number.'),
  signedDate: isoDate,
  signature: signatureInputSchema,
});

export const mediaReleaseSubmissionSchema = z
  .object({
    signedDate: isoDate,
    firstName: z.string().trim().min(1).max(80).regex(SAFE_SIGNER_NAME_RE, 'Remove links or line breaks from name.'),
    lastName: z.string().trim().min(1).max(80).regex(SAFE_SIGNER_NAME_RE, 'Remove links or line breaks from name.'),
    idNumber: z.string().trim().regex(ID_NUMBER_RE, 'Enter a valid ID or passport number.'),
    phone: z.string().trim().min(6).max(32),
    email: z.string().trim().email().max(254),
    participantSignature: signatureInputSchema,
    isMinor: z.boolean().default(false),
    guardian: guardianSchema.optional(),
    acceptedTerms: z.literal(true, 'Confirm you have read and agree to the Media Release & Waiver.'),
    language: z.enum(CHECKOUT_CONSENT_LANGUAGES),
    legalDocumentVersion: z.literal(LEGAL_DOCUMENT_VERSION),
  })
  .superRefine((data, ctx) => {
    if (data.isMinor && !data.guardian) {
      ctx.addIssue({
        code: 'custom',
        path: ['guardian'],
        message: 'Parent or legal guardian approval is required for participants under 18.',
      });
    }
  });

export type MediaReleaseSubmission = z.infer<typeof mediaReleaseSubmissionSchema>;
