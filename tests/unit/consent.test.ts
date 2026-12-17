import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { ConsentBanner } from '@/components/consent/ConsentBanner';
import { ConsentDialog } from '@/components/consent/ConsentDialog';
import { CONSENT_COPY } from '@/components/consent/consent-copy';
import { CONSENT_LINK_LABEL } from '@/components/consent/link-label';
import {
  CONSENT_CATEGORIES,
  CONSENT_CATEGORIES_IN_USE,
  CONSENT_RENEWAL_MONTHS,
  CONSENT_STORAGE_KEY,
  CONSENT_VERSION,
  consentExpiresAt,
  consentMode,
  createConsentRecord,
  createConsentStore,
  isCategoryAllowed,
  isConsentCurrent,
  optionalCategoriesInUse,
  parseCategoriesInUse,
  parseConsentRecord,
  serializeConsentRecord,
  type StorageLike,
} from '@/lib/consent';
import type { Language } from '@/lib/i18n/translations';
import { ALL_LANGUAGES, ARABIC_RE, HEBREW_RE, escapeHtml, renderInLanguage } from './_support/i18n-helpers';

const NOW = new Date('2026-11-11T10:00:00.000Z');
const ALL_CATEGORIES = ['necessary', 'preferences', 'analytics', 'marketing'] as const;

class MemoryStorage implements StorageLike {
  readonly data = new Map<string, string>();
  getItem(key: string) { return this.data.get(key) ?? null; }
  setItem(key: string, value: string) { this.data.set(key, value); }
  removeItem(key: string) { this.data.delete(key); }
}

function clock(start: string) {
  let current = new Date(start);
  return { now: () => current, set: (next: string) => { current = new Date(next); } };
}

const makeStore = (opts: Parameters<typeof createConsentStore>[0] = {}) => {
  const storage = opts.storage === undefined ? new MemoryStorage() : opts.storage;
  return { storage, store: createConsentStore({ categoriesInUse: ALL_CATEGORIES, ...opts, storage }) };
};

const banner = (language: Language, inUse?: Parameters<typeof ConsentBanner>[0]['inUse']) =>
  renderInLanguage(language, React.createElement(ConsentBanner, { inUse }));
const dialog = (language: Language, inUse?: Parameters<typeof ConsentDialog>[0]['inUse']) =>
  renderInLanguage(language, React.createElement(ConsentDialog, { inUse }));

function buttonClass(html: string, label: string): string {
  const match = new RegExp(`<button[^>]*class="([^"]*)"[^>]*>${label}</button>`).exec(html);
  if (!match) throw new Error(`No button labelled "${label}" in: ${html.slice(0, 300)}`);
  return match[1];
}

describe('consent record, renewal, gating & categories in use', () => {
  it('builds, round-trips, enforces necessary=true, gates categories, and parses categoriesInUse', () => {
    expect(CONSENT_CATEGORIES).toEqual(['necessary', 'preferences', 'analytics', 'marketing']);
    expect(CONSENT_RENEWAL_MONTHS).toBe(12);
    expect(CONSENT_CATEGORIES_IN_USE).toEqual(['necessary']);
    expect(optionalCategoriesInUse()).toEqual([]);
    expect(consentMode()).toBe('notice');
    expect(consentMode(['necessary', 'analytics'])).toBe('choice');
    expect(optionalCategoriesInUse(['necessary', 'marketing', 'analytics'])).toEqual(['analytics', 'marketing']);

    const record = createConsentRecord({ analytics: true }, NOW);
    expect(record).toEqual({
      version: CONSENT_VERSION,
      decidedAt: '2026-11-11T10:00:00.000Z',
      categories: { necessary: true, preferences: false, analytics: true, marketing: false },
    });
    const full = createConsentRecord({ preferences: true, marketing: true }, NOW);
    expect(parseConsentRecord(serializeConsentRecord(full))).toEqual(full);

    const tampered = JSON.stringify({
      version: 1, decidedAt: NOW.toISOString(),
      categories: { necessary: false, preferences: false, analytics: false, marketing: false },
    });
    expect(parseConsentRecord(tampered)?.categories.necessary).toBe(true);

    expect(isCategoryAllowed(null, 'necessary')).toBe(true);
    for (const c of ['preferences', 'analytics', 'marketing'] as const) expect(isCategoryAllowed(null, c)).toBe(false);
    expect([isCategoryAllowed(record, 'analytics'), isCategoryAllowed(record, 'marketing'), isCategoryAllowed(record, 'preferences')]).toEqual([true, false, false]);

    expect(parseCategoriesInUse(undefined)).toEqual(['necessary']);
    expect(parseCategoriesInUse('')).toEqual(['necessary']);
    expect(parseCategoriesInUse('analytics')).toEqual(['necessary', 'analytics']);
    expect(parseCategoriesInUse(' marketing , analytics ,bogus')).toEqual(['necessary', 'analytics', 'marketing']);
  });

  it.each([
    ['null', null], ['empty', ''], ['not JSON', '{oops'], ['a number', '42'], ['an array', '[]'],
    ['no version', JSON.stringify({ decidedAt: NOW.toISOString(), categories: {} })],
    ['a fractional version', JSON.stringify({ version: 1.5, decidedAt: NOW.toISOString(), categories: {} })],
    ['a bad date', JSON.stringify({ version: 1, decidedAt: 'yesterday', categories: {} })],
    ['missing categories', JSON.stringify({ version: 1, decidedAt: NOW.toISOString() })],
    ['a non-boolean category', JSON.stringify({ version: 1, decidedAt: NOW.toISOString(), categories: { preferences: 'yes', analytics: false, marketing: false } })],
  ])('treats %s as no decision', (_label, raw) => {
    expect(parseConsentRecord(raw)).toBeNull();
  });

  it('computes calendar-month renewal, version changes, custom rules, and clock-skewed records', () => {
    expect(consentExpiresAt(createConsentRecord({}, new Date('2026-02-28T12:00:00.000Z'))).toISOString()).toBe('2027-02-28T12:00:00.000Z');

    const decided = createConsentRecord({ analytics: true }, new Date('2026-01-15T09:00:00.000Z'));
    for (const [at, expected] of [
      ['2026-06-01T00:00:00.000Z', true],
      ['2027-01-15T08:59:59.999Z', true],
      ['2027-01-15T09:00:00.000Z', false],
      ['2028-01-01T00:00:00.000Z', false],
    ] as const) expect(isConsentCurrent(decided, new Date(at))).toBe(expected);

    const jan = createConsentRecord({}, new Date('2026-01-01T00:00:00.000Z'));
    expect(isConsentCurrent(jan, new Date('2026-05-01T00:00:00.000Z'), { renewalMonths: 3 })).toBe(false);
    expect(isConsentCurrent(jan, new Date('2026-03-01T00:00:00.000Z'), { renewalMonths: 3 })).toBe(true);

    const v1 = createConsentRecord({ analytics: true }, NOW, 1);
    expect([isConsentCurrent(v1, NOW, { version: 1 }), isConsentCurrent(v1, NOW, { version: 2 })]).toEqual([true, false]);

    const ahead = createConsentRecord({}, new Date('2030-01-01T00:00:00.000Z'));
    expect([isConsentCurrent(ahead, NOW), isConsentCurrent(ahead, new Date('2031-01-01T00:00:00.000Z'))]).toEqual([true, false]);
  });
});

describe('consent store', () => {
  it('starts undecided, persists acceptAll / rejectNonEssential / savePreferences, and clears cleanly', () => {
    const storage = new MemoryStorage();
    const { store } = makeStore({ storage });
    expect(store.getConsent()).toBeNull();
    expect([store.hasConsent('necessary'), store.hasConsent('analytics')]).toEqual([true, false]);

    store.acceptAll();
    expect([...storage.data.keys()]).toEqual([CONSENT_STORAGE_KEY]);
    expect(store.getConsent()).toBe(store.getConsent());
    const reloaded = makeStore({ storage }).store;
    expect([reloaded.hasConsent('analytics'), reloaded.hasConsent('marketing'), reloaded.hasConsent('preferences')]).toEqual([true, true, true]);

    store.rejectNonEssential();
    const afterReject = makeStore({ storage }).store;
    expect(afterReject.getConsent()).not.toBeNull();
    expect(afterReject.hasConsent('analytics')).toBe(false);

    store.savePreferences({ analytics: true });
    expect([store.hasConsent('analytics'), store.hasConsent('marketing')]).toEqual([true, false]);
    store.savePreferences({ marketing: true });
    expect([store.hasConsent('analytics'), store.hasConsent('marketing')]).toEqual([false, true]);

    store.clear();
    expect(store.getConsent()).toBeNull();
    expect(storage.data.size).toBe(0);
  });

  it('stamps withdrawal time, scopes consent to categoriesInUse, and supports notice acknowledge()', () => {
    const time = clock('2026-03-01T08:00:00.000Z');
    const { store } = makeStore({ now: time.now });
    const accepted = store.acceptAll();
    time.set('2026-04-02T09:30:00.000Z');
    const withdrawn = store.withdraw();
    expect([store.hasConsent('analytics'), store.hasConsent('marketing')]).toEqual([false, false]);
    expect(withdrawn.decidedAt).toBe('2026-04-02T09:30:00.000Z');
    expect(withdrawn.decidedAt).not.toBe(accepted.decidedAt);

    const scoped = makeStore({ categoriesInUse: ['necessary', 'analytics'] }).store;
    expect(scoped.acceptAll().categories).toEqual({ necessary: true, preferences: false, analytics: true, marketing: false });
    expect(scoped.savePreferences({ marketing: true, analytics: false }).categories).toEqual({ necessary: true, preferences: false, analytics: false, marketing: false });

    const shipped = createConsentStore({ storage: new MemoryStorage() });
    expect(shipped.acceptAll().categories).toEqual({ necessary: true, preferences: false, analytics: false, marketing: false });
    expect(shipped.hasConsent('analytics')).toBe(false);

    const ack = makeStore().store;
    const record = ack.acknowledge();
    expect(record.categories).toEqual({ necessary: true, preferences: false, analytics: false, marketing: false });
    expect(ack.getConsent()).toEqual(record);
  });

  it('expires decisions after 12 months, invalidates mismatched versions, and ignores corrupt storage', () => {
    const time = clock('2026-01-10T00:00:00.000Z');
    const { store } = makeStore({ now: time.now });
    store.acceptAll();
    time.set('2026-12-31T00:00:00.000Z');
    expect(store.hasConsent('analytics')).toBe(true);
    time.set('2027-01-10T00:00:00.000Z');
    expect(store.getConsent()).toBeNull();
    expect(store.hasConsent('analytics')).toBe(false);

    const versionStorage = new MemoryStorage();
    makeStore({ storage: versionStorage, version: 1 }).store.acceptAll();
    const next = makeStore({ storage: versionStorage, version: 2 }).store;
    expect([next.getConsent(), next.hasConsent('analytics')]).toEqual([null, false]);

    const corrupt = new MemoryStorage();
    corrupt.setItem(CONSENT_STORAGE_KEY, '{"version":1,"decidedAt":"nope"}');
    expect(makeStore({ storage: corrupt }).store.getConsent()).toBeNull();
  });

  it('notifies subscribers until unsubscribe and degrades cleanly when storage throws or is null', () => {
    const { store } = makeStore();
    const listener = vi.fn();
    const unsubscribe = store.subscribe(listener);
    store.acceptAll();
    store.withdraw();
    store.clear();
    expect(listener).toHaveBeenCalledTimes(3);
    unsubscribe();
    store.acceptAll();
    expect(listener).toHaveBeenCalledTimes(3);

    const blocked: StorageLike = {
      getItem: () => null,
      setItem: () => { throw new Error('QuotaExceededError'); },
      removeItem: () => undefined,
    };
    const fallback = makeStore({ storage: blocked }).store;
    expect(() => fallback.rejectNonEssential()).not.toThrow();
    expect(fallback.getConsent()).not.toBeNull();
    fallback.acceptAll();
    expect(fallback.hasConsent('analytics')).toBe(true);

    const memoryOnly = makeStore({ storage: null }).store;
    memoryOnly.acceptAll();
    expect(memoryOnly.hasConsent('marketing')).toBe(true);
    expect(parseConsentRecord(JSON.stringify(memoryOnly.getConsent()))).not.toBeNull();
  });
});

describe('consent copy, banner & dialog UI', () => {
  it.each(ALL_LANGUAGES)('renders complete, script-pure copy and notice/choice banners in %s', (language) => {
    const copy = CONSENT_COPY[language];
    const strings = [
      copy.bannerLabel, copy.noticeBody, copy.choiceTitle, copy.choiceBody, copy.gotIt, copy.acceptAll,
      copy.rejectNonEssential, copy.customize, copy.privacyPolicy, copy.dialogTitle, copy.dialogIntroNotice,
      copy.dialogIntroChoice, copy.close, copy.save, copy.alwaysOn, copy.on, copy.off, copy.notUsed,
      copy.storedHeading, CONSENT_LINK_LABEL[language],
      ...Object.values(copy.categories).flatMap((c) => [c.title, c.description]),
      ...copy.storedItems.flatMap((i) => [i.title, i.description]),
    ];
    expect(strings.every((text) => text.trim().length > 0)).toBe(true);
    expect(copy.storedItems).toHaveLength(CONSENT_COPY.en.storedItems.length);
    expect(copy.noticeBody.length).toBeGreaterThan(80);
    const serialized = JSON.stringify([copy, CONSENT_LINK_LABEL[language]]);
    if (language !== 'he') expect(HEBREW_RE.test(serialized)).toBe(false);
    if (language !== 'ar') expect(ARABIC_RE.test(serialized)).toBe(false);

    const noticeHtml = banner(language);
    expect(noticeHtml).toContain('data-consent-mode="notice"');
    expect(noticeHtml).toContain(`aria-label="${escapeHtml(copy.bannerLabel)}"`);
    expect(noticeHtml).toContain(escapeHtml(copy.noticeBody));
    expect(noticeHtml).toContain(`>${copy.gotIt}</button>`);
    expect(noticeHtml).toContain(`>${CONSENT_LINK_LABEL[language]}</button>`);
    expect(noticeHtml).toContain('href="/privacy-policy"');
    expect(noticeHtml).not.toContain(copy.acceptAll);
    expect(noticeHtml).not.toContain('role="switch"');

    const choiceHtml = banner(language, ['necessary', 'analytics']);
    expect(choiceHtml).toContain('data-consent-mode="choice"');
    expect(choiceHtml).toContain(escapeHtml(copy.choiceBody));
    expect(buttonClass(choiceHtml, copy.acceptAll)).toBe(buttonClass(choiceHtml, copy.rejectNonEssential));
    expect(choiceHtml).toContain(`>${copy.customize}</button>`);
    expect(choiceHtml).not.toContain(`>${copy.gotIt}</button>`);
  });

  it('renders notice and choice dialogs with semantic <dialog>, accurate stored items, and unchecked optional switches', () => {
    expect(CONSENT_CATEGORIES_IN_USE.every((c) => c === 'necessary')).toBe(true);

    const noticeDialog = dialog('en');
    expect(noticeDialog).toContain('<dialog');
    expect(noticeDialog).not.toContain('role="dialog"');
    expect(noticeDialog).toContain('aria-labelledby="consent-dialog-title"');
    expect(noticeDialog).not.toContain('role="switch"');
    for (const item of CONSENT_COPY.en.storedItems) expect(noticeDialog).toContain(item.title);
    expect(noticeDialog.match(/Not used on this site/g)).toHaveLength(3);
    expect(noticeDialog).toContain('Always on');

    const choiceDialog = dialog('en', ['necessary', 'analytics']);
    expect(choiceDialog.match(/role="switch"/g)).toHaveLength(1);
    const switches = choiceDialog.match(/<input[^>]*role="switch"[^>]*>/g) ?? [];
    expect(switches).toHaveLength(1);
    expect(switches.some((tag) => / checked=""/.test(tag))).toBe(false);
    expect(choiceDialog.match(/Not used on this site/g)).toHaveLength(2);
    expect(buttonClass(choiceDialog, 'Accept all')).toBe(buttonClass(choiceDialog, 'Reject non-essential'));
  });
});
