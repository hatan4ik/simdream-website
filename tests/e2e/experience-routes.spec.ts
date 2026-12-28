import { ADVENTURES, WORLD_ROUTES } from '@/lib/data/experience-routes';
import { preferLanguage } from '../support/e2e';
import { expect, test } from './fixtures';
import { ilsPattern } from '../support/booking-harness';
import { follow, waitUntilInteractive } from './pages/hydration';

/**
 * Experience Flights ("טיסות חוויה") route catalog on /experiences#world-routes (AGENTS.md §2):
 * every World Trio and adventure renders, the region filter works, and an on-request route carries
 * the selected mission into the calendar-first booking flow.
 */
test.describe('experience flights route catalog', () => {
  test('lists every World Trio & adventure with LTR ICAO codes, filters by region, and switches illustrative visual briefing', async ({
    page,
  }) => {
    await page.goto('/experiences#world-routes');
    const section = page.locator('#world-routes');
    await expect(section.getByRole('heading', { level: 2, name: 'Routes, Sights & Adventures Around the World' })).toBeVisible();
    await expect(page.locator('[data-world-route]')).toHaveCount(WORLD_ROUTES.length);
    await expect(page.locator('[data-world-route-banner]')).toHaveCount(WORLD_ROUTES.length);
    await expect(page.locator('[data-adventure]')).toHaveCount(ADVENTURES.length);
    await expect(page.locator('[data-adventure-banner]')).toHaveCount(ADVENTURES.length);
    await expect(page.locator('[data-world-tour-hero="northern"]')).toBeVisible();
    await expect(page.locator('[data-world-tour-map="northern"]')).toBeVisible();
    await expect(page.locator('[data-world-tour-leg-banner]')).toHaveCount(10);
    await expect(page.locator('[data-world-tour-charity-banner]')).toBeVisible();
    // Bookable trios show the catalog price; on-request routes never show a price.
    await expect(page.locator('[data-route-status="bookable"]')).toHaveCount(WORLD_ROUTES.filter((route) => route.addonId).length);
    await expect(page.locator('[data-route-status="on_request"]').first()).not.toContainText('₪');
    await expect(page.locator('[data-world-route="route-extreme-airports"] [dir="ltr"]', { hasText: 'VQPR' })).toBeVisible();

    // Illustrative route visual briefing switcher
    const showcase = page.locator('[data-route-visual-showcase]');
    await expect(showcase.getByRole('button', { name: 'VHHX • RWY 13' })).toHaveAttribute('aria-pressed', 'true');
    await expect(showcase.locator('[data-route-visual-illustrative-note]')).toContainText('The cockpit image is illustrative');
    const paro = showcase.getByRole('button', { name: 'VQPR • RWY 15' });
    await paro.click();
    await expect(paro).toHaveAttribute('aria-pressed', 'true');
    await expect(showcase.getByRole('img')).toHaveAccessibleName(
      'Illustrative cockpit image for the VQPR Runway 15 route briefing'
    );

    // Region filter
    await section.getByRole('button', { name: 'Israel', exact: true }).click();
    await expect(page.locator('[data-world-route]')).toHaveCount(1);
    await expect(page.locator('[data-world-route="route-israel-home-skies"]')).toBeVisible();
    await section.getByRole('button', { name: 'All regions' }).click();
    await expect(page.locator('[data-world-route]')).toHaveCount(WORLD_ROUTES.length);

    // Every Flight Adventure links directly to its matching checkout package in /book.
    const slugByMinutes: Record<45 | 60 | 90, string> = {
      45: 'daytime-promo-45',
      60: 'captains-command-60',
      90: 'ultimate-aviator-90',
    };
    for (const adventure of ADVENTURES) {
      const card = page.locator(`[data-adventure="${adventure.id}"]`);
      const primaryLink = card.locator('[data-ui-control="button"]');
      await expect(primaryLink).toHaveAttribute(
        'href',
        `/book?package=${slugByMinutes[adventure.minimumSessionMinutes]}&adventure=${adventure.id}`
      );
    }

    const etopsCard = page.locator('[data-adventure="adventure-etops-crossing"]');
    await follow(
      etopsCard.locator('[data-ui-control="button"]'),
      /\/book\?package=ultimate-aviator-90&adventure=adventure-etops-crossing$/
    );
    await expect(page.locator('[data-adventure-booking-intent="adventure-etops-crossing"]')).toContainText(
      'Transatlantic ETOPS Crossing'
    );
    await expect(page.locator('[data-booking-duration="90"]')).toBeVisible();
  });

  test('carries a bookable trio into storefront mode and fast-tracks Extreme World Airports to 2-step 90m/₪890 checkout', async ({ page }) => {
    await page.goto('/experiences');
    const classicalCard = page.locator('[data-world-route="route-classical-eu"]');

    await follow(
      classicalCard.getByRole('link', { name: /Book (90-Min Extended Mission|extended flight|a flight with this trio)/ }),
      /\/book\?package=captains-command-60&addons=addon-classical-eu&route=route-classical-eu$/
    );

    await expect(page.locator('[data-route-booking-intent]')).toContainText('Classical European Hubs');
    // The calendar-first wizard is the customer default. This assertion covers
    // the optional desktop storefront where selected add-ons are summarized.
    const storefront = page.getByTestId('booking-mode-express');
    await waitUntilInteractive(storefront);
    // Wait for the automatic compatible-slot selection. A World Trio adds 40
    // minutes, so a base 60-minute slot is not necessarily a valid mission.
    await expect(page.locator('[data-slots-state]')).toHaveAttribute('data-slots-state', 'ready');
    await storefront.click();
    await expect(page.locator('[data-selected-addon="addon-classical-eu"]')).toBeVisible();
    await expect(page.locator('[data-addon-card="addon-classical-eu"]')).toHaveAttribute('data-addon-selected', 'true');
    await expect(page.locator('[data-addon-card="addon-xwind-ifr"]')).toHaveAttribute('data-addon-deemphasized', 'true');

    await page.goBack();
    await expect(page).toHaveURL(/\/experiences/);
    const card = page.locator('[data-world-route="route-extreme-airports"]');
    await expect(card).toContainText('90');
    await expect(card).toContainText(ilsPattern(890));
    await expect(card).not.toContainText('100 min');

    await follow(
      card.getByRole('link', { name: /Book 90-Min Extended Mission/ }),
      /\/book\?package=captains-command-60&addons=addon-extreme-airports&route=route-extreme-airports$/
    );

    const banner = page.locator('[data-route-booking-intent]');
    await expect(banner).toContainText('Extreme World Airports');
    await expect(banner).toContainText('VQPR · VHHX · LOWI');
    await expect(banner).toContainText('90 min');
    await expect(banner).toContainText(ilsPattern(890));
    await expect(page.locator('[data-mission-locked-selector]')).toBeVisible();
    await expect(page.locator('[data-slots-state]')).toHaveAttribute('data-slots-state', 'ready');

    // Expanding "Change flight length" shows effective upgraded durations (90m) and can be collapsed back.
    await page.getByRole('button', { name: 'Change flight length' }).click();
    await expect(page.locator('[data-booking-duration="60"]')).toContainText('90 min');
    await page.getByRole('button', { name: 'Hide flight lengths' }).click();
    await expect(page.locator('[data-mission-locked-selector]')).toBeVisible();

    // Focused 2-step fast-track: Step 1 (Date & Slot) -> Step 2 (Pilot & Pay), with opt-in to extra upgrades.
    const steps = page.getByRole('button', { name: /^\d\. [A-Z& -]+$/ });
    await expect(steps).toHaveText(['1. DATE & TIME', '2. PILOT & PAY']);
    await page.getByRole('button', { name: 'Continue to Pilot Details' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Pilot in Command Details' })).toBeVisible();
    await expect(page.getByText('Captains’ Challenge').first()).toBeVisible();
    await expect(page.getByText('Included in 90m')).toBeVisible();
    await expect(page.locator('[data-open-optional-addons]')).toBeVisible();

    // Opting into optional add-ons reveals Step 2, keeps Back pointing to Step 2, and hides the duplicate link.
    await page.locator('[data-open-optional-addons]').click();
    await expect(page.getByRole('button', { name: 'Continue to Pilot Details' })).toBeVisible();
    await page.getByRole('button', { name: 'Continue to Pilot Details' }).click();
    await expect(page.locator('[data-open-optional-addons]')).toHaveCount(0);
    await page.getByRole('button', { name: /^Back$/ }).click();
    await expect(page.getByRole('button', { name: 'Continue to Pilot Details' })).toBeVisible();
    await page.getByRole('button', { name: 'Continue to Pilot Details' }).click();

    // Removing the World Trio add-on from Step 3 summary drops the booking back to base 60m cleanly.
    await page.getByRole('button', { name: /Remove .*Extreme/i }).click();
    await expect(page.getByText('Included in 90m')).toHaveCount(0);
  });

  test('opens the calendar for an on-request route and retains a localized captain-confirmation notice', async ({ page }) => {
    await preferLanguage(page, 'he');
    await page.goto('/experiences');
    const card = page.locator('[data-world-route="route-israel-home-skies"]');
    await expect(card).toContainText('שמי הבית: ישראל');
    await follow(card.getByRole('link'), /\/book\?package=captains-command-60&route=route-israel-home-skies$/);

    await expect(page.locator('[data-route-request-intent]')).toContainText('שמי הבית: ישראל');
    await expect(page.locator('[data-route-request-intent]')).toContainText('נדרש אישור קברניט');
    await expect(page.locator('[data-calendar-date]')).toHaveCount(7);
    await expect(page.locator('[data-booking-duration="30"]')).toHaveCount(0);
    await expect(page.locator('[data-booking-duration="60"]')).toBeVisible();
  });
});
