import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BidiText } from '@/components/ui/BidiText';
import { createTtlCache } from '@/lib/cache/ttl-cache';
import {
  cn,
  extractErrorMessage,
  formatCurrency,
  formatDate,
} from '@/lib/utils';
import {
  emptyToUndefined as nonEmptyString,
  isRecord,
  parseMoneyNumber,
  parseNonNegativeIls,
} from '@/lib/wix/schemas';

describe('formatDate', () => {
  it('formats a YYYY-MM-DD date on its own calendar day, without a timezone shift', () => {
    expect(formatDate('2026-11-01')).toBe('Sun, 1 Nov 2026');
    expect(formatDate('2026-11-07')).toBe('Sat, 7 Nov 2026');
  });

  it('formats a full timestamp too', () => {
    expect(formatDate('2026-11-06T12:00:00')).toBe('Fri, 6 Nov 2026');
  });
});

describe('extractErrorMessage', () => {
  it.each([
    [new Error('Slot taken'), 'Slot taken'],
    [new Error(''), 'fallback'],
    ['Network down', 'Network down'],
    ['   ', 'fallback'],
    [{ message: 'not an Error' }, 'fallback'],
    [null, 'fallback'],
    [undefined, 'fallback'],
  ])('turns %j into %j', (error, expected) => {
    expect(extractErrorMessage(error, 'fallback')).toBe(expected);
  });
});

describe('formatCurrency', () => {
  it('formats whole shekels without decimals and preserves fractional agorot to match Wix Checkout', () => {
    const whole = formatCurrency(690);
    expect(whole).toContain('₪');
    expect(whole).toContain('690');
    expect(whole).not.toContain('.00');
    expect(whole).not.toContain('ILS');

    const fractional = formatCurrency(586.5);
    expect(fractional).toContain('₪');
    expect(fractional).toContain('586.50');
    expect(fractional).not.toContain('ILS');
  });

  it('formats dollars for the US price list', () => {
    expect(formatCurrency(70, 'USD')).toBe('$70');
    expect(formatCurrency(70.5, 'USD')).toBe('$70.50');
  });
});

describe('cn', () => {
  it('drops falsy classes and lets the later Tailwind utility win', () => {
    expect(cn('px-2 text-sm', false, undefined, 'px-4')).toBe('text-sm px-4');
  });
});

describe('BidiText', () => {
  it.each<[string, string[]]>([
    ['א׳–ש׳: 09:00–24:00', ['09:00–24:00']],
    ['פתוח כעת • היום 09:00 – 24:00', ['09:00 – 24:00']],
    ['مغلق حالياً • الحجز الإلكتروني متاح 24/7', ['24/7']],
    ['שדרוג חבילה 60m→90m במחיר ₪690→₪850', ['60m→90m', '₪690→₪850']],
    ['ترقية 60m→90m بسعر ₪690→₪850 مع خصم BRAVO15', ['60m→90m', '₪690→₪850', 'BRAVO15']],
    ['דירוג 4.9 ★ בקוד הטבה BRAVO15 באתר SimDream', ['4.9 ★', 'BRAVO15', 'SimDream']],
    ['تقييم 4.9 ★ على Google خلال ساعات 09:00–24:00 يومياً 24/7', ['4.9 ★', 'Google', '09:00–24:00', '24/7']],
  ])('isolates LTR tokens in %j', (text, tokens) => {
    const html = renderToStaticMarkup(React.createElement(BidiText, { text }));
    for (const token of tokens) {
      expect(html).toContain(`<bdi dir="ltr">${token}</bdi>`);
    }
  });
});

describe('createTtlCache', () => {
  afterEach(() => { vi.useRealTimers(); });

  it('drops stale-epoch getOrLoad results when epoch advances mid-load', async () => {
    let epoch = 1;
    const cache = createTtlCache<string, string>({ maxEntries: 4, ttlMs: 1_000, epoch: () => epoch });
    let resolveLoader!: (v: string) => void;
    const loader = vi.fn(() => new Promise<string>((r) => { resolveLoader = r; }));

    const pending = cache.getOrLoad('k', loader);
    epoch = 2; // epoch rotates while loader is in-flight
    resolveLoader('stale-val');
    expect(await pending).toBe('stale-val');
    expect(cache.get('k')).toBeUndefined();

    // Next load under epoch 2 caches normally, and drops once epoch advances again
    expect(await cache.getOrLoad('k', async () => 'fresh-val')).toBe('fresh-val');
    expect(cache.get('k')).toBe('fresh-val');
    epoch = 3;
    expect(cache.get('k')).toBeUndefined();
  });

  it('sweeps expired entries before FIFO maxEntries eviction', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-10T10:00:00.000Z'));
    const cache = createTtlCache<string, number>({ maxEntries: 2, ttlMs: 1_000 });

    cache.set('a', 1, { ttlMs: 100 });
    cache.set('b', 2, { ttlMs: 5_000 });
    vi.advanceTimersByTime(200); // 'a' expired, 'b' still live

    cache.set('c', 3); // sweeps expired 'a' instead of evicting live 'b'
    expect(cache.get('a')).toBeUndefined();
    expect(cache.get('b')).toBe(2);
    expect(cache.get('c')).toBe(3);

    // When all entries are fresh, FIFO evicts oldest ('b')
    cache.set('d', 4);
    expect(cache.get('b')).toBeUndefined();
    expect(cache.get('c')).toBe(3);
    expect(cache.get('d')).toBe(4);
  });

  it('supports ttlMs === Infinity and respects shouldCache: () => false', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-10T10:00:00.000Z'));
    const cache = createTtlCache<string, string>({ maxEntries: 2, ttlMs: Infinity });

    cache.set('forever', 'v1');
    vi.advanceTimersByTime(365 * 24 * 60 * 60 * 1_000);
    expect(cache.get('forever')).toBe('v1');

    const loader = vi.fn(async () => 'uncached');
    expect(await cache.getOrLoad('skip', loader, { shouldCache: () => false })).toBe('uncached');
    expect(cache.get('skip')).toBeUndefined();
    expect(await cache.getOrLoad('skip', loader, { shouldCache: () => false })).toBe('uncached');
    expect(loader).toHaveBeenCalledTimes(2);
  });
});

describe('lib/wix/schemas helpers', () => {
  it.each<[unknown, number | undefined]>([
    ['', undefined],
    ['   ', undefined],
    [NaN, undefined],
    [Infinity, undefined],
    [-Infinity, undefined],
    [-5, -5],
    [0, 0],
    ['0', 0],
    [{ amount: '0' }, 0],
    [{ amount: ' 42.5 ' }, 42.5],
    [{ amount: '' }, undefined],
    [{}, undefined],
    [null, undefined],
    [undefined, undefined],
  ])('parseMoneyNumber(%j) -> %j', (input, expected) => {
    expect(parseMoneyNumber(input)).toBe(expected);
  });

  it.each<[unknown, number | undefined, number | undefined]>([
    ['', undefined, undefined],
    ['   ', undefined, undefined],
    [NaN, undefined, undefined],
    [Infinity, undefined, undefined],
    [-5, undefined, undefined],
    [{ amount: '0' }, undefined, 0],
    [{ amount: '12.6' }, undefined, 13],
    [{ amount: '12.34' }, 100, 1234],
    ['5.5', 2, 11],
  ])('parseNonNegativeIls(%j, %j) -> %j', (input, multiplier, expected) => {
    expect(parseNonNegativeIls(input, multiplier)).toBe(expected);
  });

  it('guards plain objects with isRecord and trims strings with nonEmptyString', () => {
    expect(isRecord({})).toBe(true);
    expect(isRecord({ a: 1 })).toBe(true);
    for (const v of [null, undefined, [], ['a'], 'str', 42, true]) expect(isRecord(v)).toBe(false);

    expect(nonEmptyString('  hello  ')).toBe('hello');
    for (const v of ['', '   ', null, undefined, 0, {}, []]) expect(nonEmptyString(v)).toBeUndefined();
  });
});
