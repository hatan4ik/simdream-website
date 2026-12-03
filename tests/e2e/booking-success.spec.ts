import { expect, test } from './fixtures';

const CONFIRMED_TITLE = 'Your Flight Is Confirmed!';
const CONFIRMED_BADGE = 'FLIGHT CLEARANCE GRANTED';

test.describe('booking success page', () => {
  test('renders the confirmation landing page and displays an optional reference', async ({ page }) => {
    await page.goto('/book/success?ref=WIX-BOOK-1042');

    await expect(page.getByRole('heading', { level: 1, name: CONFIRMED_TITLE })).toBeVisible();
    await expect(page.getByText(CONFIRMED_BADGE)).toBeVisible();
    await expect(page.getByText('WIX-BOOK-1042', { exact: true })).toBeVisible();
    await expect(page.locator('#main-content').getByRole('link', { name: 'Book a Flight' })).toBeVisible();
    await expect(page.locator('#main-content').getByRole('link', { name: 'Pilot Logbook & Bookings' })).toBeVisible();
  });

  test('renders cleanly without a reference query parameter', async ({ page }) => {
    await page.goto('/book/success');

    await expect(page.getByRole('heading', { level: 1, name: CONFIRMED_TITLE })).toBeVisible();
    await expect(page.getByText(CONFIRMED_BADGE)).toBeVisible();
  });
});
