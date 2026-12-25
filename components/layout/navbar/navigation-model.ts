import type { LucideIcon } from 'lucide-react';
import type { translations } from '@/lib/i18n/translations';
import { SOCIAL_CHANNELS } from '../social-channels';

/**
 * The header's destinations as plain data: the four desktop flyout groups, the flat list of the phone
 * drawer, the drawer's "About" group, and the active-route rules. No React and no I/O, so the whole
 * model is unit-tested in Node (tests/unit/navbar-navigation-model.test.ts). The labels come from the
 * i18n dictionary (and `getOffersNavLabel` / `getCrewClubNavLabel`); the destinations live only here.
 */

type Copy = (typeof translations)['en'];

export type NavigationGroupId = 'experiences' | 'professional' | 'visit' | 'social';

type NavigationItem = {
  name: string;
  href: string;
  external?: boolean;
  icon?: LucideIcon;
  iconClassName?: string;
};

export type NavigationGroup = {
  id: NavigationGroupId;
  label: string;
  items: NavigationItem[];
};

/** A plain internal destination (the drawer's flat list and its "About" group). */
export type NavigationLink = Pick<NavigationItem, 'name' | 'href'>;

/** Display order of the desktop triggers, and the order Left/Right arrows walk through them. */
export const NAVIGATION_GROUP_IDS: NavigationGroupId[] = ['experiences', 'professional', 'visit', 'social'];

/** The flat list shown first in the phone and tablet drawer. */
export function buildNavigationLinks(
  t: Copy,
  offersLabel: string,
  crewClubLabel: string,
  worldTourLabel: string
): NavigationLink[] {
  return [
    { name: t.nav.experiences, href: '/experiences' },
    { name: t.experiences.recreational, href: '/experiences?category=recreational' },
    { name: worldTourLabel, href: '/experiences?category=world-tour' },
    { name: offersLabel, href: '/offers' },
    { name: crewClubLabel, href: '/crew-club' },
    { name: t.nav.subscriptions, href: '/subscriptions' },
    { name: t.nav.simulator, href: '/pro' },
    { name: t.nav.groundSchool, href: '/ground-school' },
    { name: t.nav.workshops, href: '/workshops' },
    { name: t.nav.vouchers, href: '/gifts' },
    { name: t.nav.contact, href: '/contact' },
    { name: t.nav.fearOfFlying, href: '/fear-of-flying' },
    { name: t.nav.blog, href: '/blog' },
  ];
}

/** The desktop flyout groups: each trigger label with the destinations in its panel. */
export function buildNavigationGroups(
  t: Copy,
  offersLabel: string,
  crewClubLabel: string,
  worldTourLabel: string
): NavigationGroup[] {
  const socialLinks: NavigationItem[] = SOCIAL_CHANNELS.map(({ name, href, icon, iconClassName }) => ({
    name,
    href,
    external: true,
    icon,
    iconClassName,
  }));

  return [
    {
      id: 'experiences',
      label: t.nav.experiences,
      items: [
        { name: t.nav.experiences, href: '/experiences' },
        { name: t.experiences.recreational, href: '/experiences?category=recreational' },
        { name: worldTourLabel, href: '/experiences?category=world-tour' },
        { name: offersLabel, href: '/offers' },
        { name: crewClubLabel, href: '/crew-club' },
        { name: t.nav.subscriptions, href: '/subscriptions' },
        { name: t.nav.vouchers, href: '/gifts' },
        { name: t.nav.fearOfFlying, href: '/fear-of-flying' },
      ],
    },
    {
      id: 'professional',
      label: t.nav.simulator,
      items: [
        { name: t.nav.simulator, href: '/pro' },
        { name: t.nav.groundSchool, href: '/ground-school' },
        { name: t.nav.workshops, href: '/workshops' },
      ],
    },
    {
      id: 'visit',
      label: t.nav.contact,
      items: [
        { name: t.nav.contact, href: '/contact' },
        { name: t.nav.about, href: '/about' },
        { name: t.nav.blog, href: '/blog' },
      ],
    },
    {
      id: 'social',
      label: t.nav.socialMedia,
      items: socialLinks,
    },
  ];
}

/** The links inside the drawer's "About" disclosure. The cookie-settings entry follows them (it is an action, not a route). */
export function buildAboutLinks(t: Copy): NavigationLink[] {
  return [
    { name: t.nav.about, href: '/about' },
    { name: t.footer.termsRules, href: '/rules' },
    { name: t.footer.privacyPolicy, href: '/privacy-policy' },
  ];
}

/**
 * Matches a destination against the current `pathname` and optional query string (`search`).
 * `/simulator` permanently redirects to `/pro`, so the Professional entry stays lit on both.
 * Query-scoped `/experiences?category=...` entries match their exact parameter while plain
 * `/experiences` yields when a specific category pill (`recreational` or `world-tour`) is active.
 */
export function isNavPathActive(pathname: string, path: string, search?: string): boolean {
  const [targetPath, targetQuery = ''] = path.split('?');
  const normalizedSearch = search?.startsWith('?') ? search.slice(1) : (search ?? '');
  if (targetQuery) {
    if (pathname !== targetPath) return false;
    const expected = new URLSearchParams(targetQuery);
    const actual = new URLSearchParams(normalizedSearch);
    for (const [key, value] of expected.entries()) {
      if (actual.get(key) !== value) return false;
    }
    return true;
  }
  if (targetPath === '/experiences' && pathname === '/experiences' && normalizedSearch) {
    const category = new URLSearchParams(normalizedSearch).get('category');
    if (category === 'recreational' || category === 'world-tour') return false;
  }
  return pathname === targetPath || (targetPath === '/pro' && pathname === '/simulator');
}

/** A desktop trigger is lit while the visitor is on any of its destinations. */
export function isNavGroupActive(group: NavigationGroup, pathname: string, search?: string): boolean {
  return group.items.some((item) => isNavPathActive(pathname, item.href, search));
}
