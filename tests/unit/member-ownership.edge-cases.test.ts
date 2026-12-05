import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { normalizeMemberEmail } from '@/lib/auth/member-ownership';

describe('normalizeMemberEmail', () => {
  it('is idempotent and produces lower-case, trimmed addresses', () => {
    fc.assert(
      fc.property(fc.string(), (email) => {
        const normalized = normalizeMemberEmail(email);
        expect(normalizeMemberEmail(normalized)).toBe(normalized);
        expect(normalized).toBe(normalized.trim());
        expect(normalized).toBe(normalized.toLowerCase());
      })
    );
  });
});
