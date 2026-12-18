import { SEO_REGISTRY_FACTS as F, type LocaleSeoDictionary } from './types';

const COMMON_EN_KEYWORDS = [
  'Sim Dream',
  'Sim Dream Israel',
  'simdream.co.il',
  'Boeing 737 MAX flight simulator Tel Aviv',
  'flight simulator Israel',
  'Gershon Shatz 36 Tel Aviv',
];

export const SEO_COPY_EN: LocaleSeoDictionary = {
  home: {
    title: 'Sim Dream Israel | Boeing 737 MAX Flight Simulator in Tel Aviv',
    description:
      `Take command of the sky in our 3DoF-motion 1:1 Boeing 737 MAX flight simulator at ${F.streetEn}, Tel Aviv. Guided 1-on-1 by an active airline captain, zero experience needed, up to ${F.maxGuests} free cockpit guests.`,
    keywords: [
      ...COMMON_EN_KEYWORDS,
      'things to do in Tel Aviv',
      'Boeing 737 cockpit experience',
      'flight simulator gift card Israel',
      'flight gift certificate Tel Aviv',
      'family experience Tel Aviv',
    ],
  },
  book: {
    title: 'Book Your Boeing 737 MAX Flight Simulator Session | Sim Dream Tel Aviv',
    description:
      `Instant online booking at Sim Dream Tel Aviv (${F.streetEn}). Choose ${F.discovery30Min}, ${F.promo45Min}, ${F.captain60Min}, ${F.ultimate90Min}, or ${F.grand120Min}-minute flights, add iconic airport routes, and get instant confirmation.`,
    keywords: [
      ...COMMON_EN_KEYWORDS,
      'book flight simulator Tel Aviv',
      'flight simulator prices Israel',
      'Boeing 737 session booking',
    ],
  },
  experiences: {
    title: 'Flight Simulator Packages, World Routes & Pricing | Sim Dream Tel Aviv',
    description:
      `Compare Boeing 737 MAX simulator packages in Tel Aviv: ${F.discovery30Min}-min Discovery (${F.discovery30Price}), ` +
      `${F.promo45Min}-min Daytime Special (${F.promo45Price}), ${F.captain60Min}-min Captain’s Command (${F.captain60Price}), ` +
      `${F.ultimate90Min}-min Captains’ Challenge (${F.ultimate90Price}), ${F.grand120Min}-min Grand Odyssey (${F.grand120Price}), and world airport bundles.`,
    keywords: [
      ...COMMON_EN_KEYWORDS,
      'flight simulator packages Israel',
      'fear of flying coaching Tel Aviv',
      'pilot assessment preparation Israel',
    ],
  },
  subscriptions: {
    title: 'Boeing 737 Flight Tracks (5 & 10 Sessions) | Sim Dream Tel Aviv',
    description:
      'Build Boeing 737 MAX cockpit confidence across 5 or 10 captain-led flights at Sim Dream Tel Aviv. Pay once, book at your own pace, and save 20–30% compared with single flights.',
    keywords: [
      ...COMMON_EN_KEYWORDS,
      'flight subscriptions Israel',
      'flight simulator tracks Tel Aviv',
      'captain flight coaching Tel Aviv',
    ],
  },
  offers: {
    title: 'Offers & Benefits | Birthday Discount, Daytime Special & Gift Cards | Sim Dream',
    description:
      `Sim Dream Tel Aviv offers in plain words: up to ${F.birthdayMaxPercent}% off a Boeing 737 MAX flight in your birthday month, ` +
      `the ${F.promo45Min}-minute Daytime Special (${F.promo45Price}), Flight Track savings, and flight gift certificates & digital gift cards.`,
    keywords: [
      ...COMMON_EN_KEYWORDS,
      'flight simulator offers Israel',
      'birthday discount flight simulator Tel Aviv',
    ],
  },
  crewClub: {
    title: 'SimDream Crew Club | Flight Points, Crew Ranks & Wingman Referrals | Tel Aviv',
    description:
      'Join SimDream Crew Club in Tel Aviv: earn Flight Points at ₪1 spent = 1 pt that never expire (10 pts = ₪1 at checkout, or tiered Flight & Track Vouchers), climb 4 Crew Ranks with a 90-day 2× currency bonus, and share Wingman Referrals (₪50 friend promo code, ₪100 referrer Gift Card).',
    keywords: [
      ...COMMON_EN_KEYWORDS,
      'SimDream Crew Club',
      'flight simulator loyalty program Tel Aviv',
      'Flight Points Boeing 737 simulator',
      'Sim Dream Wingman referral',
    ],
  },
  blog: {
    title: 'Flight Deck Journal | Boeing 737 & Aviation Guides | Sim Dream Israel',
    description:
      'Articles and cockpit guides from active airline captains: airline assessment prep, crosswind landings, Boeing 737 MAX systems, easing flight anxiety, and aviation gift ideas.',
    keywords: [
      ...COMMON_EN_KEYWORDS,
      'aviation blog Israel',
      'Boeing 737 pilot guide',
      'airline interview simulator tips',
    ],
  },
  about: {
    title: 'About Sim Dream & How Your Boeing 737 MAX Flight Works | Tel Aviv',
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
    title: 'Professional Pilot Training & Airline Assessment Prep | Sim Dream Tel Aviv',
    description:
      `Targeted Boeing 737 MAX cockpit preparation for commercial pilots and airline applicants at ${F.streetEn}, Tel Aviv. 60, 90, and 120 PRO sessions covering Raw Data, V1 Cut, Single-Engine ILS, and QRH procedures.`,
    keywords: [
      ...COMMON_EN_KEYWORDS,
      'airline interview prep 60 pro',
      'airline interview prep 90 pro',
      'airline interview prep 120 pro',
      'professional flight training Tel Aviv',
    ],
  },
  groundSchool: {
    title: 'FAA Ground School — PPL, IFR & CPL Tracks | SimDream Tel Aviv',
    description:
      'FAA Ground School in Tel Aviv, live online, or hybrid: Private Pilot PPL (8 weeks · 60 hrs), Instrument Rating IFR (6 weeks · 50 hrs), and Commercial Pilot CPL (4 weeks · 40 hrs) with full syllabus and online registration.',
    keywords: [
      ...COMMON_EN_KEYWORDS,
      'FAA ground school Israel',
      'FAA private pilot ground school Tel Aviv',
      'FAA IFR CPL ground school Israel',
      'FAA Knowledge Test preparation Israel',
    ],
  },
  fearOfFlying: {
    title: 'Fear of Flying Session with an Airline Captain | Sim Dream Tel Aviv',
    description:
      `A calm, private ${F.fofMin}-minute fear-of-flying session (${F.fofPrice}) inside our 1:1 Boeing 737 MAX cockpit in Tel Aviv. Understand every sound and turbulence bump at your own pace. Aviation coaching, not medical treatment.`,
    keywords: [
      ...COMMON_EN_KEYWORDS,
      'fear of flying coaching Tel Aviv',
      'aerophobia flight simulator Israel',
      'flight anxiety session airline captain',
    ],
  },
  workshops: {
    title: 'Corporate Aviation CRM & Executive Leadership Workshops | Sim Dream Tel Aviv',
    description:
      'Executive team-building and Crew Resource Management (CRM) workshops inside a 1:1 Boeing 737 MAX cockpit in Tel Aviv. Practice clear communication, leadership under pressure, and crew decision-making.',
    keywords: [
      ...COMMON_EN_KEYWORDS,
      'corporate workshops Tel Aviv',
      'Crew Resource Management workshop Israel',
      'executive leadership training Israel',
    ],
  },
  vouchers: {
    title: 'Flight Gift Certificates & Digital Gift Cards | Sim Dream Tel Aviv',
    description:
      `Gift a real Boeing 737 MAX simulator flight in Tel Aviv. Flight gift certificates (${F.discovery30Price}–${F.grand120Price}, valid 2 years) or flexible digital gift cards (${F.giftCardMin}–${F.giftCardMax}, valid 5 years), sent instantly by email. Recipient picks the date.`,
    keywords: [
      ...COMMON_EN_KEYWORDS,
      'flight simulator gift card Israel',
      'flight gift certificate Tel Aviv',
      'aviation gifts Tel Aviv',
      'birthday gift experience Israel',
    ],
  },
  contact: {
    title: 'Location, Directions, Parking & Hours — Gershon Shatz 36 | Sim Dream Tel Aviv',
    description:
      `Visit Sim Dream at ${F.streetEn}, Tel Aviv-Yafo (4 min walk from Yehudit Light Rail, 9 min from HaShalom Train). ` +
      `Hours: ${F.hoursWindowEn}. Parking info, phone ${F.phoneDisplay}, email ${F.email}.`,
    keywords: [
      ...COMMON_EN_KEYWORDS,
      'Sim Dream address Tel Aviv',
      'Gershon Shatz 36 parking',
      'Yehudit light rail station to Sim Dream',
      'HaShalom train station to Sim Dream',
      F.phoneDisplay,
      F.email,
    ],
  },
  rules: {
    title: 'Facility Rules, Terms & Conditions | Sim Dream LTD',
    description:
      `Official terms for ${F.legalNameEn} (Reg. No. ${F.regNumber}) at ${F.streetEn}, Tel Aviv: booking age (${F.bookingAge}+), pilot age (${F.minAge}+, ${F.adultRange} with adult), ${F.arriveEarlyMin}-minute arrival rule, ${F.freeRescheduleHours}h free reschedule, and refund policy.`,
    keywords: [
      ...COMMON_EN_KEYWORDS,
      'Sim Dream rules',
      `${F.legalNameEn} ${F.regNumber}`,
    ],
  },
  privacy: {
    title: 'Privacy & Cookie Policy | Sim Dream LTD',
    description:
      `Official Privacy Policy and Cookie Disclosure for ${F.legalNameEn} (Reg. No. ${F.regNumber}). How we protect your booking information, payment security, and privacy rights under Israeli law.`,
    keywords: [
      ...COMMON_EN_KEYWORDS,
      'Sim Dream privacy policy',
      'cookie policy simdream.co.il',
    ],
  },
};
