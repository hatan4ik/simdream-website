import { readFileSync } from 'node:fs';
import type { BlogPost } from '@/lib/data/blog-categories';
import { blogPostPath } from '@/lib/seo/site-routes';
import { directionOf, expectThemeApplied, preferLanguage, type Language } from '../support/e2e';
import { expect, test } from './fixtures';
import { follow } from './pages/hydration';

const LATEST_BLOG_POST = (
  JSON.parse(readFileSync(new URL('../../public/data/blog-posts.json', import.meta.url), 'utf8')) as BlogPost[]
).sort((a, b) => b.datePublished.localeCompare(a.datePublished))[0]!;

/** Copy a visitor sees in each language: the gift-voucher page title and the home hero. */
const COPY: Record<Language, { vouchersTitle: string; hero: string }> = {
  en: { vouchersTitle: 'Give the Ultimate Flight Experience', hero: 'Take the Controls.' },
  he: { vouchersTitle: 'העניקו את חוויית הטיסה האולטימטיבית', hero: 'קחו פיקוד על' },
  ru: { vouchersTitle: 'Подарите место за штурвалом Boeing 737 MAX', hero: 'Попробуйте что-то новое.' },
  fr: { vouchersTitle: 'Offrez l’Expérience de Vol Ultime', hero: 'Prenez les commandes du' },
  ar: { vouchersTitle: 'امنح تجربة الطيران الاستثنائية', hero: 'تولَّ قيادة طائرة' },
  es: { vouchersTitle: 'Regala la experiencia de vuelo definitiva', hero: 'Toma el mando de un' },
  de: { vouchersTitle: 'Verschenken Sie das ultimative Flugerlebnis', hero: 'Steuern Sie die' },
};

const localePath = (language: Language, pathname: string) =>
  language === 'he' ? pathname : pathname === '/' ? `/${language}` : `/${language}${pathname}`;

test.describe('language switcher', () => {
  test('uses Hebrew for a brand-new visitor before any language has been saved', async ({ browser }) => {
    // The normal journey fixture explicitly chooses English because most specs
    // assert English copy. A fresh browser context proves the product default.
    const context = await browser.newContext();
    const page = await context.newPage();
    try {
      await page.goto('/gifts');
      await expect(page.locator('html')).toHaveAttribute('lang', 'he');
      await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(COPY.he.vouchersTitle);
    } finally {
      await context.close();
    }
  });

  test('switches across he, en (and ar on Chromium) and keeps each locale across reload and navigation', async ({ page, chrome }, testInfo) => {
    const langs = testInfo.project.name === 'chromium'
      ? (['he', 'en', 'ar'] as const)
      : (['he', 'en'] as const);
    await page.goto('/gifts');
    const title = page.getByRole('heading', { level: 1 });
    await expect(title).toHaveText(COPY.en.vouchersTitle);

    for (const language of langs) {
      const dir = directionOf(language);
      await chrome.switchLanguage(language);

      await expect(page).toHaveURL(localePath(language, '/gifts'));
      await expect(chrome.html()).toHaveAttribute('lang', language);
      await expect(chrome.html()).toHaveAttribute('dir', dir);
      await expect(title).toHaveText(COPY[language].vouchersTitle);

      await page.reload();
      await expect(chrome.html()).toHaveAttribute('dir', dir);
      await expect(title).toHaveText(COPY[language].vouchersTitle);

      if (language === 'ar') {
        await chrome.revealHeaderControls();
        await expect(chrome.languageButton()).toContainText('ar');
      }

      await follow(chrome.homeLink(), localePath(language, '/'));
      await expect(page).toHaveURL(localePath(language, '/'));
      await expect(chrome.html()).toHaveAttribute('lang', language);
      await expect(chrome.html()).toHaveAttribute('dir', dir);
      await expect(page.getByRole('heading', { level: 1 })).toContainText(COPY[language].hero);

      if (language !== langs[langs.length - 1]) {
        await page.goBack();
        await expect(title).toHaveText(COPY[language].vouchersTitle);
      }
    }
  });

  test('switches across ru, fr, es, and de and keeps each locale on navigation', async ({ page, chrome }, testInfo) => {
    test.skip(testInfo.project.name !== 'chromium', 'Full 7-language matrix runs on Chromium.');
    await page.goto('/gifts');
    const title = page.getByRole('heading', { level: 1 });
    await expect(title).toHaveText(COPY.en.vouchersTitle);

    for (const language of ['ru', 'fr', 'es', 'de'] as const) {
      const dir = directionOf(language);
      await chrome.switchLanguage(language);
      await expect(page).toHaveURL(localePath(language, '/gifts'));
      await expect(chrome.html()).toHaveAttribute('lang', language);
      await expect(chrome.html()).toHaveAttribute('dir', dir);
      await expect(title).toHaveText(COPY[language].vouchersTitle);

      await follow(chrome.homeLink(), localePath(language, '/'));
      await expect(page).toHaveURL(localePath(language, '/'));
      await expect(chrome.html()).toHaveAttribute('lang', language);
      await expect(chrome.html()).toHaveAttribute('dir', dir);
      await expect(page.getByRole('heading', { level: 1 })).toContainText(COPY[language].hero);

      if (language !== 'de') {
        await page.goBack();
        await expect(title).toHaveText(COPY[language].vouchersTitle);
      }
    }
  });

  test('applies a previously chosen language on the first page load', async ({ page, chrome }) => {
    await preferLanguage(page, 'ar');
    await page.goto('/gifts');

    await expect(chrome.html()).toHaveAttribute('lang', 'ar');
    await expect(chrome.html()).toHaveAttribute('dir', 'rtl');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(COPY.ar.vouchersTitle);
    await chrome.revealHeaderControls();
    await expect(chrome.languageButton()).toContainText('ar');
  });

  test('renders non-default locales directly from their subdirectory URLs', async ({ page, chrome }, testInfo) => {
    // Full 7-locale switching is verified above; sample one LTR (en) and one RTL (ar) direct URL here.
    const langs = testInfo.project.name === 'chromium' ? (['en', 'ar'] as const) : (['en'] as const);
    for (const language of langs) {
      await page.goto(localePath(language, '/gifts'));
      await expect(chrome.html()).toHaveAttribute('lang', language);
      await expect(chrome.html()).toHaveAttribute('dir', directionOf(language));
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(COPY[language].vouchersTitle);
    }
  });
});

test.describe('interface theme switcher', () => {
  test('uses Clean Studio by day (auto), switches to Squadron at night, cycles studio → cockpit → brand → studio, and persists across reload', async ({ page, chrome }) => {
    await page.clock.setFixedTime(new Date('2026-06-15T12:00:00'));
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('/gifts');
    await expectThemeApplied(page, 'studio');

    await chrome.toggleTheme();
    await expectThemeApplied(page, 'cockpit');

    await page.reload();
    await expectThemeApplied(page, 'cockpit');

    await chrome.toggleTheme();
    await expectThemeApplied(page, 'brand');

    await follow(chrome.homeLink(), '/');
    await expect(page).toHaveURL('/');
    await expectThemeApplied(page, 'brand');

    await chrome.toggleTheme();
    await expectThemeApplied(page, 'studio');

    // Fresh visitor in OS Dark Mode auto-lands on Squadron Mid-Navy.
    await page.evaluate(() => localStorage.removeItem('simdream_ui_theme'));
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.reload();
    await expectThemeApplied(page, 'cockpit');
    await expect(chrome.html()).toHaveAttribute('data-cockpit-tone', 'squadron');
  });
});

test.describe('blog article language sync', () => {
  test('opening a Hebrew article with English saved settles on the article and stops navigating', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'chromium', 'Blog language-sync loop stability check runs on Chromium.');
    const visited: string[] = [];
    page.on('framenavigated', (frame) => {
      if (frame === page.mainFrame()) visited.push(new URL(frame.url()).pathname);
    });

    await page.goto(blogPostPath(LATEST_BLOG_POST.slug));
    await expect(page.getByRole('navigation', { name: 'נתיב ניווט' })).toBeVisible();
    // Wait for locale sync to settle and two animation frames to prove no post-hydration loop fires.
    await expect.poll(() => page.evaluate(() => window.localStorage.getItem('simdream_lang'))).toBe('he');
    await page.evaluate(
      () => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
    );

    expect(visited.filter((path) => path !== blogPostPath(LATEST_BLOG_POST.slug)), 'navigations away from the article').toEqual([]);
    expect(visited.length, 'main-frame navigations while the article sat open').toBeLessThanOrEqual(3);
    expect(new URL(page.url()).pathname).toBe(blogPostPath(LATEST_BLOG_POST.slug));
    expect(await page.evaluate(() => window.history.length), 'history entries').toBeLessThanOrEqual(3);
    expect(await page.evaluate(() => window.localStorage.getItem('simdream_lang'))).toBe('he');
  });
});
