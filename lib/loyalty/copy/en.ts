import type { CrewClubCopy } from './types';

export const CREW_CLUB_COPY_EN: CrewClubCopy = {
  heroEyebrow: 'Sim Dream Tel Aviv • Loyalty & Referrals',
  heroTitle: 'SimDream Crew Club',
  heroLead:
    'Simple, rewarding Flight Points for returning Boeing 737 MAX pilots: earn 1 Flight Point for every ₪1 spent on full-price single flights and Flight Tracks — plus signup, social, and birthday bonus points — and your points never expire.',
  neverExpireBadge: 'Flight Points Never Expire',
  neverExpireNote:
    'No inactivity clawbacks and no expiry deadlines on earned Flight Points, converted Flight or Track Vouchers, Friend Gift Cards, or Wingman Referral Gift Cards.',
  bookCta: 'Book a flight',
  dashboardCta: 'Open Flight Deck',
  jumpEarn: 'How you earn',
  jumpRanks: 'Crew Ranks',
  jumpRedeem: 'Ways to redeem',
  jumpWingman: 'Wingman Referral',
  jumpFaq: 'FAQ',

  earnEyebrow: 'Transparent Math',
  earnTitle: '1 ₪ Spent = 1 Flight Point',
  earnLead:
    'Fly any eligible full-price single session — recreational, Fear of Flying, or PRO — or enroll in a full-price Flight Track to earn 1 Flight Point per ₪1 paid (Flight Tracks earn flat 1×; discounted or coupon orders earn 0 pts). Kick-start your balance with +50 pts on sign-up, +50 pts each for following Instagram, Facebook, and TikTok (+150 pts total), and +150 to +600 birthday bonus points by Crew Rank.',
  earnEquationLabel: 'Flight Points (1 ₪ Spent = 1 pt)',
  earnBaseColumnLabel: 'Base 1× Earn',
  earnCurrencyColumnLabel: '90-Day 2× Currency',
  earnExamples: [
    { durationLabel: '30m (₪450)', creditsLabel: '450 pts', currencyCreditsLabel: '900 pts', packageHint: 'Discovery 30m (₪450)' },
    { durationLabel: '60m (₪690)', creditsLabel: '690 pts', currencyCreditsLabel: '1,380 pts', packageHint: "Captain's Command / PRO (950 pts) / Calm Flight" },
    { durationLabel: '90m (₪850)', creditsLabel: '850 pts', currencyCreditsLabel: '1,700 pts', packageHint: 'Ultimate Aviator 90m / PRO 90m (1,285 pts)' },
    { durationLabel: 'Flight Tracks', creditsLabel: '2,750–5,950 pts', currencyCreditsLabel: 'Flat 1×', packageHint: '5×60 Track ₪2,750 → 2,750 pts · 10×90 Track ₪5,950 → 5,950 pts' },
  ],
  currencyBonusTitle: '90-Day “Stay Current” 2× Accelerator',
  currencyBonusBadge: 'Up to 2× Flight Points',
  currencyBonusBody:
    'Complete your next eligible full-price single flight within 90 days of your previous completed flight to earn 2× Flight Points. The 2× currency rate replaces your Crew Rank multiplier (hard ceiling 2× — multipliers never stack; full-price Flight Tracks earn flat 1×).',

  ranksEyebrow: 'Rolling 24-Month Status',
  ranksTitle: 'Four Crew Ranks Built for Real Flyers',
  ranksLead:
    'Status is measured over a 24-month rolling window with spend-matched thresholds so occasional pilots never hit a 12-month cliff. Both full-price single flights and prepaid Flight Tracks count toward rank qualification.',
  ranksMultiplierLabel: 'Standard Earn',
  ranksQualificationLabel: 'Qualification (24m)',
  ranks: [
    {
      id: 'cadet',
      name: 'Cadet',
      qualification: 'Free enrollment (0–1 flights)',
      multiplierNote: '1.0× base earn (1 ₪ = 1 pt)',
      perks: [
        'Welcome perks: +50 pts on sign-up, up to +150 pts for social follows, and 1 free Extra Jumpseat Guest (₪90 value) on your first paid flight of ₪690+',
        '+150 pts annual Birthday Bonus and a never-expiring Flight Points balance in your Member Flight Deck',
      ],
    },
    {
      id: 'first_officer',
      name: 'First Officer',
      qualification: '2 flights or ₪1,500 (1,500 pts)',
      multiplierNote: '1.25× standard earn (2× within 90 days)',
      perks: [
        '1 free Extra Jumpseat Guest on every flight + Digital Flight Deck Logbook Summary',
        '+250 pts annual Birthday Bonus',
      ],
    },
    {
      id: 'captain',
      name: 'Captain',
      qualification: '4 flights, ₪3,500 (3,500 pts), or any 5-Pack Track',
      multiplierNote: '1.5× standard earn (2× within 90 days)',
      perks: [
        'All First Officer perks + 1 annual Off-Peak Upgrade Credit (60m→90m, Sun–Tue 10:00–18:00)',
        'Priority Captain instructor request + +400 pts annual Birthday Bonus',
      ],
    },
    {
      id: 'fleet_captain',
      name: 'Fleet Captain',
      qualification: '7 flights, ₪6,000 (6,000 pts), or any 10-Pack Track',
      multiplierNote: '1.5× standard earn (2× within 90 days)',
      perks: [
        'All Captain perks + 2 annual Off-Peak Upgrade Credits (60m→90m, Sun–Tue 10:00–18:00)',
        '48h early access to Friday/Saturday peak slots + +600 pts annual Birthday Bonus',
      ],
    },
  ],

  redeemEyebrow: 'Three Clean Burn Paths',
  redeemTitle: 'Spend Your Flight Points Your Way',
  redeemLead:
    'Redeem directly at /book (10 pts = ₪1), stretch points up to +45% further on tiered Flight Track Vouchers, gift a friend a ₪200 Bookings Gift Card, or access high-value cockpit perks.',
  redeemPaths: [
    {
      id: 'checkout_offset',
      title: '1-Click Offset at /book (10 pts = ₪1)',
      badge: '10 pts = ₪1 • Up to 30% peak / 50% off-peak (max ₪300)',
      summary:
        'Apply Flight Points directly at checkout at 10 pts = ₪1 (minimum 250 pts = ₪25), up to 30% peak or 50% off-peak, capped at ₪300 (3,000 pts) per single flight. Caps apply to the order — never to your remaining balance.',
      highlights: [
        'Up to 30% of your flight subtotal at any time, capped at ₪300 (3,000 pts) per single flight',
        'Up to 50% off-peak (Sun–Tue 10:00–18:00), capped at ₪300 (3,000 pts) per single flight',
        'Minimum 250 pts (₪25) in 10-point whole-shekel steps on eligible full-price single flights',
      ],
    },
    {
      id: 'shareable_voucher',
      title: 'Tiered Flight, Track Vouchers & Friend Gift Card',
      badge: 'Up to +45% bonus value on Flight Tracks',
      summary:
        'Convert settled Flight Points in your Flight Deck into single-use, transferable, non-stackable Sim Dream Vouchers with zero expiry — or issue an official ₪200 Bookings-only Friend Gift Card (max 1 per 30 days).',
      highlights: [
        'Flight Vouchers (eligible flights ₪450+): 600 pts → ₪50 · 1,000 pts → ₪100 · 1,800 pts → ₪200 (max 1/order)',
        'Flight Track Plan Vouchers (tracks ₪2,500+, up to +45% bonus value): 1,500 pts → ₪200 · 2,700 pts → ₪400 · 5,200 pts → ₪800',
        'Capped Friend Gift Card: 2,200 pts → ₪200 official Sim Dream Bookings Gift Card (limit 1 per 30 days, never expires)',
      ],
    },
    {
      id: 'offpeak_upgrades',
      title: 'High-Value Cockpit Perks & Off-Peak Upgrades',
      badge: 'Up to +127% bonus value per point',
      summary:
        'Get the highest value per point by redeeming for an Extra Jumpseat passenger on any recreational slot or daytime Sun–Tue 10:00–18:00 cockpit upgrades.',
      highlights: [
        'Extra Jumpseat Passenger for 450 pts (₪90 retail value — any recreational slot)',
        'Off-Peak +30m Upgrade (60m→90m) for 900 pts (₪160 retail value · Sun–Tue 10:00–18:00)',
        'Off-Peak Cold & Dark or X-Wind/IFR Module for 1,100 pts (₪200–₪250 value · Sun–Tue 10:00–18:00)',
      ],
    },
  ],
  upgradesTableTitle: 'Cockpit Perks Redemption Chart',
  upgradesColReward: 'Cockpit Upgrade',
  upgradesColCredits: 'Flight Points',
  upgradesColValue: 'Retail Value',
  upgradesColWindow: 'Eligible Window',
  upgrades: [
    { id: 'extra_jumpseat', title: 'Extra Jumpseat Passenger (450 pts)', valueLabel: '₪90', windowLabel: 'Any recreational slot' },
    { id: 'offpeak_plus_30m', title: 'Off-Peak +30m Upgrade (60m→90m · 900 pts)', valueLabel: '₪160', windowLabel: 'Sun–Tue 10:00–18:00' },
    { id: 'offpeak_module', title: 'Cold & Dark or X-Wind/IFR Module (1,100 pts)', valueLabel: '₪200–₪250', windowLabel: 'Sun–Tue 10:00–18:00' },
  ],

  wingmanEyebrow: 'Wingman Referral & Welcome Perk',
  wingmanTitle: 'Give ₪50, Earn a Real ₪100 Gift Card',
  wingmanLead:
    'Once you complete your first paid flight, activate your personal Wingman referral link in the Member Flight Deck. Friends opt in themselves — zero spam, full transparency.',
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
  welcomePerkTitle: '+50 Bonus Points & Free Extra Jumpseat Guest (₪90 Value)',
  welcomePerkBody:
    'Create a verified Member Flight Deck account for +50 Flight Points right away (plus up to +150 pts for following our socials) and bring an extra cockpit observer at no charge on your first paid flight of ₪690 or more.',

  finePrintTitle: 'One Offer Per Booking & Program Rules',
  finePrintItems: [
    'One offer per booking (No Double Discounts): Flight Points redemptions, converted Flight Vouchers (₪50/₪100/₪200) or Track Plan Vouchers (₪200/₪400/₪800, max 1 per order), Wingman ₪50 PromoCodes, Birthday discounts (10%/15%), Daytime 45m Promo, and Flight Tracks cannot be combined on the same order.',
    'Full-price eligible single flights and Flight Track plans earn 1 Flight Point per ₪1 paid (Flight Tracks earn flat 1× without multipliers; single flights earn up to 1.5× by rank or 2× within 90 days) and count toward your 24-month Crew Rank. Any order using a discount, PromoCode, voucher, Flight Points redemption, Daytime 45m Promo, Gift Card purchase, or Corporate Workshop earns 0 new Flight Points.',
    'Flight Points, converted Flight & Track Vouchers, capped ₪200 Friend Gift Cards (2,200 pts, Bookings-only, max 1 per 30 days), and Wingman Referral Gift Cards never expire. Direct checkout redemption at 10 pts = ₪1 is capped at ₪300 (3,000 pts) max per single flight; Flight Points are non-cash loyalty value.',
    'Wingman Referral ₪100 Gift Cards are issued strictly 24h after the referred friend’s first completed paid 60m+ flight (cancelled or refunded bookings do not qualify; cap of 10 per calendar year).',
    'Sim Dream may update program mechanics with advance notice in the Terms & Conditions. Full binding terms live in Clause 16 (/rules#loyalty).',
  ],
  finePrintRulesLink: 'Read full Crew Club Terms',
  finePrintOffersLink: 'Compare all current offers',

  faqEyebrow: 'Crew Club Questions',
  faqTitle: 'Frequently Asked Questions',
  faqLead: 'Clear answers on earning, redeeming, Crew Ranks, and referrals.',
  faqs: [
    {
      question: 'Do SimDream Flight Points ever expire?',
      answer:
        'No. Earned Flight Points, converted Flight & Track Vouchers, Friend Gift Cards, and Wingman Referral Gift Cards never expire. Only Crew Rank status (24-month rolling window) and the 2× Currency Bonus (90-day window) use rolling activity windows.',
    },
    {
      question: 'How do I earn Flight Points on flights, Flight Tracks, and bonuses?',
      answer:
        'Every ₪1 spent on eligible full-price single flights and Flight Track plans earns 1 Flight Point: 30m (₪450) earns 450 pts, 60m (₪690) earns 690 pts, 90m (₪850) earns 850 pts, 5×60 Track (₪2,750) earns 2,750 pts, and 10×90 Track (₪5,950) earns 5,950 pts (up to 1.5× by Crew Rank or 2× within 90 days on single flights; flat 1× on Flight Tracks). You can also earn +50 pts on sign-up, +50 pts × 3 for social follows, and +150 to +600 birthday bonus points by rank. Discounted or coupon orders earn 0 pts.',
    },
    {
      question: 'Can I combine Flight Points with the Birthday discount or a PromoCode?',
      answer:
        'No. Sim Dream enforces one offer per booking: direct checkout redemption (10 pts = ₪1, min 250 pts = ₪25) is capped at 30% peak or 50% off-peak up to ₪300 (3,000 pts) max per single flight, and cannot be stacked with Birthday discounts, PromoCodes, vouchers, or the Daytime 45m Promo. Discounted orders earn 0 new Flight Points.',
    },
    {
      question: 'How do tiered Flight Vouchers, Track Vouchers, and Friend Gift Cards work?',
      answer:
        'In your Flight Deck you can convert settled points into never-expiring, non-stackable Sim Dream Coupons (max 1/order): Flight Vouchers (600 pts → ₪50, 1,000 pts → ₪100, 1,800 pts → ₪200 on flights ₪450+) or high-value Flight Track Vouchers (1,500 pts → ₪200, 2,700 pts → ₪400, 5,200 pts → ₪800 on tracks ₪2,500+ — up to +45% higher value per point). You can also convert 2,200 pts into an official ₪200 Bookings-only Friend Gift Card (limit 1 per 30 days).',
    },
    {
      question: 'When is my ₪100 Wingman Referral Gift Card issued?',
      answer:
        'Your personal referral link activates after your first completed paid flight. When a strictly new friend books and completes their first paid 60m+ flight using your ₪50 PromoCode, your ₪100 Gift Card is automatically emailed 24h after their flight completes (up to 10 referrals per calendar year).',
    },
  ],

  ctaTitle: 'Ready to Start Earning Flight Points?',
  ctaBody: 'Book your next Boeing 737 MAX session or sign in to your Member Flight Deck.',
  ctaPrimary: 'Book a flight',
  ctaSecondary: 'Open Flight Deck',
};
