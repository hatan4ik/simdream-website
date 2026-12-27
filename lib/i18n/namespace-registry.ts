import { ABOUT_COPY, type AboutCopy } from '@/components/about/about-copy';
import {
  BLOG_CARD_UI_COPY,
  BLOG_INDEX_UI_COPY,
  buildBlogArticleNamespaceCopy,
} from '@/components/blog/blog-article-ui';
import { BLOG_CTA_COPY, BLOG_CTA_WHATSAPP_LABELS } from '@/components/blog/blog-cta-copy';
import type { BlogCtaNamespaceCopy } from '@/components/blog/blog-cta-he';
import { CONSENT_COPY, type ConsentCopy } from '@/components/consent/consent-copy';
import { CONTACT_COPY, type ContactCopy } from '@/components/contact/contact-copy';
import { FEAR_COPY, type FearCopy } from '@/components/fear-of-flying/fear-copy';
import { HERO_SPOTLIGHT_NAMESPACE_COPY } from '@/components/home/home-hero-spotlight-copy';
import type { HeroSpotlightNamespaceCopy } from '@/components/home/home-hero-spotlight-specs';
import { HOME_READOUTS_COPY } from '@/components/home/home-readouts-copy';
import type { HomeReadoutsNamespaceCopy } from '@/components/home/home-readouts-he';
import { PRO_COPY, type ProCopy } from '@/components/pro/pro-copy';
import { GROUND_SCHOOL_COPY, type GroundSchoolCopy } from '@/lib/ground-school/copy';
import { ACCESSIBILITY_COPY } from '@/lib/legal/accessibility-copy';
import type { AccessibilityCopy } from '@/lib/legal/accessibility-copy-he';
import {
  CONSENT_COPY as LEGAL_CONSENT_COPY,
  type ConsentCopy as LegalConsentCopy,
} from '@/lib/legal/consent-copy';
import { PRIVACY_PAGE_COPY, RULES_PAGE_COPY } from '@/lib/legal/page-copy';
import type { LegalPagesNamespaceCopy } from '@/lib/legal/page-copy-he';
import { RULES_HEADINGS } from '@/lib/legal/rules-headings';
import { EXPERIENCES_NAMESPACE_COPY } from '@/lib/data/experience-routes-namespace';
import type { ExperiencesNamespaceCopy } from '@/lib/data/experience-routes-meta';
import { SUBSCRIPTION_PAGE_COPY, type SubscriptionPageCopy } from '@/lib/data/subscription-page-copy';
import { SUBSCRIPTION_THANK_YOU_COPY } from '@/lib/data/subscription-thank-you-copy';
import type { SubscriptionThankYouCopy } from '@/lib/data/subscription-thank-you-he';
import { SUBSCRIPTION_PASSES_NAMESPACE_COPY } from '@/lib/data/subscription-passes-namespace';
import type { SubscriptionPassesNamespaceCopy } from '@/lib/data/subscription-passes-meta';
import { WORLD_TOUR_80_COPY } from '@/lib/data/world-tour-80-copy';
import type { WorldTour80NamespaceCopy } from '@/lib/data/world-tour-80-meta';
import { CREW_CLUB_COPY, type CrewClubCopy } from '@/lib/loyalty/crew-club-copy';
import { CREW_CLUB_PROMO_COPY } from '@/lib/loyalty/crew-club-promo-copy';
import {
  DASHBOARD_VOUCHERS_COPY,
  type DashboardVouchersCopy,
} from '@/lib/loyalty/dashboard-vouchers-copy';
import { CREW_CLUB_MEMBER_COPY, type CrewClubMemberCopy } from '@/lib/loyalty/member-copy';
import { CREW_CLUB_PHASE2_COPY, type CrewClubPhase2Copy } from '@/lib/loyalty/phase2-copy';
import { POINTS_GUIDE_COPY, type PointsGuideCopy } from '@/lib/loyalty/points-guide-copy';
import { MEDIA_RELEASE_COPY } from '@/lib/media-release/copy';
import type { MediaReleasePageCopy } from '@/lib/media-release/copy-he';
import { OFFERS_COPY, type OffersNamespaceCopy } from '@/lib/offers/offers-copy';
import { SALUTE_HEROES_COPY } from '@/lib/offers/salute-heroes-copy';
import { REFUND_COPY, type RefundCopy } from '@/lib/refund/copy';
import { PAGE_FAQS_COPY, type PageFaqsNamespaceCopy } from '@/lib/seo/page-faqs';
import type { BookingSchedulerNamespaceCopy } from './booking-scheduler-meta';
import { BOOKING_SCHEDULER_NAMESPACE_COPY } from './booking-scheduler-namespace';
import { LANGUAGES, type Language } from './languages';

/**
 * Pure JSON-serializable 7-locale copy dictionaries emitted into
 * `public/data/i18n/ns/<namespace>/<lang>.json` by `scripts/generate-i18n-bundles.ts`.
 *
 * Client components and `server-namespace.ts` must NEVER import runtime values from this module —
 * client components import `useNamespaceCopy` (which only uses `import type`) and receive either
 * an SSR slice via `getServerNamespaceCopy()` or a Hebrew inline default while fetching non-Hebrew
 * JSON on demand.
 */
export interface NamespaceCopyMap {
  consent: ConsentCopy;
  pro: ProCopy;
  subscriptions: SubscriptionPageCopy & { thankYou?: SubscriptionThankYouCopy };
  'subscription-passes': SubscriptionPassesNamespaceCopy;
  'world-tour-80': WorldTour80NamespaceCopy;
  about: AboutCopy;
  'fear-of-flying': FearCopy;
  'dashboard-vouchers': DashboardVouchersCopy;
  'points-guide': PointsGuideCopy;
  experiences: ExperiencesNamespaceCopy;
  'hero-spotlight': HeroSpotlightNamespaceCopy;
  'booking-scheduler': BookingSchedulerNamespaceCopy;
  offers: OffersNamespaceCopy;
  'crew-club': CrewClubCopy;
  'crew-club-member': CrewClubMemberCopy;
  'crew-club-phase2': CrewClubPhase2Copy;
  refund: RefundCopy;
  'blog-cta': BlogCtaNamespaceCopy;
  contact: ContactCopy;
  'home-readouts': HomeReadoutsNamespaceCopy;
  'ground-school': GroundSchoolCopy;
  'legal-consent': LegalConsentCopy;
  'legal-pages': LegalPagesNamespaceCopy;
  'media-release': MediaReleasePageCopy;
  accessibility: AccessibilityCopy;
  'page-faqs': PageFaqsNamespaceCopy;
}

export type CopyNamespace = keyof NamespaceCopyMap;

const buildPerLanguage = <T>(resolver: (language: Language) => T): Readonly<Record<Language, T>> =>
  Object.fromEntries(LANGUAGES.map(({ code }) => [code, resolver(code)])) as Readonly<Record<Language, T>>;

const OFFERS_NAMESPACE_COPY = buildPerLanguage<OffersNamespaceCopy>((lang) => ({
  page: OFFERS_COPY[lang],
  saluteHeroes: SALUTE_HEROES_COPY[lang],
  crewClubPromo: CREW_CLUB_PROMO_COPY[lang],
}));

const BLOG_CTA_NAMESPACE_COPY = buildPerLanguage<BlogCtaNamespaceCopy>((lang) => ({
  whatsappLabel: BLOG_CTA_WHATSAPP_LABELS[lang],
  targets: BLOG_CTA_COPY[lang],
  index: BLOG_INDEX_UI_COPY[lang],
  card: BLOG_CARD_UI_COPY[lang],
  article: buildBlogArticleNamespaceCopy(lang),
}));

const HOME_READOUTS_NAMESPACE_COPY = buildPerLanguage<HomeReadoutsNamespaceCopy>((lang) => ({
  readouts: HOME_READOUTS_COPY[lang],
  crewClubPromo: CREW_CLUB_PROMO_COPY[lang],
}));

const LEGAL_PAGES_NAMESPACE_COPY = buildPerLanguage<LegalPagesNamespaceCopy>((lang) => ({
  rulesPage: RULES_PAGE_COPY[lang],
  privacyPage: PRIVACY_PAGE_COPY[lang],
  rulesHeadings: RULES_HEADINGS[lang],
}));

const SUBSCRIPTIONS_NAMESPACE_COPY = buildPerLanguage<SubscriptionPageCopy & { thankYou: SubscriptionThankYouCopy }>((lang) => ({
  ...SUBSCRIPTION_PAGE_COPY[lang],
  thankYou: SUBSCRIPTION_THANK_YOU_COPY[lang],
}));

const NAMESPACE_REGISTRY: {
  [K in CopyNamespace]: Readonly<Record<Language, NamespaceCopyMap[K]>>;
} = {
  consent: CONSENT_COPY,
  pro: PRO_COPY,
  subscriptions: SUBSCRIPTIONS_NAMESPACE_COPY,
  'subscription-passes': SUBSCRIPTION_PASSES_NAMESPACE_COPY,
  'world-tour-80': WORLD_TOUR_80_COPY,
  about: ABOUT_COPY,
  'fear-of-flying': FEAR_COPY,
  'dashboard-vouchers': DASHBOARD_VOUCHERS_COPY,
  'points-guide': POINTS_GUIDE_COPY,
  experiences: EXPERIENCES_NAMESPACE_COPY,
  'hero-spotlight': HERO_SPOTLIGHT_NAMESPACE_COPY,
  'booking-scheduler': BOOKING_SCHEDULER_NAMESPACE_COPY,
  offers: OFFERS_NAMESPACE_COPY,
  'crew-club': CREW_CLUB_COPY,
  'crew-club-member': CREW_CLUB_MEMBER_COPY,
  'crew-club-phase2': CREW_CLUB_PHASE2_COPY,
  refund: REFUND_COPY,
  'blog-cta': BLOG_CTA_NAMESPACE_COPY,
  contact: CONTACT_COPY,
  'home-readouts': HOME_READOUTS_NAMESPACE_COPY,
  'ground-school': GROUND_SCHOOL_COPY,
  'legal-consent': LEGAL_CONSENT_COPY,
  'legal-pages': LEGAL_PAGES_NAMESPACE_COPY,
  'media-release': MEDIA_RELEASE_COPY,
  accessibility: ACCESSIBILITY_COPY,
  'page-faqs': PAGE_FAQS_COPY,
};

export const COPY_NAMESPACES = Object.keys(NAMESPACE_REGISTRY) as readonly CopyNamespace[];

export function resolveNamespaceCopy<K extends CopyNamespace>(
  namespace: K,
  language: Language
): NamespaceCopyMap[K] {
  const dict = NAMESPACE_REGISTRY[namespace];
  return dict[language] ?? dict.en;
}
