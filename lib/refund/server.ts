import 'server-only';

/**
 * Server entry of the refund module: email delivery, the service and the request
 * guards, plus the zod request schemas. Pure, client-safe code (policy, fields, copy) is
 * exported from `./index`.
 */
export { isRefundMailConfigured, refundInbox } from './refund-notify';
export {
  readRefundJson,
  refundClientAddress,
  refundDeskContact,
  rejectCrossOrigin,
  throttleRefundRequest,
} from './refund-request-guard';
export {
  RefundUnavailableError,
  resetRefundRequestsForTests,
  submitRefundRequest,
  type RefundReceipt,
  type RefundStatus,
  type StoredRefundRequest,
} from './refund-service';
export {
  refundLookupSchema,
  refundSubmissionSchema,
  type RefundLookupRequest,
  type RefundSubmission,
} from './refund-schema';
