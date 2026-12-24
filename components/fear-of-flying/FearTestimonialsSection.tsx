'use client';

import React, { useId, useState } from 'react';
import { ExternalLink, MessageSquareQuote, Star, X, ZoomIn } from 'lucide-react';
import { buttonClassName } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { FACILITY_INFO } from '@/lib/config/facility-info';
import { MODAL_SHELL, useNativeModal } from '@/lib/ui/use-native-modal';
import type { FearTestimonialId, FearTestimonialItem, FearTestimonialsCopy } from './fear-copy-types';

interface TestimonialMediaAsset {
  readonly src: string;
  readonly width: number;
  readonly height: number;
}

const TESTIMONIAL_MEDIA: Readonly<Record<FearTestimonialId, TestimonialMediaAsset>> = {
  'rafael-balaish': {
    src: '/media/fear-of-flying/review-rafael-balaish.webp',
    width: 879,
    height: 545,
  },
  'limor-samai': {
    src: '/media/fear-of-flying/review-limor-samai.webp',
    width: 879,
    height: 625,
  },
  'natan-schwartz': {
    src: '/media/fear-of-flying/review-natan-schwartz.webp',
    width: 879,
    height: 615,
  },
};

const FIVE_STARS = [0, 1, 2, 3, 4] as const;

interface ReviewScreenshotDialogProps {
  item: FearTestimonialItem;
  copy: FearTestimonialsCopy;
  onClose: () => void;
}

function ReviewScreenshotDialog({ item, copy, onClose }: ReviewScreenshotDialogProps) {
  const titleId = useId();
  const { dialogRef, requestClose, lightDismissPointerDown, lightDismiss } = useNativeModal(onClose);
  const media = TESTIMONIAL_MEDIA[item.id];

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby={titleId}
      data-testid="fof-review-lightbox"
      className={`${MODAL_SHELL} items-center justify-center bg-slate-950/80 p-4 px-safe-area-4 pb-safe-area-4 backdrop-blur-sm`}
      onPointerDown={lightDismissPointerDown}
      onClick={lightDismiss}
    >
      <div className="max-h-[90svh] w-full max-w-xl space-y-4 overflow-y-auto overscroll-contain rounded-2xl border border-slate-700 bg-slate-900 p-5 sm:p-6 text-start shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-3.5">
          <div className="space-y-1 min-w-0">
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-xs font-mono font-medium text-emerald-400">
              {copy.verifiedSource}
            </span>
            <h2 id={titleId} className="text-lg sm:text-xl font-bold text-white leading-snug">
              {item.author}
            </h2>
          </div>
          <button
            type="button"
            onClick={requestClose}
            aria-label={copy.closeDialog}
            className="h-11 w-11 inline-flex items-center justify-center shrink-0 rounded-lg border border-slate-700 bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 transition-colors"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="overflow-hidden rounded-xl border border-slate-700">
          {/* Local static WebP under public/media; unoptimized Next config uses standard img with explicit dimensions. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={media.src}
            alt={item.screenshotAlt}
            width={media.width}
            height={media.height}
            decoding="async"
            className="block w-full h-auto"
          />
        </div>

        <blockquote className="text-sm text-slate-200 leading-relaxed">
          {item.quote}
        </blockquote>

        <p className="text-xs text-slate-400 leading-relaxed">{copy.screenshotDialogNote}</p>
      </div>
    </dialog>
  );
}

interface FearTestimonialsSectionProps {
  copy: FearTestimonialsCopy;
}

export function FearTestimonialsSection({ copy }: FearTestimonialsSectionProps) {
  const [activeItem, setActiveItem] = useState<FearTestimonialItem | null>(null);

  return (
    <section id="reviews" aria-labelledby="fof-reviews-title" className="space-y-8 scroll-mt-24">
      <div className="text-center max-w-3xl mx-auto space-y-3">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-xs font-mono text-emerald-400 font-medium">
          <MessageSquareQuote className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
          <span>{copy.eyebrow}</span>
        </span>
        <h2 id="fof-reviews-title" className="text-2xl sm:text-3xl font-bold text-white">
          {copy.title}
        </h2>
        <p className="text-slate-300 text-sm sm:text-base leading-relaxed">{copy.subtitle}</p>
      </div>

      <ul
        data-testid="fof-testimonials-list"
        className="grid grid-cols-1 md:grid-cols-3 gap-5 items-stretch list-none p-0 m-0"
      >
        {copy.items.map((item) => {
          const media = TESTIMONIAL_MEDIA[item.id];
          return (
            <li key={item.id} className="flex">
              <Card className="w-full p-5 sm:p-6 flex flex-col justify-between gap-5 sd-card-lift">
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div
                      role="img"
                      aria-label={copy.fiveStarsLabel}
                      className="inline-flex items-center gap-0.5 text-amber-400"
                    >
                      {FIVE_STARS.map((starIndex) => (
                        <Star
                          key={starIndex}
                          className="w-4 h-4 fill-amber-400 text-amber-400"
                          aria-hidden="true"
                        />
                      ))}
                    </div>
                    <span className="text-xs font-mono font-medium text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-2.5 py-0.5 rounded-full">
                      {copy.verifiedSource}
                    </span>
                  </div>

                  <blockquote className="text-sm sm:text-base text-slate-200 leading-relaxed">
                    {item.quote}
                  </blockquote>
                </div>

                <div className="space-y-3.5 pt-3 border-t border-slate-800/80">
                  <p className="text-sm font-semibold text-white">{item.author}</p>

                  <button
                    type="button"
                    onClick={() => setActiveItem(item)}
                    aria-label={`${copy.viewScreenshot} — ${item.author}`}
                    data-testid={`fof-review-screenshot-${item.id}`}
                    className="group w-full text-start rounded-xl border border-slate-800 bg-slate-950/70 p-2 space-y-2 hover:border-sky-500/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 transition-colors cursor-pointer"
                  >
                    <div className="overflow-hidden rounded-lg border border-slate-800/80">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={media.src}
                        alt=""
                        aria-hidden="true"
                        width={media.width}
                        height={media.height}
                        loading="lazy"
                        decoding="async"
                        className="block w-full h-auto transition-transform duration-200 group-hover:scale-[1.02]"
                      />
                    </div>
                    <span className="flex items-center justify-center gap-1.5 min-h-8 text-xs font-medium text-sky-300 group-hover:text-sky-200">
                      <ZoomIn className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{copy.viewScreenshot}</span>
                    </span>
                  </button>
                </div>
              </Card>
            </li>
          );
        })}
      </ul>

      <div className="flex justify-center">
        <a
          href={FACILITY_INFO.googleReviewsDirectUrl}
          target="_blank"
          rel="noopener noreferrer"
          data-ui-control="button"
          data-button-variant="outline"
          className={buttonClassName('outline', 'md')}
        >
          <span>{copy.allReviewsCta}</span>
          <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
        </a>
      </div>

      {activeItem && (
        <ReviewScreenshotDialog
          item={activeItem}
          copy={copy}
          onClose={() => setActiveItem(null)}
        />
      )}
    </section>
  );
}
