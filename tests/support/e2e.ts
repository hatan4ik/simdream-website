import { test as base, expect, type Page } from '@playwright/test';
import { israelDate, nextWeekdayAfter } from './booking-harness';

export type Language = 'he' | 'en' | 'ru' | 'fr' | 'ar' | 'es' | 'de';
export type UiTheme = 'cockpit' | 'brand' | 'studio';

export const LANGUAGES: readonly Language[] = ['he', 'en', 'ru', 'fr', 'ar', 'es', 'de'];
export const RTL_LANGUAGES: readonly Language[] = ['he', 'ar'];
export const NATIVE_LANGUAGE_NAMES: Record<Language, string> = {
  he: 'עברית',
  en: 'English',
  ru: 'Русский',
  fr: 'Français',
  ar: 'العربية',
  es: 'Español',
  de: 'Deutsch',
};

export function directionOf(language: Language): 'rtl' | 'ltr' {
  return RTL_LANGUAGES.includes(language) ? 'rtl' : 'ltr';
}

/** Public routes every quality suite should visit. Redirecting aliases are excluded. */
export const PUBLIC_ROUTES = [
  '/',
  '/pro',
  '/ground-school',
  '/fear-of-flying',
  '/experiences',
  '/subscriptions',
  '/offers',
  '/book',
  '/gifts',
  '/workshops',
  '/contact',
  '/rules',
  '/privacy-policy',
  '/login',
] as const;

/**
 * On the WebKit engine only, a hard `page.goto()` can cancel Next's same-origin
 * RSC prefetches from the preceding page. WebKit reports those cancelled local
 * requests as `pageerror` events even though the destination renders normally.
 * Keep this exception deliberately narrow: only the Playwright loopback host,
 * a Next `_rsc` request and WebKit's exact cancellation wording are accepted.
 */
export function isCancelledLocalRscPrefetch(message: string): boolean {
  const match = /^\/127\.0\.0\.1:\d+\/[^\s?]*\?([^\s]+) due to access control checks\.$/.exec(message);
  return match !== null && new URLSearchParams(match[1]).has('_rsc');
}

/**
 * Same WebKit loopback teardown quirk for the header utility bar's background
 * `/api/reviews` fetch when a test navigates or closes the page mid-flight.
 */
export function isCancelledLocalReviewsFetch(message: string): boolean {
  return /^\/127\.0\.0\.1:\d+\/api\/reviews(?:\?[^\s]*)? due to access control checks\.$/.test(message);
}

/**
 * Same WebKit loopback teardown quirk for background `/data/i18n/*.json` locale
 * bundle fetches cancelled mid-flight by a hard `page.goto()` or test teardown.
 */
export function isCancelledLocalI18nFetch(message: string): boolean {
  return /^\/127\.0\.0\.1:\d+\/data\/i18n\/(?:ns\/[a-z0-9-]+\/)?(?:he|en|ru|fr|ar|es|de)\.json due to access control checks\.$/.test(
    message
  );
}

/**
 * Base test with an automatic guard: any uncaught exception thrown in the page
 * fails the test, so a journey cannot pass while the UI is silently broken.
 */
export const test = base.extend<{ pageErrors: string[] }>({
  // Most journey specs assert English copy. Make that test choice explicit
  // without changing the Israel-first production default; language-specific
  // journeys can still switch and verify their choice survives a reload.
  page: async ({ page }, use) => {
    await page.addInitScript(() => {
      try {
        if (!window.localStorage.getItem('simdream_lang')) {
          window.localStorage.setItem('simdream_lang', 'en');
        }
      } catch {
        /* sandboxed frame */
      }
    });
    await use(page);
  },
  pageErrors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on('pageerror', (error) => {
        if (
          !isCancelledLocalRscPrefetch(error.message) &&
          !isCancelledLocalReviewsFetch(error.message) &&
          !isCancelledLocalI18nFetch(error.message)
        ) {
          errors.push(error.message);
        }
      });
      await use(errors);
      expect(errors, 'uncaught exceptions in the page').toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

/** Selects the UI language before any page script runs. */
export async function preferLanguage(page: Page, language: Language): Promise<void> {
  // Init scripts also run inside third-party iframes (the /contact map), where storage access is
  // denied and would surface as an uncaught page error.
  await page.addInitScript((value) => {
    try {
      window.localStorage.setItem('simdream_lang', value);
    } catch {
      /* sandboxed frame */
    }
  }, language);
}

/** Selects the cockpit (night), brand (daylight) or studio interface before any page script runs. */
export async function preferTheme(page: Page, theme: UiTheme): Promise<void> {
  await page.addInitScript((value) => {
    try {
      window.localStorage.setItem('simdream_ui_theme', value);
    } catch {
      /* sandboxed frame */
    }
  }, theme);
}

/**
 * Asserts the document carries the theme. Studio is layered on the daylight palette, so it shows
 * data-ui="brand" plus data-look="studio" (lib/theme/ui-theme-context.tsx).
 */
export async function expectThemeApplied(page: Page, theme: UiTheme): Promise<void> {
  const html = page.locator('html');
  await expect(html).toHaveAttribute('data-ui', theme === 'cockpit' ? 'cockpit' : 'brand');
  if (theme === 'studio') await expect(html).toHaveAttribute('data-look', 'studio');
  else await expect(html).not.toHaveAttribute('data-look', /./);
}

/** Aborts (or stubs document embeds on) requests to any host other than the app under test. */
export async function blockThirdPartyRequests(
  page: Page,
  baseURL: string,
  options: { documentStub?: string } = {}
): Promise<void> {
  const appOrigin = new URL(baseURL).origin;
  await page.route(
    (url) => url.origin !== appOrigin && url.protocol.startsWith('http'),
    (route) =>
      options.documentStub && route.request().resourceType() === 'document'
        ? route.fulfill({ status: 200, contentType: 'text/html', body: options.documentStub })
        : route.abort('blockedbyclient')
  );
}

/** Resolves after two animation frames, by which time React has flushed effects for the last paint. */
export async function afterNextPaint(page: Page): Promise<void> {
  await page.evaluate(
    () => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
  );
}

/** Next calendar date (YYYY-MM-DD, Israel time) falling on the given weekday (0 = Sunday). */
export function nextIsraelWeekday(weekday: number, from = new Date()): string {
  return nextWeekdayAfter(israelDate(0, from), weekday);
}
