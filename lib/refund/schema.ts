import 'server-only';

import { z } from 'zod';
import { isSupportedLanguage } from '@/lib/i18n/language-preference';
import { isCalendarDate } from '@/lib/utils';
import { blankToUndefined } from '@/lib/validation';
import { REFUND_PRODUCT_KINDS, REFUND_PURCHASE_CHANNELS, REFUND_REASONS } from './policy';
import {
  REFUND_FIELD_LIMITS as L,
  checkEmail,
  checkOrderReference,
  checkPhone,
  normalizeOrderReference,
  reasonFitsProduct,
} from './validation';

/** Server-side Zod validation schema for statutory `/refund` submissions (keeps Zod out of the client bundle). */
export const refundSubmissionSchema = z
  .object({
    clientRequestId: z.uuid(),
    language: z.string().refine(isSupportedLanguage, 'Unsupported language.'),
    productKind: z.enum(REFUND_PRODUCT_KINDS),
    purchaseChannel: z.enum(REFUND_PURCHASE_CHANNELS).optional(),
    extendedConsumerRight: z.boolean().optional(),
    hadStaffConversation: z.boolean().optional(),
    paidWithGiftVoucher: z.boolean().optional(),
    orderReference: z.preprocess(
      blankToUndefined,
      z
        .string()
        .transform(normalizeOrderReference)
        .refine((value) => checkOrderReference(value) === null, 'Enter a valid invoice, booking reference, or voucher code.')
        .optional()
    ),
    orderDate: z.preprocess(
      blankToUndefined,
      z.string().trim().refine(isCalendarDate, 'Use a real calendar date (YYYY-MM-DD).').optional()
    ),
    paidIls: z.preprocess(
      blankToUndefined,
      z.number().finite().min(0).max(L.maxPaidIls).optional()
    ),
    contactName: z.string().trim().min(1).max(L.nameMax),
    email: z.string().trim().max(L.emailMax).refine((value) => checkEmail(value) === null, 'Enter a valid email address.'),
    phone: z.string().trim().refine((value) => checkPhone(value) === null, 'Enter a valid phone number.'),
    sessionDate: z.preprocess(
      blankToUndefined,
      z.string().trim().refine(isCalendarDate, 'Use a real calendar date (YYYY-MM-DD).').optional()
    ),
    sessionTime: z.preprocess(
      blankToUndefined,
      z.string().trim().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:mm.').optional()
    ),
    reason: z.enum(REFUND_REASONS),
    subscription: z
      .object({
        audience: z.enum(['consumer', 'pro']),
        sessionMinutes: z.union([z.literal(30), z.literal(60), z.literal(90)]),
        usedSessionsCount: z.number().int().min(0).max(L.maxUsedSessions),
      })
      .optional(),
    message: z.preprocess(blankToUndefined, z.string().trim().max(L.messageMax).optional()),
    acceptedTruth: z.literal(true, 'Confirm that the information is true.'),
    acceptedRules: z.literal(true, 'Confirm that you accept the refund rules.'),
  })
  .superRefine((value, context) => {
    if (!reasonFitsProduct(value.productKind, value.reason)) {
      context.addIssue({ code: 'custom', path: ['reason'], message: 'This reason does not apply to that product.' });
    }
    if (value.sessionTime && !value.sessionDate) {
      context.addIssue({ code: 'custom', path: ['sessionDate'], message: 'Add the session date as well.' });
    }
    if (value.subscription?.audience === 'pro' && value.subscription.sessionMinutes === 30) {
      context.addIssue({
        code: 'custom',
        path: ['subscription', 'sessionMinutes'],
        message: 'PRO tracks use 60-minute or 90-minute sessions.',
      });
    }
  });

export type RefundSubmission = z.infer<typeof refundSubmissionSchema>;
