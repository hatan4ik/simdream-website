import { describe, expect, it } from 'vitest';
import {
  cn,
  extractErrorMessage,
  formatCurrency,
  formatDate,
} from '@/lib/utils';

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
