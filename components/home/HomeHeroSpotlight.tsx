'use client';

import React, { useEffect, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, ExternalLink, Pause, Plane, Play, Star } from 'lucide-react';
import { BidiText } from '@/components/ui/BidiText';
import { useLocalizedInternalHref } from '@/components/layout/navbar/use-localized-internal-href';
import { useLanguage } from '@/lib/i18n/language-context';
import type { Language } from '@/lib/i18n/languages';
import { useNamespaceCopy } from '@/lib/i18n/use-namespace-copy';
import { isApprovedMediaUrl } from '@/lib/media/cockpit-media';
import { useGoogleReviewsFeed } from '@/lib/reviews/use-google-reviews';
import { fillTemplate } from '@/lib/utils';
import {
  createSpotlightController,
  SPOTLIGHT_INTERVAL_MS,
} from './hero-spotlight-controller';
import {
  buildHeroSpotlightCopy,
  type HeroSpotlightAccent,
  type HeroSpotlightNamespaceCopy,
} from './home-hero-spotlight-specs';

const TAG_ACCENT_CLASSES: Record<HeroSpotlightAccent, string> = {
  sky: 'border-sky-500/30 bg-sky-500/15 text-sky-400',
  orange: 'border-orange-500/30 bg-orange-500/15 text-orange-400',
  amber: 'border-amber-500/30 bg-amber-500/15 text-amber-400',
};

const CTA_LINK_CLASS =
  'inline-flex min-h-[44px] items-center gap-1.5 rounded-md text-xs sm:text-sm font-semibold text-sky-400 hover:text-sky-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950';

interface HomeHeroSpotlightProps {
  /** Optional starting slide index (0-based), primarily for tests or previews. */
  initialIndex?: number;
  initialLanguage?: Language;
  initialCopy?: HeroSpotlightNamespaceCopy;
}

/**
 * Flight Deck Spotlight Carousel for the Home hero right column.
 * Crossfades 9 approved real Tel Aviv Boeing 737 MAX cockpit photographs with a
 * docked briefing card below a cerulean progress hairline (zero overlays on photos).
 */
export function HomeHeroSpotlight({
  initialIndex = 0,
  initialLanguage,
  initialCopy,
}: HomeHeroSpotlightProps) {
  const { language, isRTL } = useLanguage();
  const { snapshot } = useGoogleReviewsFeed();
  const localHref = useLocalizedInternalHref();
  const namespaceCopy = useNamespaceCopy('hero-spotlight', initialLanguage, initialCopy);
  const copy = buildHeroSpotlightCopy(language, namespaceCopy, snapshot);
  const slides = copy.slides;

  const [controller] = useState(() =>
    createSpotlightController({ slideCount: slides.length, initialIndex })
  );
  const state = useSyncExternalStore(controller.subscribe, controller.getSnapshot, controller.getSnapshot);
  const [failedImages, setFailedImages] = useState<ReadonlySet<string>>(() => new Set());
  const [mountedIndices, setMountedIndices] = useState<ReadonlySet<number>>(() => new Set([initialIndex]));
  const [progressActive, setProgressActive] = useState(false);

  useEffect(() => {
    setMountedIndices((prev) => {
      if (prev.has(state.activeIndex)) return prev;
      const next = new Set(prev);
      next.add(state.activeIndex);
      return next;
    });
  }, [state.activeIndex]);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.matchMedia) {
      const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
      const sync = () => controller.setReducedMotion(mq.matches);
      sync();
      mq.addEventListener?.('change', sync);
      controller.start();
      return () => {
        mq.removeEventListener?.('change', sync);
        controller.stop();
      };
    }
    controller.start();
    return () => controller.stop();
  }, [controller]);

  useEffect(() => {
    if (!state.isAutoRotating || typeof window === 'undefined') {
      setProgressActive(false);
      return;
    }
    setProgressActive(false);
    let innerFrame = 0;
    const outerFrame = window.requestAnimationFrame(() => {
      innerFrame = window.requestAnimationFrame(() => setProgressActive(true));
    });
    return () => {
      window.cancelAnimationFrame(outerFrame);
      if (innerFrame) window.cancelAnimationFrame(innerFrame);
    };
  }, [state.cycle, state.isAutoRotating]);

  const activeSlide = slides[state.activeIndex] ?? slides[0];
  const slideCounter = `${String(state.activeIndex + 1).padStart(2, '0')} / ${String(slides.length).padStart(2, '0')}`;
  const PrevArrowIcon = isRTL ? ChevronRight : ChevronLeft;
  const NextArrowIcon = isRTL ? ChevronLeft : ChevronRight;
  const livePoliteness = state.isAutoRotating && !state.lastChangeManual ? 'off' : 'polite';

  const handleKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      if (isRTL) controller.prev();
      else controller.next();
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      if (isRTL) controller.next();
      else controller.prev();
    }
  };

  return (
    <figure
      data-cockpit-media
      data-hero-spotlight
      data-active-slide={activeSlide.id}
      role="region"
      aria-roledescription="carousel"
      aria-label={copy.controls.carouselLabel}
      onMouseEnter={() => controller.setHovered(true)}
      onMouseLeave={() => controller.setHovered(false)}
      onFocus={() => controller.setFocusWithin(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          controller.setFocusWithin(false);
        }
      }}
      onKeyDown={handleKeyDown}
      className="rounded-xl overflow-hidden border border-slate-800 bg-slate-950"
    >
      {/* Real Tel Aviv 737 MAX cockpit photo stage (zero overlays covering the image) */}
      <div className="relative aspect-video w-full overflow-hidden bg-slate-950">
        {slides.map((slide, index) => {
          const isActive = index === state.activeIndex;
          if (!isActive && !mountedIndices.has(index)) {
            return null;
          }
          const approved = isApprovedMediaUrl(slide.imageSrc);
          const failed = !approved || failedImages.has(slide.imageSrc);
          const visibilityClass = isActive
            ? 'opacity-100 z-[1]'
            : 'opacity-0 z-0 pointer-events-none';

          if (failed) {
            return (
              <div
                key={slide.id}
                role={isActive ? 'img' : undefined}
                aria-label={isActive ? slide.alt : undefined}
                aria-hidden={!isActive}
                className={`absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-900 px-4 text-center text-slate-400 motion-safe:transition-opacity motion-safe:duration-500 ${visibilityClass}`}
              >
                <Plane className="h-8 w-8 text-sky-400" aria-hidden="true" />
                <span dir="ltr" className="font-mono text-xs tabular-nums text-slate-300">
                  B737 MAX • TEL AVIV
                </span>
              </div>
            );
          }

          return (
            <img
              key={slide.id}
              src={slide.imageSrc}
              alt={isActive ? slide.alt : ''}
              aria-hidden={!isActive}
              width={slide.width}
              height={slide.height}
              loading={index === initialIndex ? 'eager' : 'lazy'}
              fetchPriority={index === initialIndex ? 'high' : 'low'}
              decoding="async"
              onError={() =>
                setFailedImages((prev) => {
                  const next = new Set(prev);
                  next.add(slide.imageSrc);
                  return next;
                })
              }
              className={`absolute inset-0 h-full w-full object-cover object-center motion-safe:transition-opacity motion-safe:duration-500 ${visibilityClass}`}
            />
          );
        })}
      </div>

      {/* Cerulean hairline separating cockpit photography from the docked briefing card */}
      <div className="relative h-0.5 w-full overflow-hidden bg-slate-800" aria-hidden="true">
        {state.isAutoRotating ? (
          <div
            key={state.cycle}
            className={`h-full w-full bg-sky-400 origin-left rtl:origin-right ${
              progressActive ? 'scale-x-100 motion-safe:transition-transform motion-safe:ease-linear' : 'scale-x-0'
            }`}
            style={progressActive ? { transitionDuration: `${SPOTLIGHT_INTERVAL_MS}ms` } : undefined}
          />
        ) : (
          <div
            className="h-full w-full bg-sky-400 origin-left rtl:origin-right motion-safe:transition-transform motion-safe:duration-300"
            style={{ transform: `scaleX(${(state.activeIndex + 1) / slides.length})` }}
          />
        )}
      </div>

      {/* Docked briefing card (fixed min-height prevents CLS across slide changes) */}
      <figcaption className="border-t border-slate-800 bg-slate-950 px-4 py-3.5 sm:px-5 sm:py-4">
        <div className="flex min-h-[152px] sm:min-h-[136px] flex-col justify-between gap-2.5">
          {/* Active slide briefing copy */}
          <div aria-live={livePoliteness} aria-atomic="true" className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${TAG_ACCENT_CLASSES[activeSlide.accent]}`}
              >
                {activeSlide.id === 'google-reviews' && (
                  <span
                    className="inline-flex shrink-0 items-center gap-0.5"
                    dir="ltr"
                    aria-hidden="true"
                    data-spotlight-google-stars
                  >
                    {Array.from({ length: 5 }, (_, starIndex) => (
                      <Star
                        key={starIndex}
                        className="h-3 w-3 fill-amber-400 text-amber-400"
                      />
                    ))}
                  </span>
                )}
                <BidiText text={activeSlide.tag} />
              </span>
              <span
                dir="ltr"
                className="hidden sm:inline shrink-0 font-mono text-xs font-semibold tabular-nums tracking-wider text-slate-400"
              >
                {slideCounter}
              </span>
            </div>

            <p className="text-sm sm:text-base font-bold text-white leading-snug">
              <BidiText text={activeSlide.headline} />
            </p>
            <p className="text-sm text-slate-300 leading-relaxed">
              <BidiText text={activeSlide.subline} />
            </p>
          </div>

          {/* Action CTA (top row) & non-wrapping accessible carousel controls (bottom row) */}
          <div className="flex flex-col gap-1 border-t border-slate-800/70 pt-1">
            <div className="flex items-center">
              {activeSlide.external ? (
                <a
                  href={activeSlide.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={CTA_LINK_CLASS}
                >
                  <span>
                    <BidiText text={activeSlide.cta} />
                  </span>
                  <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="sr-only"> ({copy.controls.opensNewTab})</span>
                </a>
              ) : (
                <Link
                  href={activeSlide.preLocalized ? activeSlide.href : localHref(activeSlide.href)}
                  className={CTA_LINK_CLASS}
                >
                  <span>
                    <BidiText text={activeSlide.cta} />
                  </span>
                  <NextArrowIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
                </Link>
              )}
            </div>

            <div className="flex items-center justify-between gap-2">
              <span
                dir="ltr"
                className="sm:hidden shrink-0 font-mono text-xs font-semibold tabular-nums tracking-wider text-slate-400"
              >
                {slideCounter}
              </span>

              {/* 9 slide indicator pills with WCAG 2.2 AA (>=24px) 28x44 accessible hit wrappers */}
              <div className="hidden sm:flex flex-wrap items-center">
                {slides.map((slide, index) => {
                  const isActive = index === state.activeIndex;
                  const label = fillTemplate(copy.controls.goToSlide, {
                    index: index + 1,
                    total: slides.length,
                  });
                  return (
                    <button
                      key={slide.id}
                      type="button"
                      data-spotlight-dot
                      onClick={() => controller.goTo(index)}
                      aria-label={label}
                      aria-current={isActive ? 'true' : undefined}
                      className="group inline-flex min-h-[44px] min-w-[28px] items-center justify-center rounded-full px-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
                    >
                      <span
                        className={`block h-2 rounded-full motion-safe:transition-[width,background-color] motion-safe:duration-300 ${
                          isActive
                            ? 'w-5 bg-sky-400'
                            : 'w-2 bg-slate-700 group-hover:bg-sky-400'
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-0.5 shrink-0">
                {/* Pause / Play toggle */}
                <button
                  type="button"
                  onClick={() => controller.togglePause()}
                  aria-label={
                    state.isUserPaused
                      ? copy.controls.resumeRotation
                      : copy.controls.pauseRotation
                  }
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-slate-300 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
                >
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-slate-800 hover:border-sky-500/50 hover:bg-slate-800/60 transition-colors">
                    {state.isUserPaused ? (
                      <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </span>
                </button>

                {/* Previous slide */}
                <button
                  type="button"
                  onClick={() => controller.prev()}
                  aria-label={copy.controls.previousSlide}
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-slate-300 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
                >
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-slate-800 hover:border-sky-500/50 hover:bg-slate-800/60 transition-colors">
                    <PrevArrowIcon className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                </button>

                {/* Next slide */}
                <button
                  type="button"
                  onClick={() => controller.next()}
                  aria-label={copy.controls.nextSlide}
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-slate-300 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
                >
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-slate-800 hover:border-sky-500/50 hover:bg-slate-800/60 transition-colors">
                    <NextArrowIcon className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </figcaption>
    </figure>
  );
}
