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
    title: 'SimDream Tel Aviv | Pilot for a Day — Boeing 737 MAX Simulator',
    description:
      `Be a pilot for a day in our 3DoF 1:1 Boeing 737 MAX simulator at ${F.streetEn}, Tel Aviv. 1-on-1 active airline captain coaching, same-day booking (${F.hoursRange}), zero experience needed, up to ${F.maxGuests} free cockpit guests.`,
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
      `Book online at SimDream Tel Aviv (${F.streetEn}). Choose ${F.discovery30Min}-, ${F.promo45Min}-, ${F.captain60Min}-, ${F.ultimate90Min}-, or ${F.grand120Min}-minute sessions, add iconic airport routes, and get instant confirmation.`,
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
      `Compare Pilot for a Day Boeing 737 MAX flight simulator packages to 24,000+ airports (no passport): ${F.discovery30Min}-min Discovery (${F.discovery30Price}), ` +
      `${F.promo45Min}-min Daytime Special (${F.promo45Price}), ${F.captain60Min}-min Captain for an Hour (${F.captain60Price}), ` +
      `${F.ultimate90Min}-min Captains’ Challenge (${F.ultimate90Price}), and ${F.grand120Min}-min Grand Odyssey (${F.grand120Price}).`,
    keywords: [
      ...COMMON_EN_KEYWORDS,
      'pilot for a day Israel',
      'flight simulator packages Israel',
      'affordable flight experience Tel Aviv',
      'pilot assessment preparation Israel',
    ],
  },
  subscriptions: {
    title: 'Boeing 737 Flight Tracks (5 & 10 Sessions) | SimDream Tel Aviv',
    description:
      'Build Boeing 737 MAX cockpit confidence across 5 or 10 captain-led flights at SimDream Tel Aviv. Pay once, schedule at your own pace, and save 20–30% compared with single sessions.',
    keywords: [
      ...COMMON_EN_KEYWORDS,
      'flight subscriptions Israel',
      'flight simulator tracks Tel Aviv',
      'captain flight coaching Tel Aviv',
    ],
  },
  offers: {
    title: 'Deals & Same-Day Value | Daytime Special | SimDream Tel Aviv',
    description:
      `SimDream Tel Aviv flight simulator deals: ${F.promo45Min}-min Daytime Special (${F.promo45Price}), ` +
      `up to ${F.birthdayMaxPercent}% birthday discount (${F.birthday60Percent}% on 60m), 20–30% Flight Track savings, and instant digital gift cards.`,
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
      'Join SimDream Crew Club in Tel Aviv: earn non-expiring Flight Points at ₪1 spent = 1 pt (10 pts = ₪1 at checkout, or tiered Flight & Track Vouchers), climb 4 Crew Ranks with a 90-day 2× bonus, and share Wingman Referrals (₪50 friend code, ₪100 referrer Gift Card).',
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
      'Cockpit guides from active airline captains: airline screening prep, crosswind landings, Boeing 737 MAX systems, easing fear of flying, and aviation gift ideas.',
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
      `See how a 1:1 Boeing 737 MAX simulator flight works at ${F.streetEn}, Tel Aviv: meet your airline captain, choose from 24,000+ airports, fly from the Captain’s seat, and bring up to ${F.maxGuests} free cockpit guests.`,
    keywords: [
      ...COMMON_EN_KEYWORDS,
      'about Sim Dream Israel',
      'how Boeing 737 simulator experience works',
      'simulator experience for families Tel Aviv',
    ],
  },
  pro: {
    title: 'Airline Screening Prep — El Al, Arkia & Wizz Air | SimDream PRO',
    description:
      `Targeted Boeing 737 MAX screening prep for El Al, Arkia, Israir, Wizz Air, and European carriers at ${F.streetEn}, Tel Aviv. 60, 90, and 120 PRO blocks: Raw Data, V1 Cut, Single-Engine ILS, and non-normal QRH.`,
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
      `FAA Ground School in Tel Aviv, live online, or hybrid: Private Pilot PPL (${F.gsPplWeeks} wks · ${F.gsPplHours} hrs · ${F.gsPplPrice}), Instrument Rating IFR (${F.gsIfrWeeks} wks · ${F.gsIfrHours} hrs · ${F.gsIfrPrice}), and Commercial Pilot CPL (${F.gsCplWeeks} wks · ${F.gsCplHours} hrs · ${F.gsCplPrice}) with full syllabus and online registration.`,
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
    title: 'Overcome Fear of Flying in Tel Aviv | SimDream Captain Coaching',
    description:
      `Calm, private ${F.fofMin}-minute fear-of-flying session (${F.fofPrice}) inside our 1:1 Boeing 737 MAX cockpit in Tel Aviv. Demystify every sound and bump with an active captain — aviation coaching, not medical treatment. Optional Licensed CBT Therapist Co-Lead (${F.cbtAddonPrice} add-on).`,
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
      'Executive team-building and Crew Resource Management (CRM) workshops inside a 1:1 Boeing 737 MAX cockpit in central Tel Aviv. Practice clear communication, leadership under pressure, and crew decision-making.',
    keywords: [
      ...COMMON_EN_KEYWORDS,
      'corporate workshops Tel Aviv',
      'Crew Resource Management workshop Israel',
      'executive leadership training Israel',
    ],
  },
  vouchers: {
    title: 'Last-Minute Gift for Men, Spouse & Family | SimDream Flight Gifts',
    description:
      `Original gift for men, spouse, partner, or family — instant email delivery for last-minute gifting. Boeing 737 MAX simulator flight gift certificates (${F.discovery30Price}–${F.grand120Price}, valid 2 years) or digital gift cards (${F.giftCardMin}–${F.giftCardMax}, valid 5 years). Recipient picks the date.`,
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
    title: 'Tel Aviv Location, Hours & Parking — Gershon Shatz 36 | SimDream',
    description:
      `Looking for a flight simulator near me in Tel Aviv? Visit SimDream at ${F.streetEn}, Montefiore (4-min walk from Yehudit Light Rail, 9 min from HaShalom Train / Azrieli). ` +
      `Hours: ${F.hoursWindowEn}. Parking info, phone ${F.phoneDisplay}, email ${F.email}.`,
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
      `Official terms for ${F.legalNameEn} (Reg. No. ${F.regNumber}) at ${F.streetEn}, Tel Aviv: booking age (${F.bookingAge}+), pilot age (${F.minAge}+, ${F.adultRange} with adult), ${F.arriveEarlyMin}-minute arrival rule, ${F.freeRescheduleHours}h free reschedule, and refund policy.`,
    keywords: [
      ...COMMON_EN_KEYWORDS,
      'Sim Dream rules',
      `${F.legalNameEn} ${F.regNumber}`,
    ],
  },
  privacy: {
    title: 'Privacy & Cookie Policy | SimDream',
    description:
      `Official Privacy Policy and Cookie Disclosure for ${F.legalNameEn} (Reg. No. ${F.regNumber}). How we protect your booking information, payment security, and privacy rights under Israeli law.`,
    keywords: [
      ...COMMON_EN_KEYWORDS,
      'Sim Dream privacy policy',
      'cookie policy simdream.co.il',
    ],
  },
  accessibility: {
    title: 'Accessibility Statement | SimDream',
    description:
      `Official Accessibility Statement for ${F.legalNameEn} (Reg. No. ${F.regNumber}): WCAG 2.1 AA / IS 5568 web compliance, physical venue and 3DoF cockpit access at ${F.streetEn}, Tel Aviv, and contact ${F.phoneDisplay}.`,
    keywords: [
      ...COMMON_EN_KEYWORDS,
      'SimDream accessibility statement',
      'Tel Aviv flight simulator accessibility',
    ],
  },
};
