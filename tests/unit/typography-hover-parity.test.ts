import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { REPO_ROOT } from './_support/source';

function readRepoFile(relativePath: string): string {
  return readFileSync(path.join(REPO_ROOT, relativePath), 'utf8');
}

function stripCssComments(css: string): string {
  return css.replace(/\/\*[\s\S]*?\*\//g, '');
}

const LAYOUT_TSX = readRepoFile('app/layout.tsx');
const GLOBALS_CSS = stripCssComments(readRepoFile('app/globals.css'));
const TAILWIND_CONFIG = readRepoFile('tailwind.config.ts');
const NAVBAR_TSX = readRepoFile('components/layout/Navbar.tsx');
const FOOTER_TSX = readRepoFile('components/layout/Footer.tsx');
const MOBILE_NAV_TSX = readRepoFile('components/layout/navbar/MobileNavigation.tsx');
const VOUCHERS_PAGE_TSX = readRepoFile('app/(public)/vouchers/page.tsx');

describe('typography, text-scale, and font-stack contracts', () => {
  it('opts into OS text-scale in app/layout.tsx without overriding root font-size', () => {
    expect(LAYOUT_TSX).toContain('<meta name="text-scale" content="scale" />');

    const htmlOpenTag = LAYOUT_TSX.match(/<html\b[^>]*>/)?.[0] ?? '';
    expect(htmlOpenTag).not.toBe('');
    expect(htmlOpenTag).not.toMatch(/font-?size/i);
    expect(htmlOpenTag).not.toMatch(/\btext-\[/);
  });

  it('defines Hebrew/Arabic-friendly sans and ui-monospace stacks without dead font vars', () => {
    expect(TAILWIND_CONFIG).not.toContain('var(--font-inter)');
    expect(TAILWIND_CONFIG).not.toContain('var(--font-mono)');
    expect(TAILWIND_CONFIG).toContain('Noto Sans Hebrew');
    expect(TAILWIND_CONFIG).toContain('Noto Sans Arabic');
    expect(TAILWIND_CONFIG).toContain('ui-monospace');
  });

  it('enforces a universal 0.75rem legibility floor across desktop, tablet, and phone', () => {
    expect(GLOBALS_CSS).toMatch(
      /\.text-\\\[9px\\\],\s*\.text-\\\[10px\\\],\s*\.text-\\\[11px\\\]\s*\{[^}]*font-size:\s*0\.75rem;/
    );
    expect(GLOBALS_CSS).not.toMatch(/max-width:\s*639px/);
  });

  it('applies selective text-wrap rules to headings and paragraphs, never globally to *', () => {
    expect(GLOBALS_CSS).toMatch(/h1,\s*h2,\s*h3,\s*h4\s*\{\s*text-wrap:\s*balance;\s*\}/);
    expect(GLOBALS_CSS).toMatch(/main p,\s*main blockquote\s*\{\s*text-wrap:\s*pretty;\s*\}/);
    expect(GLOBALS_CSS).not.toMatch(/(?:^|[}\s])\*\s*\{[^}]*text-wrap\s*:/m);
  });

  it('protects RTL letter-spacing while preserving explicitly isolated LTR designations', () => {
    expect(GLOBALS_CSS).toMatch(
      /:dir\(rtl\)\s*:is\(\.tracking-tighter,\s*\.tracking-tight,\s*\.tracking-wide,\s*\.tracking-wider,\s*\.tracking-widest\):not\(\[dir="ltr"\]\):not\(\[dir="ltr"\] \*\)\s*\{\s*letter-spacing:\s*normal;\s*\}/
    );
    expect(GLOBALS_CSS).toMatch(/html\[data-look="studio"\]\[dir="rtl"\]/);
    expect(GLOBALS_CSS).toMatch(/html\[lang="ar"\]\s+body\s*\{\s*line-height:\s*1\.65;/);
  });
});

describe('hover depth system (.sd-card-lift and .sd-panel-lift)', () => {
  const hoverSectionStart = GLOBALS_CSS.indexOf('.sd-card-lift,');
  const hoverSection = hoverSectionStart >= 0 ? GLOBALS_CSS.slice(hoverSectionStart) : '';

  it('uses an identity translate3d(0, 0, 0) at rest without scaling or rest shadows', () => {
    const restBlock = hoverSection.match(/^\.sd-card-lift,\s*\.sd-panel-lift\s*\{([^}]*)\}/)?.[1] ?? '';
    expect(restBlock).not.toBe('');
    expect(restBlock).toMatch(/transform:\s*translate3d\(0,\s*0,\s*0\);/);
    expect(restBlock).not.toContain('scale(');
    expect(restBlock).not.toContain('box-shadow:');
  });

  it('gates hover lift and enlargement behind fine-pointer hover and no-preference motion queries', () => {
    const hoverMediaMatch = hoverSection.match(
      /@media\s*\(hover:\s*hover\)\s*and\s*\(pointer:\s*fine\)\s*\{([\s\S]*)\n\}/
    );
    expect(hoverMediaMatch).not.toBeNull();

    const hoverMediaBody = hoverMediaMatch?.[1] ?? '';
    const motionMediaMatch = hoverMediaBody.match(
      /@media\s*\(prefers-reduced-motion:\s*no-preference\)\s*\{([\s\S]*?)\n  \}/
    );
    expect(motionMediaMatch).not.toBeNull();

    const motionBody = motionMediaMatch?.[1] ?? '';
    expect(motionBody).toMatch(/\.sd-card-lift:hover[\s\S]*transform:\s*translate3d\([^)]*\)\s*scale\(/);
    expect(motionBody).toMatch(/\.sd-panel-lift:hover[\s\S]*transform:\s*translate3d\([^)]*\)\s*scale\(/);

    // No scale() transform may exist in the hover depth system outside the reduced-motion guard.
    const hoverSectionWithoutMotion = hoverSection.replace(motionMediaMatch?.[0] ?? '', '');
    expect(hoverSectionWithoutMotion).not.toContain('scale(');
  });

  it('never targets shared [data-ui-control="button"] controls', () => {
    expect(hoverSection).not.toContain('[data-ui-control="button"]');
    expect(hoverSection).not.toContain('data-button-variant');
  });
});

describe('mobile, tablet, and RTL layout parity invariants', () => {
  it('renders Footer responsively on phones instead of hiding with hidden md:block', () => {
    const footerTag = FOOTER_TSX.match(/<footer\b[^>]*>/)?.[0] ?? '';
    expect(footerTag).not.toBe('');
    expect(footerTag).not.toContain('hidden');
    expect(FOOTER_TSX).not.toContain('hidden md:block');
  });

  it('exposes a mobile logout button in MobileNavigation when signed in', () => {
    expect(MOBILE_NAV_TSX).toMatch(/\{user\s*&&\s*\([\s\S]*data-mobile-logout-button[\s\S]*logout\(\)/);
  });

  it('groups DesktopNavActions and CompactNavActions in a trailing flex wrapper in Navbar', () => {
    expect(NAVBAR_TSX).toMatch(
      /<div\s+className="[^"]*\bflex\b[^"]*\bshrink-0\b[^"]*">\s*<DesktopNavActions\b[^/]*\/>\s*<CompactNavActions\b[^/]*\/>\s*<\/div>/
    );
  });

  it('uses logical start-3.5 and ps-10 classes on voucher inputs instead of physical left-3.5 / pl-10', () => {
    expect(VOUCHERS_PAGE_TSX).toContain('start-3.5');
    expect(VOUCHERS_PAGE_TSX).toContain('ps-10');
    expect(VOUCHERS_PAGE_TSX).not.toMatch(/\bleft-3\.5\b/);
    expect(VOUCHERS_PAGE_TSX).not.toMatch(/\bpl-10\b/);
  });
});
