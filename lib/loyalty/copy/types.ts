import type { VisibleFaq } from '@/lib/seo/structured-data';
import type { CrewRankId, OffPeakUpgradeId } from '../loyalty-rules';

export interface EarnExampleItem {
  durationLabel: string;
  creditsLabel: string;
  currencyCreditsLabel: string;
  packageHint: string;
}

export interface CrewRankCopy {
  id: CrewRankId;
  name: string;
  qualification: string;
  multiplierNote: string;
  perks: readonly string[];
}

export interface RedeemPathCopy {
  id: 'checkout_offset' | 'shareable_voucher' | 'offpeak_upgrades';
  title: string;
  badge: string;
  summary: string;
  highlights: readonly string[];
}

export interface OffPeakUpgradeCopy {
  id: OffPeakUpgradeId;
  title: string;
  valueLabel: string;
  windowLabel: string;
}

export interface CrewClubCopy {
  heroEyebrow: string;
  heroTitle: string;
  heroLead: string;
  neverExpireBadge: string;
  neverExpireNote: string;
  bookCta: string;
  dashboardCta: string;
  jumpEarn: string;
  jumpRanks: string;
  jumpRedeem: string;
  jumpWingman: string;
  jumpFaq: string;

  earnEyebrow: string;
  earnTitle: string;
  earnLead: string;
  earnEquationLabel: string;
  earnExamples: readonly EarnExampleItem[];
  earnBaseColumnLabel: string;
  earnCurrencyColumnLabel: string;
  currencyBonusTitle: string;
  currencyBonusBadge: string;
  currencyBonusBody: string;

  ranksEyebrow: string;
  ranksTitle: string;
  ranksLead: string;
  ranksMultiplierLabel: string;
  ranksQualificationLabel: string;
  ranks: readonly CrewRankCopy[];

  redeemEyebrow: string;
  redeemTitle: string;
  redeemLead: string;
  redeemPaths: readonly RedeemPathCopy[];
  upgradesTableTitle: string;
  upgradesColReward: string;
  upgradesColCredits: string;
  upgradesColValue: string;
  upgradesColWindow: string;
  upgrades: readonly OffPeakUpgradeCopy[];

  wingmanEyebrow: string;
  wingmanTitle: string;
  wingmanLead: string;
  wingmanFriendTitle: string;
  wingmanFriendAmount: string;
  wingmanFriendBody: string;
  wingmanReferrerTitle: string;
  wingmanReferrerAmount: string;
  wingmanReferrerBody: string;
  wingmanCapNote: string;
  welcomePerkEyebrow: string;
  welcomePerkTitle: string;
  welcomePerkBody: string;

  finePrintTitle: string;
  finePrintItems: readonly string[];
  finePrintRulesLink: string;
  finePrintOffersLink: string;

  faqEyebrow: string;
  faqTitle: string;
  faqLead: string;
  faqs: readonly VisibleFaq[];

  ctaTitle: string;
  ctaBody: string;
  ctaPrimary: string;
  ctaSecondary: string;
}
