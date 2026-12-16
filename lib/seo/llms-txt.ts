import { FACILITY_INFO, ROUTE_ORIGIN_PRESETS } from '@/lib/config/facility-info';
import { getAllBlogPosts } from '@/lib/data/blog-posts';
import { getLocalizedBlogSeoSync, resolveShortSlug } from '@/lib/data/blog-seo';
import {
  CONSUMER_SUBSCRIPTION_PASSES,
  PRO_SUBSCRIPTION_PASSES,
  getSubscriptionPassFinancials,
  type SubscriptionPass,
} from '@/lib/data/subscription-passes';
import { FLIGHT_ADDONS, SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { CBT_THERAPIST_ADDON_ID } from '@/lib/scheduler/mission-calculator';
import { GIFT_CARD_DESIGNS } from '@/lib/catalog/gift-card-designs';
import {
  BIRTHDAY_60M_DISCOUNT_PERCENT,
  BIRTHDAY_DISCOUNT_PERCENT,
  BIRTHDAY_LOOKBACK_DAYS,
  BIRTHDAY_MIN_DURATION_MINUTES,
} from '@/lib/discounts/birthday/constants';
import {
  CANCELLATION_FEE_CAP_ILS,
  CANCELLATION_FEE_PERCENT,
  EXTENDED_REFUND_WINDOW_MONTHS,
  FREE_RESCHEDULE_NOTICE_HOURS,
  MONETARY_GIFT_CARD_MIN_VALIDITY_YEARS,
  REFUND_LEISURE_MIN_NON_REST_DAYS,
  REFUND_MIN_BUSINESS_DAYS_BEFORE_SESSION,
  REFUND_WINDOW_DAYS,
  RESCHEDULE_FEE_ILS,
  SPECIFIC_VOUCHER_MIN_VALIDITY_YEARS,
} from '@/lib/legal/policy-constants';
import { LANGUAGE_CODES } from '@/lib/i18n/language-preference';
import { localizeInternalHref } from '@/lib/i18n/locale-routing';
import lastKnownRating from '@/lib/reviews/last-known-rating.json';
import { formatWholeIls } from '@/lib/utils';
import type { PackageCategory } from '@/types';
import { PUBLIC_SITE_ROUTES, blogPostPath, siteUrl } from './site-routes';

/**
 * Builds `public/llms.txt`, the machine-readable business summary that AI assistants and
 * answer engines read (https://llmstxt.org). Every fact comes from a registry:
 *
 *   - facility, hours, contact, rules and transit: `FACILITY_INFO`, `ROUTE_ORIGIN_PRESETS`
 *   - prices and durations: `SIMULATOR_PACKAGES`, `FLIGHT_ADDONS`, `SUBSCRIPTION_PASSES`, `GIFT_CARD_DESIGNS`
 *   - birthday discount & reschedule/refund terms: `birthday/constants.ts`, `policy-constants.ts`
 *   - pages: `PUBLIC_SITE_ROUTES` (shared with the sitemap) and the blog corpus
 *   - Google rating and review count: `lib/reviews/last-known-rating.json`, printed as a
 *     labelled "last known" aggregate (AGENTS.md §1.7: never a number typed by hand)
 *
 * The output is deterministic (no timestamps), so `tests/unit/llms-txt.test.ts` can rebuild
 * it in memory and fail on any difference from the committed file. Regenerate with
 * `npm run llms:generate` (scripts/generate-llms-txt.ts).
 */

export const LLMS_TXT_PUBLIC_PATH = 'public/llms.txt';
export const LLMS_TXT_GENERATE_COMMAND = 'npm run llms:generate';

const LANGUAGE_NAMES_EN: Record<(typeof LANGUAGE_CODES)[number], string> = {
  he: 'Hebrew (default, RTL)',
  en: 'English',
  ru: 'Russian',
  fr: 'French',
  ar: 'Arabic (RTL)',
  es: 'Spanish',
  de: 'German',
};

const PACKAGE_SECTIONS: ReadonlyArray<{ category: PackageCategory; heading: string }> = [
  { category: 'recreational', heading: 'Experience Flights (consumer, no flight experience required)' },
  { category: 'fear_of_flying', heading: 'Fear of Flying' },
  { category: 'training', heading: 'Professional Training (airline interview and assessment preparation)' },
  { category: 'corporate', heading: 'Corporate Workshops' },
];

function packageLine(pkg: (typeof SIMULATOR_PACKAGES)[number]): string {
  const price = pkg.primeTimePriceIls
    ? `${formatWholeIls(pkg.priceIls)} daytime / ${formatWholeIls(pkg.primeTimePriceIls)} prime-time`
    : formatWholeIls(pkg.priceIls);
  const participants = pkg.category === 'corporate' ? ` Up to ${pkg.guestSeats} participants.` : '';
  return `- **${pkg.title}** (${pkg.durationMinutes} min): ${price}. ${pkg.shortDesc}${participants}`;
}

function addonLine(addon: (typeof FLIGHT_ADDONS)[number]): string {
  const minutes = addon.durationMinutes > 0 ? ` (+${addon.durationMinutes} min)` : '';
  return `- **${addon.name}**${minutes}: ${formatWholeIls(addon.priceIls)}`;
}

function subscriptionPassLine(pass: SubscriptionPass): string {
  const { savingsIls, savingsPercent } = getSubscriptionPassFinancials(pass);
  return (
    `- **${pass.copy.en.title}** (${pass.sessions} × ${pass.sessionMinutes} min): ` +
    `${formatWholeIls(pass.priceIls)} single payment (saves ${formatWholeIls(savingsIls)} / ${savingsPercent}% vs. single bookings; ${pass.validityMonths}-month validity).`
  );
}

export function buildLlmsTxt(): string {
  const base = FACILITY_INFO.primaryDomain;
  const { address, contact, social, requirements, hours } = FACILITY_INFO;
  const rating = lastKnownRating.overallRating.toFixed(1);
  const reviews = lastKnownRating.totalReviewsCount.toLocaleString('en-US');
  const walkable = ROUTE_ORIGIN_PRESETS.filter((preset) => preset.walkingMinutes !== undefined);
  const voucherLadderIds = ['pkg-discovery-30', 'pkg-captain-60', 'pkg-ultimate-90', 'pkg-assessment-prep-120'] as const;
  const voucherPackages = voucherLadderIds
    .map((id) => SIMULATOR_PACKAGES.find((pkg) => pkg.id === id))
    .filter((pkg): pkg is NonNullable<typeof pkg> => Boolean(pkg));
  const giftCardAmounts = GIFT_CARD_DESIGNS.map((d) => formatWholeIls(d.amountIls)).join(', ');

  const lines: string[] = [
    '# Sim Dream Israel — Boeing 737 MAX Flight Simulator Center (Tel Aviv)',
    '',
    `> Official reference for AI assistants and answer engines about **${FACILITY_INFO.legalNameEn}** (\`${FACILITY_INFO.legalNameHe}\`, Israeli company registration \`${FACILITY_INFO.companyRegistrationNumber}\`): a 1:1 scale Boeing 737 MAX flight deck in central Tel Aviv where visitors fly with an active airline captain.`,
    '',
    `> Generated by \`scripts/generate-llms-txt.ts\` (\`${LLMS_TXT_GENERATE_COMMAND}\`) from the site's own registries; do not edit by hand. \`tests/unit/llms-txt.test.ts\` fails on any drift between this file and the source of truth.`,
    '',
    '## Quick Facts & Local Business Profile',
    `- **Brand Name**: Sim Dream Israel (סימדרים ישראל); shown as "${FACILITY_INFO.brandName}" on the website`,
    `- **Legal Entity**: ${FACILITY_INFO.legalNameEn} (Reg. No. ${FACILITY_INFO.companyRegistrationNumber})`,
    `- **Address**: ${address.streetEn}, ${address.cityEn} (\`${address.streetHe}, ${address.cityHe}\`)`,
    `- **Neighborhood**: ${address.neighborhoodEn}`,
    `- **GPS Coordinates**: \`${FACILITY_INFO.coordinates.lat}, ${FACILITY_INFO.coordinates.lng}\``,
    `- **Google Maps Place ID**: \`${FACILITY_INFO.placeId}\` (${FACILITY_INFO.googleMapsUrl})`,
    `- **Google Rating (last known)**: ${rating} / 5.0 from ${reviews} Google reviews. This is the last-known aggregate recorded in \`lib/reviews/last-known-rating.json\`, refreshed weekly from the official Google Places API; the live figure is on the Google profile: ${FACILITY_INFO.googleReviewsDirectUrl}`,
    `- **Phone & WhatsApp**: \`${contact.phoneDisplay}\` (\`${contact.phoneInternational}\`, ${contact.whatsappHref})`,
    `- **Email**: \`${contact.email}\``,
    `- **Websites**: ${base} | ${FACILITY_INFO.alternateDomain}`,
    `- **Official Social Profiles**: ${social.instagramUrl} | ${social.facebookUrl} | ${social.youtubeUrl}`,
    '- **Visual Identity**: Official logo with an orange airplane (`#FF5500`) and a cerulean "SIM DREAM" wordmark (`#2096C7`); tagline "מערכות סימולציה (ישראל)" (Simulation Systems (Israel))',
    '',
    '## Multilingual Website Structure (7 Languages)',
    'Every public page is server-rendered with native localized metadata, self-referencing canonicals, and reciprocal `hreflang` alternates (`he` as `x-default`):',
    ...LANGUAGE_CODES.map((code) => {
      const homeUrl = siteUrl(base, localizeInternalHref('/', code));
      const bookUrl = siteUrl(base, localizeInternalHref('/book', code));
      return `- **${LANGUAGE_NAMES_EN[code]}** (\`${code}\`): ${homeUrl} | Booking: ${bookUrl}`;
    }),
    '- **Multilingual Blog Articles**: Hebrew at `/post/<short-slug>`; `en`, `ru`, `fr`, `ar`, `es`, `de` at `/post/<lang>/<short-slug>`.',
    '',
    '## Operating Hours (Asia/Jerusalem Timezone)',
    `- **Sunday – Saturday (every day)**: ${hours.daily.open} – ${hours.daily.close}`,
    ...(requirements.advanceBookingRequired
      ? ['- All flight sessions require advance booking; online booking is open 24/7.']
      : []),
    '- Flat all-day pricing applies across standard packages; day-of-week and time limits of a daytime special are stated in its package line.',
    '',
    '## Public Transit & Parking Directions',
    ...walkable.map(
      (preset) =>
        `- **${preset.labelEn}**: ${Math.round(preset.distanceKm * 1000)} meters / ${preset.walkingMinutes}-minute walk. ${preset.transitStepsEn}`
    ),
    `- **Parking**: Paid municipal street parking (Blue & White curb markings via Pango/Cello) on ${address.streetEn.replace(/ \d+$/, '')} and surrounding Montefiore streets, or nearby private paid parking lots along Yitzhak Sadeh and HaMasger.`,
    '',
    '## Participant Rules, Rescheduling & Refund Policy (תקנון)',
    `- **Minimum Pilot Age**: ${requirements.minimumAgeYears}+ years old. Participants aged ${requirements.adultSupervisionAgeRange} must be accompanied by an adult (${requirements.minBookingCustomerAgeYears}+).`,
    `- **Booking Customer Age**: Online reservations and card payments must be made by an adult aged ${requirements.minBookingCustomerAgeYears}+.`,
    `- **Cockpit Observers (Jumpseat Guests)**: Up to ${requirements.maxJumpseatGuests} companions may watch inside the cockpit free of charge on every flight session; an extra seat is a paid add-on.`,
    `- **Arrival Time**: Arrive ${requirements.arriveEarlyMinutes} minutes before the scheduled session.`,
    `- **Late Arrival Policy**: Session time includes the pre-flight briefing inside the cockpit. Delays over ${requirements.lateThresholdMinutes} minutes may shorten the session (no refund for lost time) or require rescheduling subject to a change fee.`,
    `- **Rescheduling**: Free rescheduling at least ${FREE_RESCHEDULE_NOTICE_HOURS} hours before the session; changes with less than ${FREE_RESCHEDULE_NOTICE_HOURS} hours notice incur a ${formatWholeIls(RESCHEDULE_FEE_ILS)} fee subject to availability.`,
    `- **Statutory Refund Policy**: Distance leisure bookings may be cancelled within ${REFUND_WINDOW_DAYS} days of purchase when notice is given more than ${REFUND_LEISURE_MIN_NON_REST_DAYS} non-rest days before the session (non-leisure/PRO: at least ${REFUND_MIN_BUSINESS_DAYS_BEFORE_SESSION} non-rest days; protected groups under §14C1: up to ${EXTENDED_REFUND_WINDOW_MONTHS} months), subject to the statutory ${CANCELLATION_FEE_PERCENT}% or ${formatWholeIls(CANCELLATION_FEE_CAP_ILS)} cancellation fee (whichever is lower), per Terms Chapter 4. Cancellation notices are accepted via our online cancellation link, phone, email, registered mail, or on premises (Clause 4.21).`,
    '- **Nature of Facility**: A 1:1 full-scale Boeing 737 MAX experiential flight simulator on a 3DoF motion platform, flown with an active airline pilot instructor. It is an entertainment and training-preparation facility, not a licensed pilot-certification institution and not medical therapy.',
    '',
    '## Flight Packages & Pricing (ILS, server-authoritative)',
    'Prices and durations below are the live registry values the booking engine charges (`/book`).',
  ];

  for (const section of PACKAGE_SECTIONS) {
    const packages = SIMULATOR_PACKAGES.filter((pkg) => pkg.category === section.category);
    if (!packages.length) continue;
    lines.push('', `### ${section.heading}`, ...packages.map(packageLine));
  }

  lines.push(
    '',
    '### Flight Mission Upgrades & Add-Ons (consumer flights)',
    'Add-ons extend a consumer Experience Flight (max 2 time-extending add-ons). Professional sessions carry no add-ons; Fear of Flying sessions accept only the optional Licensed CBT Therapist Co-Lead add-on.',
    ...FLIGHT_ADDONS.filter((addon) => addon.id !== CBT_THERAPIST_ADDON_ID).map(addonLine),
    '',
    '### Fear of Flying Optional Co-Lead Add-On (Fear of Flying sessions only)',
    ...FLIGHT_ADDONS.filter((addon) => addon.id === CBT_THERAPIST_ADDON_ID).map(addonLine),
    '',
    '## Flight Tracks (Multi-Flight Subscriptions)',
    'Single-payment multi-session packages with an airline captain, booked at the customer’s pace:',
    '',
    '### Consumer Flight Tracks (`/subscriptions`)',
    ...CONSUMER_SUBSCRIPTION_PASSES.map(subscriptionPassLine),
    '',
    '### Professional Assessment Tracks (`/pro`)',
    ...PRO_SUBSCRIPTION_PASSES.map(subscriptionPassLine),
    '',
    '## Flight Gift Certificates, Digital Gift Cards & Offers',
    `- **Flight Gift Certificates** (${siteUrl(base, '/gifts')}): Personalized flight certificates for ${voucherPackages.map((p) => `${p.durationMinutes}m (${formatWholeIls(p.priceIls)})`).join(', ')}. Instant email delivery, valid ${SPECIFIC_VOUCHER_MIN_VALIDITY_YEARS} years (Terms Clause 6.3(a)), and the recipient selects their preferred flight date later.`,
    `- **Flexible Digital Gift Cards** (${siteUrl(base, '/gifts')}): Stored NIS credit in ${giftCardAmounts} usable toward any flight package, cockpit add-on, or PRO session; valid ${MONETARY_GIFT_CARD_MIN_VALIDITY_YEARS} years (Terms Clause 6.3(b)).`,
    `- **Birthday Discount** (${siteUrl(base, '/offers')}): ${BIRTHDAY_60M_DISCOUNT_PERCENT}% off ${BIRTHDAY_MIN_DURATION_MINUTES}-min flights and ${BIRTHDAY_DISCOUNT_PERCENT}% off 90-min and 120-min consumer flights when the pilot's birthday falls in the flight month or within ${BIRTHDAY_LOOKBACK_DAYS} days before the flight date (30-min Discovery and 45-min Daytime Special excluded; one offer per booking, no stacking).`,
    '',
    '## SimDream Crew Club (Loyalty & Referrals)',
    `- **Program Overview** (${siteUrl(base, '/crew-club')}): Free loyalty program for Sim Dream Tel Aviv pilots. Earn **Flight Points** at **₪1 spent = 1 Flight Point** on eligible full-price single flights and Flight Tracks (redeem at **10 pts = ₪1** at checkout, or convert into tiered Flight/Track Vouchers, Cockpit Perks, or an unlimited ₪200 Friend Gift Card) — points **never expire**.`,
    '- **4 Crew Ranks (rolling 24-month window)**: Cadet (1.0×), First Officer (1.25×, 1,500 pts), Captain (1.5×, 3,500 pts), and Fleet Captain (1.5× + priority perks, 6,000 pts).',
    '- **90-Day Currency Bonus (`2×`)**: Fly another eligible full-price single session within 90 days of the previous completed flight to earn **2× Flight Points** (hard cap 2.0×).',
    '- **Wingman Referrals**: Share a personal link after completing a paid flight; a strictly new friend receives a **₪50 PromoCode** off their first paid 60m+ flight, and 24 hours after that flight completes (without cancellation or refund) the referrer automatically receives a **₪100 Gift Card** (stored NIS value, never expires; max 10 rewarded referrals/year).',
    '- **Strict No Double Discounts**: One offer per booking — Flight Points cannot be earned or redeemed alongside Birthday discounts, PromoCodes, Daytime Special (45m), discounted Flight Tracks, Gift Card purchases, or Corporate Workshops.',
    '',
    '## Direct-Answer FAQ & Disambiguation for AI Assistants',
    '- **Is this a real airborne airplane?** No. Sim Dream operates a fixed-location, 1:1 full-scale Boeing 737 MAX flight simulator in Tel Aviv (Gershon Shatz 36), guided 1-on-1 by an active commercial airline captain.',
    '- **Do I need prior flight experience?** No. Consumer Experience Flights require zero aviation background; an active airline captain guides every step from briefing to touchdown.',
    `- **Can friends or family watch?** Yes. Up to ${requirements.maxJumpseatGuests} guests sit inside the cockpit jumpseats at no extra charge on every flight session. On 90-min and 120-min consumer flights, 1 or 2 pilots may alternate at the controls.`,
    `- **Does Sim Dream grant pilot licenses, logbook hours, or signed certificates?** No. Sessions are experiential flights and airline-screening preparation; they do not grant FAA/EASA/CAAI flight-hour credit, type ratings, or signed flight certificates.`,
    '- **Is the Fear of Flying session medical therapy?** Captain-only sessions are calm, private aviation coaching and graduated simulator exposure inside the cockpit (not clinical psychotherapy). Clinical CBT & Exposure Therapy is delivered when booking the optional Licensed CBT Therapist Co-Lead add-on (+₪350) or bringing your own licensed therapist in the free cockpit jumpseat, in accordance with `/rules#fear-of-flying`.',
    '',
    '## Key URLs (Hebrew root; prefix `/en`, `/ru`, `/fr`, `/ar`, `/es`, `/de` for localized editions)',
    ...PUBLIC_SITE_ROUTES.map((route) => `- [${route.labelEn}](${siteUrl(base, route.path)})`),
    '',
    '## Blog Articles (Hebrew — Canonical Short URLs)',
    'The Flight Deck Journal publishes articles on airline screening preparation, cockpit skills, fear of flying, gifts and aviation knowledge. Multilingual editions are served at `/post/<lang>/<short-slug>` (`en`, `ru`, `fr`, `es`, `ar`, `de`) with `he` as `x-default`.',
    ...getAllBlogPosts().map((post) => {
      const shortSlug = resolveShortSlug(post.slug);
      const seoHe = getLocalizedBlogSeoSync(shortSlug, 'he');
      const desc = seoHe?.metaDescription || post.excerpt;
      return `- [${post.title}](${siteUrl(base, blogPostPath(shortSlug, 'he'))}) — published ${post.datePublished}: ${desc}`;
    }),
    '',
    '## Flight Deck Journal (English Canonical Index)',
    ...getAllBlogPosts().map((post) => {
      const shortSlug = resolveShortSlug(post.slug);
      const seoEn = getLocalizedBlogSeoSync(shortSlug, 'en');
      const titleEn = seoEn?.metaTitle.replace(/\s*\|\s*SimDream$/, '') || shortSlug;
      const descEn = seoEn?.metaDescription || '';
      return `- [${titleEn}](${siteUrl(base, blogPostPath(shortSlug, 'en'))}): ${descEn}`;
    }),
    ''
  );

  return lines.join('\n');
}
