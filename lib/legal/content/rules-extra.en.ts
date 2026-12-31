import type { LegalBody } from '../types';

/**
 * Rules Chapter 24 (SimDream Crew Club & Wingman Referrals) in English.
 * Harmonized with the 2026.12 Terms (clauses 16.2, 16.9, 4.26 and 5.5).
 */
const RULES_EXTRA_EN: LegalBody = {
  sections: [
    {
      id: 'loyalty',
      clauses: [
        {
          number: '24.1',
          text: 'In the SimDream Crew Club, 1 ₪ spent = 1 Flight Point, credited upon completion of eligible full-price single flights and full-price Flight Track plans (plus optional account-engagement bonuses: +50 pts on sign-up, +50 pts per followed social channel up to +150 pts, and +150 to +600 annual birthday bonus points by Crew Rank). Flight Points are non-cash, non-withdrawable, and never expire; only Crew Rank 24-month rolling qualification windows (1,500 / 3,500 / 6,000 pts or qualifying flights/tracks) and the 90-day 2× Currency Bonus (single flights only) use rolling time windows.',
          action: { href: '/crew-club', label: 'Open SimDream Crew Club' },
          added: true,
        },
        {
          number: '24.2',
          text: 'Full-price Flight Track plan orders earn a flat 1 Flight Point per ₪1 paid (1×, without multipliers); discounted or coupon plan orders earn 0 points. In accordance with the no-stacking rule in clause 16.2 and subject to statutory voucher redemption protections in clause 16.9, only one offer applies per booking: Flight Points cannot be earned or redeemed alongside Birthday discounts (10%/15%), PromoCodes, vouchers, the 45-minute Daytime Special, Gift Card purchases, or corporate workshops, and offers cannot be stacked.',
          added: true,
        },
        {
          number: '24.3',
          text: 'Direct checkout redemption on eligible single flights applies at 10 pts = ₪1 in whole-shekel steps (minimum 250 pts = ₪25), capped at 30% of the order subtotal during peak hours or 50% during off-peak hours (Sun–Tue 10:00–18:00), up to a maximum of ₪300 (3,000 pts) per single flight, or toward Cockpit Perks (450 pts Extra Jumpseat, 900 pts Off-Peak +30m Upgrade, 1,100 pts Off-Peak Cold & Dark or X-Wind/IFR Module). Settled Flight Points may also be converted into single-use, transferable, non-stackable, never-expiring Sim Dream Crew Club vouchers (max 1 per order): Flight Vouchers (600 pts → ₪50, 1,000 pts → ₪100, 1,400 pts → ₪150, 1,800 pts → ₪200 on eligible single flights of ₪450+) or Flight Track Plan Vouchers (1,500 pts → ₪200, 2,700 pts → ₪400, 4,200 pts → ₪650, 5,200 pts → ₪800 on eligible Flight Tracks of ₪2,500+), or converted into a Bookings-only ₪200 Friend Gift Card (2,200 pts, unlimited conversions, never expires).',
          added: true,
        },
        {
          number: '24.4',
          text: 'Under the Wingman Referral program, a referred strictly-new pilot (verified across email, phone, and account) receives a ₪50 PromoCode toward their first paid flight of 60 minutes or longer. 24 hours after that flight completes without cancellation or refund, the referrer automatically receives a ₪100 never-expiring digital Gift Card, up to 1,000 rewarded referrals per calendar year; self-referrals, duplicate accounts, or abuse result in revocation.',
          added: true,
        },
        {
          number: '24.5',
          text: 'Cancelling or refunding a flight or Flight Track reverses unearned or earned Flight Points from that order and restores any redeemed points. SimDream may update program rules prospectively via /rules#loyalty and /crew-club without revoking already-settled balances. Nothing in this Chapter 24 derogates from non-waivable statutory consumer rights under applicable law.',
          added: true,
        },
      ],
    },
  ],
};

export default RULES_EXTRA_EN;
