import type { Locator } from '@playwright/test';
import { expect } from '../../support/e2e';

interface ClearanceMetrics {
  top: number;
  bottom: number;
  headerBottom: number;
  limitBottom: number;
}

/** Brings the control into view the way focus would, lets the layout settle, and reads where it and the sticky chrome sit. */
async function scrollIntoViewAndMeasure(locator: Locator): Promise<ClearanceMetrics> {
  await locator.evaluate(async (element) => {
    element.scrollIntoView({ behavior: 'instant', block: 'nearest', inline: 'nearest' });
    await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
    element.scrollIntoView({ behavior: 'instant', block: 'nearest', inline: 'nearest' });
  });
  return locator.evaluate((element) => {
    const rect = element.getBoundingClientRect();
    const header = document.querySelector('header[data-site-chrome]');
    const headerBottom = header ? header.getBoundingClientRect().bottom : 0;
    const stickyBottomTops = [...document.querySelectorAll('.sticky'), ...document.querySelectorAll('[data-consent-banner]')]
      .filter((el) => {
        const style = getComputedStyle(el);
        const box = el.getBoundingClientRect();
        return (
          style.display !== 'none' &&
          box.height > 0 &&
          (style.position === 'sticky' || style.position === 'fixed') &&
          box.top > window.innerHeight * 0.4 &&
          parseFloat(style.bottom) >= 0
        );
      })
      .map((el) => el.getBoundingClientRect().top);
    const limitBottom = stickyBottomTops.length ? Math.min(...stickyBottomTops) : window.innerHeight;
    return {
      top: Math.round(rect.top),
      bottom: Math.round(rect.bottom),
      headerBottom: Math.round(headerBottom),
      limitBottom: Math.round(limitBottom),
    };
  });
}

/**
 * A control scrolled into view must sit between the sticky header and the bottom sticky bar (or the
 * cookie banner), so it can be seen and tapped.
 *
 * The page may still be moving when this runs: on a step change the booking wizard scrolls to the
 * top (components/booking/hooks/use-booking-step.ts), and `scroll-smooth` on <html> makes that scroll
 * travel for a while. A single scroll-and-measure races it; the requirement is that the control CAN
 * be brought clear, so the scroll and the measurement are repeated until they agree or the time is
 * up. A control that cannot be brought clear still fails, on every attempt
 * (tests/e2e/booking-multilang-addons.spec.ts forces the late scroll).
 */
export async function assertClearOfStickyChrome(locator: Locator, label: string): Promise<void> {
  await locator.waitFor({ state: 'visible' });
  await expect(async () => {
    const metrics = await scrollIntoViewAndMeasure(locator);
    expect(metrics.bottom, `${label} bottom should clear sticky header (${JSON.stringify(metrics)})`).toBeGreaterThan(metrics.headerBottom);
    expect(metrics.top, `${label} top should clear bottom sticky bar (${JSON.stringify(metrics)})`).toBeLessThan(metrics.limitBottom);
  }).toPass({ timeout: 6_000, intervals: [100, 250, 500, 1_000] });
}
