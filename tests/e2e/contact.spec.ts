import { expect, recordRequests, test, uniqueTag } from './fixtures';
import { translations } from '@/lib/i18n/translations';
import { NO_SEEDED_CONSENT } from '../support/consent';
import { validityOf } from './pages/forms';

test.describe('contact page', () => {
  test.describe('without scripts', () => {
    // The server-rendered page must already carry the facility details. This
    // also keeps the check independent of hydration.
    //
    // The suite pre-seeds the cookie-consent record into every browser context. Restoring that state
    // needs a script to run on the site origin, which a scripts-off context cannot do (Firefox then
    // waits for the root page to load until the test times out). With scripts off there is no consent
    // banner to hide anyway, so this one context starts without the seed.
    test.use({ javaScriptEnabled: false, storageState: NO_SEEDED_CONSENT });

    test('shows the address, phone, email, WhatsApp and opening hours', async ({ page }) => {
      const response = await page.goto('/contact');
      expect(response?.status()).toBe(200);
      await expect(page.locator('html')).toHaveAttribute('lang', 'he');
      await expect(page.getByRole('heading', { level: 1, name: 'בקרו אותנו בתל אביב' })).toBeVisible();

      const main = page.locator('body');
      await expect(main.getByText('רחוב גרשון ש"ץ 36', { exact: true })).toBeVisible();
      await expect(main.getByText('תל אביב-יפו, 6701772, ישראל', { exact: true })).toBeVisible();

      const phone = page.locator('a[href="tel:+972555071307"]').first();
      await expect(phone).toHaveAttribute('href', 'tel:+972555071307');
      const email = page.locator('a[href="mailto:desk@simdream.co.il"]').first();
      await expect(email).toHaveAttribute('href', 'mailto:desk@simdream.co.il');
      await expect(page.locator('a[href="https://wa.me/972555071307"]').first()).toBeVisible();

      const hours = page.getByRole('heading', { level: 2, name: 'שעות פעילות הסימולטור' }).locator('..');
      await expect(hours).toContainText('09:00 – 24:00');
    });
  });

  test('hydrates cleanly without React errors (E2E-12) and submits a Dispatch inquiry only after the API accepts it', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error' && /hydrat|Minified React error|did not match/i.test(message.text())) {
        errors.push(message.text());
      }
    });
    await page.clock.setFixedTime(new Date('2026-11-02T14:07:00+02:00'));
    await page.route('**/api/contact', async (route) => {
      expect(route.request().method()).toBe('POST');
      await route.fulfill({
        status: 202,
        contentType: 'application/json',
        body: JSON.stringify({ accepted: true }),
      });
    });

    await page.goto('/contact');
    // This clock reading only appears once React has rendered on the client.
    await expect(page.getByText('Tel Aviv Time: 14:07 IST (Closes in 9h 53m)')).toBeVisible();
    expect(errors).toEqual([]);

    await page.getByTestId('contact-name').fill('Dana Probe');
    await page.getByTestId('contact-email').fill('dana@probe.test');
    await page.getByTestId('contact-phone').fill('+972501112233');
    await page.getByTestId('contact-message').fill('Please help us plan a 90-minute flight experience.');
    const contactRequest = page.waitForRequest(
      (request) => request.url().endsWith('/api/contact') && request.method() === 'POST'
    );
    await page.getByTestId('contact-submit').click();

    await expect(page.locator('[role="status"]')).toBeVisible();
    expect((await contactRequest).postDataJSON()).toMatchObject({
      name: 'Dana Probe',
      email: 'dana@probe.test',
      phone: '+972501112233',
      subject: 'General Question',
      message: 'Please help us plan a 90-minute flight experience.',
    });
  });

  test('keeps the inquiry form open when Dispatch cannot accept it', async ({ page }) => {
    await page.route('**/api/contact', async (route) => {
      await route.fulfill({
        status: 503,
        contentType: 'application/json',
        body: JSON.stringify({ error: 'Unable to deliver your message right now. Please try again later.' }),
      });
    });

    await page.goto('/contact');
    await page.getByTestId('contact-name').fill('Dana Probe');
    await page.getByTestId('contact-email').fill('dana@probe.test');
    await page.getByTestId('contact-message').fill('Please help us plan a 90-minute flight experience.');
    await page.getByTestId('contact-submit').click();

    // Match the form's own failure copy, never a bare getByRole('alert'): Next's route announcer is a
    // permanent, empty role="alert" that is 1 x 1 px (visible to Playwright). Unfiltered, the assertion
    // passes on the announcer alone when it polls before the error renders, and is a strict-mode
    // violation once the error is there.
    await expect(
      page.getByRole('alert').filter({ hasText: translations.en.contact.formDeliveryError })
    ).toBeVisible();
    await expect(page.getByTestId('contact-message')).toHaveValue('Please help us plan a 90-minute flight experience.');
    await expect(page.locator('[role="status"]')).toHaveCount(0);
  });
});

test.describe('corporate workshop inquiry', () => {
  test('blocks submission while the required lead fields are empty', async ({ page, workshops }) => {
    const inquiryRequests = recordRequests(page, '/api/workshops');
    await workshops.goto();

    await workshops.submit().click();

    expect(await validityOf(workshops.company())).toMatchObject({ valueMissing: true });
    expect(await validityOf(workshops.contact())).toMatchObject({ valueMissing: true });
    expect(await validityOf(workshops.email())).toMatchObject({ valueMissing: true });
    expect(await validityOf(workshops.phone())).toMatchObject({ valueMissing: true });
    await page.evaluate(() => fetch('/api/packages').then((response) => response.status));
    expect(inquiryRequests).toHaveLength(0);
  });

  test('submits a complete lead and confirms receipt (E2E-1)', async ({ page, workshops }, testInfo) => {
    const tag = uniqueTag(testInfo.project.name);
    const email = `crm.${tag}@example.com`;
    await workshops.goto();
    await workshops.fill({
      company: `QA Journey Airline ${tag}`,
      contact: 'Sarah Levi, VP HR',
      email,
      phone: '+972-54-000-1234',
    });

    const inquiryResponse = page.waitForResponse((response) => response.url().endsWith('/api/workshops'));
    await workshops.submit().click();

    expect((await inquiryResponse).status()).toBe(201);
    await expect(page.getByRole('heading', { name: 'Inquiry Received Successfully' })).toBeVisible();
    await expect(page.getByText(email, { exact: true })).toBeVisible();
  });
});

test.describe('ground school registration & inquiry', () => {
  test('requires checkout consent (role="alert") and submits a cohort inquiry cleanly', async ({ page }) => {
    await page.route('**/api/ground-school/inquiries', async (route) => {
      expect(route.request().method()).toBe('POST');
      await route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({ id: 'gs-inq-1', status: 'new' }),
      });
    });
    const checkoutRequests = recordRequests(page, '/api/ground-school/checkout');

    await page.goto('/ground-school');

    await expect(page.locator('#why-us ol > li')).toHaveCount(5);

    const checkoutCard = page.locator('#register-checkout');
    await checkoutCard.locator('input[name="fullName"]').fill('Dana Candidate');
    await checkoutCard.locator('input[name="email"]').fill('dana.candidate@example.test');
    await checkoutCard.locator('input[name="phone"]').fill('+972501112233');
    await checkoutCard.getByRole('button', { name: 'Continue to Secure Payment' }).click();

    await expect(checkoutCard.getByRole('alert')).toBeVisible();
    expect(checkoutRequests).toHaveLength(0);

    const inquiryCard = page.locator('#enrollment');
    await inquiryCard.locator('input[name="fullName"]').fill('Dana Candidate');
    await inquiryCard.locator('input[name="email"]').fill('dana.candidate@example.test');
    await inquiryCard.locator('input[name="phone"]').fill('+972501112233');
    await inquiryCard.locator('textarea[name="focusTopics"]').fill('Evening schedule and FAA written prep');
    await inquiryCard.locator('input[name="consent"]').check();

    const inquiryRequest = page.waitForRequest(
      (request) => request.url().endsWith('/api/ground-school/inquiries') && request.method() === 'POST'
    );
    await inquiryCard.getByRole('button', { name: 'Send Cohort Inquiry' }).click();

    await expect(inquiryCard.locator('[role="status"]')).toBeVisible();
    await expect(inquiryCard.getByRole('heading', { name: 'Inquiry Received' })).toBeVisible();
    expect((await inquiryRequest).postDataJSON()).toMatchObject({
      fullName: 'Dana Candidate',
      email: 'dana.candidate@example.test',
      phone: '+972501112233',
      pathway: 'faa',
      modality: 'hybrid',
      consent: true,
    });
  });
});
