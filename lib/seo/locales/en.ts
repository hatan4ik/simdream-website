import { SEO_REGISTRY_FACTS as F, type LocaleSeoDictionary } from './types';

const COMMON_EN_KEYWORDS = [
  'SimDream',
  'Sim Dream',
  'Sim Dream Israel',
  'simdream.co.il',
  'Boeing 737 MAX flight simulator Tel Aviv',
  'flight simulator Israel',
  'Gershon Shatz 36 Tel Aviv',
];

export const SEO_COPY_EN: LocaleSeoDictionary = {
  home: {
    title: 'Pilot for a Day — Boeing 737 MAX Simulator | SimDream',
    description:
      `Be a pilot for a day in a 3DoF 1:1 Boeing 737 MAX simulator at ${F.streetEn}, Tel Aviv. 1-on-1 airline captain, ${F.hoursRange} daily, ${F.maxGuests} free guests.`,
    keywords: [
      ...COMMON_EN_KEYWORDS,
      'pilot for a day Tel Aviv',
      'best attraction in Tel Aviv',
      'things to do in Tel Aviv',
      'Boeing 737 cockpit experience',
      'flight simulator gift card Israel',
      'family experience Tel Aviv',
    ],
  },
  book: {
    title: 'Book a Boeing 737 MAX Flight Simulator | SimDream Tel Aviv',
    description:
      `Book online at SimDream Tel Aviv (${F.streetEn}). Choose ${F.discovery30Min}, ${F.promo45Min}, ${F.captain60Min}, ${F.ultimate90Min}, or ${F.grand120Min} min, pick global routes, and get instant confirmation.`,
    keywords: [
      ...COMMON_EN_KEYWORDS,
      'book flight simulator Tel Aviv',
      'flight simulator prices Israel',
      'Boeing 737 session booking',
    ],
  },
  experiences: {
    title: 'Pilot for a Day — Packages & Pricing | SimDream Tel Aviv',
    description:
      `Pilot for a Day 737 MAX simulator flights (24,000+ airports): ${F.discovery30Min}m ${F.discovery30Price}, ` +
      `${F.promo45Min}m ${F.promo45Price}, ${F.captain60Min}m ${F.captain60Price}, ${F.ultimate90Min}m ${F.ultimate90Price}, ` +
      `or ${F.grand120Min}m Grand Captain’s Odyssey (${F.grand120Price}).`,
    keywords: [
      ...COMMON_EN_KEYWORDS,
      'pilot for a day Israel',
      'flight simulator packages Israel',
      'affordable flight experience Tel Aviv',
      'pilot assessment preparation Israel',
    ],
  },
  subscriptions: {
    title: 'Boeing 737 Flight Tracks (5 & 10 Flights) | SimDream',
    description:
      'Build Boeing 737 MAX cockpit skills across 5 or 10 captain-led flights in Tel Aviv. Pay once, book at your pace, and save 20–30% vs. single flights.',
    keywords: [
      ...COMMON_EN_KEYWORDS,
      'flight subscriptions Israel',
      'flight simulator tracks Tel Aviv',
      'captain flight coaching Tel Aviv',
    ],
  },
  offers: {
    title: 'Flight Simulator Deals & Daytime Special | SimDream',
    description:
      `SimDream Tel Aviv flight simulator deals: ${F.promo45Min}m Daytime Special (${F.promo45Price}), ` +
      `up to ${F.birthdayMaxPercent}% birthday discount (${F.birthday60Percent}% on 60m), 20–30% track savings, and gift cards.`,
    keywords: [
      ...COMMON_EN_KEYWORDS,
      'flight simulator offers Israel',
      'same-day flight simulator Tel Aviv',
      'birthday discount flight simulator Tel Aviv',
    ],
  },
  crewClub: {
    title: 'SimDream Crew Club | Flight Points & Referrals | Tel Aviv',
    description:
      'Join SimDream Crew Club: earn non-expiring points (₪1 = 1 pt, 10 pts = ₪1), climb 4 ranks with a 90-day 2× bonus, and refer friends (₪50 / ₪100 Gift Card).',
    keywords: [
      ...COMMON_EN_KEYWORDS,
      'SimDream Crew Club',
      'flight simulator loyalty program Tel Aviv',
      'Flight Points Boeing 737 simulator',
      'Sim Dream Wingman referral',
    ],
  },
  blog: {
    title: 'Flight Deck Journal | Boeing 737 Guides | SimDream Tel Aviv',
    description:
      'Cockpit guides from active airline captains: airline screening prep, crosswind landings, Boeing 737 MAX systems, fear of flying, and aviation gifts.',
    keywords: [
      ...COMMON_EN_KEYWORDS,
      'aviation blog Israel',
      'Boeing 737 pilot guide',
      'airline interview simulator tips',
    ],
  },
  about: {
    title: 'About SimDream & How a 737 MAX Session Works | Tel Aviv',
    description:
      `How a 1:1 Boeing 737 MAX flight works at ${F.streetEn}, Tel Aviv: meet your airline captain, choose from 24,000+ airports, and bring ${F.maxGuests} free guests.`,
    keywords: [
      ...COMMON_EN_KEYWORDS,
      'about Sim Dream Israel',
      'how Boeing 737 simulator experience works',
      'simulator experience for families Tel Aviv',
    ],
  },
  pro: {
    title: 'Airline Screening Prep — El Al & Wizz Air | SimDream PRO',
    description:
      `Boeing 737 MAX screening prep for El Al, Arkia, Israir, and Wizz Air at ${F.streetEn}, Tel Aviv. 60, 90, and 120 PRO: Raw Data, V1 Cut, ILS, and QRH.`,
    keywords: [
      ...COMMON_EN_KEYWORDS,
      'El Al Arkia Israir simulator prep',
      'Wizz Air assessment preparation Tel Aviv',
      'airline interview prep 60 90 120 pro',
      'professional flight training Tel Aviv',
    ],
  },
  groundSchool: {
    title: 'FAA Ground School in Israel — PPL, IFR & CPL | SimDream',
    description:
      `FAA Ground School in Tel Aviv, online, or hybrid: PPL (${F.gsPplWeeks}w/${F.gsPplHours}h, ${F.gsPplPrice}), IFR (${F.gsIfrWeeks}w/${F.gsIfrHours}h, ${F.gsIfrPrice}), CPL (${F.gsCplWeeks}w/${F.gsCplHours}h, ${F.gsCplPrice}). Full syllabus & registration.`,
    keywords: [
      ...COMMON_EN_KEYWORDS,
      'FAA ground school Israel',
      'FAA private pilot ground school Tel Aviv',
      'FAA IFR CPL ground school Israel',
      'FAA Knowledge Test preparation Israel',
      'FAA private pilot oral exam preparation Israel',
      'FAA PPL checkride mock oral coaching',
    ],
  },
  fearOfFlying: {
    title: 'Overcome Fear of Flying | Captain Coaching | SimDream',
    description:
      `Calm, private ${F.fofMin}m fear-of-flying session (${F.fofPrice}) in our 737 MAX cockpit in Tel Aviv. Aviation coaching with an active captain; optional CBT Co-Lead (${F.cbtAddonPrice}).`,
    keywords: [
      ...COMMON_EN_KEYWORDS,
      'overcome fear of flying Tel Aviv',
      'fear of flying coaching Tel Aviv',
      'aerophobia flight simulator Israel',
      'CBT fear of flying Tel Aviv',
    ],
  },
  workshops: {
    title: 'Corporate CRM & Leadership Workshops | SimDream Tel Aviv',
    description:
      'Executive Crew Resource Management (CRM) workshops inside a 1:1 Boeing 737 MAX cockpit in central Tel Aviv: communication, pressure decisions, and teamwork.',
    keywords: [
      ...COMMON_EN_KEYWORDS,
      'corporate workshops Tel Aviv',
      'Crew Resource Management workshop Israel',
      'executive leadership training Israel',
    ],
  },
  vouchers: {
    title: 'Instant Flight Gifts for Men, Spouse & Family | SimDream',
    description:
      `Instant-email gift for men, spouse, partner, or family. Boeing 737 MAX simulator certificates (${F.discovery30Price}–${F.grand120Price}, 2 yrs) or gift cards (${F.giftCardMin}–${F.giftCardMax}, 5 yrs).`,
    keywords: [
      ...COMMON_EN_KEYWORDS,
      'best gift for men Tel Aviv',
      'last-minute gift email Israel',
      'gift for spouse partner family Israel',
      'flight simulator gift card Israel',
      'flight gift certificate Tel Aviv',
    ],
  },
  contact: {
    title: 'Location, Hours & Parking — Gershon Shatz 36 | SimDream',
    description:
      `${F.streetEn}, Montefiore, Tel Aviv — 4 min to Yehudit Light Rail, 9 min to HaShalom. Open ${F.openTime}-${F.closeTime} daily. ${F.phoneDisplay} · ${F.email}.`,
    keywords: [
      ...COMMON_EN_KEYWORDS,
      'flight simulator near me Tel Aviv',
      'Montefiore Tel Aviv attractions',
      'Gershon Shatz 36 parking',
      'Yehudit light rail station to SimDream',
      'HaShalom train station Azrieli',
      F.phoneDisplay,
      F.email,
    ],
  },
  rules: {
    title: 'Facility Rules, Terms & Conditions | SimDream',
    description:
      `Terms for ${F.legalNameEn} (${F.regNumber}), Tel Aviv: booking ${F.bookingAge}+, pilot ${F.minAge}+ (${F.adultRange} with adult), ${F.arriveEarlyMin}m arrival, ${F.freeRescheduleHours}h free reschedule.`,
    keywords: [
      ...COMMON_EN_KEYWORDS,
      'Sim Dream rules',
      `${F.legalNameEn} ${F.regNumber}`,
    ],
  },
  privacy: {
    title: 'Privacy & Cookie Policy | SimDream',
    description:
      `Privacy & Cookie Policy for ${F.legalNameEn} (${F.regNumber}): data protection, payment security, and privacy rights under Israeli law.`,
    keywords: [
      ...COMMON_EN_KEYWORDS,
      'Sim Dream privacy policy',
      'cookie policy simdream.co.il',
    ],
  },
  accessibility: {
    title: 'Accessibility Statement | SimDream',
    description:
      `Accessibility Statement for ${F.legalNameEn} (${F.regNumber}): WCAG 2.1 AA / IS 5568 at ${F.streetEn}, Tel Aviv · ${F.phoneDisplay}.`,
    keywords: [
      ...COMMON_EN_KEYWORDS,
      'SimDream accessibility statement',
      'Tel Aviv flight simulator accessibility',
    ],
  },
};
