import { FACILITY_INFO } from '@/lib/config/facility-info';
import { translations } from '@/lib/i18n/translations';
import { expect, LANGUAGES, preferLanguage, PUBLIC_ROUTES, RTL_LANGUAGES, type Language } from '../support/e2e';
import { findBookableDate, openStorefrontOn } from './support/booking';
import { showPaidBoardingPass } from './support/boarding-pass';
import { test } from './support/fixtures';
import { ARABIC_LETTERS, BROKEN_TEXT_PATTERNS, HEBREW_LETTERS, inspectTelemetryDirection } from './support/i18n';
import { expectLanguageRendered, gotoSettled, isolateFromThirdParties } from './support/page';

test.use({ reducedMotion: 'reduce', video: 'off' });
test.describe.configure({ timeout: 90_000 });

test.beforeEach(async ({ page, baseURL }) => {
  await isolateFromThirdParties(page, baseURL);
});

const NATIVE_NAMES: Record<Language, string> = {
  he: 'עברית',
  en: 'English',
  ru: 'Русский',
  fr: 'Français',
  ar: 'العربية',
  es: 'Español',
  de: 'Deutsch',
};

/**
 * Representative locales for the full public-route DOM sweep (Hebrew default RTL, Arabic RTL,
 * German longest LTR). All seven dictionaries are audited exhaustively in tests/unit/i18n-audit.test.ts.
 */
const SWEEP_LANGUAGES: readonly Language[] = ['he', 'ar', 'de'];

/**
 * Hebrew legal marks that legitimately appear in every language: the registered company
 * name and the "ח.פ." registration designation printed next to its localized label.
 */
const HEBREW_LEGAL_MARKS = [FACILITY_INFO.legalNameHe, 'ח.פ.'];

const CROSS_SCRIPT_GUARD: Partial<Record<Language, { foreign: string; letters: RegExp; allowed: readonly string[] }>> = {
  he: { foreign: 'Arabic', letters: ARABIC_LETTERS, allowed: [] },
  ar: { foreign: 'Hebrew', letters: HEBREW_LETTERS, allowed: HEBREW_LEGAL_MARKS },
};

function directionOf(language: Language): 'rtl' | 'ltr' {
  return RTL_LANGUAGES.includes(language) ? 'rtl' : 'ltr';
}

async function assertVisibleTextAndScriptPurity(page: import('@playwright/test').Page, language: Language, route: string) {
  await expectLanguageRendered(page, language);
  const text = await page.locator('body').innerText();

  const artifacts = BROKEN_TEXT_PATTERNS.flatMap(({ problem, pattern }) =>
    [...text.matchAll(pattern)].map((match) => `${problem}: "${match[0]}"`)
  );
  expect(text.length).toBeGreaterThan(200);
  expect(artifacts).toEqual([]);

  const guard = CROSS_SCRIPT_GUARD[language];
  if (guard) {
    let filtered = text;
    for (const mark of guard.allowed) filtered = filtered.split(mark).join(' ');
    const contaminated = filtered.split('\n').filter((line) => guard.letters.test(line));
    expect(contaminated, `${route} in ${language} must contain no ${guard.foreign} letters outside legal marks`).toEqual([]);
  }
}

test.describe('document language, direction and /book controls', () => {
  for (const language of LANGUAGES) {
    test(`sets lang="${language}" dir="${directionOf(language)}" and localized /book controls`, async ({ page }) => {
      await preferLanguage(page, language);
      await gotoSettled(page, '/book');

      await expect(page.locator('html')).toHaveAttribute('lang', language);
      await expect(page.locator('html')).toHaveAttribute('dir', directionOf(language));

      const copy = translations[language].booking;
      await expect(page.getByText(copy.storefrontTitle, { exact: true })).toBeVisible();
      await expect(page.getByRole('button', { name: copy.storefrontView, exact: true })).toBeVisible();
      await expect(page.getByRole('button', { name: copy.wizardView, exact: true })).toBeVisible();
      await expect(page.getByText(copy.guestCheckoutNotice, { exact: true })).toBeVisible();
      await expect(page.getByRole('link', { name: copy.signInToSaveBookings, exact: true })).toBeVisible();

      if (SWEEP_LANGUAGES.includes(language)) {
        await assertVisibleTextAndScriptPurity(page, language, '/book');
      }
    });
  }

  test('updates lang and dir when the visitor switches language from the navbar', async ({ page }) => {
    await gotoSettled(page, '/');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');

    await page.locator('[data-site-utility-bar] button[data-language-selector-trigger]').filter({ visible: true }).first().click();
    await page.getByRole('option', { name: NATIVE_NAMES.ar }).click();

    await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.getByRole('heading', { level: 1 })).toContainText(ARABIC_LETTERS);
  });
});

test.describe('visible text and script purity across public routes', () => {
  test.describe.configure({ timeout: 180_000 });
  const SWEEP_ROUTES = PUBLIC_ROUTES.filter((r) => r !== '/book');

  for (const language of SWEEP_LANGUAGES) {
    test(`${language}: all ${SWEEP_ROUTES.length} public routes have no broken text artifacts or foreign-script contamination`, async ({
      page,
    }) => {
      await preferLanguage(page, language);
      for (const route of SWEEP_ROUTES) {
        await gotoSettled(page, route);
        await assertVisibleTextAndScriptPurity(page, language, route);
      }
    });
  }
});

test.describe('LTR isolation of aviation telemetry on RTL pages', () => {
  for (const language of RTL_LANGUAGES) {
    test.describe(`${language}`, () => {
      test.beforeEach(async ({ page }) => {
        await preferLanguage(page, language);
      });

      test('keeps airport ICAO identifiers left-to-right in World Routes', async ({ page }) => {
        // The former live-METAR utility strip was deliberately replaced with
        // Google Reviews. ICAO airport identifiers remain the genuine,
        // customer-facing aviation telemetry on public pages.
        await gotoSettled(page, '/experiences#world-routes');
        await expectLanguageRendered(page, language);
        const report = await inspectTelemetryDirection(page);

        expect(report.found.some((text) => /\bVQPR\b/.test(text))).toBe(true);
        expect(report.notIsolated).toEqual([]);
      });

      test('keeps slot time ranges left-to-right in the storefront and guided wizard', async ({ page, request }) => {
        // The shared ISO selector keeps the chosen date stable across localized storefront and wizard calendars.
        const { date } = await findBookableDate(request);
        await openStorefrontOn(page, date, language);
        await expectLanguageRendered(page, language);

        const storefrontReport = await inspectTelemetryDirection(page);
        expect(storefrontReport.found.filter((text) => text.includes(' IST')).length).toBeGreaterThan(0);
        expect(storefrontReport.notIsolated).toEqual([]);

        await page.getByTestId('booking-mode-guided').click();
        const wizardSlotRange = page.getByText(/^\d{2}:\d{2} – \d{2}:\d{2} \(60m\)$/).first();
        await expect(wizardSlotRange).toBeVisible();
        const wizardReport = await inspectTelemetryDirection(page);

        expect(wizardReport.found.filter((text) => /\(60m\)$/.test(text)).length).toBeGreaterThan(0);
        expect(wizardReport.notIsolated).toEqual([]);
      });

      test('keeps the booking reference left-to-right on the boarding pass', async ({ page }) => {
        await showPaidBoardingPass(page);
        await expectLanguageRendered(page, language);
        const report = await inspectTelemetryDirection(page);

        expect(report.found).toEqual(expect.arrayContaining([expect.stringMatching(/^SD-737-/)]));
        expect(report.notIsolated).toEqual([]);
      });
    });
  }
});
