import type { CrewClubCopy } from './types';

export const CREW_CLUB_COPY_EN: CrewClubCopy = {
  heroEyebrow: 'Sim Dream Tel Aviv • Loyalty & Referrals',
  heroTitle: 'SimDream Crew Club',
  heroLead:
    'Simple, transparent rewards for returning Boeing 737 MAX pilots: every full-price flight minute earns ₪1 in Flight Credits, and your balance never expires.',
  neverExpireBadge: 'Flight Credits Never Expire',
  neverExpireNote:
    'No inactivity clawbacks and no expiry deadlines on earned Flight Credits, converted Flight Vouchers, or Referral Gift Cards.',
  bookCta: 'Book a flight',
  dashboardCta: 'Open Flight Deck',
  jumpEarn: 'How you earn',
  jumpRanks: 'Crew Ranks',
  jumpRedeem: 'Ways to redeem',
  jumpWingman: 'Wingman Referral',
  jumpFaq: 'FAQ',

  earnEyebrow: 'Transparent Math',
  earnTitle: '1 Flight Minute = ₪1 in Flight Credits',
  earnLead:
    'Fly any eligible full-price single session — recreational, Fear of Flying, or PRO — and earn 1:1 Flight Credits based on your paid cockpit minutes.',
  earnEquationLabel: 'Flight Credits (1 Min Flown = ₪1)',
  earnBaseColumnLabel: 'Base 1× Earn',
  earnCurrencyColumnLabel: '90-Day 2× Currency',
  earnExamples: [
    { durationLabel: '30m', creditsLabel: '₪30', currencyCreditsLabel: '₪60', packageHint: 'Discovery 30m (₪450)' },
    { durationLabel: '60m', creditsLabel: '₪60', currencyCreditsLabel: '₪120', packageHint: "Captain's Command / PRO / Calm Flight" },
    { durationLabel: '90m', creditsLabel: '₪90', currencyCreditsLabel: '₪180', packageHint: 'Ultimate Aviator 90m / PRO 90m' },
    { durationLabel: '120m', creditsLabel: '₪120', currencyCreditsLabel: '₪240', packageHint: 'Grand Odyssey 120m / PRO 120m' },
  ],
  currencyBonusTitle: '90-Day “Stay Current” 2× Accelerator',
  currencyBonusBadge: 'Up to 2× Flight Credits',
  currencyBonusBody:
    'Complete your next eligible full-price flight within 90 days of your previous completed flight to earn 2× Flight Credits. The 2× currency rate replaces your Crew Rank multiplier (hard ceiling 2× — multipliers never stack).',

  ranksEyebrow: 'Rolling 24-Month Status',
  ranksTitle: 'Four Crew Ranks Built for Real Flyers',
  ranksLead:
    'Status is measured over a 24-month rolling window so occasional pilots never hit a 12-month cliff. Both full-price flights and prepaid Flight Tracks count toward rank qualification.',
  ranksMultiplierLabel: 'Standard Earn',
  ranksQualificationLabel: 'Qualification (24m)',
  ranks: [
    {
      id: 'cadet',
      name: 'Cadet',
      qualification: 'Free enrollment (0–1 flights)',
      multiplierNote: '1.0× base earn (1m = ₪1)',
      perks: [
        'Welcome perk: 1 free Extra Jumpseat Guest (₪90 value) on your first paid flight of ₪690 or more',
        'Flight Credits balance tracked in your Member Flight Deck with zero expiration',
      ],
    },
    {
      id: 'first_officer',
      name: 'First Officer',
      qualification: '2 flights or ₪1,500',
      multiplierNote: '1.25× standard earn (2× within 90 days)',
      perks: [
        '1 free Extra Jumpseat Guest on every flight',
        'Digital Flight Deck Logbook Summary of your completed missions',
      ],
    },
    {
      id: 'captain',
      name: 'Captain',
      qualification: '4 flights, ₪3,500, or any 5-Pack Track',
      multiplierNote: '1.5× standard earn (2× within 90 days)',
      perks: [
        'All First Officer perks included',
        '1 annual Off-Peak Upgrade Credit (60m→90m, Sun–Tue 10:00–18:00)',
        'Priority Captain instructor request when scheduling',
      ],
    },
    {
      id: 'fleet_captain',
      name: 'Fleet Captain',
      qualification: '7 flights, ₪6,000, or any 10-Pack Track',
      multiplierNote: '1.5× standard earn (2× within 90 days)',
      perks: [
        'All Captain perks included',
        '2 annual Off-Peak Upgrade Credits (60m→90m, Sun–Tue 10:00–18:00)',
        '48h early access to Friday and Saturday peak simulator slots',
      ],
    },
  ],

  redeemEyebrow: 'Three Clean Burn Paths',
  redeemTitle: 'Spend Your Flight Credits Your Way',
  redeemLead:
    'Every Flight Credit holds a clear 1:1 shekel value toward your next mission, a shareable voucher for someone else, or high-value off-peak cockpit upgrades.',
  redeemPaths: [
    {
      id: 'checkout_offset',
      title: '1-Click Sum Off Your Flight',
      badge: 'Up to 30% peak • 50% off-peak',
      summary:
        'Apply whole-shekel Flight Credits directly at checkout (minimum ₪25). Caps apply to the order subtotal — never to your remaining balance — so you can spend every shekel cleanly.',
      highlights: [
        'Up to 30% of your flight subtotal at any time',
        'Up to 50% of your flight subtotal Off-Peak (Sun–Tue 10:00–18:00)',
        'Minimum redemption ₪25 on eligible full-price single flights',
      ],
    },
    {
      id: 'shareable_voucher',
      title: '1:1 Shareable Flight Voucher',
      badge: '₪100 • ₪200 • ₪300',
      summary:
        'Convert settled Flight Credits from completed flights into a single-use, transferable PromoCode voucher to gift to a friend or family member.',
      highlights: [
        'Fixed 1:1 conversion tiers: ₪100, ₪200, or ₪300',
        'Valid on eligible flights of ₪450 or more with zero expiration date',
        'Single-use PromoCode follows One Offer Per Booking (no stacking)',
      ],
    },
    {
      id: 'offpeak_upgrades',
      title: 'Off-Peak Cockpit Upgrades',
      badge: 'Up to +79% bonus value',
      summary:
        'Stretch your Flight Credits further by trading them for an extra cockpit observer seat or daytime Sun–Tue 10:00–18:00 mission upgrades.',
      highlights: [
        'Extra Jumpseat Passenger for ₪60 credits (₪90 retail value)',
        'Off-Peak +30m Upgrade (60m→90m) for ₪110 credits (₪160 retail value)',
        'Off-Peak Cold & Dark or X-Wind/IFR Module for ₪140 credits (₪200–₪250 value)',
      ],
    },
  ],
  upgradesTableTitle: 'Upgrade Redemption Chart',
  upgradesColReward: 'Cockpit Upgrade',
  upgradesColCredits: 'Flight Credits',
  upgradesColValue: 'Retail Value',
  upgradesColWindow: 'Eligible Window',
  upgrades: [
    { id: 'extra_jumpseat', title: 'Extra Jumpseat Passenger', valueLabel: '₪90', windowLabel: 'Any recreational slot' },
    { id: 'offpeak_plus_30m', title: 'Off-Peak +30m Upgrade (60m→90m)', valueLabel: '₪160', windowLabel: 'Sun–Tue 10:00–18:00' },
    { id: 'offpeak_module', title: 'Cold & Dark or X-Wind/IFR Module', valueLabel: '₪200–₪250', windowLabel: 'Sun–Tue 10:00–18:00' },
  ],

  wingmanEyebrow: 'Wingman Referral & Welcome Perk',
  wingmanTitle: 'Give ₪50, Earn a Real ₪100 Gift Card',
  wingmanLead:
    'Once you complete your first paid flight, unlock your personal Wingman referral link in the Member Flight Deck. Friends opt in themselves — zero spam, full transparency.',
  wingmanFriendTitle: 'Your Friend Receives',
  wingmanFriendAmount: '₪50 PromoCode',
  wingmanFriendBody:
    'Valid for a strictly new Sim Dream pilot toward their first paid 60m+ flight. Cannot be combined with Birthday or other discounts.',
  wingmanReferrerTitle: 'You Automatically Receive',
  wingmanReferrerAmount: '₪100 Gift Card',
  wingmanReferrerBody:
    'Issued automatically by email 24h after your friend’s paid 60m+ flight is completed without cancellation or refund — real stored NIS value with no expiration date.',
  wingmanCapNote: 'Up to 10 rewarded referrals per calendar year (up to ₪1,000/yr). Self-referrals and duplicate accounts are excluded.',
  welcomePerkEyebrow: 'Verified Sign-Up Perk',
  welcomePerkTitle: 'Free Extra Jumpseat Guest (₪90 Value) on Your First Flight',
  welcomePerkBody:
    'Create a verified Member Flight Deck account and bring an extra cockpit observer at no charge on your first paid flight of ₪690 or more.',

  finePrintTitle: 'One Offer Per Booking & Program Rules',
  finePrintItems: [
    'One offer per booking (No Double Discounts): Flight Credits, converted Flight Vouchers, Wingman ₪50 PromoCodes, Birthday discounts (10%/15%), Daytime 45m Promo, and Flight Tracks cannot be combined on the same order.',
    'Orders using a discount, PromoCode, Loyalty redemption, Daytime 45m Promo, Flight Track, Gift Card purchase, or Corporate Workshop earn ₪0 in new Flight Credits (Flight Tracks still count toward your 24-month Crew Rank).',
    'Flight Credits, converted Flight Vouchers, and Referral Gift Cards never expire. Flight Credits are non-cash loyalty value and cannot be exchanged for cash.',
    'Wingman Referral ₪100 Gift Cards are issued strictly 24h after the referred friend’s first completed paid 60m+ flight (cancelled or refunded bookings do not qualify; cap of 10 per calendar year).',
    'Sim Dream may update program mechanics with advance notice in the Terms & Conditions. Full binding terms live in the Crew Club section of our Rules.',
  ],
  finePrintRulesLink: 'Read full Crew Club Terms',
  finePrintOffersLink: 'Compare all current offers',

  faqEyebrow: 'Crew Club Questions',
  faqTitle: 'Frequently Asked Questions',
  faqLead: 'Clear answers on earning, redeeming, Crew Ranks, and referrals.',
  faqs: [
    {
      question: 'Do SimDream Flight Credits ever expire?',
      answer:
        'No. Earned Flight Credits, converted shareable Flight Vouchers, and Wingman Referral Gift Cards never expire. Only Crew Rank status (24-month rolling window) and the 2× Currency Bonus (90-day window) use rolling activity windows.',
    },
    {
      question: 'How does 1 Flight Minute = ₪1 work?',
      answer:
        'Every eligible full-price single flight earns ₪1 in Flight Credits per paid flight minute: 30m earns ₪30, 60m earns ₪60, 90m earns ₪90, and 120m earns ₪120. Flying again within 90 days doubles that rate to 2× (hard ceiling 2×).',
    },
    {
      question: 'Can I combine Flight Credits with the Birthday discount or a PromoCode?',
      answer:
        'No. Sim Dream enforces one offer per booking: you choose either Flight Credits, the Birthday discount, a PromoCode, the Daytime 45m Promo, or a Flight Track on a given order. Discounted orders earn ₪0 in new Flight Credits.',
    },
    {
      question: 'Can I share my Flight Credits with a friend or family member?',
      answer:
        'Yes. Once Flight Credits settle after a completed flight, you can convert them 1:1 in your Flight Deck into a single-use, transferable Flight Voucher (PromoCode) of ₪100, ₪200, or ₪300, valid on eligible flights of ₪450 or more with no expiry.',
    },
    {
      question: 'When is my ₪100 Wingman Referral Gift Card issued?',
      answer:
        'Your personal referral link unlocks after your first completed paid flight. When a strictly new friend books and completes their first paid 60m+ flight using your ₪50 PromoCode, your ₪100 Gift Card is automatically emailed 24h after their flight completes (up to 10 referrals per calendar year).',
    },
  ],

  ctaTitle: 'Ready to Start Logging Flight Credits?',
  ctaBody: 'Book your next Boeing 737 MAX session or sign in to your Member Flight Deck.',
  ctaPrimary: 'Book a flight',
  ctaSecondary: 'Open Flight Deck',
};
