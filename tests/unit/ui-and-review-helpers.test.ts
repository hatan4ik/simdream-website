import type React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  formatReviewDate,
  isReviewLanguage,
  REVIEW_LANGUAGES,
  reviewDirection,
  resolveReviewNoun,
  type ReviewNouns,
} from '@/lib/reviews/review-language';
import { getReactHookHarness, wrapReactWithHookHarness } from './_support/react-hook-harness';

async function withMockedReact<T>(fn: (ctx: {
  harness: ReturnType<typeof getReactHookHarness>;
  mountEffects: () => Array<() => void>;
}) => Promise<T>): Promise<T> {
  const harness = getReactHookHarness();
  harness.reset();
  harness.active = true;
  vi.resetModules();
  vi.doMock('react', async () => wrapReactWithHookHarness(await vi.importActual<typeof React>('react')));
  const mountEffects = () => {
    const cleanups: Array<() => void> = [];
    for (const effect of harness.effects) {
      const cleanup = effect.cb();
      if (typeof cleanup === 'function') cleanups.push(cleanup);
    }
    return cleanups;
  };
  try {
    return await fn({ harness, mountEffects });
  } finally {
    harness.reset();
    vi.doUnmock('react');
    vi.resetModules();
  }
}

describe('useCopyToClipboard', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('tracks multi-target copiedKey, expires after resetMs, supports reset(), and handles empty/missing/rejected clipboard', async () => {
    vi.useFakeTimers();
    await withMockedReact(async ({ harness, mountEffects }) => {
      const { useCopyToClipboard } = await import('@/lib/ui/use-copy-to-clipboard');

      const writeText = vi.fn<(_text: string) => Promise<void>>().mockResolvedValue(undefined);
      vi.stubGlobal('navigator', { clipboard: { writeText } });

      const render = (resetMs?: number) => {
        harness.beginRender();
        return useCopyToClipboard(resetMs);
      };

      const initial = render(1_500);
      const cleanups = mountEffects();
      expect(initial.copied).toBe(false);
      expect(initial.copiedKey).toBeNull();

      // Empty text short-circuits without calling writeText
      expect(await initial.copy('')).toBe(false);
      expect(writeText).not.toHaveBeenCalled();

      // Multi-target keys
      expect(await initial.copy('alpha-value', 'btn-a')).toBe(true);
      expect(writeText).toHaveBeenLastCalledWith('alpha-value');
      expect(render(1_500)).toMatchObject({ copied: true, copiedKey: 'btn-a' });

      expect(await render(1_500).copy('beta-value', 'btn-b')).toBe(true);
      expect(render(1_500)).toMatchObject({ copied: true, copiedKey: 'btn-b' });

      // Expiry clears copiedKey
      vi.advanceTimersByTime(1_500);
      expect(render(1_500)).toMatchObject({ copied: false, copiedKey: null });

      // Explicit reset clears copiedKey and cancels timer
      expect(await render(1_500).copy('gamma-value')).toBe(true);
      expect(render(1_500)).toMatchObject({ copied: true, copiedKey: 'gamma-value' });
      render(1_500).reset();
      expect(render(1_500)).toMatchObject({ copied: false, copiedKey: null });

      // Rejected writeText returns false without setting copiedKey
      writeText.mockRejectedValueOnce(new Error('permission denied'));
      expect(await render(1_500).copy('fail-value', 'btn-fail')).toBe(false);
      expect(render(1_500)).toMatchObject({ copied: false, copiedKey: null });

      // Missing navigator.clipboard returns false
      vi.stubGlobal('navigator', {});
      expect(await render(1_500).copy('no-clip')).toBe(false);

      // Unmount clears an active timer
      vi.stubGlobal('navigator', { clipboard: { writeText } });
      expect(await render(5_000).copy('pending-timer', 'btn-timer')).toBe(true);
      expect(vi.getTimerCount()).toBe(1);
      for (const cleanup of cleanups) cleanup();
      expect(vi.getTimerCount()).toBe(0);
    });
  });

  it('guards against post-unmount state updates and timer leaks when writeText resolves after unmount', async () => {
    vi.useFakeTimers();
    await withMockedReact(async ({ harness, mountEffects }) => {
      const { useCopyToClipboard } = await import('@/lib/ui/use-copy-to-clipboard');

      let resolveCopy!: () => void;
      const writeText = vi.fn(() => new Promise<void>((resolve) => { resolveCopy = resolve; }));
      vi.stubGlobal('navigator', { clipboard: { writeText } });

      const render = () => {
        harness.beginRender();
        return useCopyToClipboard(2_500);
      };

      const hook = render();
      const cleanups = mountEffects();

      const pending = hook.copy('late-value', 'btn-late');
      // Unmount before writeText resolves
      for (const cleanup of cleanups) cleanup();
      resolveCopy();

      expect(await pending).toBe(true);
      expect(vi.getTimerCount()).toBe(0);
      expect(render()).toMatchObject({ copied: false, copiedKey: null });
    });
  });
});

describe('review-language', () => {
  it('inflects review nouns across RU, AR, HE, and EN plural rules', () => {
    const ruNouns: ReviewNouns = { zero: 'отзывов', one: 'отзыв', two: 'отзыва', few: 'отзыва', many: 'отзывов', other: 'отзыва' };
    expect(resolveReviewNoun('ru', 1, ruNouns)).toBe('отзыв');
    expect(resolveReviewNoun('ru', 2, ruNouns)).toBe('отзыва');
    expect(resolveReviewNoun('ru', 5, ruNouns)).toBe('отзывов');
    expect(resolveReviewNoun('ru', 21, ruNouns)).toBe('отзыв');

    const arNouns: ReviewNouns = { zero: 'تقييمات', one: 'تقييم', two: 'تقييمان', few: 'تقييمات', many: 'تقييماً', other: 'تقييم' };
    expect(resolveReviewNoun('ar', 0, arNouns)).toBe('تقييمات');
    expect(resolveReviewNoun('ar', 1, arNouns)).toBe('تقييم');
    expect(resolveReviewNoun('ar', 2, arNouns)).toBe('تقييمان');
    expect(resolveReviewNoun('ar', 3, arNouns)).toBe('تقييمات');
    expect(resolveReviewNoun('ar', 11, arNouns)).toBe('تقييماً');
    expect(resolveReviewNoun('ar', 100, arNouns)).toBe('تقييم');

    const heNouns: ReviewNouns = { zero: 'ביקורות', one: 'ביקורת', two: 'ביקורות', few: 'ביקורות', many: 'ביקורות', other: 'ביקורות' };
    expect(resolveReviewNoun('he', 1, heNouns)).toBe('ביקורת');
    expect(resolveReviewNoun('he', 5, heNouns)).toBe('ביקורות');

    const enNouns: ReviewNouns = { zero: 'reviews', one: 'review', two: 'reviews', few: 'reviews', many: 'reviews', other: 'reviews' };
    expect(resolveReviewNoun('en', 1, enNouns)).toBe('review');
    expect(resolveReviewNoun('en', 0, enNouns)).toBe('reviews');
    expect(resolveReviewNoun('en', 42, enNouns)).toBe('reviews');
  });

  it('validates review languages, resolves text direction, and formats dates in Israel timezone', () => {
    for (const lang of REVIEW_LANGUAGES) {
      expect(isReviewLanguage(lang)).toBe(true);
      expect(reviewDirection(lang)).toBe(lang === 'he' || lang === 'ar' ? 'rtl' : 'ltr');
    }
    expect(isReviewLanguage('pt')).toBe(false);
    expect(isReviewLanguage(null)).toBe(false);
    expect(isReviewLanguage(123)).toBe(false);

    // 2026-11-03T23:30:00Z is already 2026-11-04 in Asia/Jerusalem (UTC+2)
    expect(formatReviewDate('2026-11-03T23:30:00Z', 'en')).toBe('4 Nov 2026');
    expect(formatReviewDate('2026-11-03T23:30:00Z', 'en')).toBe(formatReviewDate('2026-11-03T23:30:00Z', 'en'));
    expect(formatReviewDate('not-a-date', 'en')).toBe('');
    expect(formatReviewDate('', 'he')).toBe('');
  });
});

describe('useNativeModal', () => {
  it('calls showModal() on mount, forwards close event to onClose, cleans up silently on unmount, and handles requestClose() fallbacks', async () => {
    await withMockedReact(async ({ harness, mountEffects }) => {
      const { useNativeModal } = await import('@/lib/ui/use-native-modal');

      const listeners = new Map<string, Set<() => void>>();
      const dialog = {
        open: false,
        showModal: vi.fn(() => { dialog.open = true; }),
        close: vi.fn(() => {
          if (!dialog.open) return;
          dialog.open = false;
          for (const listener of listeners.get('close') ?? []) listener();
        }),
        addEventListener: vi.fn((type: string, cb: () => void) => {
          const set = listeners.get(type) ?? new Set<() => void>();
          set.add(cb);
          listeners.set(type, set);
        }),
        removeEventListener: vi.fn((type: string, cb: () => void) => {
          listeners.get(type)?.delete(cb);
        }),
      };

      const onClose = vi.fn();
      harness.beginRender();
      const modal = useNativeModal(onClose);
      modal.dialogRef.current = dialog as unknown as HTMLDialogElement;

      const cleanups = mountEffects();
      expect(dialog.showModal).toHaveBeenCalledTimes(1);
      expect(dialog.open).toBe(true);
      expect(dialog.addEventListener).toHaveBeenCalledWith('close', expect.any(Function));

      // Native close event fires onClose
      for (const listener of listeners.get('close') ?? []) listener();
      expect(onClose).toHaveBeenCalledTimes(1);

      // requestClose while open delegates to dialog.close() (which fires 'close')
      modal.requestClose();
      expect(dialog.close).toHaveBeenCalledTimes(1);
      expect(onClose).toHaveBeenCalledTimes(2);

      // requestClose while already closed calls onClose directly
      modal.requestClose();
      expect(dialog.close).toHaveBeenCalledTimes(1);
      expect(onClose).toHaveBeenCalledTimes(3);

      // requestClose with null ref calls onClose directly
      modal.dialogRef.current = null;
      modal.requestClose();
      expect(onClose).toHaveBeenCalledTimes(4);

      // Unmount removes listener and closes silently without invoking onClose
      modal.dialogRef.current = dialog as unknown as HTMLDialogElement;
      dialog.open = true;
      for (const cleanup of cleanups) cleanup();
      expect(dialog.removeEventListener).toHaveBeenCalledWith('close', expect.any(Function));
      expect(dialog.open).toBe(false);
      expect(onClose).toHaveBeenCalledTimes(4);
    });
  });
});
