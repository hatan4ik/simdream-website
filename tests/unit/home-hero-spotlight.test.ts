import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(),
}));

import { HomeHero } from '@/components/home/HomeHero';
import { HomeHeroSpotlight } from '@/components/home/HomeHeroSpotlight';
import {
  createSpotlightController,
  SPOTLIGHT_INTERVAL_MS,
} from '@/components/home/hero-spotlight-controller';
import { getHeroSpotlightCopy } from '@/components/home/home-hero-spotlight-copy';
import { SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { GIFT_CARD_DESIGNS } from '@/lib/catalog/gift-card-designs';
import {
  BIRTHDAY_60M_DISCOUNT_PERCENT,
  BIRTHDAY_DISCOUNT_PERCENT,
} from '@/lib/discounts/birthday/constants';
import { LanguageProvider } from '@/lib/i18n/language-context';
import type { Language } from '@/lib/i18n/translations';
import {
  CURRENCY_BONUS_DAYS,
  CURRENCY_BONUS_MULTIPLIER,
  POINTS_PER_ILS_SPENT,
  WINGMAN_FRIEND_PROMO_ILS,
  WINGMAN_REFERRER_GIFTCARD_ILS,
} from '@/lib/loyalty/loyalty-rules';
import {
  ABOUT_REEL_TEASERS,
  ABOUT_SHOWCASE_MEDIA,
  EXPERIENCE_ROUTE_SCENARIOS,
  FEAR_OF_FLYING_MEDIA,
  HOME_HERO_MEDIA,
  isApprovedMediaUrl,
} from '@/lib/media/cockpit-media';
import { formatWholeIls } from '@/lib/utils';

const ALL_LANGUAGES: readonly Language[] = ['he', 'en', 'ru', 'fr', 'ar', 'es', 'de'];
const HEBREW_RE = /[\u0590-\u05FF]/;
const ARABIC_RE = /[\u0600-\u06FF]/;
const ARABIC_INDIC_DIGITS_RE = /[\u0660-\u0669]/;
const UNEXPANDED_TOKEN_RE = /\{[a-zA-Z0-9_]+\}/;

const DAYTIME_PKG = SIMULATOR_PACKAGES.find((p) => p.id === 'pkg-promo-45')!;
const ULTIMATE_PKG = SIMULATOR_PACKAGES.find((p) => p.id === 'pkg-ultimate-90')!;
const GRAND_PKG = SIMULATOR_PACKAGES.find((p) => p.id === 'pkg-grand-120')!;
const GIFT_MIN_ILS = formatWholeIls(Math.min(...GIFT_CARD_DESIGNS.map((d) => d.amountIls)));
const GIFT_MAX_ILS = formatWholeIls(Math.max(...GIFT_CARD_DESIGNS.map((d) => d.amountIls)));

function renderInLanguage(language: Language, element: React.ReactElement): string {
  return renderToStaticMarkup(
    React.createElement(LanguageProvider, { initialLanguage: language, children: element })
  );
}

afterEach(() => {
  vi.useRealTimers();
});

describe('HomeHeroSpotlight 7-locale registry-derived copy & brand rules', () => {
  it.each(ALL_LANGUAGES)(
    'renders all 5 slides in conversion order with registry-derived numbers in %s',
    (language) => {
      const copy = getHeroSpotlightCopy(language);
      expect(copy.slides).toHaveLength(5);
      expect(copy.slides.map((s) => s.href)).toEqual([
        '/offers',
        `/book?package=${DAYTIME_PKG.slug}`,
        '/crew-club',
        '/pro',
        '/gifts',
      ]);

      const [offers, daytime, crewClub, pro, gifts] = copy.slides;
      const offersText = `${offers.tag} ${offers.headline} ${offers.subline}`;
      expect(offersText).toContain(`${BIRTHDAY_60M_DISCOUNT_PERCENT}%–${BIRTHDAY_DISCOUNT_PERCENT}%`);
      expect(offersText).toContain('BRAVO15');
      expect(offersText).toContain(String(ULTIMATE_PKG.durationMinutes));
      expect(offersText).toContain(formatWholeIls(ULTIMATE_PKG.priceIls));

      const daytimeText = `${daytime.tag} ${daytime.headline} ${daytime.subline}`;
      expect(daytimeText).toContain(String(DAYTIME_PKG.durationMinutes));
      expect(daytimeText).toContain(formatWholeIls(DAYTIME_PKG.priceIls));
      expect(daytimeText).toContain('10:00–18:00');
      expect(daytimeText).toContain(String(DAYTIME_PKG.guestSeats));

      const crewText = `${crewClub.tag} ${crewClub.headline} ${crewClub.subline}`;
      expect(crewText).toContain('SimDream');
      expect(crewText).toContain(`₪1 = ${POINTS_PER_ILS_SPENT}`);
      expect(crewText).toContain(`${CURRENCY_BONUS_MULTIPLIER}×`);
      expect(crewText).toContain(String(CURRENCY_BONUS_DAYS));
      expect(crewText).toContain(formatWholeIls(WINGMAN_FRIEND_PROMO_ILS));
      expect(crewText).toContain(formatWholeIls(WINGMAN_REFERRER_GIFTCARD_ILS));

      const proText = `${pro.tag} ${pro.headline} ${pro.subline}`;
      expect(proText).toContain('PRO');
      expect(proText).toContain('Raw Data');
      expect(proText).toContain('V1');
      expect(proText).toContain('ILS');
      expect(proText).toContain('EL AL · Arkia · Ryanair');
      expect(proText).toContain(String(ULTIMATE_PKG.durationMinutes));
      expect(proText).toContain(String(GRAND_PKG.durationMinutes));

      const giftsText = `${gifts.tag} ${gifts.headline} ${gifts.subline}`;
      expect(giftsText).toContain('Boeing 737 MAX');
      expect(giftsText).toContain(`${GIFT_MIN_ILS}–${GIFT_MAX_ILS}`);
      expect(giftsText).toContain(String(DAYTIME_PKG.guestSeats));

      const allText = JSON.stringify(copy);
      expect(allText).not.toMatch(/Sim\s+Dream/i);
      expect(allText).not.toMatch(/\bwix\b/i);
      expect(allText).not.toContain('10+');
      expect(allText).not.toMatch(/Discounted Promotion/i);
      expect(allText).not.toContain('נטו');
      expect(JSON.stringify(copy.slides)).not.toMatch(UNEXPANDED_TOKEN_RE);
      expect(copy.controls.goToSlide).toContain('{index}');
      expect(copy.controls.goToSlide).toContain('{total}');

      if (language !== 'he') expect(HEBREW_RE.test(allText)).toBe(false);
      if (language !== 'ar') expect(ARABIC_RE.test(allText)).toBe(false);
      if (language === 'ar') expect(ARABIC_INDIC_DIGITS_RE.test(allText)).toBe(false);
    }
  );

  it('uses one-word SimDream across cockpit-media-catalog.ts captions, alts, and tags', () => {
    const allCatalogEntries = [
      HOME_HERO_MEDIA,
      ...ABOUT_SHOWCASE_MEDIA,
      FEAR_OF_FLYING_MEDIA,
      ...ABOUT_REEL_TEASERS,
      ...EXPERIENCE_ROUTE_SCENARIOS.map((s) => s.media),
    ];
    const serialized = JSON.stringify(allCatalogEntries);
    expect(serialized).not.toMatch(/Sim\s+Dream/i);
    expect(serialized).toContain('SimDream');
  });

  it('uses only approved local cockpit WebPs that pass isApprovedMediaUrl() and exist on disk', () => {
    const { slides } = getHeroSpotlightCopy('en');
    for (const slide of slides) {
      expect(isApprovedMediaUrl(slide.imageSrc), slide.imageSrc).toBe(true);
      expect(slide.imageSrc).not.toMatch(/\.gif/i);
      expect(slide.imageSrc).not.toMatch(/^\/gift-cards\//i);
      expect(slide.width).toBeGreaterThan(0);
      expect(slide.height).toBeGreaterThan(0);
      const diskPath = join(process.cwd(), 'public', slide.imageSrc.slice(1));
      expect(existsSync(diskPath), `Missing image ${slide.imageSrc}`).toBe(true);
    }
  });

  it('never imports heavy offers-data.ts or subscription-passes.ts in client spotlight modules', () => {
    for (const relPath of [
      'components/home/HomeHeroSpotlight.tsx',
      'components/home/hero-spotlight-controller.ts',
      'components/home/home-hero-spotlight-specs.ts',
      'components/home/home-hero-spotlight-copy.ts',
    ]) {
      const source = readFileSync(join(process.cwd(), relPath), 'utf8');
      expect(source).not.toContain('offers-data');
      expect(source).not.toContain('subscription-passes');
    }
  });
});

describe('HomeHeroSpotlight 4500ms rotation controller & accessibility triggers', () => {
  it('auto-rotates every 4500ms through slides 0 -> 1 -> 2 -> 3 -> 4 -> 0', () => {
    vi.useFakeTimers();
    expect(SPOTLIGHT_INTERVAL_MS).toBe(4500);

    const controller = createSpotlightController({ slideCount: 5 });
    controller.start();
    expect(controller.getSnapshot().activeIndex).toBe(0);

    vi.advanceTimersByTime(4499);
    expect(controller.getSnapshot().activeIndex).toBe(0);

    vi.advanceTimersByTime(1);
    expect(controller.getSnapshot().activeIndex).toBe(1);

    vi.advanceTimersByTime(4500);
    expect(controller.getSnapshot().activeIndex).toBe(2);

    vi.advanceTimersByTime(4500);
    expect(controller.getSnapshot().activeIndex).toBe(3);

    vi.advanceTimersByTime(4500);
    expect(controller.getSnapshot().activeIndex).toBe(4);

    vi.advanceTimersByTime(4500);
    expect(controller.getSnapshot().activeIndex).toBe(0);

    controller.stop();
  });

  it('pauses on hover, focus, and Pause button toggle, and resumes cleanly', () => {
    vi.useFakeTimers();
    const controller = createSpotlightController({ slideCount: 5 });
    controller.start();

    controller.setHovered(true);
    expect(controller.getSnapshot().isAutoRotating).toBe(false);
    vi.advanceTimersByTime(13500);
    expect(controller.getSnapshot().activeIndex).toBe(0);

    controller.setHovered(false);
    expect(controller.getSnapshot().isAutoRotating).toBe(true);
    vi.advanceTimersByTime(4500);
    expect(controller.getSnapshot().activeIndex).toBe(1);

    controller.setFocusWithin(true);
    expect(controller.getSnapshot().isAutoRotating).toBe(false);
    vi.advanceTimersByTime(9000);
    expect(controller.getSnapshot().activeIndex).toBe(1);

    controller.setFocusWithin(false);
    vi.advanceTimersByTime(4500);
    expect(controller.getSnapshot().activeIndex).toBe(2);

    controller.togglePause();
    expect(controller.getSnapshot().isUserPaused).toBe(true);
    expect(controller.getSnapshot().isAutoRotating).toBe(false);
    vi.advanceTimersByTime(9000);
    expect(controller.getSnapshot().activeIndex).toBe(2);

    controller.togglePause();
    expect(controller.getSnapshot().isUserPaused).toBe(false);
    expect(controller.getSnapshot().isAutoRotating).toBe(true);
    vi.advanceTimersByTime(4500);
    expect(controller.getSnapshot().activeIndex).toBe(3);

    controller.stop();
  });

  it('stays static on slide 0 under prefers-reduced-motion: reduce while allowing manual navigation', () => {
    vi.useFakeTimers();
    const controller = createSpotlightController({ slideCount: 5, reducedMotion: true });
    controller.start();

    expect(controller.getSnapshot().isAutoRotating).toBe(false);
    vi.advanceTimersByTime(22500);
    expect(controller.getSnapshot().activeIndex).toBe(0);

    controller.next();
    expect(controller.getSnapshot().activeIndex).toBe(1);
    controller.prev();
    expect(controller.getSnapshot().activeIndex).toBe(0);
    controller.prev();
    expect(controller.getSnapshot().activeIndex).toBe(4);
    controller.goTo(2);
    expect(controller.getSnapshot().activeIndex).toBe(2);

    vi.advanceTimersByTime(9000);
    expect(controller.getSnapshot().activeIndex).toBe(2);

    controller.stop();
  });

  it('resets the 4500ms timer on manual Prev/Next/dot navigation', () => {
    vi.useFakeTimers();
    const controller = createSpotlightController({ slideCount: 5 });
    controller.start();

    vi.advanceTimersByTime(3000);
    controller.goTo(3);
    expect(controller.getSnapshot().activeIndex).toBe(3);
    expect(controller.getSnapshot().lastChangeManual).toBe(true);

    // Only 3000ms after manual switch: must NOT advance yet (timer was reset to full 4500ms)
    vi.advanceTimersByTime(3000);
    expect(controller.getSnapshot().activeIndex).toBe(3);

    // Remaining 1500ms completes the fresh 4500ms window
    vi.advanceTimersByTime(1500);
    expect(controller.getSnapshot().activeIndex).toBe(4);
    expect(controller.getSnapshot().lastChangeManual).toBe(false);

    controller.stop();
  });
});

describe('HomeHeroSpotlight & HomeHero SSR markup', () => {
  it.each(ALL_LANGUAGES)(
    'renders accessible carousel region, eager hero slide 1, lazy slides 2-5, and Bidi isolation in %s',
    (language) => {
      const html = renderInLanguage(language, React.createElement(HomeHeroSpotlight));
      const copy = getHeroSpotlightCopy(language);

      expect(html).toContain('data-cockpit-media="true"');
      expect(html).toContain('data-hero-spotlight="true"');
      expect(html).toContain('role="region"');
      expect(html).toContain('aria-roledescription="carousel"');
      expect(html).toContain(`aria-label="${copy.controls.carouselLabel}"`);
      expect(html).toContain('aria-live="off"');
      expect(html).toContain('01 / 05');
      expect(html).toContain('loading="eager"');
      expect(html).toContain('loading="lazy"');
      expect(html).toContain('<bdi dir="ltr">BRAVO15</bdi>');
      expect(html).toContain('<bdi dir="ltr">10%–15%</bdi>');
      expect(html).toContain('aria-current="true"');
      expect(html.match(/min-h-\[44px\] min-w-\[28px\]/g)).toHaveLength(5);
    }
  );

  it('renders HomeHeroSpotlight alongside the static Crew Club hero callout inside HomeHero', () => {
    const html = renderInLanguage('he', React.createElement(HomeHero));
    expect(html).toContain('data-hero-spotlight="true"');
    expect(html).toContain('data-cockpit-media="true"');
    expect(html).toContain('data-home-crew-club="true"');
  });
});
