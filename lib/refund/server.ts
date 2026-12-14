import 'server-only';

/** Server entry of the refund module: submission schema, service, mail, and request guards. */
export {
  isRefundMailConfigured,
  readRefundJson,
  refundClientAddress,
  refundDeskContact,
  refundInbox,
  refundSubmissionSchema,
  rejectCrossOrigin,
  RefundInProgressError,
  RefundUnavailableError,
  resetRefundRequestsForTests,
  submitRefundRequest,
  throttleRefundRequest,
  type RefundReceipt,
  type RefundStatus,
  type RefundSubmission,
  type StoredRefundRequest,
} from './service';
