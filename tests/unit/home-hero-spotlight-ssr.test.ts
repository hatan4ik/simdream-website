import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

const mockPathname = vi.hoisted(() => ({ current: '/' }));

vi.mock('next/navigation', () => ({
  usePathname: () => mockPathname.current,
  useSearchParams: () => new URLSearchParams(),
}));

import { HomeHero } from '@/components/home/HomeHero';
import { HomeHeroSpotlight } from '@/components/home/HomeHeroSpotlight';
import {
  createSpotlightController,
  SPOTLIGHT_INTERVAL_MS,
} from '@/components/home/hero-spotlight-controller';
import { getHeroSpotlightCopy } from '@/components/home/home-hero-spotlight-copy';
import { FEATURED_SPOTLIGHT_BLOG_SHORT_SLUG } from '@/components/home/home-hero-spotlight-specs';
import { FACILITY_INFO } from '@/lib/config/facility-info';
import { LanguageProvider } from '@/lib/i18n/language-context';
import type { Language } from '@/lib/i18n/translations';
import { LAST_KNOWN_GOOGLE_RATING } from '@/lib/reviews/use-google-reviews';
import { blogPostPath } from '@/lib/seo/site-routes';

const ALL_LANGUAGES: readonly Language[] = ['he', 'en', 'ru', 'fr', 'ar', 'es', 'de'];

const REVIEW_COUNT_LOCALES: Record<Language, string> = {
  en: 'en',
  he: 'he-IL',
  ru: 'ru',
  fr: 'fr',
  ar: 'ar-u-nu-latn',
  es: 'es',
  de: 'de-DE',
};

function formatExpectedCount(language: Language, count: number): string {
  return new Intl.NumberFormat(REVIEW_COUNT_LOCALES[language]).format(count);
}

function renderInLanguage(language: Language, element: React.ReactElement): string {
  mockPathname.current = language === 'he' ? '/' : `/${language}`;
  return renderToStaticMarkup(
    React.createElement(LanguageProvider, { initialLanguage: language, children: element })
  );
}

afterEach(() => {
  mockPathname.current = '/';
  vi.useRealTimers();
});

describe('HomeHeroSpotlight 4500ms 8-slide rotation controller & accessibility triggers', () => {
  it('auto-rotates every 4500ms through slides 0 -> 1 -> 2 -> 3 -> 4 -> 5 -> 6 -> 7 -> 0', () => {
    vi.useFakeTimers();
    expect(SPOTLIGHT_INTERVAL_MS).toBe(4500);

    const controller = createSpotlightController({ slideCount: 8 });
    controller.start();
    expect(controller.getSnapshot().activeIndex).toBe(0);

    vi.advanceTimersByTime(4499);
    expect(controller.getSnapshot().activeIndex).toBe(0);

    vi.advanceTimersByTime(1);
    expect(controller.getSnapshot().activeIndex).toBe(1);

    for (const expectedIndex of [2, 3, 4, 5, 6, 7, 0]) {
      vi.advanceTimersByTime(4500);
      expect(controller.getSnapshot().activeIndex).toBe(expectedIndex);
    }

    controller.stop();
  });

  it('pauses on hover, focus, and Pause button toggle, and resumes cleanly', () => {
    vi.useFakeTimers();
    const controller = createSpotlightController({ slideCount: 8 });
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
    const controller = createSpotlightController({ slideCount: 8, reducedMotion: true });
    controller.start();

    expect(controller.getSnapshot().isAutoRotating).toBe(false);
    vi.advanceTimersByTime(36000);
    expect(controller.getSnapshot().activeIndex).toBe(0);

    controller.next();
    expect(controller.getSnapshot().activeIndex).toBe(1);
    controller.prev();
    expect(controller.getSnapshot().activeIndex).toBe(0);
    controller.prev();
    expect(controller.getSnapshot().activeIndex).toBe(7);
    controller.goTo(6);
    expect(controller.getSnapshot().activeIndex).toBe(6);

    vi.advanceTimersByTime(9000);
    expect(controller.getSnapshot().activeIndex).toBe(6);

    controller.stop();
  });

  it('resets the 4500ms timer on manual Prev/Next/dot navigation', () => {
    vi.useFakeTimers();
    const controller = createSpotlightController({ slideCount: 8 });
    controller.start();

    vi.advanceTimersByTime(3000);
    controller.goTo(6);
    expect(controller.getSnapshot().activeIndex).toBe(6);
    expect(controller.getSnapshot().lastChangeManual).toBe(true);

    vi.advanceTimersByTime(3000);
    expect(controller.getSnapshot().activeIndex).toBe(6);

    vi.advanceTimersByTime(1500);
    expect(controller.getSnapshot().activeIndex).toBe(7);
    expect(controller.getSnapshot().lastChangeManual).toBe(false);

    controller.stop();
  });
});

describe('HomeHeroSpotlight SSR markup, touch targets, Bidi isolation & localized blog links', () => {
  it.each(ALL_LANGUAGES)(
    'renders accessible 8-slide carousel, eager slide 1, lazy slides 2-8, and flex-wrap touch-safe dots in %s',
    (language) => {
      const html = renderInLanguage(language, React.createElement(HomeHeroSpotlight));
      const copy = getHeroSpotlightCopy(language);

      expect(html).toContain('data-cockpit-media="true"');
      expect(html).toContain('data-hero-spotlight="true"');
      expect(html).toContain('role="region"');
      expect(html).toContain('aria-roledescription="carousel"');
      expect(html).toContain(`aria-label="${copy.controls.carouselLabel}"`);
      expect(html).toContain('aria-live="off"');
      expect(html).toContain('01 / 08');
      expect(html.match(/loading="eager"/g)).toHaveLength(1);
      expect(html.match(/loading="lazy"/g)).toHaveLength(7);
      expect(html).toContain('<bdi dir="ltr">BRAVO15</bdi>');
      expect(html).toContain('<bdi dir="ltr">10%–15%</bdi>');
      expect(html).toContain('aria-current="true"');
      expect(html).toContain('flex flex-wrap items-center');
      expect(html.match(/min-h-\[44px\] min-w-\[26px\]/g)).toHaveLength(8);
    }
  );

  it.each(ALL_LANGUAGES)(
    'renders Slide 2 (google-reviews) with external Google link, amber stars, and Bidi isolation in %s',
    (language) => {
      const html = renderInLanguage(
        language,
        React.createElement(HomeHeroSpotlight, { initialIndex: 1 })
      );
      const copy = getHeroSpotlightCopy(language);
      const expectedRating = LAST_KNOWN_GOOGLE_RATING.overallRating.toFixed(1);
      const expectedCount = formatExpectedCount(language, LAST_KNOWN_GOOGLE_RATING.totalReviewsCount);

      expect(html).toContain('data-active-slide="google-reviews"');
      expect(html).toContain('02 / 08');
      expect(html).toContain('data-spotlight-google-stars="true"');
      expect(html).toContain(`href="${FACILITY_INFO.googleReviewsDirectUrl}"`);
      expect(html).toContain('target="_blank"');
      expect(html).toContain('rel="noopener noreferrer"');
      expect(html).toContain(copy.controls.opensNewTab);
      expect(html).toContain(`<bdi dir="ltr">${expectedRating} ★</bdi>`);
      expect(html).toContain(`<bdi dir="ltr">${expectedCount}</bdi>`);
      expect(html).toContain('<bdi dir="ltr">SimDream</bdi>');
      expect(html).toContain('<bdi dir="ltr">Google</bdi>');
    }
  );

  it.each(ALL_LANGUAGES)(
    'renders Slide 7 (cockpit-blog-story) with canonical zero-double-prefix /post/... href in %s',
    (language) => {
      const html = renderInLanguage(
        language,
        React.createElement(HomeHeroSpotlight, { initialIndex: 6 })
      );
      const expectedHref = blogPostPath(FEATURED_SPOTLIGHT_BLOG_SHORT_SLUG, language);

      expect(html).toContain('data-active-slide="cockpit-blog-story"');
      expect(html).toContain('07 / 08');
      expect(html).toContain(`href="${expectedHref}"`);
      expect(html).not.toMatch(/href="\/(en|ru|fr|ar|es|de)\/post\//);
    }
  );

  it.each(['he', 'ar'] as const)(
    'isolates mixed LTR tokens in <bdi dir="ltr"> across RTL slides in %s',
    (language) => {
      const slide1 = renderInLanguage(language, React.createElement(HomeHeroSpotlight, { initialIndex: 0 }));
      expect(slide1).toContain('<bdi dir="ltr">60–120</bdi>');
      expect(slide1).toContain('<bdi dir="ltr">BRAVO15</bdi>');

      const slide3 = renderInLanguage(language, React.createElement(HomeHeroSpotlight, { initialIndex: 2 }));
      expect(slide3).toContain('<bdi dir="ltr">World Trios</bdi>');
      expect(slide3).toContain('<bdi dir="ltr">World Trio</bdi>');
      expect(slide3).toContain('<bdi dir="ltr">24,000+</bdi>');

      const slide4 = renderInLanguage(language, React.createElement(HomeHeroSpotlight, { initialIndex: 3 }));
      expect(slide4).toContain('<bdi dir="ltr">737 MAX</bdi>');
      expect(slide4).toContain('<bdi dir="ltr">₪490</bdi>');
      expect(slide4).toContain('<bdi dir="ltr">10:00–18:00</bdi>');

      const slide5 = renderInLanguage(language, React.createElement(HomeHeroSpotlight, { initialIndex: 4 }));
      expect(slide5).toContain('<bdi dir="ltr">SimDream Crew Club</bdi>');
      expect(slide5).toContain('<bdi dir="ltr">Wingman</bdi>');
      expect(slide5).toContain('<bdi dir="ltr">₪50</bdi>');
      expect(slide5).toContain('<bdi dir="ltr">₪100</bdi>');

      const slide6 = renderInLanguage(language, React.createElement(HomeHeroSpotlight, { initialIndex: 5 }));
      expect(slide6).toContain('<bdi dir="ltr">Raw Data</bdi>');
      expect(slide6).toContain('<bdi dir="ltr">V1</bdi>');
      expect(slide6).toContain('<bdi dir="ltr">ILS</bdi>');

      const slide8 = renderInLanguage(language, React.createElement(HomeHeroSpotlight, { initialIndex: 7 }));
      expect(slide8).toContain('<bdi dir="ltr">Boeing 737 MAX</bdi>');
      expect(slide8).toContain('<bdi dir="ltr">₪50–₪1,000</bdi>');
    }
  );

  it('renders HomeHeroSpotlight alongside the static Crew Club hero callout inside HomeHero', () => {
    const html = renderInLanguage('he', React.createElement(HomeHero));
    expect(html).toContain('data-hero-spotlight="true"');
    expect(html).toContain('data-cockpit-media="true"');
    expect(html).toContain('data-home-crew-club="true"');
  });
});
