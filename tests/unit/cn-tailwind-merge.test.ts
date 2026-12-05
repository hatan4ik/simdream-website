import { describe, expect, it } from 'vitest';
import { buttonClassName } from '@/components/ui/Button';
import { cn } from '@/lib/utils';

describe('cn() Tailwind CSS v4 font-size and leading-* merge rules', () => {
  it('preserves preceding leading-* classes when a plain font-size class follows', () => {
    expect(cn('leading-[1.17648]', 'text-[17px]')).toBe('leading-[1.17648] text-[17px]');
    expect(cn('leading-6', 'text-lg')).toBe('leading-6 text-lg');
  });

  it('still allows font-size classes with a line-height modifier to override leading-*', () => {
    expect(cn('leading-6', 'text-lg/7')).toBe('text-lg/7');
  });

  it('preserves Apple button line-height across all Button sizes', () => {
    for (const size of ['sm', 'md', 'lg'] as const) {
      const classes = buttonClassName('primary', size);
      expect(classes).toContain('leading-[1.17648]');
    }
  });
});
