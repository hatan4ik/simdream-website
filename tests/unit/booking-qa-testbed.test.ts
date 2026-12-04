import { spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { expected, violations, hm, qaDates, israelMinutes, toDate, toHm } from '../../scripts/booking-qa/oracle.mjs';

const DIR = join(process.cwd(), 'scripts/booking-qa');
const STAGING = 'https://headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com';

describe('booking QA oracle', () => {
  it('steps an empty Thursday by duration + 15 inside Wix hours', () => {
    const starts = expected('2026-12-17', 'pkg-captain-60', []).map(hm);
    expect(starts[0]).toBe('09:30');
    expect(starts[1]).toBe('10:45');
    expect(starts.at(-1)).toBe('22:00');
  });

  it('keeps 15 minutes of turnaround around a booking', () => {
    const booking = [{ s: 720, e: 780, svc: '4d52163a' }];
    const starts = expected('2026-12-17', 'pkg-captain-60', booking).map(hm);
    expect(starts).toContain('10:45');
    expect(starts).not.toContain('12:00');
    expect(starts).toContain('13:15');
    expect(violations('2026-12-17', 'pkg-captain-60', '13:05', booking)).not.toEqual([]);
  });

  it('offers the 45-minute promotion only Sunday to Tuesday', () => {
    expect(expected('2026-12-16', 'pkg-promo-45', [])).toEqual([]);
    expect(expected('2026-12-15', 'pkg-promo-45', []).map(hm)[0]).toBe('10:00');
  });

  it('reads Israel time in winter and in summer', () => {
    expect(israelMinutes('2026-12-17T10:00:00Z')).toBe(12 * 60);
    expect(israelMinutes('2027-07-01T10:00:00Z')).toBe(13 * 60);
  });

  it('builds an inclusive date range', () => {
    expect(qaDates('2026-12-30', '2027-01-02')).toEqual(['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']);
  });

  it('validates HH:MM times (accepting 24:00, rejecting 24:01+) and calendar YYYY-MM-DD dates', () => {
    expect(toHm('09:30')).toBe('09:30');
    expect(toHm('24:00')).toBe('24:00');
    expect(toHm('24:01')).toBeNull();
    expect(toHm('24:30')).toBeNull();
    expect(toHm('25:00')).toBeNull();
    expect(toHm('9:30')).toBeNull();
    expect(toDate('2026-12-17')).toBe('2026-12-17');
    expect(toDate('2026-12-9')).toBeNull();
    expect(toDate('2026-02-30')).toBeNull();
    expect(toDate('2026-13-01')).toBeNull();
  });

  it('sweep.mjs rejects mistyped dates/packages and refuses to overwrite corrupt JSON', () => {
    const dir = mkdtempSync(join(tmpdir(), 'booking-qa-sweep-'));
    try {
      const sweep = join(DIR, 'sweep.mjs');
      const out = join(dir, 'slots.json');

      const badDate = spawnSync(process.execPath, [sweep, out, '2026-12-9', 'pkg-captain-60'], { encoding: 'utf8' });
      expect(badDate.status).toBe(2);
      expect(badDate.stderr).toContain('invalid date');

      const badPkg = spawnSync(process.execPath, [sweep, out, '2026-12-17', 'captains-command-60'], { encoding: 'utf8' });
      expect(badPkg.status).toBe(2);
      expect(badPkg.stderr).toContain('unknown packageId');

      writeFileSync(out, '{corrupt json', 'utf8');
      const corrupt = spawnSync(process.execPath, [sweep, out, '2026-12-17', 'pkg-captain-60'], { encoding: 'utf8' });
      expect(corrupt.status).not.toBe(0);
      expect(readFileSync(out, 'utf8')).toBe('{corrupt json');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('booking QA testbed hygiene', () => {
  const files = readdirSync(DIR).filter((f) => /\.(mjs|ts|sh)$/.test(f));
  const plans = readdirSync(join(DIR, 'plans')).map((f) => join('plans', f));

  it.each(files)('%s talks to the staging host only', (f) => {
    const hosts = readFileSync(join(DIR, f), 'utf8').match(/https:\/\/[a-z0-9.-]+\.[a-z]+/g) ?? [];
    expect(hosts.filter((h) => h !== STAGING && h !== 'https://www.wixapis.com')).toEqual([]);
  });

  it.each([...files, ...plans])('%s carries no e-mail address or gift card code', (f) => {
    const text = readFileSync(join(DIR, f), 'utf8');
    expect(text).not.toMatch(/[\w.+-]+@[\w-]+\.[a-z]{2,}/i);
    expect(text).not.toMatch(/\b[A-Z0-9]{16}\b/);
  });
});
