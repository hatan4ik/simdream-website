import type { Page } from '@playwright/test';
import { HOME_READOUTS_COPY, HOME_TIMELINE_WAYPOINTS } from '../../components/home/home-readouts-copy';
import { expect, expectThemeApplied, LANGUAGES, preferLanguage, preferTheme, RTL_LANGUAGES, type Language, type UiTheme } from '../support/e2e';
import { test } from './support/fixtures';
import { afterNextPaint, expectLanguageRendered, freezeCssMotion, gotoSettled, isolateFromThirdParties } from './support/page';

// Release 1.37.0 shipped the home page with visibly broken elements (found on staging, 2026-11-28):
// on the featured package a second label sat under the badge, the badge ran into the line beside it
// and the card was scaled out of the row; "MIN 60" chips read backwards on Hebrew pages; two Why Us
// cards showed gift-voucher artwork with transparent margins as if it were a cockpit photo, which
// left large holes in the cards beside them. These tests read the painted page in SimDream Day, the
// theme a first-time visitor gets.
test.use({ reducedMotion: 'reduce', video: 'off', viewport: { width: 1440, height: 900 } });
test.describe.configure({ timeout: 90_000 });

const PACKAGES = '[data-home-packages]';
const WHY_US = '[data-home-why-us]';

interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}
interface PackageCard extends Box {
  /** Every transform-like property: Tailwind's scale utilities set `scale`, not `transform`. */
  transforms: string[];
  badge: Box | null;
  eyebrow: Box | null;
  title: Box | null;
  /** Texts in the card's source that are an English-only stamp: "FLAGSHIP" or a bare "60 MIN" chip. */
  stamps: string[];
}

async function openHome(page: Page, baseURL: string | undefined, language: Language, theme: UiTheme = 'brand'): Promise<void> {
  await isolateFromThirdParties(page, baseURL);
  await preferTheme(page, theme);
  await preferLanguage(page, language);
  await gotoSettled(page, '/');
  await expectLanguageRendered(page, language);
  await freezeCssMotion(page);
}

async function readPackageCards(page: Page): Promise<PackageCard[]> {
  await page.locator(PACKAGES).scrollIntoViewIfNeeded();
  return page.locator(`${PACKAGES} [data-package-card]`).evaluateAll((cards) => {
    const box = (element: Element | null) => {
      if (!element) return null;
      const rect = element.getBoundingClientRect();
      return rect.width === 0 && rect.height === 0 ? null : { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom };
    };
    return cards.map((card) => ({
      ...(box(card) as { left: number; right: number; top: number; bottom: number }),
      transforms: [getComputedStyle(card).transform, getComputedStyle(card).scale, getComputedStyle(card).translate, getComputedStyle(card).rotate],
      badge: box(card.querySelector('[data-package-badge] > *')),
      eyebrow: box(card.querySelector('[data-package-eyebrow]')),
      title: box(card.querySelector('h3')),
      // Source text nodes, not painted text: a translated "45 Min. Cockpitzeit" that CSS prints in
      // capitals is copy, while an element holding only "Flagship" or "60 MIN" is a stamp.
      stamps: [...card.querySelectorAll('*')]
        .filter((element) => element.children.length === 0)
        .map((element) => (element.textContent ?? '').replace(/\s+/g, ' ').trim())
        .filter((text) => /^flagship$/i.test(text) || /^\d+ ?min\.?$/i.test(text)),
    }));
  });
}

const overlaps = (a: Box, b: Box) => a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1;
const near = (a: number, b: number) => Math.abs(a - b) <= 1.5;

test.describe('home sections: packages, timeline and why-us integrity per language', () => {
  for (const language of LANGUAGES) {
    test(`${language}: packages row & badges, localized timeline steps${language === 'he' || language === 'en' ? ', and uniform Why Us cards' : ''}`, async ({
      page,
      baseURL,
    }) => {
      await openHome(page, baseURL, language);

      // 1. Packages: no English-only stamps, level 2x2 grid across 768px–1024px and 4-column row at 1280px–1440px.
      for (const width of [768, 820, 900, 1024, 1280, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        await afterNextPaint(page);
        const cards = await readPackageCards(page);
        expect(cards, `${language} at ${width}px`).toHaveLength(4);
        const columns = width >= 1280 ? 4 : 2;
        for (const [index, card] of cards.entries()) {
          const rowLead = cards[Math.floor(index / columns) * columns];
          const label = `${language} card ${index + 1} at ${width}px`;
          expect(card.transforms.filter((value) => value !== 'none' && value !== 'matrix(1, 0, 0, 1, 0, 0)'), `${label} is not scaled or moved`).toEqual([]);
          expect(near(card.top, rowLead.top), `${label}: tops level`).toBe(true);
          expect(near(card.bottom, rowLead.bottom), `${label}: bottoms level`).toBe(true);
          expect(near(card.right - card.left, cards[0].right - cards[0].left), `${label}: equal widths`).toBe(true);
          expect(card.eyebrow, `${label} shows its duration line`).not.toBeNull();
          expect(card.title, `${label} shows its title`).not.toBeNull();
          expect(near(card.eyebrow?.top ?? Number.NaN, rowLead.eyebrow?.top ?? Number.NaN), `${label}: duration line level with its row`).toBe(true);
          expect(near(card.title?.top ?? Number.NaN, rowLead.title?.top ?? Number.NaN), `${label}: title level with its row`).toBe(true);
          if (width === 1440) {
            expect(card.stamps, `${label}: no English-only stamp`).toEqual([]);
            if (card.badge && card.eyebrow && card.title) {
              expect(overlaps(card.badge, card.eyebrow), `${label}: badge over the duration line`).toBe(false);
              expect(overlaps(card.badge, card.title), `${label}: badge over the title`).toBe(false);
              expect(card.badge.left, `${label}: badge inside the card`).toBeGreaterThanOrEqual(card.left);
              expect(card.badge.right, `${label}: badge inside the card`).toBeLessThanOrEqual(card.right);
            }
          }
        }
        if (width === 1440) {
          expect(cards.filter((card) => card.badge).length, `${language}: cards with a badge`).toBeGreaterThanOrEqual(1);
        }
      }

      // 2. Packages on phone (390px): badge still clears duration line and title inside card bounds.
      await page.setViewportSize({ width: 390, height: 900 });
      await afterNextPaint(page);
      const phoneCards = await readPackageCards(page);
      expect(phoneCards, `${language} at 390px`).toHaveLength(4);
      for (const [index, card] of phoneCards.entries()) {
        expect(card.eyebrow, `${language} 390px card ${index + 1} shows its duration line`).not.toBeNull();
        expect(card.title, `${language} 390px card ${index + 1} shows its title`).not.toBeNull();
        if (!card.badge || !card.eyebrow || !card.title) continue;
        expect(overlaps(card.badge, card.eyebrow), `${language} 390px card ${index + 1}: badge over the duration line`).toBe(false);
        expect(overlaps(card.badge, card.title), `${language} 390px card ${index + 1}: badge over the title`).toBe(false);
        expect(card.badge.left, `${language} 390px card ${index + 1}: badge inside the card`).toBeGreaterThanOrEqual(card.left);
        expect(card.badge.right, `${language} 390px card ${index + 1}: badge inside the card`).toBeLessThanOrEqual(card.right);
      }
      expect(phoneCards.filter((card) => card.badge).length, `${language} 390px: cards with a badge`).toBeGreaterThanOrEqual(1);

      // 3. How It Works: step labels are copy, not English stamps, and waypoint codes stay LTR.
      await page.setViewportSize({ width: 1440, height: 900 });
      await afterNextPaint(page);
      const section = page.locator('[data-home-how-it-works]');
      await section.scrollIntoViewIfNeeded();
      const copy = HOME_READOUTS_COPY[language].timeline;
      const texts = (selector: string) => section.locator(selector).evaluateAll((all) => all.map((element) => (element.textContent ?? '').trim()));
      expect(await texts('[data-step-tag]')).toEqual(copy.steps.map((step) => step.tag));
      expect(await texts('[data-step-phase]')).toEqual(copy.steps.map((step) => step.phase));
      expect(await texts('[data-step-phase-label]')).toEqual(copy.steps.map(() => copy.phaseLabel));
      expect(await texts('[data-step-waypoint]')).toEqual([...HOME_TIMELINE_WAYPOINTS]);
      const waypointDirections = await section
        .locator('[data-step-waypoint] bdi')
        .evaluateAll((all) => all.map((element) => getComputedStyle(element).direction));
      expect(waypointDirections).toHaveLength(HOME_TIMELINE_WAYPOINTS.length);
      expect([...new Set(waypointDirections)], 'waypoint codes read left-to-right').toEqual(['ltr']);
      // Invented instrument wording and anything that sounds like a logbook entry (AGENTS.md section 2).
      await expect(section).not.toContainText(/PFD STAGE|PRE-FLT|LOG \/ COMPLETE/i);
      expect(RTL_LANGUAGES.includes(language) ? 'rtl' : 'ltr').toBe(await section.evaluate((element) => getComputedStyle(element).direction));

      // 4. Why Us (Hebrew & English): five uniform text cards with no voucher artwork or vertical holes.
      if (language === 'he' || language === 'en') {
        await page.locator(WHY_US).scrollIntoViewIfNeeded();
        await expect(page.locator(`${WHY_US} [data-why-card] :is(img, picture, video)`)).toHaveCount(0);
        await expect(page.locator(`${WHY_US} img[src*="/gift-cards/"]`)).toHaveCount(0);
        const gaps = await page.locator(`${WHY_US} [data-why-card]`).evaluateAll((cards) =>
          cards.map((card) => {
            const list = card.querySelector('ul');
            const lastText = list?.previousElementSibling?.lastElementChild;
            return list && lastText ? list.getBoundingClientRect().top - lastText.getBoundingClientRect().bottom : null;
          })
        );
        expect(gaps).toHaveLength(5);
        for (const [index, gap] of gaps.entries()) {
          expect(gap, `card ${index + 1} has its text and its list`).not.toBeNull();
          expect(gap ?? 0, `card ${index + 1}: blank space between the text and the list`).toBeLessThanOrEqual(120);
        }
      }
    });
  }
});

test.describe('home packages: the featured card is marked in every theme', () => {
  // Its orange border is the one emphasis left after the scale was removed. The light themes repaint
  // slate card borders, so the featured card needs its own rule there (AGENTS.md section 1, item 4:
  // orange-500 may be a border or an indicator on a light surface, never small text).
  const STEPS: readonly {
    name: string;
    theme: UiTheme;
    tone?: 'classic' | 'cobalt' | 'squadron';
    switchVia?: 'tone' | 'theme';
  }[] = [
    { name: 'Classic Night', theme: 'cockpit', tone: 'classic' },
    { name: 'Cobalt Navy', theme: 'cockpit', tone: 'cobalt', switchVia: 'tone' },
    { name: 'Squadron Mid-Navy', theme: 'cockpit', tone: 'squadron', switchVia: 'tone' },
    { name: 'SimDream Day', theme: 'brand', switchVia: 'theme' },
    { name: 'Clean Studio', theme: 'studio', switchVia: 'theme' },
  ];

  test('exactly one card carries the brand-orange border across all five themes and tones', async ({ page, baseURL }) => {
    await page.addInitScript(() => {
      try {
        window.localStorage.setItem('simdream_cockpit_tone', 'classic');
      } catch {
        /* sandboxed frame */
      }
    });
    await openHome(page, baseURL, 'en', 'cockpit');
    await page.locator(PACKAGES).scrollIntoViewIfNeeded();

    for (const { name, theme, tone, switchVia } of STEPS) {
      if (switchVia) {
        const selector = switchVia === 'tone' ? '[data-cockpit-tone-switcher="compact"]' : '[data-ui-theme-switcher="compact"]';
        await page.locator(selector).filter({ visible: true }).first().click();
      }
      await expectThemeApplied(page, theme);
      if (tone) await expect(page.locator('html')).toHaveAttribute('data-cockpit-tone', tone);
      await afterNextPaint(page);

      const borders = await page.locator(`${PACKAGES} [data-package-card]`).evaluateAll((cards) =>
        cards.map((card) => {
          // Through a canvas, so oklch(), color-mix() and rgb() all come back as sRGB bytes.
          const canvas = document.createElement('canvas');
          canvas.width = 1;
          canvas.height = 1;
          const context = canvas.getContext('2d', { willReadFrequently: true });
          if (!context) return { featured: card.getAttribute('data-featured'), rgba: [0, 0, 0, 0], width: 0, shadow: '' };
          const style = getComputedStyle(card);
          context.fillStyle = style.borderTopColor;
          context.fillRect(0, 0, 1, 1);
          return {
            featured: card.getAttribute('data-featured'),
            rgba: [...context.getImageData(0, 0, 1, 1).data],
            width: parseFloat(style.borderTopWidth),
            shadow: style.boxShadow,
          };
        })
      );
      // Brand orange is #ff5500; a translucent border over the card still reads as orange.
      const isOrange = ([red, green, blue, alpha]: number[]) => alpha >= 120 && red >= 200 && green >= 40 && green <= 140 && blue <= 60;
      expect(borders.map((border) => border.featured), name).toEqual(['false', 'false', 'true', 'false']);
      for (const border of borders) {
        expect(isOrange(border.rgba), `${name}: ${border.featured === 'true' ? 'featured' : 'ordinary'} card border ${border.rgba.join(',')}`).toBe(border.featured === 'true');
        if (border.featured === 'true') expect(border.width, `${name}: the border is painted`).toBeGreaterThanOrEqual(1);
      }
      // By day the featured card also keeps its ring; Clean Studio cards carry no shadow at all.
      const featuredShadow = borders.find((border) => border.featured === 'true')?.shadow ?? '';
      if (theme === 'brand') expect(featuredShadow, `${name}: the ring by day`).not.toBe('none');
      if (theme === 'studio') expect(featuredShadow, `${name}: no shadow in Clean Studio`).toBe('none');
    }
  });
});
