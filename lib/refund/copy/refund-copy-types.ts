import type {
  RefundBlocker,
  RefundOutcome,
  RefundProductKind,
  RefundPurchaseChannel,
  RefundReason,
} from '../policy';

/**
 * Every customer-visible string of the refund form. Resolved via `/data/i18n/ns/refund/<lang>.json`
 * (Hebrew inline in `copy/he.ts`, non-Hebrew in `copy/locales-intl.json`).
 * Placeholders in `{braces}` are filled by `fillTemplate()`; every language uses the same ones.
 */
export interface RefundCopy {
  header: { eyebrow: string; title: string; intro: string };
  stepper: { label: string; stepOf: string; steps: [string, string, string] };
  actions: { back: string; continue: string; send: string; sending: string; checking: string };
  labels: { required: string; optional: string; newTab: string };
  order: {
    title: string;
    intro: string;
    intentLegend: string;
    intents: {
      cancel: { title: string; hint: string };
      reschedule: { title: string; hint: string };
    };
    rescheduleGuide: {
      title: string;
      freeRule: string;
      feeRule: string;
      contactTitle: string;
      switchToCancel: string;
    };
    kindLegend: string;
    kinds: Record<RefundProductKind, { title: string; hint: string }>;
    referenceLabel: string;
    referenceHints: Record<RefundProductKind, string>;
    orderDateLabel: string;
    orderDateHint: string;
    paidIlsLabel: string;
    paidIlsHint: string;
    checkButton: string;
    checkingButton: string;
    checkNeedBoth: string;
    lookupMatched: string;
    lookupAlreadyCanceled: string;
    lookupNotFound: string;
    lookupUnavailable: string;
    channelLegend: string;
    channels: Record<RefundPurchaseChannel, { title: string; hint: string }>;
    emailLabel: string;
    emailHint: string;
    nameLabel: string;
    phoneLabel: string;
    phoneHint: string;
    sessionDateLabel: string;
    sessionTimeLabel: string;
    sessionHint: string;
    subscription: {
      legend: string;
      audienceLabel: string;
      audiences: { consumer: string; pro: string };
      durationLabel: string;
      durationOption: string;
      usedSessionsLabel: string;
      usedSessionsHint: string;
    };
  };
  verification: {
    verifiedTitle: string;
    verifiedBody: string;
    unverifiedTitle: string;
    unverifiedBody: string;
  };
  reason: {
    title: string;
    intro: string;
    legend: string;
    options: Record<RefundReason, { title: string; hint: string }>;
    extendedRightLabel: string;
    extendedRightHint: string;
    hadStaffConversationLabel: string;
    hadStaffConversationHint: string;
    paidWithGiftVoucherLabel: string;
    paidWithGiftVoucherHint: string;
    messageLabel: string;
    messageHint: string;
    messageCount: string;
  };
  panel: {
    title: string;
    badge: string;
    pending: string;
    statusBadges: {
      eligible: string;
      rescheduleOnly: string;
      notEligible: string;
      alreadyRefunded: string;
      teamReview: string;
    };
    amountBox: {
      label: string;
      ruleFallback: string;
      faultFallback: string;
      subscriptionFallback: string;
      manualFallback: string;
      paidLabel: string;
      alreadyRefundedLabel: string;
      feeLabel: string;
      zeroFeeLabel: string;
      subscriptionUsedLabel: string;
      freeCouponNote: string;
      netLabel: string;
      rescheduleFreeNote: string;
      rescheduleFeeNote: string;
      alreadyCanceledNote: string;
    };
    outcomes: Record<RefundOutcome, { headline: string; body: string }>;
    blockers: Record<RefundBlocker, string>;
    manual: {
      voucher: string;
      duplicate: string;
      forceMajeure: string;
      corporate: string;
      groundSchoolStarted: string;
      subscriptionPastWindow: string;
      noDate: string;
      sessionOver: string;
    };
    facts: {
      session: string;
      assumedTime: string;
      orderDateMissing: string;
      voucherRefundHint: string;
      orderAge: string;
      freeUntil: string;
      fullRefundUntil: string;
      deadlinePassed: string;
      payoutDistance: string;
      payoutInPerson: string;
      clauses: string;
    };
    nudge: { title: string; body: string; whatsapp: string; contact: string };
    disclaimer: string;
  };
  review: {
    title: string;
    intro: string;
    summary: {
      productKind: string;
      order: string;
      channel: string;
      orderDate: string;
      extendedRight: string;
      extendedRightYes: string;
      estimatedRefund: string;
      subscriptionUsage: string;
      contact: string;
      session: string;
      reason: string;
      check: string;
      checkVerified: string;
      checkUnverified: string;
      sessionUnknown: string;
    };
    truth: string;
    rules: string;
    rulesLink: string;
    privacyLink: string;
    honeypotLabel: string;
  };
  success: {
    title: string;
    body: string;
    referenceLabel: string;
    copy: string;
    copied: string;
    print: string;
    receivedAt: string;
    emailed: string;
    notEmailed: string;
    timelineTitle: string;
    timeline: [string, string, string];
    urgent: string;
    contactTitle: string;
    another: string;
  };
  unavailable: { title: string; body: string; contactTitle: string };
  contact: { whatsapp: string; call: string; email: string };
  errors: {
    required: string;
    email: string;
    phone: string;
    reference: string;
    date: string;
    time: string;
    paidIls: string;
    usedSessions: string;
    reason: string;
    declaration: string;
    network: string;
    server: string;
    rateLimited: string;
    invalid: string;
    fixFields: string;
  };
}
