import type { Locator, Page } from '@playwright/test';
import { translations } from '@/lib/i18n/translations';
import { GiftVoucherPage, WorkshopsPage } from '../e2e/pages/forms';
import { expect, preferLanguage, test } from '../support/e2e';
import {
  checkoutButton,
  fillStorefrontManifest,
  findBookableDate,
  openStorefrontOn,
  openStorefrontView,
  PAYMENTS_UNAVAILABLE_MESSAGE,
  storefrontVoucher,
  wizardToggle,
} from './support/booking';
import { HONEYPOT_FIELD } from '../../lib/security/honeypot';
import { measureHorizontalOverflow } from './support/geometry';
import { freezeCssMotion, gotoSettled, isolateFromThirdParties } from './support/page';

test.use({ reducedMotion: 'reduce', video: 'off' });
test.describe.configure({ timeout: 90_000 });

test.beforeEach(async ({ page, baseURL }) => {
  await isolateFromThirdParties(page, baseURL);
});

const STATIC_PUBLIC_FORM_ROUTES = ['/contact', '/gifts', '/workshops', '/ground-school'] as const;

/** The controls a person can reach. A honeypot (`[data-honeypot]`) is hidden from people and assistive technology on purpose, so it is not one of them. */
function visibleControls(page: Page): Locator {
  const reachable = ':not([data-honeypot] *)';
  return page.locator(`input:not([type="hidden"])${reachable}:visible, select${reachable}:visible, textarea${reachable}:visible`);
}

async function assertFormControlsLabelled(page: Page, contextLabel: string): Promise<void> {
  await expect(visibleControls(page).first(), `${contextLabel}: visible controls`).toBeVisible();

  const unlabelled = await visibleControls(page).evaluateAll((controls) =>
    controls
      .filter((control) => {
        const field = control as HTMLInputElement;
        const labelled = Array.from(field.labels ?? []).some((label) => (label.textContent ?? '').trim() !== '');
        return !labelled && !field.getAttribute('aria-label')?.trim() && !field.getAttribute('aria-labelledby');
      })
      .map((control) => {
        const field = control as HTMLInputElement;
        return `<${field.tagName.toLowerCase()} type=${field.type}> placeholder="${field.placeholder ?? ''}"`;
      })
  );
  expect(unlabelled, contextLabel).toEqual([]);

  // Soft assertions report every unnamed control, not just the first. The DOM is settled, so no retry window is needed.
  for (const control of await visibleControls(page).all()) {
    const tag = await control.evaluate((element) => `<${element.tagName.toLowerCase()} type=${(element as HTMLInputElement).type}>`);
    await expect.soft(control, `${contextLabel} ${tag} needs an accessible name`).toHaveAccessibleName(/\S/, { timeout: 500 });
  }
}

test.describe('form control labelling', () => {
  test('static public form routes (/contact, /gifts, /workshops, /ground-school): every control has a programmatic label and non-empty accessible name', async ({
    page,
  }) => {
    for (const route of STATIC_PUBLIC_FORM_ROUTES) {
      await gotoSettled(page, route);
      await assertFormControlsLabelled(page, route);
    }
  });

  test('booking storefront & guided wizard steps 2 and 3 (/book): every control has a programmatic label and non-empty accessible name', async ({
    page,
  }) => {
    await gotoSettled(page, '/book');
    await openStorefrontView(page);
    await assertFormControlsLabelled(page, 'storefront (/book)');

    // Switch in-place to the guided wizard on the same loaded page (saves a second cold /book load).
    await wizardToggle(page).click();
    await expect(page.locator('[data-slots-state]')).toHaveAttribute('data-slots-state', 'ready');
    await page.getByRole('button', { name: 'Continue to Cockpit Upgrades' }).click();
    await expect(page.getByRole('heading', { name: 'Cockpit Upgrades & Route Add-Ons' })).toBeVisible();
    await assertFormControlsLabelled(page, 'wizard step 2 (/book)');

    await page.getByRole('button', { name: 'Continue to Pilot Details' }).click();
    await expect(page.getByRole('heading', { name: 'Pilot in Command Details' })).toBeVisible();
    await assertFormControlsLabelled(page, 'wizard step 3 (/book)');
  });
});

test('member login delegates identity to the accessible Wix Member handoff', async ({ page }) => {
  await gotoSettled(page, '/login');
  await expect(page.getByRole('button', { name: 'Sign in to Flight Deck', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Continue as a guest', exact: true })).toBeVisible();
  // Wix hosts the email, social-provider, registration and recovery controls;
  // duplicating partial controls in the React shell would create two auth authorities.
  await expect(visibleControls(page)).toHaveCount(0);
});

/** True when the element sits inside a region that assistive technology announces on change. */
function isAnnounced(target: Locator): Promise<boolean> {
  return target.evaluate(
    (element) => element.closest('[role="alert"], [role="status"], [aria-live="polite"], [aria-live="assertive"]') !== null
  );
}

test.describe('validation and error feedback', () => {
  test('validates empty manifest, recovers from failed checkout, and announces voucher errors on /book', async ({
    page,
    request,
  }) => {
    const { date } = await findBookableDate(request);
    await openStorefrontOn(page, date);
    let checkoutCalls = 0;
    page.on('request', (req) => {
      if (new URL(req.url()).pathname === '/api/checkout') checkoutCalls += 1;
    });

    // 1. Empty required manifest blocks checkout and focuses first missing field.
    await checkoutButton(page).click();
    const nameField = page.getByTestId('booking-pilot-name');
    await expect(nameField).toBeFocused();
    expect(await nameField.evaluate((field) => (field as HTMLInputElement).validity.valueMissing)).toBe(true);
    expect(checkoutCalls).toBe(0);

    // 2. Filled manifest with payments offline announces one user-friendly alert and re-enables checkout.
    await fillStorefrontManifest(page);
    await checkoutButton(page).click();
    const alerts = page.getByRole('alert').filter({ hasText: translations.en.booking.wixBookingAuthorityRequired });
    await expect(alerts.first()).toBeVisible();
    await expect(alerts).toHaveCount(1, { timeout: 2_000 });
    await expect(checkoutButton(page)).toBeEnabled();

    // 3. Invalid voucher error is announced to screen readers and tied to the voucher input.
    const voucher = storefrontVoucher(page);
    await voucher.input.fill('SD-VOUCH-NOTAREALCODE0000');
    await voucher.apply.click();
    const voucherError = page.locator(`#${await voucher.input.getAttribute('aria-describedby')}`);
    await expect(voucherError).toContainText(translations.en.booking.wixBookingAuthorityRequired);
    expect(await isAnnounced(voucherError)).toBe(true);
    await expect(voucher.input).toHaveAttribute('aria-invalid', 'true', { timeout: 2_000 });
    await expect(voucher.input).toHaveAccessibleDescription(/online booking system/);
  });

  test('announces a failed gift voucher purchase in an alert (with and without optional recipient email)', async ({ page }) => {
    const vouchers = new GiftVoucherPage(page);
    await gotoSettled(page, '/gifts');
    await expect(page.getByText(translations.en.vouchers.recipientEmailHint)).toBeVisible();

    for (const recipientEmail of ['gift.recipient@example.com', '']) {
      await vouchers.fill({
        recipientName: 'Gift Recipient',
        recipientEmail,
        senderName: 'Gift Sender',
        senderEmail: 'gift.sender@example.com',
        senderPhone: '054-555-0102',
      });
      const response = page.waitForResponse((candidate) => new URL(candidate.url()).pathname === '/api/checkout');

      await vouchers.submit().click();

      // With payments disabled the only acceptable outcome is the payments-unavailable notice, never a validation error.
      expect((await response).status()).toBe(503);
      await expect(page.getByRole('alert').filter({ hasText: PAYMENTS_UNAVAILABLE_MESSAGE })).toBeVisible();
    }
  });

  test('announces a failed workshop inquiry to screen readers, keeps honeypot unreachable/silent, and posts it empty', async ({
    page,
  }) => {
    const TRAP = '[data-honeypot] input';
    let shouldFail = true;
    let posted: Record<string, unknown> | undefined;
    await page.route(
      (url) => url.pathname === '/api/workshops',
      (route) => {
        if (route.request().method() !== 'POST') return route.fallback();
        if (shouldFail) return route.fulfill({ status: 503, json: { error: 'Unable to submit your inquiry right now.' } });
        posted = route.request().postDataJSON() as Record<string, unknown>;
        return route.fulfill({ status: 201, json: { id: '00000000-0000-4000-8000-000000000000', status: 'new' } });
      }
    );
    const workshops = new WorkshopsPage(page);
    await gotoSettled(page, '/workshops');

    // 1. Honeypot is out of the tab order, out of the accessibility tree, clipped to 1px, and positioned after notes.
    const trap = page.locator(TRAP);
    await expect(page.locator('[data-honeypot]')).toHaveCount(1);
    await expect(trap).toHaveAttribute('name', HONEYPOT_FIELD);
    await expect(trap).toHaveAttribute('tabindex', '-1');
    await expect(trap).toHaveAttribute('autocomplete', 'off');
    for (const attribute of ['data-1p-ignore', 'data-lpignore', 'data-bwignore']) await expect(trap).toHaveAttribute(attribute, 'true');
    await expect(trap).toHaveAttribute('data-form-type', 'other');
    expect(await trap.evaluate((field) => field.closest('[aria-hidden="true"]') !== null)).toBe(true);
    await expect(page.getByRole('textbox', { name: /leave this field empty/i })).toHaveCount(0);
    const wrapper = page.locator('[data-honeypot]');
    const box = await wrapper.boundingBox();
    if (!box) throw new Error('The honeypot has no layout box to measure.');
    expect(box.width).toBeLessThanOrEqual(1);
    expect(box.height).toBeLessThanOrEqual(1);
    const style = await wrapper.evaluate((element) => {
      const computed = getComputedStyle(element);
      return { position: computed.position, clipPath: computed.clipPath, display: computed.display, visibility: computed.visibility };
    });
    expect(style).toEqual({ position: 'absolute', clipPath: 'inset(50%)', display: 'block', visibility: 'visible' });
    await expect(trap).not.toHaveAttribute('type', 'hidden');
    const order = await page.evaluate((selector) => {
      const before = (a: Element, b: Element) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
      const notes = document.querySelector('textarea');
      const submit = document.querySelector('button[type="submit"]');
      const field = document.querySelector(selector);
      if (!notes || !submit || !field) return null;
      return { afterNotes: before(notes, field), beforeSubmit: before(field, submit) };
    }, TRAP);
    expect(order).toEqual({ afterNotes: true, beforeSubmit: true });

    // 2. Failed POST announces the server's explanation (UX-9).
    await workshops.fill({ company: 'QA Flight Ops', contact: 'Noa Tester', email: 'noa.tester@example.com', phone: '054-555-0103' });
    await workshops.submit().click();
    const message = page.getByText('Unable to submit your inquiry right now.');
    await expect(message).toBeVisible();
    expect(await isAnnounced(message)).toBe(true);

    // 3. Successful retry posts the empty honeypot field.
    shouldFail = false;
    await workshops.submit().click();
    await expect(page.getByText(translations.en.workshops.inquirySuccessTitle)).toBeVisible();
    expect(posted).toMatchObject({ companyName: 'QA Flight Ops', [HONEYPOT_FIELD]: '' });
  });
});

test.describe('workshop inquiry honeypot layout', () => {
  /** The trap is hidden by clipping, never by pushing it out of the page: nothing may stick out of the viewport. */
  for (const { language, dir } of [
    { language: 'en', dir: 'ltr' },
    { language: 'he', dir: 'rtl' },
  ] as const) {
    test(`adds no horizontal overflow to /workshops at 320px (${language}, ${dir})`, async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 800 });
      await preferLanguage(page, language);
      await gotoSettled(page, '/workshops');
      await freezeCssMotion(page);
      await expect(page.locator('html')).toHaveAttribute('dir', dir);
      await expect(page.locator('[data-honeypot]')).toHaveCount(1);

      expect(await measureHorizontalOverflow(page)).toEqual({ documentWidth: 320, viewportWidth: 320, offenders: [] });
      const trap = await page.locator('[data-honeypot]').boundingBox();
      if (!trap) throw new Error('The honeypot has no layout box to measure.');
      expect(trap.x).toBeGreaterThanOrEqual(-1);
      expect(trap.x + trap.width).toBeLessThanOrEqual(321);
    });
  }
});
