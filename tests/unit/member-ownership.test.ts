import assert from 'node:assert/strict';
import { test } from 'vitest';
import { normalizeMemberEmail } from '@/lib/auth/member-ownership';

test('normalizeMemberEmail trims whitespace and lowercases email addresses', () => {
  assert.equal(normalizeMemberEmail(' Pilot@Example.com '), 'pilot@example.com');
  assert.equal(normalizeMemberEmail('\tCAPTAIN@SIMDREAM.CO.IL\n'), 'captain@simdream.co.il');
});
