import { mkdirSync, writeFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import type { Page, TestInfo } from '@playwright/test';
import { expect, expectThemeApplied, type UiTheme } from '../../support/e2e';
import { afterNextPaint, freezeCssMotion } from '../../usability/support/page';

/** File-system-safe name for a scan key, used only when `A11Y_DUMP_DIR` triage dumps are enabled. */
function dumpFileName(scanKey: string): string {
  return `${scanKey.replace(/[^a-z0-9]+/gi, '_').replace(/^_|_$/g, '')}.json`;
}

/** WCAG 2.0, 2.1 and 2.2 success criteria at levels A and AA. */
export const WCAG_A_AA_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa'];

/** Impacts that gate the build. Moderate and minor findings are attached to the report only. */
const GATING_IMPACTS = new Set(['serious', 'critical']);

/**
 * Runs axe against the current page state and asserts zero serious/critical WCAG A/AA violations.
 * The full axe result is always attached to the HTML report.
 */
export async function expectAxeBaseline(page: Page, testInfo: TestInfo, scanKey: string): Promise<void> {
  await freezeCssMotion(page);
  const results = await new AxeBuilder({ page }).withTags(WCAG_A_AA_TAGS).analyze();
  await testInfo.attach(`axe-results ${scanKey}`, {
    body: JSON.stringify(results, null, 2),
    contentType: 'application/json',
  });

  const gating = results.violations.filter((violation) => GATING_IMPACTS.has(violation.impact ?? ''));

  // Triage aid: A11Y_DUMP_DIR=<dir> writes every gating node (selector, HTML, axe summary) per scan.
  const dumpDir = process.env.A11Y_DUMP_DIR;
  if (dumpDir) {
    mkdirSync(dumpDir, { recursive: true });
    const nodes = gating.flatMap((violation) =>
      violation.nodes.map((node) => ({ rule: violation.id, target: node.target.join(' '), html: node.html, summary: node.failureSummary }))
    );
    writeFileSync(`${dumpDir}/${dumpFileName(scanKey)}`, `${JSON.stringify({ scanKey, nodes }, null, 2)}\n`);
  }

  const violations = gating.map(
    (violation) =>
      `${violation.id} (${violation.impact}, ${violation.nodes.length} node(s)): ${violation.help} -> ` +
      violation.nodes
        .slice(0, 3)
        .map((node) => node.target.join(' '))
        .join(' | ')
  );

  expect(violations, `axe WCAG A/AA violations for "${scanKey}"`).toEqual([]);
}

/**
 * Scans the currently rendered page state across themes in-place (`cockpit -> brand -> studio`)
 * by cycling the compact header theme switcher so every theme is checked without
 * reloading or re-navigating the page. Caller must open the page with `preferTheme(page, 'cockpit')`.
 */
export async function scanThemesInPlace(
  page: Page,
  testInfo: TestInfo,
  scanKeyFor: (theme: UiTheme) => string,
  includeStudio = true
): Promise<void> {
  await expectThemeApplied(page, 'cockpit');
  await expectAxeBaseline(page, testInfo, scanKeyFor('cockpit'));

  const cycleTo = async (target: 'brand' | 'studio') => {
    await page.locator('[data-ui-theme-switcher="compact"]').filter({ visible: true }).first().click();
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await expectThemeApplied(page, target);
    await afterNextPaint(page);
  };

  await cycleTo('brand');
  await expectAxeBaseline(page, testInfo, scanKeyFor('brand'));

  if (includeStudio) {
    await cycleTo('studio');
    await expectAxeBaseline(page, testInfo, scanKeyFor('studio'));
  }
}
