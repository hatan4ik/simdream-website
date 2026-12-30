import { PUBLIC_ROUTES, type Language, type UiTheme } from '../../support/e2e';

// Single source of the axe scan matrix, shared by the scanning specs.

/** Additional public routes audited by axe so 100% of user-facing pages pass IS 5568 / WCAG AA. */
const EXTRA_A11Y_ROUTES = ['/accessibility', '/about', '/crew-club', '/blog', '/media-release'] as const;
const ALL_A11Y_PUBLIC_ROUTES: readonly string[] = [...PUBLIC_ROUTES, ...EXTRA_A11Y_ROUTES];

/**
 * Languages scanned per public route. Arabic is scanned on the main funnel only: RTL plus
 * Arabic shaping is a separate risk from Hebrew, while the remaining routes share its layout.
 */
export const PUBLIC_SCAN_LANGUAGES: ReadonlyArray<{ language: Language; routes: readonly string[] }> = [
  { language: 'en', routes: ALL_A11Y_PUBLIC_ROUTES },
  { language: 'he', routes: ALL_A11Y_PUBLIC_ROUTES },
  { language: 'ar', routes: ['/', '/book', '/gifts', '/accessibility'] },
];
export const MOBILE_SCAN_ROUTES = ['/', '/book', '/gifts', '/accessibility'] as const;
export const REFLOW_SCAN_ROUTES = ['/', '/accessibility', '/book'] as const;
const BOOKING_SCAN_STATES = ['add-on step', 'manifest with errors', 'zero-slot state', 'wizard manifest step'] as const;
/** Pages outside PUBLIC_ROUTES that customers still land on: post-checkout, member and error pages. */
export const SECONDARY_SCAN_STATES = [
  'boarding pass (paid)',
  'member dashboard (anonymous)',
  'not found page',
] as const;

/** The unlisted /refund form: each step, its inline errors, the confirmation and the "nothing was sent" ending. */
const REFUND_SCAN_STATES = [
  'order step',
  'order step with errors',
  'order step (he)',
  'reason step',
  'review step with errors',
  'request received',
  'unavailable',
] as const;

type BookingScanState = (typeof BOOKING_SCAN_STATES)[number];
type RefundScanState = (typeof REFUND_SCAN_STATES)[number];
export type SecondaryScanState = (typeof SECONDARY_SCAN_STATES)[number];

export const publicScanKey = (route: string, theme: UiTheme, language: Language) => `public ${route} [${theme}/${language}]`;
export const bookingScanKey = (state: BookingScanState, theme: UiTheme) => `booking ${state} [${theme}]`;
export const secondaryScanKey = (state: SecondaryScanState, theme: UiTheme) => `secondary ${state} [${theme}]`;
export const refundScanKey = (state: RefundScanState, theme: UiTheme) => `refund ${state} [${theme}]`;
export const mobileScanKey = (route: string) => `mobile ${route}`;
