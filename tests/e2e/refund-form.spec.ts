import type { Page } from '@playwright/test';
import { FACILITY_INFO } from '../../lib/config/facility-info';
import { HE } from '../../lib/refund/copy/he';
import { measureHorizontalOverflow } from '../usability/support/geometry';
import { israelDate } from '../support/booking-harness';
import { preferLanguage } from '../support/e2e';
import { expect, recordRequests, test } from './fixtures';
import { waitUntilInteractive } from './pages/hydration';

/**
 * The unlisted /refund page: a three-step form with a live "what to expect" panel, an honest
 * success, and an honest "nothing was sent" ending. The browser-test server has no Supabase and no
 * SendGrid and opts into the in-memory store, so a submit is stored in memory and no email goes out.
 */
const REFERENCE = /^RF-[A-HJ-NP-Z2-9]{6}$/;
const SEED_VOUCHER = { code: 'SD-VOUCH-DF7QK3MN8R2V6X9LPA', buyer: 'michal@example.com' };

async function openForm(page: Page): Promise<void> {
  await page.goto('/refund');
  await expect(page.getByRole('heading', { level: 1, name: 'Ask for a refund' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: 'Which order is this about?' })).toBeVisible();
}

async function fillOrder(
  page: Page,
  order: {
    reference: string;
    email: string;
    orderDate?: string;
    paidIls?: string;
    sessionDate?: string;
    sessionTime?: string;
    voucher?: boolean;
  }
) {
  if (order.voucher) await page.getByTestId('refund-kind-voucher').check();
  await page.getByTestId('refund-order-ref').fill(order.reference);
  if (order.orderDate) await page.getByTestId('refund-order-date').fill(order.orderDate);
  if (order.paidIls) await page.getByTestId('refund-paid-ils').fill(order.paidIls);
  if (order.sessionDate) await page.getByTestId('refund-session-date').fill(order.sessionDate);
  if (order.sessionTime) await page.getByTestId('refund-session-time').fill(order.sessionTime);
  await page.getByTestId('refund-email').fill(order.email);
  await page.getByTestId('refund-name').fill('Dana Pilot');
  await page.getByTestId('refund-phone').fill('+972501234567');
}

const next = (page: Page) => page.getByTestId('refund-next');
const submit = (page: Page) => page.getByTestId('refund-submit');
const back = (page: Page) => page.getByTestId('refund-back');
const panel = (page: Page) => page.locator('[data-refund-panel]');

async function toReview(page: Page, reasonName: RegExp = /My plans changed/) {
  await next(page).click();
  await expect(page.getByRole('heading', { level: 2, name: 'What happened?' })).toBeFocused();
  await page.getByRole('radio', { name: reasonName }).check();
  await next(page).click();
  await expect(page.getByRole('heading', { level: 2, name: 'Review and send' })).toBeFocused();
}

async function declare(page: Page) {
  await page.getByRole('checkbox', { name: /I confirm that the information I gave is true/ }).check();
  await page.getByRole('checkbox', { name: /I understand that my request is handled under the refund rules/ }).check();
}

test.describe('refund request form', () => {
  test('is noindex/nofollow, excluded from header/sitemap/robots/llms.txt, and surfaced in the Footer (§14ט(ב)(4))', async ({ page, request }, testInfo) => {
    test.skip(testInfo.project.name !== 'chromium', 'Unlisted route & HTTP sitemap/robots/llms sweep runs on Chromium.');
    await openForm(page);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /nofollow/);
    await expect(page.locator('header a[href="/refund"], nav a[href="/refund"]')).toHaveCount(0);

    // Every public page surfaces the §14ט(ב)(4) statutory cancellation link in the Footer, never in header/main navigation.
    for (const route of ['/', '/privacy-policy', '/contact', '/book', '/gifts']) {
      await page.goto(route);
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
      await expect(page.locator('header a[href^="/refund"], main a[href^="/refund"]')).toHaveCount(0);
      await expect(page.locator('footer a[href="/refund"]').first()).toBeVisible();
    }
    for (const path of ['/sitemap.xml', '/robots.txt', '/llms.txt']) {
      const response = await request.get(path);
      expect(response.ok(), path).toBe(true);
      expect(await response.text(), path).not.toMatch(/\/refund\b/);
    }
  });

  test('explains itself, and tells the customer to add a session date before it estimates anything', async ({ page }) => {
    await openForm(page);
    await expect(page.getByText(/dedicated online cancellation link \(Clause 4\.21\)/)).toBeVisible();
    await expect(panel(page)).toHaveAttribute('data-refund-outcome', 'pending');
    await expect(panel(page).getByText(/Add your session date/)).toBeVisible();
    await expect(panel(page).getByText(/not a final decision/i).first()).toBeVisible();
  });

  test('offers an upfront Reschedule guidance path in Step 1 and lets the user switch back to cancel', async ({ page }) => {
    await openForm(page);
    await page.getByTestId('refund-intent-reschedule').check();
    const card = page.getByTestId('refund-reschedule-card');
    await expect(card).toBeVisible();
    await expect(card).toContainText('Clause 4.12');
    await expect(card).toContainText('Clause 4.13');
    await expect(card).toContainText('₪150');
    await expect(card.getByRole('link', { name: 'WhatsApp' })).toHaveAttribute('href', FACILITY_INFO.contact.whatsappHref);
    await expect(next(page)).toHaveCount(0);

    await page.getByTestId('refund-switch-to-cancel').click();
    await expect(page.getByTestId('refund-order-ref')).toBeVisible();
    await expect(next(page)).toBeVisible();
  });

  test('looks up an invoice + purchase date live and shows exact Section 4 net refund breakdown (and already-canceled state)', async ({ page }) => {
    await page.route('**/api/refund-requests/lookup', async (route) => {
      const body = route.request().postDataJSON() as { orderReference: string; orderDate: string };
      if (body.orderReference === '#10042') {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            status: 'matched',
            orderNumber: '10042',
            orderDate: body.orderDate,
            paidIls: 690,
            alreadyRefundedIls: 0,
            alreadyCanceled: false,
            detectedProductKind: 'flight',
            sessionDate: israelDate(14),
            sessionTime: '14:00',
          }),
        });
      }
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          status: 'matched',
          orderNumber: '10099',
          orderDate: body.orderDate,
          paidIls: 0,
          alreadyRefundedIls: 690,
          alreadyCanceled: true,
          detectedProductKind: 'flight',
          sessionDate: null,
          sessionTime: null,
        }),
      });
    });

    await openForm(page);
    await page.getByTestId('refund-order-ref').fill('#10042');
    await page.getByTestId('refund-order-date').fill(israelDate(-3));
    await page.getByTestId('refund-check-eligibility').click();

    await expect(page.locator('[data-refund-lookup="matched"]')).toContainText('#10042');
    await expect(page.getByTestId('refund-paid-ils')).toHaveValue('690');
    await expect(panel(page)).toHaveAttribute('data-refund-outcome', 'full_refund_possible');
    await expect(panel(page).locator('[data-refund-amount-box]')).toContainText('₪655.50');
    await expect(panel(page).locator('[data-refund-breakdown]')).toContainText('₪690');
    await expect(panel(page).locator('[data-refund-breakdown]')).toContainText('₪34.50');

    // Already canceled order -> ₪0 remaining under Clause 4.24
    await page.getByTestId('refund-order-ref').fill('#10099');
    await page.getByTestId('refund-check-eligibility').click();
    await expect(panel(page)).toHaveAttribute('data-refund-outcome', 'already_refunded');
    await expect(panel(page).locator('[data-refund-amount-box]')).toContainText('₪0');
  });

  test('supports new transaction kinds (PRO, voucher booking) and §14C1 4-month extension in Step 2', async ({ page }) => {
    await openForm(page);
    // Voucher-booked flight -> restore guidance, ₪0 cash refund
    await page.getByTestId('refund-kind-voucher_booking').check();
    await page.getByTestId('refund-session-date').fill(israelDate(10));
    await expect(panel(page)).toHaveAttribute('data-refund-outcome', 'voucher_booking_restore');
    await expect(panel(page).locator('[data-refund-amount-box]')).toContainText('₪0');

    // Recreational flight purchased 45 days ago -> blocked until §14C1 checkbox is ticked in Step 2
    await page.getByTestId('refund-kind-flight').check();
    await fillOrder(page, {
      reference: 'WIX-14C1',
      email: 'dana@example.com',
      orderDate: israelDate(-45),
      paidIls: '850',
      sessionDate: israelDate(14),
    });
    await expect(panel(page)).toHaveAttribute('data-refund-outcome', 'reschedule_free');

    await next(page).click();
    await page.getByTestId('refund-extended-right').check();
    await expect(panel(page)).toHaveAttribute('data-refund-outcome', 'full_refund_possible');
    await expect(panel(page).locator('[data-refund-amount-box]')).toContainText('₪807.50');
    await expect(panel(page)).toContainText('4.20');
  });

  test('validates step 1 inline, moves focus to the first problem and sends nothing', async ({ page }) => {
    const submissions = recordRequests(page, '/api/refund-requests');
    await openForm(page);

    await next(page).click();

    await expect(page.getByRole('alert').filter({ hasText: 'Please check the highlighted fields.' })).toBeVisible();
    const reference = page.getByTestId('refund-order-ref');
    await expect(reference).toBeFocused();
    await expect(reference).toHaveAttribute('aria-invalid', 'true');
    await expect(page.getByText('This field is required.').first()).toBeVisible();

    await reference.fill('SD-737-ABCD');
    await page.getByTestId('refund-email').fill('not-an-email');
    await page.getByTestId('refund-phone').fill('12');
    await next(page).click();
    await expect(page.getByText('Enter a valid email address.')).toBeVisible();
    await expect(page.getByText('Enter a valid phone number.')).toBeVisible();
    expect(submissions).toHaveLength(0);
  });

  test('submits an order the store cannot verify, shows the likely outcome, and returns a reference (unverified path)', async ({ page }) => {
    await openForm(page);
    await fillOrder(page, { reference: 'WIX-77231', email: 'dana@example.com', sessionDate: israelDate(14) });

    // The estimate appears as soon as there is a session date.
    await expect(panel(page)).toHaveAttribute('data-refund-outcome', 'full_refund_possible');
    await expect(panel(page).getByRole('status')).toHaveText('A statutory refund looks possible');
    await expect(panel(page).getByText('Rules, clause 4.3, 4.10, 4.23, 4.12')).toBeVisible();

    await next(page).click();
    await expect(page.locator('[data-refund-verification="unverified"]')).toContainText('We could not confirm this order automatically');
    await expect(panel(page).getByText('Would you rather keep your flight?')).toBeVisible();
    await expect(panel(page).getByRole('link', { name: 'WhatsApp' })).toHaveAttribute('href', FACILITY_INFO.contact.whatsappHref);
    await expect(panel(page).getByRole('link', { name: /Call/ })).toHaveAttribute('href', FACILITY_INFO.contact.phoneHref);

    await page.getByRole('radio', { name: /Illness or an emergency/ }).check();
    await page.getByLabel(/Anything else the team should know/).fill('Doctor note available.');
    await expect(page.getByText('22 of 1000 characters')).toBeVisible();
    await next(page).click();

    // Step 3 summary, the two links, and a refusal to send without the declarations.
    await expect(page.getByRole('heading', { level: 2, name: 'Review and send' })).toBeFocused();
    await expect(page.getByText('WIX-77231')).toBeVisible();
    await expect(page.getByText('To be checked by the team')).toBeVisible();
    await expect(page.getByRole('link', { name: /Read the refund rules/ })).toHaveAttribute('href', '/rules#changes');
    await expect(page.getByRole('link', { name: /Privacy policy/ })).toHaveAttribute('href', '/privacy-policy');
    await submit(page).click();
    await expect(page.getByText('Please confirm to continue.').first()).toBeVisible();
    await expect(page.getByRole('checkbox', { name: /I confirm that the information I gave is true/ })).toBeFocused();

    await declare(page);
    const response = page.waitForResponse((r) => new URL(r.url()).pathname === '/api/refund-requests' && r.request().method() === 'POST');
    await submit(page).click();
    const reply = await response;
    expect(reply.status()).toBe(201);
    const body = (await reply.json()) as { reference: string; evaluation: { outcome: string }; acknowledged: boolean };
    expect(body.reference).toMatch(REFERENCE);
    expect(body.evaluation.outcome).toBe('full_refund_possible');

    await expect(page.getByRole('heading', { level: 2, name: 'Request received' })).toBeFocused();
    await expect(page.locator('[data-refund-reference]')).toHaveText(body.reference);
    await expect(page.locator('[data-refund-reference]')).toHaveAttribute('dir', 'ltr');
    // The test server has no email transport, so the page must not claim an email went out.
    await expect(page.getByText('We could not email you a copy, so please keep this reference.')).toBeVisible();
    await expect(page.getByText(/We emailed a copy/)).toHaveCount(0);
    await expect(page.getByText('The rules (clause 4.23) allow up to 14 days to reply to a written request.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Print or save as PDF' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Copy reference' })).toBeVisible();
  });

  test('treats a gift voucher order as unverified and offers voucher reasons, not flight reasons', async ({ page }) => {
    await openForm(page);
    await fillOrder(page, { reference: SEED_VOUCHER.code, email: SEED_VOUCHER.buyer, voucher: true });
    await next(page).click();

    await expect(page.locator('[data-refund-verification="unverified"]')).toBeVisible();
    await expect(panel(page)).toHaveAttribute('data-refund-outcome', 'manual_review');
    await expect(panel(page)).toContainText('Clause 4.2');
    await expect(page.getByRole('radio', { name: /A gift voucher/ })).toBeVisible();
    // A voucher offers voucher reasons, not flight reasons.
    await expect(page.getByRole('radio', { name: /My plans changed/ })).toHaveCount(0);
  });

  test('says no refund is likely on the day of the session, and offers a paid move', async ({ page }) => {
    // The 23:30 session must still be ahead: after 23:30 Israel time the rules treat it as started and drop the paid move (4.13).
    await page.clock.setFixedTime(new Date(`${israelDate(0)}T09:00:00Z`));
    await openForm(page);
    await fillOrder(page, { reference: 'WIX-1', email: 'dana@example.com', sessionDate: israelDate(0), sessionTime: '23:30' });
    await expect(panel(page)).toHaveAttribute('data-refund-outcome', 'no_refund_window');
    await expect(panel(page).getByRole('status')).toHaveText('A refund is unlikely');
    await expect(panel(page)).toContainText('₪150');
    await expect(panel(page)).toContainText('Rules, clause 4.16, 4.7, 4.8, 4.13');
  });

  test('advances with the Enter key and keeps keyboard focus on each new step heading', async ({ page }) => {
    await openForm(page);
    await fillOrder(page, { reference: 'WIX-9', email: 'dana@example.com', sessionDate: israelDate(10) });
    await page.getByTestId('refund-phone').press('Enter');
    await expect(page.getByRole('heading', { level: 2, name: 'What happened?' })).toBeFocused();
    await page.getByRole('radio', { name: /My plans changed/ }).focus();
    await page.keyboard.press('ArrowDown');
    await expect(page.getByRole('radio', { name: /Illness or an emergency/ })).toBeChecked();
    await back(page).click();
    await expect(page.getByRole('heading', { level: 2, name: 'Which order is this about?' })).toBeFocused();
    await expect(page.getByTestId('refund-order-ref')).toHaveValue('WIX-9');
  });

  test('rejects a form the honeypot caught, with an error and no success', async ({ page }) => {
    await openForm(page);
    await fillOrder(page, { reference: 'WIX-5', email: 'dana@example.com', sessionDate: israelDate(10) });
    await toReview(page);
    await declare(page);
    await page.locator('[data-honeypot] input').fill('https://spam.example', { force: true });

    await submit(page).click();

    await expect(page.getByRole('alert').filter({ hasText: 'Some details were not accepted.' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Request received' })).toHaveCount(0);
  });

  test('is honest when the server cannot take the request: nothing was sent, and the desk is one tap away', async ({ page }) => {
    await page.route('**/api/refund-requests', (route) =>
      route.request().method() === 'POST'
        ? route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ error: 'Refund requests are temporarily unavailable. Nothing was sent.' }) })
        : route.fallback()
    );
    await openForm(page);
    await fillOrder(page, { reference: 'WIX-6', email: 'dana@example.com', sessionDate: israelDate(10) });
    await toReview(page);
    await declare(page);

    await submit(page).click();

    await expect(page.getByRole('heading', { level: 2, name: 'We cannot take requests online right now' })).toBeFocused();
    await expect(page.getByText(/Nothing was sent\./)).toBeVisible();
    await expect(page.locator('[data-refund-unavailable]').getByRole('link', { name: 'WhatsApp' })).toHaveAttribute('href', FACILITY_INFO.contact.whatsappHref);
    await expect(page.getByRole('heading', { name: 'Request received' })).toHaveCount(0);
    await expect(page.locator('[data-refund-reference]')).toHaveCount(0);

    await page.getByRole('button', { name: 'Back' }).click();
    await expect(page.getByRole('heading', { level: 2, name: 'Review and send' })).toBeVisible();
  });

  test('keeps the request editable when the network fails, and retries with the same request id', async ({ page }) => {
    const ids: string[] = [];
    let attempts = 0;
    await page.route('**/api/refund-requests', async (route) => {
      if (route.request().method() !== 'POST') return route.fallback();
      ids.push((route.request().postDataJSON() as { clientRequestId: string }).clientRequestId);
      attempts += 1;
      return attempts === 1 ? route.abort('failed') : route.fallback();
    });
    await openForm(page);
    await fillOrder(page, { reference: 'WIX-7', email: 'dana@example.com', sessionDate: israelDate(10) });
    await toReview(page);
    await declare(page);

    await submit(page).click();
    await expect(page.getByRole('alert').filter({ hasText: 'We could not reach the server.' })).toBeVisible();
    await submit(page).click();
    await expect(page.getByRole('heading', { level: 2, name: 'Request received' })).toBeVisible();

    expect(ids).toHaveLength(2);
    expect(ids[0]).toBe(ids[1]);
  });

  test('prefills the booking reference from a confirmation-email link', async ({ page }) => {
    await page.goto('/refund?ref=SD-737-ABCDEFGHJKLMNPQR');
    await expect(page.getByRole('heading', { level: 1, name: 'Ask for a refund' })).toBeVisible();
    await expect(page.getByTestId('refund-order-ref')).toHaveValue('SD-737-ABCDEFGHJKLMNPQR');
    await page.goto('/refund?ref=%3Cscript%3E');
    await expect(page.getByRole('heading', { level: 1, name: 'Ask for a refund' })).toBeVisible();
    await expect(page.getByTestId('refund-order-ref')).toHaveValue('');
  });

  test('prints only the receipt', async ({ page }) => {
    await page.addInitScript(() => {
      (window as unknown as { __printed: number }).__printed = 0;
      window.print = () => {
        (window as unknown as { __printed: number }).__printed += 1;
      };
    });
    await openForm(page);
    await fillOrder(page, { reference: 'WIX-8', email: 'dana@example.com', sessionDate: israelDate(10) });
    await toReview(page);
    await declare(page);
    await submit(page).click();
    await expect(page.locator('[data-refund-success]')).toBeVisible();

    await page.getByRole('button', { name: 'Print or save as PDF' }).click();

    expect(await page.evaluate(() => (window as unknown as { __printed: number }).__printed)).toBe(1);
    await expect(page.locator('#refund-receipt')).toBeVisible();
  });

  test('renders in Hebrew, right to left, with the reference and times left to right', async ({ page }) => {
    await preferLanguage(page, 'he');
    await page.goto('/refund');
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.getByRole('heading', { level: 1, name: HE.header.title })).toBeVisible();
    await expect(page.getByTestId('refund-order-ref')).toHaveAttribute('dir', 'ltr');
    await expect(page.getByTestId('refund-email')).toHaveAttribute('dir', 'ltr');
    expect(await page.locator('[data-refund-form]').innerText()).not.toMatch(/[؀-ۿ]/);
  });

  test('fits a 320px phone: no horizontal scroll and every control is at least 44px tall', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await openForm(page);
    await fillOrder(page, { reference: 'WIX-3', email: 'dana@example.com', sessionDate: israelDate(10) });
    for (const step of ['order', 'reason', 'review']) {
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, `horizontal overflow on the ${step} step`).toBeLessThanOrEqual(0);
      const small = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>('[data-refund-form] button, [data-refund-form] input:not([type=radio]):not([type=checkbox]), [data-refund-form] textarea, [data-refund-form] label:has(input[type=radio]), [data-refund-form] label:has(input[type=checkbox])')]
          .filter((element) => !element.closest('[aria-hidden="true"]'))
          .map((element) => ({ name: element.tagName + ' ' + (element.textContent ?? '').slice(0, 24), height: element.getBoundingClientRect().height }))
          .filter((item) => item.height > 0 && item.height < 44)
      );
      expect(small, `controls under 44px on the ${step} step`).toEqual([]);
      if (step === 'order') await next(page).click();
      else if (step === 'reason') {
        await page.getByRole('radio', { name: /My plans changed/ }).check();
        await next(page).click();
      }
    }
  });

  test('keeps the honeypot on the review step from overflowing the page at 320px, left to right', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await openForm(page);
    // No session date: with one, the stepper and the estimate panel are 311px wide at 320px whatever the trap does (a refund layout issue of its own).
    await fillOrder(page, { reference: 'WIX-4', email: 'dana@example.com' });
    await toReview(page);
    await expect(page.locator('[data-honeypot]')).toHaveCount(1);

    // Compare the page with its own viewport: desktop WebKit keeps a classic scrollbar, so the 320px window is 312px wide inside.
    const overflow = await measureHorizontalOverflow(page);
    expect(overflow.offenders).toEqual([]);
    expect(overflow.documentWidth).toBe(overflow.viewportWidth);
  });

  test('keeps the honeypot on the review step from overflowing the page at 320px, right to left', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await preferLanguage(page, 'he');
    await page.goto('/refund');
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    // Hebrew shows the server HTML at once: text typed into a control React does not own yet is reset when it takes over.
    await waitUntilInteractive(page.getByTestId('refund-order-ref'));
    await page.getByTestId('refund-order-ref').fill('WIX-4');
    await page.getByTestId('refund-email').fill('dana@example.com');
    await page.getByTestId('refund-name').fill('Dana Pilot');
    await page.getByTestId('refund-phone').fill('+972501234567');
    await next(page).click();
    await expect(page.getByRole('heading', { level: 2, name: HE.reason.title })).toBeFocused();
    await page.getByRole('radio', { name: new RegExp(HE.reason.options.change_of_plans.title) }).check();
    await next(page).click();
    await expect(page.getByRole('heading', { level: 2, name: HE.review.title })).toBeFocused();
    await expect(page.locator('[data-honeypot]')).toHaveCount(1);

    // Compare the page with its own viewport: desktop WebKit keeps a classic scrollbar, so the 320px window is 312px wide inside.
    const overflow = await measureHorizontalOverflow(page);
    expect(overflow.offenders).toEqual([]);
    expect(overflow.documentWidth).toBe(overflow.viewportWidth);
  });

  test('renders in Arabic, right to left, without Hebrew letters', async ({ page }) => {
    await preferLanguage(page, 'ar');
    await page.goto('/refund');
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.getByRole('heading', { level: 1, name: 'اطلبوا استرداد المبلغ' })).toBeVisible();
    const text = await page.locator('[data-refund-form]').innerText();
    expect(text).not.toMatch(/[֐-׿]/);
  });
});
