import type { Locator, Page } from '@playwright/test';
import { translations } from '@/lib/i18n/translations';
import { expect, preferLanguage } from '../support/e2e';
import {
  checkoutButton,
  fillStorefrontManifest,
  findBookableDate,
  openStorefrontOn,
  openStorefrontView,
  openWizardStep,
  PAYMENTS_UNAVAILABLE_MESSAGE,
  storefrontVoucher,
} from './support/booking';
import { test } from './support/fixtures';
import { HONEYPOT_FIELD } from '../../lib/security/honeypot';
import { measureHorizontalOverflow } from './support/geometry';
import { freezeCssMotion, gotoSettled, isolateFromThirdParties } from './support/page';

test.use({ reducedMotion: 'reduce', video: 'off' });
test.describe.configure({ timeout: 90_000 });

test.beforeEach(async ({ page, baseURL }) => {
  await isolateFromThirdParties(page, baseURL);
});

interface FormUnderTest {
  form: string;
  open: (page: Page) => Promise<void>;
  /** Known defect when some visible label is not programmatically associated with its control. */
  unassociatedLabels?: string;
  /** Known defect when some control has no accessible name at all. */
  unnamedControls?: string;
}

const FORMS: readonly FormUnderTest[] = [
  {
    form: 'storefront captain manifest (/book)',
    open: async (page) => {
      await gotoSettled(page, '/book');
      await openStorefrontView(page);
    },
  },
  { form: 'contact form (/contact)', open: (page) => gotoSettled(page, '/contact') },
  {
    form: 'gift voucher purchase (/vouchers)',
    open: (page) => gotoSettled(page, '/vouchers'),
  },
  {
    form: 'corporate workshop inquiry (/workshops)',
    open: (page) => gotoSettled(page, '/workshops'),
  },
  {
    form: 'guided wizard add-on selection (/book step 2)',
    open: (page) => openWizardStep(page, 2),
  },
  {
    form: 'guided wizard pilot details (/book step 3)',
    open: (page) => openWizardStep(page, 3),
  },
];

/** The controls a person can reach. A honeypot (`[data-honeypot]`) is hidden from people and assistive technology on purpose, so it is not one of them. */
function visibleControls(page: Page): Locator {
  const reachable = ':not([data-honeypot] *)';
  return page.locator(`input:not([type="hidden"])${reachable}:visible, select${reachable}:visible, textarea${reachable}:visible`);
}

test.describe('form control labelling', () => {
  for (const { form, open, unassociatedLabels, unnamedControls } of FORMS) {
    test(`${form}: every control has a programmatic label`, async ({ page }) => {
      test.fail(Boolean(unassociatedLabels), unassociatedLabels);
      await open(page);
      await expect(visibleControls(page).first()).toBeVisible();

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
      expect(unlabelled).toEqual([]);
    });

    test(`${form}: every control has a non-empty accessible name`, async ({ page }) => {
      test.fail(Boolean(unnamedControls), unnamedControls);
      await open(page);
      await expect(visibleControls(page).first()).toBeVisible();

      // Soft assertions report every unnamed control, not just the first. The DOM is settled, so no retry window is needed.
      for (const control of await visibleControls(page).all()) {
        const tag = await control.evaluate((element) => `<${element.tagName.toLowerCase()} type=${(element as HTMLInputElement).type}>`);
        await expect.soft(control, `${tag} needs an accessible name`).toHaveAccessibleName(/\S/, { timeout: 500 });
      }
    });
  }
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
  test('blocks checkout and focuses the first empty required manifest field', async ({ page }) => {
    await gotoSettled(page, '/book');
    await openStorefrontView(page);
    let checkoutCalls = 0;
    page.on('request', (request) => {
      if (new URL(request.url()).pathname === '/api/checkout') checkoutCalls += 1;
    });

    await checkoutButton(page).click();

    const nameField = page.getByLabel('Pilot Full Name *');
    await expect(nameField).toBeFocused();
    expect(await nameField.evaluate((field) => (field as HTMLInputElement).validity.valueMissing)).toBe(true);
    expect(checkoutCalls).toBe(0);
  });

  test('announces a voucher error to screen readers', async ({ page }) => {
    await gotoSettled(page, '/book');
    await openStorefrontView(page);
    const voucher = storefrontVoucher(page);
    await voucher.input.fill('SD-VOUCH-NOTAREALCODE0000');
    await voucher.apply.click();
    const message = page.getByText(translations.en.booking.wixBookingAuthorityRequired).first();
    await expect(message).toBeVisible();

    expect(await isAnnounced(message)).toBe(true);
  });

  test('ties the voucher error message to the voucher field', async ({ page }) => {
    await gotoSettled(page, '/book');
    await openStorefrontView(page);
    const voucher = storefrontVoucher(page);
    await voucher.input.fill('SD-VOUCH-NOTAREALCODE0000');
    await voucher.apply.click();
    await expect(page.getByText(translations.en.booking.wixBookingAuthorityRequired).first()).toBeVisible();

    await expect(voucher.input).toHaveAttribute('aria-invalid', 'true', { timeout: 2_000 });
    await expect(voucher.input).toHaveAccessibleDescription(/online booking system/);
  });

  test('announces a failed checkout in an alert with a user-friendly message', async ({ page, request }) => {
    const { date } = await findBookableDate(request);
    await openStorefrontOn(page, date);
    await fillStorefrontManifest(page);

    await checkoutButton(page).click();

    await expect(
      page.getByRole('alert').filter({ hasText: translations.en.booking.wixBookingAuthorityRequired }).first()
    ).toBeVisible();
    await expect(checkoutButton(page)).toBeEnabled();
  });

  test('announces a failed checkout only once', async ({ page, request }) => {
    const { date } = await findBookableDate(request);
    await openStorefrontOn(page, date);
    await fillStorefrontManifest(page);
    await checkoutButton(page).click();
    const alerts = page.getByRole('alert').filter({ hasText: translations.en.booking.wixBookingAuthorityRequired });
    await expect(alerts.first()).toBeVisible();

    await expect(alerts).toHaveCount(1, { timeout: 2_000 });
  });

  test('announces a failed gift voucher purchase in an alert', async ({ page }) => {
    await gotoSettled(page, '/vouchers');
    await page.getByPlaceholder('e.g. Aviad Stern').fill('Gift Recipient');
    await page.getByPlaceholder('e.g. Danielle Cohen').fill('Gift Sender');
    await page.getByPlaceholder('aviad@example.com').fill('gift.recipient@example.com');
    await page.getByPlaceholder('danielle@example.com').fill('gift.sender@example.com');
    await page.getByPlaceholder('+972-54-123-4567').fill('054-555-0102');
    const response = page.waitForResponse((candidate) => new URL(candidate.url()).pathname === '/api/checkout');

    await page.getByRole('button', { name: /^Proceed to Secure Checkout/ }).click();

    expect((await response).status()).toBe(503);
    await expect(page.getByRole('alert').filter({ hasText: PAYMENTS_UNAVAILABLE_MESSAGE })).toBeVisible();
  });

  test('accepts a gift voucher order that leaves the optional recipient email empty', async ({ page }) => {
    await gotoSettled(page, '/vouchers');
    await expect(page.getByText('Leave empty if you wish to print and present the voucher yourself.')).toBeVisible();
    await page.getByPlaceholder('e.g. Aviad Stern').fill('Gift Recipient');
    await page.getByPlaceholder('e.g. Danielle Cohen').fill('Gift Sender');
    await page.getByPlaceholder('danielle@example.com').fill('gift.sender@example.com');
    await page.getByPlaceholder('+972-54-123-4567').fill('054-555-0102');
    const response = page.waitForResponse((candidate) => new URL(candidate.url()).pathname === '/api/checkout');

    await page.getByRole('button', { name: /^Proceed to Secure Checkout/ }).click();

    // With payments disabled the only acceptable outcome is the payments-unavailable notice, never a validation error.
    expect((await response).status()).toBe(503);
    await expect(page.getByRole('alert').filter({ hasText: PAYMENTS_UNAVAILABLE_MESSAGE })).toBeVisible();
  });

  test('announces a failed workshop inquiry to screen readers', async ({ page }) => {
    // The server path is covered by the integration suite; here only the client's error UI matters.
    await page.route(
      (url) => url.pathname === '/api/workshops',
      (route) =>
        route.request().method() === 'POST'
          ? route.fulfill({ status: 503, json: { error: 'Unable to submit your inquiry right now.' } })
          : route.fallback()
    );
    await gotoSettled(page, '/workshops');
    await page.getByPlaceholder('e.g. Acme Cyber Technologies').fill('QA Flight Ops');
    await page.getByPlaceholder('e.g. Sarah Levi, VP HR').fill('Noa Tester');
    await page.getByPlaceholder('sharon@company.com').fill('noa.tester@example.com');
    await page.getByPlaceholder('+972-54-000-0000').fill('054-555-0103');
    await page.getByRole('button', { name: 'Submit Workshop Inquiry' }).click();
    // The banner shows the server's explanation rather than a generic failure (UX-9).
    const message = page.getByText('Unable to submit your inquiry right now.');
    await expect(message).toBeVisible();

    expect(await isAnnounced(message)).toBe(true);
  });
});

test.describe('workshop inquiry honeypot', () => {
  const TRAP = '[data-honeypot] input';

  test('is unreachable and silent for a person, and the form posts it empty', async ({ page }) => {
    let posted: Record<string, unknown> | undefined;
    await page.route(
      (url) => url.pathname === '/api/workshops',
      (route) => {
        if (route.request().method() !== 'POST') return route.fallback();
        posted = route.request().postDataJSON() as Record<string, unknown>;
        return route.fulfill({ status: 201, json: { id: '00000000-0000-4000-8000-000000000000', status: 'new' } });
      }
    );
    await gotoSettled(page, '/workshops');
    const trap = page.locator(TRAP);

    // Out of the tab order and out of the accessibility tree, so neither keyboard nor screen reader meets it.
    await expect(page.locator('[data-honeypot]')).toHaveCount(1);
    await expect(trap).toHaveAttribute('name', HONEYPOT_FIELD);
    await expect(trap).toHaveAttribute('tabindex', '-1');
    await expect(trap).toHaveAttribute('autocomplete', 'off');
    for (const attribute of ['data-1p-ignore', 'data-lpignore', 'data-bwignore']) await expect(trap).toHaveAttribute(attribute, 'true');
    await expect(trap).toHaveAttribute('data-form-type', 'other');
    expect(await trap.evaluate((field) => field.closest('[aria-hidden="true"]') !== null)).toBe(true);
    await expect(page.getByRole('textbox', { name: /leave this field empty/i })).toHaveCount(0);
    // Hidden by clipping a 1px box (no negative or huge offsets, which would stick out of the viewport), and still rendered:
    // not display:none, visibility:hidden or type=hidden, which bots skip.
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

    // At the end of the form, after the free-text notes and before the submit button, never beside a field of a recognisable type.
    const order = await page.evaluate((selector) => {
      const before = (a: Element, b: Element) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
      const notes = document.querySelector('textarea');
      const submit = document.querySelector('button[type="submit"]');
      const field = document.querySelector(selector);
      if (!notes || !submit || !field) return null;
      return { afterNotes: before(notes, field), beforeSubmit: before(field, submit) };
    }, TRAP);
    expect(order).toEqual({ afterNotes: true, beforeSubmit: true });

    await page.getByPlaceholder('e.g. Acme Cyber Technologies').fill('QA Flight Ops');
    await page.getByPlaceholder('e.g. Sarah Levi, VP HR').fill('Noa Tester');
    await page.getByPlaceholder('sharon@company.com').fill('noa.tester@example.com');
    await page.getByPlaceholder('+972-54-000-0000').fill('054-555-0104');
    await page.getByRole('button', { name: 'Submit Workshop Inquiry' }).click();

    await expect(page.getByText('Inquiry Received Successfully!')).toBeVisible();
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
