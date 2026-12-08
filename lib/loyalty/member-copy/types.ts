import type { CrewRankId } from '../loyalty-rules';

export interface CrewClubDashboardCopy {
  title: string;
  subtitle: string;
  loading: string;
  rulesLink: string;
  balanceLabel: string;
  neverExpiresHint: string;
  rankLabel: string;
  rankNames: Record<CrewRankId, string>;
  nextRankProgress: string;
  topRankBadge: string;
  currencyLabel: string;
  currencyActive: string;
  currencyInactive: string;
  convertTitle: string;
  convertSubtitle: string;
  convertTierCta: string;
  convertPlanCta: string;
  convertingLabel: string;
  convertMinOrderHint: string;
  convertedCodeTitle: string;
  copyCodeLabel: string;
  copiedLabel: string;
  insufficientBalanceError: string;
  convertError: string;
  previewTitle: string;
  previewSubtitle: string;
  previewCta: string;
}

export interface CrewClubBookingCopy {
  toggleTitle: string;
  toggleSubtitle: string;
  applyLabel: string;
  appliedLabel: string;
  removeLabel: string;
  balanceAvailable: string;
  discountLineLabel: string;
  blockedByOtherOffer: string;
  earnPreview: string;
  claimError: string;
}

export interface CrewClubSuccessCopy {
  badge: string;
  title: string;
  subtitle: string;
  signInCta: string;
  learnMoreCta: string;
}

export interface CrewClubMemberCopy {
  dashboard: CrewClubDashboardCopy;
  booking: CrewClubBookingCopy;
  success: CrewClubSuccessCopy;
}
