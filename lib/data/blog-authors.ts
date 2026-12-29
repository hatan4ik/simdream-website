import { FACILITY_INFO } from '@/lib/config/facility-info';

/**
 * Blog bylines, the single source for the visible author block on `/post/[slug]` and
 * for the `Person` author in that page's `BlogPosting` JSON-LD (E-E-A-T).
 *
 * The corpus (`blog-posts.json`) carries no per-article author, so every post uses
 * `DEFAULT_BLOG_AUTHOR_ID` until an `authorId` is recorded on it. Add a named captain
 * here (with the owner's confirmation of name and role) rather than typing a byline
 * into a page. `sameAs` points only at the official Sim Dream profiles in
 * `FACILITY_INFO`; never invent personal profiles.
 */

// 'edan-eisenberg' is the persisted corpus ID key used in blog-posts.json and blog-slug-map.json.
export type BlogAuthorId = 'simdream-captains' | 'edan-eisenberg';

interface BlogAuthor {
  id: BlogAuthorId;
  /** Byline as printed on the Hebrew article page. */
  nameHe: string;
  /** Same byline in English, emitted as `alternateName` (or `name` on non-Hebrew posts). */
  nameEn: string;
  /** Localized Russian byline for `/ru` article pages. */
  nameRu?: string;
  /** Role line under the byline (Hebrew, as printed). */
  roleHe: string;
  /** Role in English, emitted as `jobTitle` alongside the Hebrew text. */
  roleEn: string;
  /** Localized Russian role line for `/ru` article pages. */
  roleRu?: string;
  /** Public page that describes the author. */
  url: string;
  /** Official profiles for the `Person.sameAs` array. */
  sameAs: readonly string[];
  /** Subject-matter expertise topics for E-E-A-T `Person.knowsAbout`. */
  knowsAbout: readonly string[];
}

const OFFICIAL_SIMDREAM_PROFILES = [
  FACILITY_INFO.social.instagramUrl,
  FACILITY_INFO.social.facebookUrl,
  FACILITY_INFO.social.youtubeUrl,
  FACILITY_INFO.googleMapsUrl,
] as const;

export const DEFAULT_BLOG_AUTHOR_ID: BlogAuthorId = 'simdream-captains';

export const BLOG_AUTHORS: Readonly<Record<BlogAuthorId, BlogAuthor>> = {
  'simdream-captains': {
    id: 'simdream-captains',
    nameHe: 'צוות הטייסים והמבצעים | סימדרים',
    nameEn: 'SimDream Pilot Instructors & Operations Team',
    nameRu: 'Пилоты-инструкторы и команда SimDream',
    roleHe: 'צוות טייסים בעלי רישיון (PPL · CPL · ATPL) ומדריכי סימולטור בואינג 737, תל אביב',
    roleEn: 'Licensed pilots (PPL · CPL · ATPL) and Boeing 737 simulator instructors, Tel Aviv',
    roleRu: 'Лицензированные пилоты (PPL · CPL · ATPL) и инструкторы тренажёра Boeing 737, Тель-Авив',
    url: `${FACILITY_INFO.primaryDomain}/about`,
    sameAs: OFFICIAL_SIMDREAM_PROFILES,
    knowsAbout: [
      'Boeing 737 MAX',
      'Commercial Aviation Operations',
      'Flight Simulation',
      'Airline Pilot Assessment Preparation',
      'Fear of Flying Coaching',
      'Aviation Safety',
    ],
  },
  'edan-eisenberg': {
    id: 'edan-eisenberg',
    nameHe: 'עידן אייזנברג (CFI / CFII / MEI)',
    nameEn: 'Idan Eisenberg (CFI / CFII / MEI)',
    nameRu: 'Идан Айзенберг (CFI / CFII / MEI)',
    roleHe: 'מדריך טיסה ראשי ללימודי קרקע FAA (PPL · IFR · CPL), סימדרים תל אביב',
    roleEn: 'Lead FAA Ground School Instructor (PPL · IFR · CPL), SimDream Tel Aviv',
    roleRu: 'Ведущий инструктор наземной школы FAA (PPL · IFR · CPL), SimDream Тель-Авив',
    url: `${FACILITY_INFO.primaryDomain}/ground-school`,
    sameAs: OFFICIAL_SIMDREAM_PROFILES,
    knowsAbout: [
      'FAA Private Pilot Ground School (PAR)',
      'FAA Private Pilot Oral Exam Preparation (FAA-S-ACS-6C)',
      'FAA Instrument Rating (IRA)',
      'FAA Commercial Pilot Ground School (CAX)',
      'Hawker 800XPi (HS-125) Part 135 Operations',
      '14 CFR Parts 61 and 91',
      'Aeronautical Decision-Making',
      'Instrument Flight Procedures',
    ],
  },
};

/** The byline for a post: its recorded `authorId`, or the default Sim Dream byline. */
export function getBlogAuthor(authorId?: BlogAuthorId): BlogAuthor {
  return BLOG_AUTHORS[authorId ?? DEFAULT_BLOG_AUTHOR_ID];
}
