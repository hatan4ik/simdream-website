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

    // Public pages surface the §14ט(ב)(4) statutory cancellation link in the Footer, never in header/main navigation.
    // On `next start`, `usePathname()` drops the proxy-rewritten `/en` prefix (see NotFoundView.tsx), so match `href$="/refund"`.
    for (const route of ['/', '/book', '/en'] as const) {
      await page.goto(route);
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
      await expect(page.locator('header a[href*="/refund"], main a[href*="/refund"]')).toHaveCount(0);
      await expect(page.locator('footer a[href$="/refund"]').first()).toBeVisible();
    }
    for (const path of ['/sitemap.xml', '/robots.txt', '/llms.txt']) {
      const response = await request.get(path);
      expect(response.ok(), path).toBe(true);
      expect(await response.text(), path).not.toMatch(/\/refund\b/);
    }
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

  test('looks up an invoice + purchase date + buyer email live and handles matched, canceled, not_found, unavailable, and 429 states', async ({ page }) => {
    await page.route('**/api/refund-requests/lookup', async (route) => {
      const body = route.request().postDataJSON() as { orderReference: string; orderDate: string; email: string };
      expect(body.email).toBe('dana@example.com');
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
      if (body.orderReference === '#10404') {
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'not_found' }) });
      }
      if (body.orderReference === '#10503') {
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'unavailable' }) });
      }
      if (body.orderReference === '#10429') {
        return route.fulfill({ status: 429, contentType: 'application/json', body: JSON.stringify({ error: 'Too many requests.' }) });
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
    await page.getByTestId('refund-email').fill('dana@example.com');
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

    // Non-blocking error states: not_found, unavailable, and 429 rate-limited
    for (const [ref, expectedState] of [
      ['#10404', 'not_found'],
      ['#10503', 'unavailable'],
      ['#10429', 'unavailable'],
    ] as const) {
      await page.getByTestId('refund-order-ref').fill(ref);
      await page.getByTestId('refund-check-eligibility').click();
      await expect(page.locator(`[data-refund-lookup="${expectedState}"]`)).toBeVisible();
    }
  });

  test('supports PRO (Clause 4.5), in-person (Clause 4.6), voucher booking, same-day no-refund, §14C1 extension, and gift voucher reasons', async ({ page }) => {
    // Fixed Sunday Dec 6, 2026 09:00 UTC (11:00 IST) so 2/7/14 non-rest day boundaries and 23:30 same-day move are deterministic year-round.
    await page.clock.setFixedTime(new Date('2026-12-06T09:00:00Z'));
    await openForm(page);

    // PRO session 4 days out (2026-12-10): inside 7 non-rest days for leisure, but eligible under PRO Clause 4.5 (2 non-rest days)
    await page.getByTestId('refund-kind-pro_flight').check();
    await fillOrder(page, {
      reference: 'WIX-PRO-45',
      email: 'dana@example.com',
      orderDate: '2026-12-05',
      paidIls: '950',
      sessionDate: '2026-12-10',
    });
    await expect(panel(page)).toHaveAttribute('data-refund-outcome', 'full_refund_possible');
    await expect(panel(page)).toContainText('4.5');
    await expect(panel(page).locator('[data-refund-amount-box]')).toContainText('₪902.50');

    // In-person leisure channel (Clause 4.6: 14 non-rest days) blocks a session 11 days out that distance allows
    await page.getByTestId('refund-kind-flight').check();
    await page.getByTestId('refund-session-date').fill('2026-12-17');
    await expect(panel(page)).toHaveAttribute('data-refund-outcome', 'full_refund_possible');
    await page.getByTestId('refund-channel-in_person').check();
    await expect(panel(page)).toHaveAttribute('data-refund-outcome', 'reschedule_free');
    await expect(panel(page)).toContainText('4.6');
    await page.getByTestId('refund-channel-distance').check();

    // Same-day session still ahead (23:30 IST): no refund likely, paid move offered (Clause 4.13)
    await page.getByTestId('refund-session-date').fill('2026-12-06');
    await page.getByTestId('refund-session-time').fill('23:30');
    await expect(panel(page)).toHaveAttribute('data-refund-outcome', 'no_refund_window');
    await expect(panel(page).getByRole('status')).toHaveText('A refund is unlikely');
    await expect(panel(page)).toContainText('₪150');
    await expect(panel(page)).toContainText('Rules, clause 4.16, 4.7, 4.8, 4.13');
    await page.getByTestId('refund-session-time').fill('');

    // Voucher-booked flight -> restore guidance, ₪0 cash refund
    await page.getByTestId('refund-kind-voucher_booking').check();
    await page.getByTestId('refund-session-date').fill('2026-12-16');
    await expect(panel(page)).toHaveAttribute('data-refund-outcome', 'voucher_booking_restore');
    await expect(panel(page).locator('[data-refund-amount-box]')).toContainText('₪0');

    // Recreational flight purchased 45 days ago -> blocked until §14C1 checkbox is ticked in Step 2
    await page.getByTestId('refund-kind-flight').check();
    await fillOrder(page, {
      reference: 'WIX-14C1',
      email: 'dana@example.com',
      orderDate: '2026-10-22',
      paidIls: '850',
      sessionDate: '2026-12-20',
    });
    await expect(panel(page)).toHaveAttribute('data-refund-outcome', 'reschedule_free');

    await next(page).click();
    await page.getByTestId('refund-extended-right').check();
    await expect(panel(page)).toHaveAttribute('data-refund-outcome', 'full_refund_possible');
    await expect(panel(page).locator('[data-refund-amount-box]')).toContainText('₪807.50');
    await expect(panel(page)).toContainText('4.20');

    // Gift voucher order -> unverified manual_review and voucher reasons (never flight reasons)
    await back(page).click();
    await page.getByTestId('refund-order-date').fill('');
    await page.getByTestId('refund-paid-ils').fill('');
    await fillOrder(page, { reference: SEED_VOUCHER.code, email: SEED_VOUCHER.buyer, voucher: true });
    await next(page).click();
    await expect(page.locator('[data-refund-verification="unverified"]')).toBeVisible();
    await expect(panel(page)).toHaveAttribute('data-refund-outcome', 'manual_review');
    await expect(panel(page)).toContainText('Clause 4.2');
    await expect(page.getByRole('radio', { name: /A gift voucher/ })).toBeVisible();
    await expect(page.getByRole('radio', { name: /My plans changed/ })).toHaveCount(0);

    // Chapter 7 live subscription pro-rata calculator (consumer 5x60 -> PRO 3x90)
    await back(page).click();
    await page.getByTestId('refund-kind-subscription').check();
    await page.getByTestId('refund-paid-ils').fill('2750');
    await page.getByTestId('refund-sub-used').fill('2');
    await expect(panel(page)).toHaveAttribute('data-refund-outcome', 'subscription_prorata');
    await expect(panel(page).locator('[data-refund-amount-box]')).toContainText('₪1,370');
    await expect(panel(page).locator('[data-refund-breakdown]')).toContainText('₪2,750');
    await expect(panel(page).locator('[data-refund-breakdown]')).toContainText('₪1,380');

    await page.getByTestId('refund-sub-audience-pro').check();
    await page.getByTestId('refund-sub-minutes').selectOption('90');
    await page.getByTestId('refund-paid-ils').fill('2565');
    await page.getByTestId('refund-sub-used').fill('1');
    await expect(panel(page).locator('[data-refund-amount-box]')).toContainText('₪1,280');

    // Clause 4.4.1 voucher-booked flight money-back refund when original voucher is within 14d & >7 non-rest days
    await page.getByTestId('refund-kind-voucher_booking').check();
    await fillOrder(page, {
      reference: 'WIX-VB-441',
      email: 'dana@example.com',
      orderDate: '2026-12-02',
      paidIls: '690',
      sessionDate: '2026-12-20',
    });
    await expect(panel(page)).toHaveAttribute('data-refund-outcome', 'voucher_booking_restore');
    await next(page).click();
    await page.getByRole('radio', { name: /A gift voucher/ }).check();
    await expect(panel(page)).toHaveAttribute('data-refund-outcome', 'full_refund_possible');
    await expect(panel(page).locator('[data-refund-amount-box]')).toContainText('₪655.50');
    await expect(panel(page)).toContainText('4.4.1');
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

  test('explains itself, submits an unverified order, returns a reference, and prints only the receipt', async ({ page }) => {
    await page.addInitScript(() => {
      (window as unknown as { __printed: number }).__printed = 0;
      window.print = () => {
        (window as unknown as { __printed: number }).__printed += 1;
      };
    });
    await openForm(page);
    await expect(page.getByText(/dedicated online cancellation link \(Clause 4\.21\)/)).toBeVisible();
    await expect(panel(page)).toHaveAttribute('data-refund-outcome', 'pending');
    await expect(panel(page).getByText(/Add your session date/)).toBeVisible();
    await expect(panel(page).getByText(/not a final decision/i).first()).toBeVisible();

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
    await expect(
      page.getByText('Under Clause 4.23, lawful refunds are processed within 14 days for distance purchases, or up to 7 business days for in-person purchases (Reg. 4(a)).')
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Print or save as PDF' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Copy reference' })).toBeVisible();
    await page.getByRole('button', { name: 'Print or save as PDF' }).click();
    expect(await page.evaluate(() => (window as unknown as { __printed: number }).__printed)).toBe(1);
    await expect(page.locator('#refund-receipt')).toBeVisible();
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

  test('handles 503 unavailability (nothing sent -> Back) and network abort retry with the same clientRequestId', async ({ page }) => {
    const ids: string[] = [];
    let attempts = 0;
    await page.route('**/api/refund-requests', async (route) => {
      if (route.request().method() !== 'POST') return route.fallback();
      ids.push((route.request().postDataJSON() as { clientRequestId: string }).clientRequestId);
      attempts += 1;
      if (attempts === 1) {
        return route.fulfill({
          status: 503,
          contentType: 'application/json',
          body: JSON.stringify({ error: 'Refund requests are temporarily unavailable. Nothing was sent.' }),
        });
      }
      return attempts === 2 ? route.abort('failed') : route.fallback();
    });
    await openForm(page);
    await fillOrder(page, { reference: 'WIX-6', email: 'dana@example.com', sessionDate: israelDate(10) });
    await toReview(page);
    await declare(page);

    // Attempt 1: 503 -> honest "nothing was sent" screen with WhatsApp desk link and Back to Review.
    await submit(page).click();
    await expect(page.getByRole('heading', { level: 2, name: 'We cannot take requests online right now' })).toBeFocused();
    await expect(page.getByText(/Nothing was sent\./)).toBeVisible();
    await expect(page.locator('[data-refund-unavailable]').getByRole('link', { name: 'WhatsApp' })).toHaveAttribute('href', FACILITY_INFO.contact.whatsappHref);
    await expect(page.getByRole('heading', { name: 'Request received' })).toHaveCount(0);
    await expect(page.locator('[data-refund-reference]')).toHaveCount(0);

    await page.getByRole('button', { name: 'Back' }).click();
    await expect(page.getByRole('heading', { level: 2, name: 'Review and send' })).toBeVisible();

    // Attempt 2: network failure -> editable error alert; Attempt 3: succeeds with identical clientRequestId.
    await submit(page).click();
    await expect(page.getByRole('alert').filter({ hasText: 'We could not reach the server.' })).toBeVisible();
    await submit(page).click();
    await expect(page.getByRole('heading', { level: 2, name: 'Request received' })).toBeVisible();

    expect(ids).toHaveLength(3);
    expect(ids[1]).toBe(ids[2]);
  });

  test('prefills the booking reference from a confirmation-email link', async ({ page }) => {
    await page.goto('/refund?ref=SD-737-ABCDEFGHJKLMNPQR');
    await expect(page.getByRole('heading', { level: 1, name: 'Ask for a refund' })).toBeVisible();
    await expect(page.getByTestId('refund-order-ref')).toHaveValue('SD-737-ABCDEFGHJKLMNPQR');
    await page.goto('/refund?ref=%3Cscript%3E');
    await expect(page.getByRole('heading', { level: 1, name: 'Ask for a refund' })).toBeVisible();
    await expect(page.getByTestId('refund-order-ref')).toHaveValue('');
  });

  for (const localeCase of [
    {
      lang: 'en' as const,
      dir: 'ltr',
      h1: 'Ask for a refund',
      reasonH2: 'What happened?',
      reviewH2: 'Review and send',
      reasonRe: /My plans changed/,
      checkTouchTargets: true,
      walkToReview: true,
    },
    {
      lang: 'he' as const,
      dir: 'rtl',
      h1: HE.header.title,
      reasonH2: HE.reason.title,
      reviewH2: HE.review.title,
      reasonRe: new RegExp(HE.reason.options.change_of_plans.title),
      forbiddenScript: /[؀-ۿ]/,
      walkToReview: true,
    },
    {
      lang: 'ar' as const,
      dir: 'rtl',
      h1: 'اطلبوا استرداد المبلغ',
      forbiddenScript: /[֐-׿]/,
      walkToReview: false,
    },
  ]) {
    test(`fits a 320px phone in ${localeCase.lang.toUpperCase()} (${localeCase.dir}): direction, script purity, and honeypot containment`, async ({ page }, testInfo) => {
      test.skip(
        localeCase.lang !== 'en' && testInfo.project.name !== 'chromium' && testInfo.project.name !== 'mobile-safari',
        'RTL 320px refund sweeps run on Chromium and Mobile Safari; EN runs on all 5 browsers.'
      );
      await page.setViewportSize({ width: 320, height: 640 });
      if (localeCase.lang !== 'en') await preferLanguage(page, localeCase.lang);
      await page.goto('/refund');
      await expect(page.locator('html')).toHaveAttribute('dir', localeCase.dir);
      await expect(page.getByRole('heading', { level: 1, name: localeCase.h1 })).toBeVisible();
      if (localeCase.dir === 'rtl') {
        await expect(page.getByTestId('refund-order-ref')).toHaveAttribute('dir', 'ltr');
        await expect(page.getByTestId('refund-email')).toHaveAttribute('dir', 'ltr');
      }
      if (localeCase.forbiddenScript) {
        expect(await page.locator('[data-refund-form]').innerText()).not.toMatch(localeCase.forbiddenScript);
      }
      if (!localeCase.walkToReview) return;

      // Hebrew shows the server HTML at once: wait for hydration before typing.
      if (localeCase.lang === 'he') await waitUntilInteractive(page.getByTestId('refund-order-ref'));
      await fillOrder(page, { reference: 'WIX-4', email: 'dana@example.com' });
      for (const step of ['order', 'reason', 'review'] as const) {
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
          `horizontal overflow on ${step}`
        ).toBeLessThanOrEqual(0);
        if (localeCase.checkTouchTargets) {
          const small = await page.evaluate(() =>
            [...document.querySelectorAll<HTMLElement>('[data-refund-form] button, [data-refund-form] input:not([type=radio]):not([type=checkbox]), [data-refund-form] textarea, [data-refund-form] label:has(input[type=radio]), [data-refund-form] label:has(input[type=checkbox])')]
              .filter((element) => !element.closest('[aria-hidden="true"]'))
              .map((element) => ({ name: element.tagName + ' ' + (element.textContent ?? '').slice(0, 24), height: element.getBoundingClientRect().height }))
              .filter((item) => item.height > 0 && item.height < 44)
          );
          expect(small, `controls under 44px on ${step}`).toEqual([]);
        }
        if (step === 'order') {
          await next(page).click();
          await expect(page.getByRole('heading', { level: 2, name: localeCase.reasonH2! })).toBeFocused();
        } else if (step === 'reason') {
          await page.getByRole('radio', { name: localeCase.reasonRe! }).check();
          await next(page).click();
          await expect(page.getByRole('heading', { level: 2, name: localeCase.reviewH2! })).toBeFocused();
        }
      }
      await expect(page.locator('[data-honeypot]')).toHaveCount(1);
      const measured = await measureHorizontalOverflow(page);
      expect(measured.offenders).toEqual([]);
      expect(measured.documentWidth).toBe(measured.viewportWidth);
    });
  }
});
