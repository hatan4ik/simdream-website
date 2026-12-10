import type { CrewClubPhase2Copy } from './types';

export const CREW_CLUB_PHASE2_COPY_EN: CrewClubPhase2Copy = {
  perks: {
    sectionTitle: 'Active Crew Rank Perks',
    welcomeJumpseat: 'Welcome: 1 Free Extra Jumpseat (first paid flight ₪690+)',
    ongoingJumpseat: 'Free Extra Jumpseat on every flight',
    annualUpgrades: '+{count} Annual Off-Peak Upgrade (60m→90m)',
    priorityAccess: '48h Early Access to Fri/Sat peak slots',
  },
  referralDashboard: {
    title: 'Wingman Referral Program',
    subtitle: 'Give a new pilot ₪50 off their first 60m+ flight and earn a ₪100 Gift Card.',
    lockedNotice:
      'Complete your first paid flight to activate your personal Wingman referral link.',
    linkLabel: 'Your personal Wingman invite link',
    copyLinkCta: 'Copy invite link',
    copiedLabel: 'Copied',
    annualCapLabel: 'Rewarded this year: {used} / {cap}',
    pendingLabel: '{count} pending referral(s) · ₪{amount} awaiting flight completion',
    friendGetsLabel: 'Friend gets (60m+ PromoCode)',
    youGetLabel: 'You earn (Gift Card, 24h after flight)',
  },
  referralClaim: {
    badge: 'Wingman Invite',
    title: 'Claim Your ₪50 First-Flight PromoCode',
    subtitle:
      'Invited by a Sim Dream pilot? Enter your details to mint a single-use ₪50 PromoCode for your first paid 60m+ flight.',
    nameLabel: 'Your name (optional)',
    emailLabel: 'Your email',
    phoneLabel: 'Your mobile phone',
    submitCta: 'Get my ₪50 code',
    submittingLabel: 'Issuing code…',
    successTitle: 'Your ₪50 Wingman PromoCode is ready',
    successHint:
      'Apply this code at checkout on any paid 60m+ flight. One offer per booking.',
    copyCodeLabel: 'Copy code',
    copiedLabel: 'Copied',
    bookNowCta: 'Book your flight',
    errorSelfReferral:
      'You cannot claim your own Wingman invite. Share this link with a friend who has not flown at Sim Dream yet.',
    errorExistingCustomer:
      'This email or phone is already linked to a previous Sim Dream flight. Wingman invites are reserved for first-time pilots.',
    errorAnnualCap:
      'This Wingman invite link has reached its annual reward limit. You can book your flight directly at Sim Dream.',
    errorSelfOrExisting:
      'This invite is for strictly new Sim Dream pilots only (self-referrals and existing customers are excluded).',
    errorInvalid: 'Please enter a valid email, phone number, and active invite link.',
    errorUnavailable:
      'Wingman referral claims are temporarily unavailable. Please try again later.',
  },
  bookingUpgrades: {
    sectionTitle: 'Or redeem for a High-Value Cockpit Perk',
    cashModeLabel: 'Flight Points offset (10 pts = ₪1)',
    extraJumpseatLabel: 'Extra Jumpseat (450 pts → ₪90)',
    plus30mLabel: '+30m Off-Peak Upgrade (900 pts → ₪160 · Sun–Tue 10:00–18:00)',
    moduleLabel: 'Cold & Dark / X-Wind/IFR Module (1,100 pts → ₪200–₪250 · Sun–Tue 10:00–18:00)',
    offPeakOnlyHint:
      'Choose a Sun–Tue 10:00–18:00 departure to enable +30m and Cockpit Module upgrades.',
  },
  ledger: {
    title: 'Recent Flight Points Activity',
    empty: 'No Flight Points transactions yet — completed eligible flights and bonuses appear here.',
    typeEarn: 'Earned',
    typeRedeem: 'Redeemed',
    typeAdjust: 'Adjustment',
  },
};
