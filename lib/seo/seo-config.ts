import type { Metadata } from 'next';
import { FACILITY_INFO } from '@/lib/config/facility-info';
import { SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { BIRTHDAY_DISCOUNT_PERCENT } from '@/lib/discounts/birthday/constants';

export type SeoPageKey =
  | 'home'
  | 'book'
  | 'experiences'
  | 'subscriptions'
  | 'offers'
  | 'about'
  | 'simulator'
  | 'pro'
  | 'groundSchool'
  | 'fearOfFlying'
  | 'workshops'
  | 'vouchers'
  | 'contact'
  | 'rules'
  | 'privacy';

interface PageSeoDefinition {
  path: string;
  title: string;
  description: string;
  keywords: string[];
}

const BASE_URL = FACILITY_INFO.primaryDomain;

/**
 * Prices and hours quoted in metadata come from the registries (AGENTS.md §8): a
 * description never repeats a number that `SIMULATOR_PACKAGES` or `FACILITY_INFO` owns.
 */
const ils = (amount: number) => `₪${amount.toLocaleString('en-US')}`;
const packageById = (id: string) => {
  const pkg = SIMULATOR_PACKAGES.find((candidate) => candidate.id === id);
  if (!pkg) throw new Error(`Unknown package ${id} in SEO copy`);
  return pkg;
};
const DISCOVERY_30 = packageById('pkg-discovery-30');
const PROMO_45 = packageById('pkg-promo-45');
const CAPTAIN_60 = packageById('pkg-captain-60');
const ULTIMATE_90 = packageById('pkg-ultimate-90');
const GRAND_120 = packageById('pkg-grand-120');
const OPENING_HOURS = `Sun-Sat ${FACILITY_INFO.hours.daily.open}-${FACILITY_INFO.hours.daily.close}`;

const COMMON_GEO_AND_BUSINESS_META: Record<string, string> = {
  'geo.region': 'IL-TA',
  'geo.placename': 'Tel Aviv-Yafo, Israel',
  'geo.position': `${FACILITY_INFO.coordinates.lat};${FACILITY_INFO.coordinates.lng}`,
  ICBM: `${FACILITY_INFO.coordinates.lat}, ${FACILITY_INFO.coordinates.lng}`,
  'business:contact_data:street_address': FACILITY_INFO.address.streetEn,
  'business:contact_data:locality': 'Tel Aviv-Yafo',
  'business:contact_data:postal_code': FACILITY_INFO.address.postalCode,
  'business:contact_data:country_name': 'Israel',
  'business:contact_data:email': FACILITY_INFO.contact.email,
  'business:contact_data:phone_number': FACILITY_INFO.contact.phoneInternational,
  'business:contact_data:website': BASE_URL,
};

const COMMON_KEYWORDS = [
  'Sim Dream',
  'Sim Dream Israel',
  'simdream.co.il',
  'Boeing 737 MAX flight simulator Tel Aviv',
  'flight simulator Israel',
  'סימולטור טיסה תל אביב',
  'סימולטור בואינג 737',
  'סים דרים תל אביב',
  'גרשון שץ 36 תל אביב',
  'Gershon Shatz 36 Tel Aviv',
  'אטרקציות בתל אביב',
  'מתנה מקורית בתל אביב',
];

export const PAGE_SEO_DEFINITIONS: Record<SeoPageKey, PageSeoDefinition> = {
  home: {
    path: '/',
    title: 'Sim Dream Israel | Boeing 737 Flight Simulator Experience in Tel Aviv (סימולטור טיסה)',
    description:
      'Take the Captain’s seat in a 1:1 scale Boeing 737 cockpit at Gershon Shatz 36, Tel Aviv (near Yehudit Light Rail & HaShalom Train). Guided by commercial pilots for ages 10+, first-time flyers, families, aviation lovers, unforgettable gifts, and fear-of-flying support.',
    keywords: [
      ...COMMON_KEYWORDS,
      'things to do in Tel Aviv',
      'Boeing 737 cockpit experience',
      'flight simulator gift voucher Israel',
      'family experience Tel Aviv',
    ],
  },
  book: {
    path: '/book',
    title: 'Book Your Flight Simulator Session Online | Sim Dream Tel Aviv (הזמנת טיסה)',
    description:
      'Instant online booking for the Sim Dream Boeing 737 flight simulator in Tel Aviv (Gershon Shatz 36). Choose 30, 45, 60, 90, or 120-minute flights, add iconic world airport bundles, and get instant flight dispatch confirmation.',
    keywords: [
      ...COMMON_KEYWORDS,
      'book flight simulator Tel Aviv',
      'הזמנת סימולטור טיסה',
      'flight simulator prices Israel',
      'Boeing 737 session booking',
    ],
  },
  experiences: {
    path: '/experiences',
    title: 'Flight Simulator Packages, World Airport Bundles & Pricing | Sim Dream Tel Aviv',
    description:
      `Compare Boeing 737 flight simulator packages in Tel Aviv: ${DISCOVERY_30.durationMinutes}-min Discovery Flight (${ils(DISCOVERY_30.priceIls)}), ` +
      `${PROMO_45.durationMinutes}-min Daytime Flight (${ils(PROMO_45.priceIls)}), ${CAPTAIN_60.durationMinutes}-min Captain’s Experience (${ils(CAPTAIN_60.priceIls)}), ` +
      `${ULTIMATE_90.durationMinutes}-min Ultimate Aviator (${ils(ULTIMATE_90.priceIls)}), ${GRAND_120.durationMinutes}-min Grand Captain’s Odyssey (${ils(GRAND_120.priceIls)}), ` +
      'Fearless Flying therapy, and global airport bundles.',
    keywords: [
      ...COMMON_KEYWORDS,
      'flight simulator packages Israel',
      'חבילות סימולטור טיסה',
      'fear of flying course Tel Aviv',
      'חרדת טיסה טיפול בסימולטור',
      'pilot assessment preparation Israel',
    ],
  },
  subscriptions: {
    path: '/subscriptions',
    title: 'Boeing 737 Flight Subscriptions | Sim Dream Tel Aviv (מנויי טיסה)',
    description:
      'Build Boeing 737 confidence across 5 or 10 captain-led flights at Sim Dream Tel Aviv. Pay once, book each flight at your own pace, and save up to 30% against single flights.',
    keywords: [
      ...COMMON_KEYWORDS,
      'flight subscriptions Israel',
      'flight simulator subscriptions Tel Aviv',
      'מנויי טיסה סימולטור בואינג',
      'מנוי טיסות סימולטור',
      'captain flight training Tel Aviv',
    ],
  },
  offers: {
    path: '/offers',
    title: 'Offers & Benefits | Birthday Discount, Flight Tracks & Gift Vouchers | Sim Dream Tel Aviv (הטבות ומבצעים)',
    description:
      `Sim Dream Tel Aviv offers in plain words: ${BIRTHDAY_DISCOUNT_PERCENT}% off a Boeing 737 flight in your birthday month, ` +
      `the ${PROMO_45.durationMinutes}-minute Discounted Promotion flight (${ils(PROMO_45.priceIls)}), flight track savings and gift vouchers. ` +
      'What applies, when, and what cannot be combined.',
    keywords: [
      ...COMMON_KEYWORDS,
      'flight simulator offers Israel',
      'birthday discount flight simulator Tel Aviv',
      'הטבות סימולטור טיסה',
      'הנחת יום הולדת סימולטור טיסה',
      'מבצעים סימולטור טיסה',
    ],
  },
  about: {
    path: '/about',
    title: 'About Sim Dream & How Your Boeing 737 Flight Works | Tel Aviv',
    description:
      'Discover Sim Dream Israel’s Boeing 737 experience in Tel Aviv: meet your pilot, choose a mission, take the Captain’s seat, fly an iconic approach, and share the moment with up to two cockpit guests.',
    keywords: [
      ...COMMON_KEYWORDS,
      'about Sim Dream Israel',
      'how Boeing 737 simulator experience works',
      'Boeing 737 cockpit experience Tel Aviv',
      'simulator experience for families Tel Aviv',
      'חוויה בסימולטור בואינג 737 תל אביב',
    ],
  },
  simulator: {
    path: '/simulator',
    title: 'PRO Flight Sessions & Airline Assessment Preparation | Sim Dream Tel Aviv (אימון טיסה מקצועי)',
    description:
      'Professional Boeing 737 flight training for commercial pilots and airline cadets in Tel Aviv (Gershon Shatz 36). Airline interview prep, raw data manual flight, V1 engine failures, single-engine ILS, and QRH procedures across 60, 90, and 120 PRO sessions.',
    keywords: [
      ...COMMON_KEYWORDS,
      'Boeing 737 airline interview prep',
      'airline assessment simulator Israel',
      'הכנה למיוני חברות תעופה',
      'אימון טייסים מקצועי סימולטור',
      'raw data manual flying Boeing 737',
    ],
  },
  pro: {
    path: '/pro',
    title: 'Professional Training & Airline Assessment Preparation | Sim Dream Tel Aviv (הדרכה מקצועית לטייסים)',
    description:
      'Professional Boeing 737 MAX flight training for commercial pilots and airline applicants in Tel Aviv (Gershon Shatz 36). Airline Interview Prep 60, 90, and 120 PRO packages covering Raw Data manual flying, V1 Cut, Single-Engine ILS, and QRH procedures.',
    keywords: [
      ...COMMON_KEYWORDS,
      'airline interview prep 60 pro',
      'airline interview prep 90 pro',
      'airline interview prep 120 pro',
      'professional flight training Tel Aviv',
      'הדרכה מקצועית לטייסים',
      'הכנה למבדקי חברות תעופה',
    ],
  },
  groundSchool: {
    path: '/ground-school',
    title: 'FAA & EASA Ground School Theory and Oral Preparation | Sim Dream Tel Aviv',
    description:
      'Instructor-led FAA and EASA theory and oral-exam preparation from Tel Aviv: a monthly intensive with online, in-person and hybrid study options. Request cohort details and confirm the final schedule before enrollment.',
    keywords: [
      ...COMMON_KEYWORDS,
      'FAA ground school Israel',
      'EASA theory preparation Israel',
      'pilot oral exam preparation Tel Aviv',
      'לימודי קרקע FAA ישראל',
      'הכנה לתיאוריה EASA ישראל',
    ],
  },
  fearOfFlying: {
    path: '/fear-of-flying',
    title: 'Fear of Flying Session with an Airline Captain | Sim Dream Tel Aviv (סדנת חרדת טיסה)',
    description:
      'A private, unhurried fear-of-flying session in a real Boeing 737 MAX cockpit at Gershon Shatz 36, Tel Aviv: a 15-minute conversation with an airline captain, then hands-on time at your own pace. One single package, a companion welcome. Aviation coaching, not medical treatment.',
    keywords: [
      ...COMMON_KEYWORDS,
      'fear of flying course Tel Aviv',
      'aerophobia flight simulator Israel',
      'flight anxiety session airline captain',
      'חרדת טיסה',
      'פחד מטיסות',
      'סדנת חרדת טיסה תל אביב',
    ],
  },
  workshops: {
    path: '/workshops',
    title: 'Corporate Aviation CRM & Executive Leadership Workshops | Sim Dream Tel Aviv',
    description:
      'High-impact corporate team-building and Crew Resource Management (CRM) executive workshops inside a Boeing 737 cockpit in Tel Aviv. Train decision-making, communication under pressure, and crisis leadership.',
    keywords: [
      ...COMMON_KEYWORDS,
      'corporate workshops Tel Aviv',
      'Crew Resource Management workshop Israel',
      'סדנאות מנהלים בתל אביב',
      'יום גיבוש לעובדים סימולטור טיסה',
      'executive leadership training Israel',
    ],
  },
  vouchers: {
    path: '/vouchers',
    title: 'Flight Simulator Gift Vouchers & Present Packages | Sim Dream Tel Aviv (שובר מתנה)',
    description:
      'Give the unforgettable gift of flying a Boeing 737 in Tel Aviv. Instant digital PDF gift vouchers for birthdays, bar/bat mitzvahs (ages 10+), anniversaries, and aviation enthusiasts.',
    keywords: [
      ...COMMON_KEYWORDS,
      'flight simulator gift card Israel',
      'שובר מתנה סימולטור טיסה',
      'מתנה ליום הולדת תל אביב',
      'מתנה לבר מצווה חווית טיסה',
    ],
  },
  contact: {
    path: '/contact',
    title: 'Location, Arrival Instructions & Opening Hours — Gershon Shatz 36 | Sim Dream Tel Aviv',
    description:
      `Visit Sim Dream at ${FACILITY_INFO.address.streetEn}, Tel Aviv-Yafo (a short walk from Yehudit Light Rail and HaShalom Train Station). ` +
      `Live opening hours (${OPENING_HOURS}), parking info, phone ${FACILITY_INFO.contact.phoneDisplay} & email ${FACILITY_INFO.contact.email}.`,
    keywords: [
      ...COMMON_KEYWORDS,
      'Sim Dream address Tel Aviv',
      'Gershon Shatz 36 parking',
      'Yehudit light rail station to Sim Dream',
      'HaShalom train station to Sim Dream',
      FACILITY_INFO.contact.phoneDisplay,
      FACILITY_INFO.contact.email,
    ],
  },
  rules: {
    path: '/rules',
    title: 'Facility Rules, Terms & Conditions (תקנון ותנאי שימוש) | Sim Dream LTD',
    description:
      'Official terms and conditions (תקנון) for Simulation Systems (Israel) Sim Dream LTD (C.N. 516651031) at Gershon Shatz 36, Tel Aviv. Booking age (18+), participant minimum age (10+, ages 10-15 with adult), 5-minute early arrival rule, voucher validity, and cancellation policy.',
    keywords: [
      ...COMMON_KEYWORDS,
      'Sim Dream rules',
      'תקנון סים דרים',
      'תנאי שימוש סימולטור טיסה',
      'Simulation Systems Israel Sim Dream LTD 516651031',
    ],
  },
  privacy: {
    path: '/privacy-policy',
    title: 'Privacy & Cookie Policy (מדיניות פרטיות) | Sim Dream LTD',
    description:
      'Official Privacy Policy and Cookie Disclosure for Simulation Systems (Israel) Sim Dream LTD (C.N. 516651031). Learn how we protect your booking data, PCI-DSS payment security, cookie preferences, and your privacy rights under Israeli law.',
    keywords: [
      ...COMMON_KEYWORDS,
      'Sim Dream privacy policy',
      'מדיניות פרטיות סים דרים',
      'cookie policy simdream.co.il',
    ],
  },
};

export function buildPageMetadata(pageKey: SeoPageKey): Metadata {
  const def = PAGE_SEO_DEFINITIONS[pageKey];
  const canonicalUrl = `${BASE_URL}${def.path === '/' ? '' : def.path}`;

  return {
    metadataBase: new URL(BASE_URL),
    title: def.title,
    description: def.description,
    keywords: def.keywords,
    authors: [{ name: FACILITY_INFO.legalNameEn, url: BASE_URL }],
    creator: FACILITY_INFO.legalNameEn,
    publisher: FACILITY_INFO.legalNameEn,
    category: 'Aviation & Entertainment Simulation',
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title: def.title,
      description: def.description,
      url: canonicalUrl,
      siteName: 'Sim Dream Israel — Boeing 737 Flight Simulator Center',
      // The canonical public document starts in Hebrew. The five languages are
      // selected client-side today, so publishing five identical hreflang URLs
      // would be misleading until locale-prefixed routes exist.
      locale: 'he_IL',
      type: 'website',
    },
    twitter: {
      card: 'summary_large_image',
      title: def.title,
      description: def.description,
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        'max-video-preview': -1,
        'max-image-preview': 'large',
        'max-snippet': -1,
      },
    },
    other: COMMON_GEO_AND_BUSINESS_META,
  };
}
