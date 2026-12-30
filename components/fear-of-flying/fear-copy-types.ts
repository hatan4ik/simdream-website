interface FearWhyItem {
  title: string;
  desc: string;
}

interface FearPillarItem {
  tag: string;
  title: string;
  desc: string;
}

interface FearExposureLevel {
  levelLabel: string;
  title: string;
  desc: string;
  motionTag: string;
}

interface FearTrackSession {
  label: string;
  title: string;
  desc: string;
}

export type FearTestimonialId = 'rafael-balaish' | 'limor-samai' | 'natan-schwartz';

export interface FearTestimonialItem {
  id: FearTestimonialId;
  author: string;
  quote: string;
  screenshotAlt: string;
}

export interface FearTestimonialsCopy {
  eyebrow: string;
  title: string;
  subtitle: string;
  verifiedSource: string;
  fiveStarsLabel: string;
  viewScreenshot: string;
  screenshotDialogNote: string;
  closeDialog: string;
  allReviewsCta: string;
  items: [FearTestimonialItem, FearTestimonialItem, FearTestimonialItem];
}

export interface FearCopy {
  badge: string;
  title: string;
  subtitle: string;
  ctaBook: string;
  ctaHow: string;
  reassurance: [string, string, string];
  whyEyebrow: string;
  whyTitle: string;
  whySubtitle: string;
  whyItems: [FearWhyItem, FearWhyItem, FearWhyItem, FearWhyItem];
  whyBridge: string;
  pillarsEyebrow: string;
  pillarsTitle: string;
  pillarsSubtitle: string;
  pillars: [FearPillarItem, FearPillarItem, FearPillarItem];
  ladderEyebrow: string;
  ladderTitle: string;
  ladderSubtitle: string;
  ladderPauseNote: string;
  exposureLevels: [
    FearExposureLevel,
    FearExposureLevel,
    FearExposureLevel,
    FearExposureLevel,
    FearExposureLevel,
  ];
  stepsTitle: string;
  stepsSubtitle: string;
  steps: Array<{ title: string; desc: string }>;
  testimonials: FearTestimonialsCopy;
  includedTitle: string;
  perSession: string;
  minutes: string;
  companion: string;
  cbtAddonBadge: string;
  cbtAddonTitle: string;
  cbtAddonDesc: string;
  cbtAddonToggleAdd: string;
  cbtAddonToggleAdded: string;
  cbtBreakdownLabel: string;
  ctaBookWithCbt: string;
  optionsEyebrow: string;
  optionsTitle: string;
  optionsSubtitle: string;
  byotBadge: string;
  byotPriceTag: string;
  byotTitle: string;
  byotDesc: string;
  byotClinicsLabel: string;
  byotWhatsappCta: string;
  byotContactCta: string;
  trackBadge: string;
  trackPriceTag: string;
  trackTitle: string;
  trackDesc: string;
  trackSessions: [FearTrackSession, FearTrackSession, FearTrackSession];
  trackNote: string;
  trackWhatsappCta: string;
  trackContactCta: string;
  guideTitle: string;
  guideDesc: string;
  honestyTitle: string;
  honesty: string;
  honestyRulesLink: string;
  finalTitle: string;
  finalDesc: string;
}
