export interface CrewClubPerksCopy {
  sectionTitle: string;
  welcomeJumpseat: string;
  ongoingJumpseat: string;
  annualUpgrades: string;
  priorityAccess: string;
}

export interface CrewClubReferralDashboardCopy {
  title: string;
  subtitle: string;
  lockedNotice: string;
  linkLabel: string;
  copyLinkCta: string;
  copiedLabel: string;
  annualCapLabel: string;
  pendingLabel: string;
  friendGetsLabel: string;
  youGetLabel: string;
}

export interface CrewClubReferralClaimCopy {
  badge: string;
  title: string;
  subtitle: string;
  nameLabel: string;
  emailLabel: string;
  phoneLabel: string;
  submitCta: string;
  submittingLabel: string;
  successTitle: string;
  successHint: string;
  copyCodeLabel: string;
  copiedLabel: string;
  bookNowCta: string;
  errorSelfReferral: string;
  errorExistingCustomer: string;
  errorAnnualCap: string;
  errorSelfOrExisting: string;
  errorInvalid: string;
  errorUnavailable: string;
}

export interface CrewClubBookingUpgradesCopy {
  sectionTitle: string;
  cashModeLabel: string;
  extraJumpseatLabel: string;
  plus30mLabel: string;
  moduleLabel: string;
  offPeakOnlyHint: string;
}

export interface CrewClubLedgerCopy {
  title: string;
  empty: string;
  typeEarn: string;
  typeRedeem: string;
  typeAdjust: string;
}

export interface CrewClubPhase2Copy {
  perks: CrewClubPerksCopy;
  referralDashboard: CrewClubReferralDashboardCopy;
  referralClaim: CrewClubReferralClaimCopy;
  bookingUpgrades: CrewClubBookingUpgradesCopy;
  ledger: CrewClubLedgerCopy;
}
