import type { Page } from '@playwright/test';
import { expect, LANGUAGES, preferLanguage } from '../support/e2e';
import { test } from './support/fixtures';
import { afterNextPaint, expectLanguageRendered, isolateFromThirdParties } from './support/page';

// The header carries the logo alone (AGENTS.md §1), four grouped desktop menu triggers, theme switch,
// language, login and booking action. Grouping restores quiet desktop navigation at 1280px without
// resurrecting the Russian/French overflow that made five inline links impractical.
test.use({ reducedMotion: 'reduce', video: 'off' });
test.describe.configure({ timeout: 90_000 });

const DESKTOP_WIDTHS = [1024, 1280] as const;
const PHONE_WIDTHS = [320, 360, 390] as const;
const DESKTOP_MENUS_FROM_PX = 1280;
const MIN_TAP_TARGET_PX = 44;

async function expectBrandImageOnly(page: Page, context: string, coarsePointer: boolean): Promise<void> {
  const brand = page.locator('[data-site-navbar] a[href="/"]').first();
  await expect(brand.getByRole('img', { name: 'SIM DREAM' }), `${context}: logo visible`).toBeVisible();

  const shape = await brand.evaluate((link) => {
    const img = link.querySelector('img');
    return {
      text: (link.textContent ?? '').trim(),
      children: [...link.children].map((child) => child.tagName),
      linkHeight: Math.round(link.getBoundingClientRect().height),
      imgHeight: img ? Math.round(img.getBoundingClientRect().height) : 0,
    };
  });
  expect(shape.text, `${context}: no text beside or under the logo`).toBe('');
  expect(shape.children, `${context}: the logo image is the only content`).toEqual(['IMG']);
  // A stacked tagline made the link ~47px tall; on fine pointer the lone 28px logo link stays <= 32px
  // (on coarse pointer `a.flex` enforces a 48px touch floor while the logo image itself stays <= 32px).
  expect(coarsePointer ? shape.imgHeight : shape.linkHeight, `${context}: logo height`).toBeLessThanOrEqual(32);
}

for (const language of LANGUAGES) {
  test(`header fits desktop and phone widths with logo-only brand (${language})`, async ({ page, baseURL }) => {
    await isolateFromThirdParties(page, baseURL);
    await preferLanguage(page, language);
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/');
    await expectLanguageRendered(page, language);

    for (const width of DESKTOP_WIDTHS) {
      await page.setViewportSize({ width, height: 900 });
      await afterNextPaint(page);

      const nav = page.getByRole('navigation').first();
      const fit = await nav.evaluate((element) => {
        const shown = (node: Element | null) => !!node && node.getClientRects().length > 0;
        const textLines = (node: Element) => {
          const range = document.createRange();
          range.selectNodeContents(node);
          return new Set([...range.getClientRects()].map((rect) => Math.round(rect.top))).size;
        };
        const book = [...element.querySelectorAll('a[href="/book"]')].find(shown);
        const links = [...element.querySelectorAll('a')].filter(
          (link) => shown(link) && link.closest('[id="mobile-navigation"]') === null && !link.querySelector('img, button')
        );
        return {
          overflow: element.scrollWidth - element.clientWidth,
          bookLines: book ? textLines(book.querySelector('span') ?? book) : 0,
          drawerToggle: shown(element.querySelector('button[aria-controls="mobile-navigation"]')),
          maxLinkLines: links.length ? Math.max(...links.map(textLines)) : 0,
          inlineLinks: links.length,
          desktopMenuTriggers: [...element.querySelectorAll('[data-navbar-menu-trigger]')].filter(shown).length,
        };
      });

      const label = `${language} at ${width}px`;
      expect(fit.overflow, `${label}: header overflows horizontally`).toBe(0);
      expect(fit.bookLines, `${label}: "Book a Flight" wraps`).toBe(1);
      if (width >= DESKTOP_MENUS_FROM_PX) {
        expect(fit.drawerToggle, label).toBe(false);
        expect(fit.desktopMenuTriggers, label).toBe(4);
        expect(fit.maxLinkLines, label).toBeLessThanOrEqual(1);
        await expectBrandImageOnly(page, `${language} desktop (${width}px)`, false);
      } else {
        expect(fit.drawerToggle, label).toBe(true);
        expect(fit.desktopMenuTriggers, label).toBe(0);
      }
    }

    // On phones and small tablets the top bar carries a short "Book" label (`nav.bookFlightShort`),
    // the WhatsApp action, the language selector and the menu trigger. Enable mobile coarse-pointer
    // emulation so the touch control floor applies as it does on a real phone.
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true });

    for (const width of PHONE_WIDTHS) {
      await cdp.send('Emulation.setDeviceMetricsOverride', {
        width,
        height: 844,
        deviceScaleFactor: 2,
        mobile: true,
      });
      await afterNextPaint(page);

      const header = await page.evaluate(() => {
        const rectOf = (node: Element | null) => {
          if (!node) return null;
          const box = node.getBoundingClientRect();
          if (box.width === 0 || box.height === 0) return null;
          return { left: box.left, right: box.right, top: box.top, bottom: box.bottom, width: box.width, height: box.height };
        };
        const visible = (selector: string) => {
          const node = [...document.querySelectorAll(selector)].find((candidate) => rectOf(candidate) !== null) ?? null;
          return { box: rectOf(node), node };
        };
        const book = visible('[data-site-navbar] a[href="/book"]');
        const whatsapp = visible('[data-whatsapp-action]');
        const navbar = document.querySelector('[data-site-navbar]')!;
        const utilityBar = document.querySelector('[data-site-utility-bar]')!;
        return {
          viewport: document.documentElement.clientWidth,
          pageOverflow: Math.max(
            document.documentElement.scrollWidth - document.documentElement.clientWidth,
            document.body.scrollWidth - document.documentElement.clientWidth
          ),
          navbarOverflow: navbar.scrollWidth - navbar.clientWidth,
          utilityBarOverflow: utilityBar.scrollWidth - utilityBar.clientWidth,
          book: book.box,
          bookLabel: (book.node?.textContent ?? '').trim(),
          whatsapp: whatsapp.box,
          whatsappPlacement: whatsapp.node?.getAttribute('data-whatsapp-placement') ?? '',
          language: visible('[data-language-selector-trigger]').box,
          menu: visible('button[aria-controls="mobile-navigation"]').box,
        };
      });

      const label = `${language} at ${width}px`;
      expect(header.navbarOverflow, `${label}: navbar overflows horizontally`).toBeLessThanOrEqual(0);
      expect(header.utilityBarOverflow, `${label}: utility bar overflows horizontally`).toBeLessThanOrEqual(0);
      expect(header.pageOverflow, `${label}: page overflows horizontally`).toBeLessThanOrEqual(0);

      const controls = { book: header.book, whatsapp: header.whatsapp, language: header.language, menu: header.menu };
      for (const [name, box] of Object.entries(controls)) {
        expect(box, `${label}: ${name} is not visible`).not.toBeNull();
        expect(box!.left, `${label}: ${name} starts left of the screen`).toBeGreaterThanOrEqual(0);
        expect(box!.right, `${label}: ${name} ends right of the screen`).toBeLessThanOrEqual(header.viewport);
      }

      // Controls that share a row never overlap: Book, menu and (from 360px) WhatsApp in the navbar;
      // language and (below 360px) WhatsApp in the utility bar.
      const overlaps = (a: { left: number; right: number }, b: { left: number; right: number }) =>
        Math.min(a.right, b.right) - Math.max(a.left, b.left);
      const navbarRow = [controls.book!, controls.menu!, ...(header.whatsappPlacement === 'navbar' ? [controls.whatsapp!] : [])];
      const utilityRow = [controls.language!, ...(header.whatsappPlacement === 'navbar' ? [] : [controls.whatsapp!])];
      for (const row of [navbarRow, utilityRow]) {
        for (let a = 0; a < row.length; a += 1) {
          for (let b = a + 1; b < row.length; b += 1) {
            expect(overlaps(row[a], row[b]), `${label}: header controls ${a} and ${b} overlap`).toBeLessThanOrEqual(0);
          }
        }
      }

      for (const [name, box] of Object.entries(controls)) {
        expect(box!.height, `${label}: ${name} tap target height`).toBeGreaterThanOrEqual(MIN_TAP_TARGET_PX);
      }
      expect(controls.whatsapp!.width, `${label}: WhatsApp tap target width`).toBeGreaterThanOrEqual(MIN_TAP_TARGET_PX);
      expect(controls.menu!.width, `${label}: menu tap target width`).toBeGreaterThanOrEqual(MIN_TAP_TARGET_PX);
      // The compact label is the language's own short Book word.
      expect(header.bookLabel.length, `${label}: Book label`).toBeGreaterThan(0);

      if (width === 390) {
        await expectBrandImageOnly(page, `${language} phone (${width}px)`, true);
      }
    }
  });
}
