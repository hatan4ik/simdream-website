import { readFileSync } from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BidiText } from '@/components/ui/BidiText';
import { REPO_ROOT } from './_support/source';

function readComponent(relativePath: string): string {
  return readFileSync(path.join(REPO_ROOT, relativePath), 'utf8');
}

describe('Visual hierarchy & theme integrity contracts (Offers 2 + 5)', () => {
  it('separates HomeRouteGate and HomeWhyUs outer surfaces from card surfaces via bg-aviation-darkest', () => {
    const routeGate = readComponent('components/home/HomeRouteGate.tsx');
    expect(routeGate).toMatch(/<section\s+data-route-gate[^>]*bg-aviation-darkest/);
    expect(routeGate).not.toMatch(/<section\s+data-route-gate[^>]*bg-slate-900\/60/);

    const whyUs = readComponent('components/home/HomeWhyUs.tsx');
    expect(whyUs).toMatch(/<section\s+data-home-why-us[^>]*bg-aviation-darkest/);
    expect(whyUs).not.toMatch(/<section\s+data-home-why-us[^>]*bg-slate-950/);

    const howItWorks = readComponent('components/home/HomeHowItWorks.tsx');
    expect(howItWorks).not.toContain('bg-slate-900/50');
    expect(howItWorks).toContain('border-t-2 border-slate-800');
  });

  it('keeps HomeHero CTA hierarchy crisp and HomeHeroSpotlight controls non-wrapping on narrow phones', () => {
    const hero = readComponent('components/home/HomeHero.tsx');
    expect(hero).toContain("buttonClassName('ghost', 'md')");
    expect(hero).toContain('data-button-variant="ghost"');
    expect(hero).toContain('8 slides');
    expect(hero).not.toContain('5 slides');

    const spotlight = readComponent('components/home/HomeHeroSpotlight.tsx');
    expect(spotlight).toContain('hidden sm:flex');
    expect(spotlight).toContain('sm:hidden shrink-0 font-mono');
  });

  it('removes double padding and oversized xl badge reservation in HomeFeaturedPackages', () => {
    const featured = readComponent('components/home/HomeFeaturedPackages.tsx');
    expect(featured).toContain('xl:min-h-7');
    expect(featured).not.toContain('xl:min-h-[3.375rem]');
    expect(featured).not.toContain('space-y-5 p-2');
    expect(featured).not.toContain('pt-6 p-2');
  });

  it('replaces unmapped bg-emerald-950/10 with mapped bg-emerald-950/20 in WorldTrioPrimitives', () => {
    const primitives = readComponent('components/experiences/WorldTrioPrimitives.tsx');
    expect(primitives).not.toContain('bg-emerald-950/10');
    expect(primitives).toContain('bg-emerald-950/20');
  });

  it('removes hardcoded bg-amber-400/bg-amber-500 button overrides in ExperiencesView and Pro components', () => {
    const files = [
      'components/experiences/ExperiencesView.tsx',
      'components/pro/ProSessionsView.tsx',
      'components/pro/ProHeroAndPrepSection.tsx',
      'components/pro/ProTracksAndBridgeSection.tsx',
    ];
    for (const file of files) {
      const source = readComponent(file);
      expect(source, file).not.toMatch(/\bbg-amber-(?:400|500)(?!\/)/);
    }

    const experiences = readComponent('components/experiences/ExperiencesView.tsx');
    expect(experiences).toContain('grid grid-cols-1 lg:grid-cols-2 gap-6');
    expect(experiences).toContain("buttonClassName('outline', 'lg', 'shrink-0 min-h-[44px]')");

    const routes = readComponent('components/experiences/WorldRoutesSection.tsx');
    expect(routes).toContain('border-s-2 border-orange-500/50 ps-3');
  });

  it('uses featured-card contract and <bdi dir="ltr"> price isolation in ProSessionsView', () => {
    const proSessions = readComponent('components/pro/ProSessionsView.tsx');
    expect(proSessions).toContain('data-package-card');
    expect(proSessions).toContain("data-featured={isRecommended ? 'true' : 'false'}");
    expect(proSessions).toContain('border-orange-500/80');
    expect(proSessions).toContain('bg-slate-900/90');
    expect(proSessions).toContain('bg-slate-900/50');
    expect(proSessions).toContain('<bdi dir="ltr">{price}</bdi>');
  });

  it('standardizes About and Offers panels, pill strip, and RTL percentage isolation', () => {
    const about = readComponent('components/about/AboutExperienceView.tsx');
    expect(about).toContain('py-10 sm:py-16');
    expect(about).toContain('className="sr-only"');
    expect(about).toContain('min-h-11 items-center gap-2 text-sm font-semibold');

    for (const file of [
      'components/offers/BirthdaySection.tsx',
      'components/offers/BirthdayCalculator.tsx',
      'components/offers/FinePrintSection.tsx',
    ]) {
      const source = readComponent(file);
      expect(source, file).not.toContain('rounded-3xl');
      expect(source, file).toContain('rounded-2xl');
    }

    const calc = readComponent('components/offers/BirthdayCalculator.tsx');
    expect(calc).toContain('<bdi dir="ltr">-{row.percent}%</bdi>');

    const salute = readComponent('components/offers/SaluteHeroesSection.tsx');
    expect(salute).toContain('flex flex-wrap gap-2');
    expect(salute).not.toContain('grid gap-2.5 sm:grid-cols-2');
  });

  it('enforces global chrome polish across Footer, Navbar, LiveMetarBar, UserMenu, and UiThemeSwitcher', () => {
    const footer = readComponent('components/layout/Footer.tsx');
    const h2Matches = footer.match(/<h2\s+className="[^"]+"/g) ?? [];
    expect(h2Matches.length).toBeGreaterThanOrEqual(3);
    for (const tag of h2Matches) {
      expect(tag).toContain('text-sm');
      expect(tag).not.toContain('text-xs');
    }
    expect(footer).toContain('<BidiText text={t.footer.hoursWeek} />');
    expect(footer).toContain('<BidiText text={formatFacilityStatusHeadline(liveStatus, language)} />');

    const navbar = readComponent('components/layout/Navbar.tsx');
    expect(navbar).toContain('data-site-navbar-row className="flex items-center justify-between gap-2 sm:gap-3 h-16"');
    expect(navbar).not.toContain('h-20');

    const metarBar = readComponent('components/layout/LiveMetarBar.tsx');
    expect(metarBar).toMatch(/data-google-rating-value[^>]*font-semibold/);
    expect(metarBar).not.toMatch(/data-google-rating-value[^>]*font-light/);

    const userMenu = readComponent('components/layout/navbar/UserMenu.tsx');
    expect(userMenu).not.toContain('text-[10px]');

    const themeSwitcher = readComponent('components/layout/UiThemeSwitcher.tsx');
    expect(themeSwitcher).not.toContain('text-[10px]');
  });

  it('isolates footer operating hours and live status time ranges in <bdi dir="ltr">', () => {
    const hoursHtml = renderToStaticMarkup(React.createElement(BidiText, { text: 'א׳–ש׳: 09:00–24:00' }));
    expect(hoursHtml).toContain('<bdi dir="ltr">09:00–24:00</bdi>');

    const statusHtml = renderToStaticMarkup(
      React.createElement(BidiText, { text: 'פתוח כעת • היום 09:00 – 24:00' })
    );
    expect(statusHtml).toContain('<bdi dir="ltr">09:00 – 24:00</bdi>');

    const closedArHtml = renderToStaticMarkup(
      React.createElement(BidiText, { text: 'مغلق حالياً • الحجز الإلكتروني متاح 24/7' })
    );
    expect(closedArHtml).toContain('<bdi dir="ltr">24/7</bdi>');
  });
});
