import { CONSENT_COPY, CONSENT_VERSION, LEGAL_DOCUMENT_VERSION } from '@/lib/legal';
import { PAYMENTS_UNAVAILABLE } from './pages/booking-page';
import { validityOf, type VoucherOrder } from './pages/forms';
import { ilsPattern } from '../support/booking-harness';
import { expect, recordRequests, test } from './fixtures';

const ORDER: VoucherOrder & { recipientEmail: string } = {
  recipientName: 'Aviad Journey',
  recipientEmail: 'aviad.journey@example.com',
  senderName: 'Danielle Journey',
  senderEmail: 'danielle.journey@example.com',
  senderPhone: '+972541234567',
};

test.describe('gift vouchers', () => {
  test('starts with empty sample preview, updates live, validates required fields/consent, accepts omitted recipient email (E2E-2), and preserves order details on 503', async ({
    page,
    vouchers,
  }) => {
    const checkoutRequests = recordRequests(page, '/api/checkout');
    await vouchers.goto();
    await expect(vouchers.recipientName()).toHaveValue('');
    await expect(vouchers.senderName()).toHaveValue('');
    await expect(vouchers.consentCheckbox()).not.toBeChecked();
    const sample = page.locator('[data-voucher-preview-sample]').first();
    await expect(sample).toBeVisible();
    await expect(sample).toContainText(/sample/i);

    // Browser validation blocks empty required fields and invalid sender email before any request is made.
    await vouchers.submit().click();
    expect(await validityOf(vouchers.recipientName())).toMatchObject({ valueMissing: true, valid: false });
    expect(await validityOf(vouchers.senderEmail())).toMatchObject({ valueMissing: true, valid: false });

    await vouchers.senderEmail().fill('danielle-at-example');
    await vouchers.submit().click();
    expect(await validityOf(vouchers.senderEmail())).toMatchObject({ typeMismatch: true, valid: false });

    await vouchers.tier(/90-Min Captains’ Challenge/).click();
    await vouchers.recipientName().fill(ORDER.recipientName);
    await vouchers.senderName().fill(ORDER.senderName);
    await expect(page.locator('[data-voucher-preview-sample]')).toHaveCount(0);
    await expect(vouchers.submit()).toHaveText(ilsPattern(890));
    await expect(page.getByText(ORDER.recipientName, { exact: true })).toBeVisible();
    await expect(page.getByText(ORDER.senderName, { exact: true })).toBeVisible();

    await page.evaluate(() => fetch('/api/packages').then((response) => response.status));
    expect(checkoutRequests).toHaveLength(0);

    // Switch back to the default 60-Min package and verify consent gating + 503 resilience.
    await vouchers.tier(/60-Min Captain for an Hour/).click();
    await expect(vouchers.submit()).toHaveText(ilsPattern(690));

    await vouchers.fill({ ...ORDER, recipientEmail: '' }, { acceptConsent: false });
    await page.getByTestId('gift-delivery-print').click();
    await vouchers.submit().click();
    await expect(page.getByRole('alert').filter({ hasText: CONSENT_COPY.en.gift.error })).toBeVisible();
    await expect(vouchers.consentCheckbox()).toBeFocused();
    expect(checkoutRequests).toHaveLength(0);

    await vouchers.consentCheckbox().check();
    await expect(page.getByRole('alert').filter({ hasText: CONSENT_COPY.en.gift.error })).toHaveCount(0);

    // Sender-only mode hides recipient email and reaches the payment gate cleanly without validation error.
    const withoutEmailResponse = page.waitForResponse((response) => response.url().endsWith('/api/checkout'));
    await vouchers.submit().click();
    expect((await withoutEmailResponse).status()).toBe(503);
    await expect(page.getByRole('alert').filter({ hasText: PAYMENTS_UNAVAILABLE })).toBeVisible();
    await expect(page.getByText('Invalid request.')).toHaveCount(0);

    // Switch back to direct mode, add recipient email and re-submit: full payload + consent stamps are preserved.
    await page.getByTestId('gift-delivery-direct').click();
    await vouchers.recipientEmail().fill(ORDER.recipientEmail);
    const checkoutResponse = page.waitForResponse((response) => response.url().endsWith('/api/checkout'));
    await vouchers.submit().click();
    const response = await checkoutResponse;
    expect(response.status()).toBe(503);
    expect(response.request().postDataJSON()).toMatchObject({
      kind: 'voucher',
      amountIls: 690,
      packageId: 'pkg-captain-60',
      ...ORDER,
      consent: {
        rulesAccepted: true,
        legalVersion: LEGAL_DOCUMENT_VERSION,
        consentVersion: CONSENT_VERSION,
        language: 'en',
        acceptedAt: expect.any(String),
      },
    });

    await expect(page.getByRole('alert').filter({ hasText: PAYMENTS_UNAVAILABLE })).toBeVisible();
    await expect(vouchers.submit()).toBeEnabled();
    await expect(vouchers.recipientName()).toHaveValue(ORDER.recipientName);
    await expect(vouchers.recipientEmail()).toHaveValue(ORDER.recipientEmail);
    await expect(vouchers.senderName()).toHaveValue(ORDER.senderName);
    await expect(vouchers.senderEmail()).toHaveValue(ORDER.senderEmail);
  });

  test('verifies horizontal certificate layout, (i) mission dialog, Gift Card mode with 7 swatches, Aurora ₪300 checkout, and restoring Certificate UI', async ({
    page,
    vouchers,
    isMobile,
  }) => {
    await vouchers.goto();
    const valueTitle = page.getByRole('heading', { level: 2, name: '1. Choose Your Gift Certificate Value' });
    const certificateDetails = page.getByRole('heading', { level: 2, name: '2. Personalize Gift Details' });
    await expect(valueTitle).toBeVisible();
    await expect(certificateDetails).toBeVisible();

    // Certificate mode remains a package purchase: every service name is paired with its package price and (i) trigger.
    await expect(page.getByText('SIMDREAM FLIGHT GIFT CERTIFICATE')).toBeVisible();
    for (const { pkgId, service, amount } of [
      { pkgId: 'pkg-discovery-30', service: /30-Min Discovery Flight/, amount: 450 },
      { pkgId: 'pkg-captain-60', service: /60-Min Captain for an Hour/, amount: 690 },
      { pkgId: 'pkg-ultimate-90', service: /90-Min Captains’ Challenge/, amount: 890 },
      { pkgId: 'pkg-grand-120', service: /120-Min Grand Captain['’]s Odyssey/, amount: 1200 },
    ]) {
      await expect(vouchers.tier(service)).toContainText(ilsPattern(amount));
      await expect(page.locator(`[data-package-info="${pkgId}"]`)).toBeVisible();
    }
    await expect(page.getByTestId('gift-hide-price')).toBeChecked();
    await expect(page.locator('[data-certificate-value-hidden]')).toContainText(/All-Inclusive/i);
    await page.getByTestId('gift-hide-price').uncheck();
    await expect(page.locator('[data-voucher-preview]')).toContainText(ilsPattern(690));
    await expect(page.locator('[data-voucher-preview]')).toContainText('SDGC-60-PREVIEW');
    const validityDate = page.locator('[data-certificate-validity-date]');
    await expect(validityDate).toBeVisible();
    await expect(validityDate).not.toContainText(/from issue/i);
    await expect(validityDate).toContainText(/\b20\d{2}\b/);

    // Preview sits directly beneath Step 1 packages, and on desktop the boarding pass renders horizontally.
    const packagesBox = await page.locator('[data-voucher-section="value"]').boundingBox();
    const previewBox = await page.locator('[data-voucher-preview]').boundingBox();
    const passBox = await page.locator('[data-boarding-pass-certificate]').boundingBox();
    expect(packagesBox && previewBox && passBox).toBeTruthy();
    expect(previewBox!.y).toBeGreaterThanOrEqual(packagesBox!.y + packagesBox!.height - 4);
    if (!isMobile) {
      expect(passBox!.width).toBeGreaterThan(passBox!.height * 1.4);
      const stubCockpit = page.locator('[data-redeem-stub-cockpit] img');
      await expect(stubCockpit).toBeVisible();
      await expect(stubCockpit).toHaveAttribute('src', '/media/cockpit/alpine-approach.webp');
    }

    // Clicking (i) on 120-min opens the full mission blueprint dialog and lets the buyer select that flight.
    await page.locator('[data-package-info="pkg-grand-120"]').click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText(/Grand Captain['’]s Odyssey/i);
    await expect(dialog).toContainText(ilsPattern(1200));

    await dialog.getByRole('button', { name: ilsPattern(1200) }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page.locator('[data-voucher-preview]')).toContainText(ilsPattern(1200));
    await expect(page.locator('[data-voucher-preview]')).toContainText('SDGC-120-PREVIEW');
    await expect(vouchers.submit()).toHaveText(ilsPattern(1200));

    // Switch to Gift Card mode: swaps headings, hides package picker, defaults to ₪200 (Moonlight / Most Popular), no custom amount.
    await vouchers.formatCard().click();
    await expect(valueTitle).toHaveCount(0);
    await expect(certificateDetails).toHaveCount(0);
    await expect(vouchers.tier(/90-Min Captains’ Challenge/)).toHaveCount(0);
    await expect(page.locator('#voucher-custom-amount')).toHaveCount(0);
    await expect(page.locator('input[type="number"]')).toHaveCount(0);
    await expect(page.getByRole('heading', { level: 2, name: 'Quick-Select Gift Card Balance' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: 'Personalize Your Gift Card' })).toBeVisible();
    await expect(page.getByText('SIMDREAM FLIGHT DECK GIFT CARD')).toBeVisible();

    const presets = page.locator('[data-gift-card-presets]');
    const credit = page.locator('[data-gift-card-credit]');
    await expect(presets.getByRole('button', { name: ilsPattern(200) })).toHaveAttribute('aria-pressed', 'true');
    for (const amount of [50, 100, 200, 300, 500, 700, 1000]) {
      await expect(presets.getByRole('button', { name: ilsPattern(amount) })).toBeVisible();
    }
    await expect(presets.getByRole('button', { name: ilsPattern(250) })).toHaveCount(0);
    await expect(presets.getByRole('button', { name: ilsPattern(750) })).toHaveCount(0);
    await expect(vouchers.submit()).toHaveText(ilsPattern(200));

    // Clicking each colour swatch sets the credit, checkout total, and highlighted chip.
    for (const [colour, amount] of [
      ['Skyline Blue', 50],
      ['Ivory', 100],
      ['Moonlight', 200],
      ['Aurora', 300],
      ['Sunset Copper', 500],
      ['Dusk Gold', 700],
      ['Pearl', 1000],
    ] as const) {
      const swatch = page.getByRole('radio', { name: `Choose card color: ${colour}` });
      await swatch.click();
      await expect(swatch).toHaveAttribute('aria-checked', 'true');
      await expect(credit).toHaveText(ilsPattern(amount));
      await expect(vouchers.submit()).toHaveText(ilsPattern(amount));
      const chosen = presets.getByRole('button', { pressed: true });
      await expect(chosen).toHaveCount(1);
      await expect(chosen).toHaveText(ilsPattern(amount));
    }

    // Choosing a chip syncs its colour & design preview; ₪200 is the sole Popular chip.
    await presets.getByRole('button', { name: ilsPattern(500) }).click();
    await expect(page.locator('[data-gift-card-design-preview="sunset"]')).toBeVisible();
    await presets.getByRole('button', { name: ilsPattern(300) }).click();
    await expect(page.getByRole('radio', { name: 'Choose card color: Aurora' })).toHaveAttribute('aria-checked', 'true');
    await expect(page.locator('[data-gift-card-popular]')).toHaveCount(1);
    await expect(presets.getByRole('button', { name: ilsPattern(200) }).locator('[data-gift-card-popular]')).toHaveText('Popular');

    // Submit the selected Aurora (₪300) Apple-style gift card and confirm the checkout payload omits packageId.
    const preview = page.locator('[data-gift-card-design-preview="aurora"]');
    await expect(preview).toBeVisible();
    await expect(preview).toHaveAttribute('src', /aurora\.webp/);
    await expect(vouchers.submit()).toHaveText(ilsPattern(300));

    await vouchers.fill(ORDER);
    const checkoutResponse = page.waitForResponse((response) => response.url().endsWith('/api/checkout'));
    await vouchers.submit().click();
    const body = (await checkoutResponse).request().postDataJSON();
    expect(body).toMatchObject({
      kind: 'voucher',
      giftCardDesignId: 'aurora',
      amountIls: 300,
      ...ORDER,
    });
    expect(body).not.toHaveProperty('packageId');
    await expect(vouchers.submit()).toBeEnabled();

    // Back to Certificate mode: package picker and headings return untouched.
    await vouchers.formatFlight().click();
    await expect(valueTitle).toBeVisible();
    await expect(certificateDetails).toBeVisible();
    await expect(vouchers.tier(/90-Min Captains’ Challenge/)).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: 'Personalize Your Gift Card' })).toHaveCount(0);
  });

  test('switches all 7 boarding pass certificate palettes without altering package price and toggles Hide Price cleanly', async ({
    page,
    vouchers,
  }) => {
    await vouchers.goto();
    await vouchers.tier(/90-Min Captains’ Challenge/).click();
    await vouchers.fill(ORDER);

    const pass = page.locator('[data-boarding-pass-certificate]');
    await expect(pass).toHaveAttribute('data-boarding-pass-certificate', 'skyline');
    await expect(pass).toHaveAttribute('data-hide-price', 'true');
    await expect(pass.locator('[data-certificate-value]')).toHaveCount(0);
    await expect(pass.locator('[data-certificate-value-hidden]')).toContainText(/All-Inclusive/i);

    for (const [id, colour] of [
      ['ivory', 'Ivory'],
      ['moonlight', 'Moonlight'],
      ['aurora', 'Aurora'],
      ['sunset', 'Sunset Copper'],
      ['dusk', 'Dusk Gold'],
      ['pearl', 'Pearl'],
      ['skyline', 'Skyline Blue'],
    ] as const) {
      const swatch = page.getByRole('radio', { name: `Choose boarding pass color: ${colour}` });
      await swatch.click();
      await expect(swatch).toHaveAttribute('aria-checked', 'true');
      await expect(pass).toHaveAttribute('data-boarding-pass-certificate', id);
      // Unlike monetary gift cards, picking a boarding pass palette never changes the flight package price.
      await expect(vouchers.submit()).toHaveText(ilsPattern(890));
    }

    await page.getByRole('radio', { name: 'Choose boarding pass color: Dusk Gold' }).click();
    const hidePrice = page.getByTestId('gift-hide-price');
    await expect(hidePrice).toBeChecked();
    await hidePrice.uncheck();
    await expect(pass).toHaveAttribute('data-hide-price', 'false');
    await expect(pass.locator('[data-certificate-value]')).toContainText(ilsPattern(890));
    await hidePrice.check();

    await expect(pass).toHaveAttribute('data-hide-price', 'true');
    await expect(pass.locator('[data-certificate-value]')).toHaveCount(0);
    await expect(pass.locator('[data-certificate-value-hidden]')).toContainText(/All-Inclusive/i);
    await expect(vouchers.submit()).toHaveText(ilsPattern(890));

    const checkoutResponse = page.waitForResponse((response) => response.url().endsWith('/api/checkout'));
    await vouchers.submit().click();
    const body = (await checkoutResponse).request().postDataJSON();
    expect(body).toMatchObject({
      kind: 'voucher',
      amountIls: 890,
      packageId: 'pkg-ultimate-90',
      certificateDesignId: 'dusk',
      hidePrice: true,
    });
  });
});
