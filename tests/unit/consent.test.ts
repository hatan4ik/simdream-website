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

// ---------------------------------------------------------------------------
// Consent record, versioning, renewal, and category gating
// ---------------------------------------------------------------------------

const NOW = new Date('2026-11-11T10:00:00.000Z');

describe('consent record', () => {
  it('has four categories, necessary first', () => {
    expect(CONSENT_CATEGORIES).toEqual(['necessary', 'preferences', 'analytics', 'marketing']);
  });

  it('builds a versioned record where necessary is always on and optional categories default to off', () => {
    const record = createConsentRecord({ analytics: true }, NOW);
    expect(record).toEqual({
      version: CONSENT_VERSION,
      decidedAt: '2026-11-11T10:00:00.000Z',
      categories: { necessary: true, preferences: false, analytics: true, marketing: false },
    });
  });

  it('round-trips through its serialized form', () => {
    const record = createConsentRecord({ preferences: true, marketing: true }, NOW);
    expect(parseConsentRecord(serializeConsentRecord(record))).toEqual(record);
  });

  it('forces necessary on even if a stored record says otherwise', () => {
    const tampered = JSON.stringify({
      version: 1,
      decidedAt: NOW.toISOString(),
      categories: { necessary: false, preferences: false, analytics: false, marketing: false },
    });
    expect(parseConsentRecord(tampered)?.categories.necessary).toBe(true);
  });

  it.each([
    ['null', null],
    ['empty', ''],
    ['not JSON', '{oops'],
    ['a number', '42'],
    ['an array', '[]'],
    ['no version', JSON.stringify({ decidedAt: NOW.toISOString(), categories: {} })],
    ['a fractional version', JSON.stringify({ version: 1.5, decidedAt: NOW.toISOString(), categories: {} })],
    ['a bad date', JSON.stringify({ version: 1, decidedAt: 'yesterday', categories: {} })],
    ['missing categories', JSON.stringify({ version: 1, decidedAt: NOW.toISOString() })],
    [
      'a non-boolean category',
      JSON.stringify({
        version: 1,
        decidedAt: NOW.toISOString(),
        categories: { preferences: 'yes', analytics: false, marketing: false },
      }),
    ],
  ])('treats %s as no decision', (_label, raw) => {
    expect(parseConsentRecord(raw)).toBeNull();
  });
});

describe('versioning and renewal', () => {
  it('renews after 12 months by default (documented constant)', () => {
    expect(CONSENT_RENEWAL_MONTHS).toBe(12);
  });

  it('counts the renewal period in calendar months from the decision', () => {
    const record = createConsentRecord({}, new Date('2026-02-28T12:00:00.000Z'));
    expect(consentExpiresAt(record).toISOString()).toBe('2027-02-28T12:00:00.000Z');
  });

  it('is current inside the period, expired at the boundary and after it', () => {
    const decided = new Date('2026-01-15T09:00:00.000Z');
    const record = createConsentRecord({ analytics: true }, decided);
    expect(isConsentCurrent(record, new Date('2026-06-01T00:00:00.000Z'))).toBe(true);
    expect(isConsentCurrent(record, new Date('2027-01-15T08:59:59.999Z'))).toBe(true);
    expect(isConsentCurrent(record, new Date('2027-01-15T09:00:00.000Z'))).toBe(false);
    expect(isConsentCurrent(record, new Date('2028-01-01T00:00:00.000Z'))).toBe(false);
  });

  it('honours a shorter renewal period passed as a rule', () => {
    const record = createConsentRecord({}, new Date('2026-01-01T00:00:00.000Z'));
    expect(isConsentCurrent(record, new Date('2026-05-01T00:00:00.000Z'), { renewalMonths: 3 })).toBe(false);
    expect(isConsentCurrent(record, new Date('2026-03-01T00:00:00.000Z'), { renewalMonths: 3 })).toBe(true);
  });

  it('asks again when the consent version changes', () => {
    const record = createConsentRecord({ analytics: true }, NOW, 1);
    expect(isConsentCurrent(record, NOW, { version: 1 })).toBe(true);
    expect(isConsentCurrent(record, NOW, { version: 2 })).toBe(false);
  });

  it('counts a decision stamped ahead of the clock as current (clock skew, or a test that freezes time in the past)', () => {
    const ahead = createConsentRecord({}, new Date('2030-01-01T00:00:00.000Z'));
    expect(isConsentCurrent(ahead, NOW)).toBe(true);
    // ... and it still renews 12 months after the date it carries.
    expect(isConsentCurrent(ahead, new Date('2031-01-01T00:00:00.000Z'))).toBe(false);
  });
});

describe('category gating', () => {
  it('always allows necessary, even with no record', () => {
    expect(isCategoryAllowed(null, 'necessary')).toBe(true);
  });

  it('denies every optional category without a record', () => {
    for (const category of ['preferences', 'analytics', 'marketing'] as const) {
      expect(isCategoryAllowed(null, category)).toBe(false);
    }
  });

  it('allows exactly what the record says', () => {
    const record = createConsentRecord({ analytics: true }, NOW);
    expect(isCategoryAllowed(record, 'analytics')).toBe(true);
    expect(isCategoryAllowed(record, 'marketing')).toBe(false);
    expect(isCategoryAllowed(record, 'preferences')).toBe(false);
  });
});

describe('what the banner offers', () => {
  it('uses only the necessary category today, so the banner is an informational notice', () => {
    expect(CONSENT_CATEGORIES_IN_USE).toEqual(['necessary']);
    expect(optionalCategoriesInUse()).toEqual([]);
    expect(consentMode()).toBe('notice');
  });

  it('becomes a real choice as soon as one optional category is in use', () => {
    expect(consentMode(['necessary', 'analytics'])).toBe('choice');
    expect(optionalCategoriesInUse(['necessary', 'marketing', 'analytics'])).toEqual(['analytics', 'marketing']);
  });
});

// ---------------------------------------------------------------------------
// Consent store persistence & subscription
// ---------------------------------------------------------------------------

/** A site that uses every optional category, so the tests can exercise all of them. */
const ALL_CATEGORIES = ['necessary', 'preferences', 'analytics', 'marketing'] as const;

class MemoryStorage implements StorageLike {
  readonly data = new Map<string, string>();
  getItem(key: string) {
    return this.data.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.data.set(key, value);
  }
  removeItem(key: string) {
    this.data.delete(key);
  }
}

function clock(start: string) {
  let current = new Date(start);
  return {
    now: () => current,
    set(next: string) {
      current = new Date(next);
    },
  };
}

const makeStore = (opts: Parameters<typeof createConsentStore>[0] = {}) => {
  const storage = opts.storage === undefined ? new MemoryStorage() : opts.storage;
  return {
    storage,
    store: createConsentStore({ categoriesInUse: ALL_CATEGORIES, ...opts, storage }),
  };
};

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
    expect([reloaded.hasConsent('analytics'), reloaded.hasConsent('marketing'), reloaded.hasConsent('preferences')]).toEqual([
      true,
      true,
      true,
    ]);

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
    expect(scoped.savePreferences({ marketing: true, analytics: false }).categories).toEqual({
      necessary: true,
      preferences: false,
      analytics: false,
      marketing: false,
    });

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
    expect(next.getConsent()).toBeNull();
    expect(next.hasConsent('analytics')).toBe(false);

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

// ---------------------------------------------------------------------------
// Consent banner & dialog UI
// ---------------------------------------------------------------------------

const banner = (language: Language, inUse?: Parameters<typeof ConsentBanner>[0]['inUse']) =>
  renderInLanguage(language, React.createElement(ConsentBanner, { inUse }));
const dialog = (language: Language, inUse?: Parameters<typeof ConsentDialog>[0]['inUse']) =>
  renderInLanguage(language, React.createElement(ConsentDialog, { inUse }));

/** The class attribute of the button whose label is `label`. */
function buttonClass(html: string, label: string): string {
  const match = new RegExp(`<button[^>]*class="([^"]*)"[^>]*>${label}</button>`).exec(html);
  if (!match) throw new Error(`No button labelled "${label}" in: ${html.slice(0, 300)}`);
  return match[1];
}

describe('categories in use', () => {
  it('uses nothing optional in the shipped configuration', () => {
    expect(CONSENT_CATEGORIES_IN_USE).toEqual(['necessary']);
  });

  it('reads a comma-separated list, always keeps necessary, ignores unknown names', () => {
    expect(parseCategoriesInUse(undefined)).toEqual(['necessary']);
    expect(parseCategoriesInUse('')).toEqual(['necessary']);
    expect(parseCategoriesInUse('analytics')).toEqual(['necessary', 'analytics']);
    expect(parseCategoriesInUse(' marketing , analytics ,bogus')).toEqual(['necessary', 'analytics', 'marketing']);
  });
});

describe('consent copy', () => {
  it.each(ALL_LANGUAGES)('is complete and script-pure in %s', (language) => {
    const copy = CONSENT_COPY[language];
    const strings = [
      copy.bannerLabel,
      copy.noticeBody,
      copy.choiceTitle,
      copy.choiceBody,
      copy.gotIt,
      copy.acceptAll,
      copy.rejectNonEssential,
      copy.customize,
      copy.privacyPolicy,
      copy.dialogTitle,
      copy.dialogIntroNotice,
      copy.dialogIntroChoice,
      copy.close,
      copy.save,
      copy.alwaysOn,
      copy.on,
      copy.off,
      copy.notUsed,
      copy.storedHeading,
      CONSENT_LINK_LABEL[language],
      ...Object.values(copy.categories).flatMap((category) => [category.title, category.description]),
      ...copy.storedItems.flatMap((item) => [item.title, item.description]),
    ];
    expect(strings.every((text) => text.trim().length > 0)).toBe(true);
    expect(copy.storedItems).toHaveLength(CONSENT_COPY.en.storedItems.length);
    const serialized = JSON.stringify([CONSENT_COPY[language], CONSENT_LINK_LABEL[language]]);
    if (language !== 'he') expect(HEBREW_RE.test(serialized)).toBe(false);
    if (language !== 'ar') expect(ARABIC_RE.test(serialized)).toBe(false);
  });

  it('says plainly that no advertising or analytics cookies are used, in every language', () => {
    expect(CONSENT_CATEGORIES_IN_USE.every((category) => category === 'necessary')).toBe(true);
    for (const language of ALL_LANGUAGES) expect(CONSENT_COPY[language].noticeBody.length).toBeGreaterThan(80);
  });
});

describe('informational notice (nothing optional in use)', () => {
  it.each(ALL_LANGUAGES)('renders one "Got it", a settings link and no toggles in %s', (language) => {
    const html = banner(language);
    const copy = CONSENT_COPY[language];
    expect(html).toContain('data-consent-mode="notice"');
    expect(html).toContain(`aria-label="${escapeHtml(copy.bannerLabel)}"`);
    expect(html).toContain(escapeHtml(copy.noticeBody));
    expect(html).toContain(`>${copy.gotIt}</button>`);
    expect(html).toContain(`>${CONSENT_LINK_LABEL[language]}</button>`);
    expect(html).toContain('href="/privacy-policy"');
    expect(html).not.toContain(copy.acceptAll);
    expect(html).not.toContain('role="switch"');
  });

  it('lists what is stored, with no switch, and marks analytics and marketing as not used', () => {
    const html = dialog('en');
    expect(html).toContain('<dialog');
    expect(html).not.toContain('role="dialog"');
    expect(html).toContain('aria-labelledby="consent-dialog-title"');
    expect(html).not.toContain('role="switch"');
    for (const item of CONSENT_COPY.en.storedItems) expect(html).toContain(item.title);
    expect(html.match(/Not used on this site/g)).toHaveLength(3);
    expect(html).toContain('Always on');
  });
});

describe('choice banner (an optional category in use)', () => {
  it.each(ALL_LANGUAGES)('gives "Accept all" and "Reject non-essential" the same prominence in %s', (language) => {
    const html = banner(language, ['necessary', 'analytics']);
    const copy = CONSENT_COPY[language];
    expect(html).toContain('data-consent-mode="choice"');
    expect(html).toContain(escapeHtml(copy.choiceBody));
    expect(buttonClass(html, copy.acceptAll)).toBe(buttonClass(html, copy.rejectNonEssential));
    expect(html).toContain(`>${copy.customize}</button>`);
    expect(html).not.toContain(`>${copy.gotIt}</button>`);
  });

  it('offers a toggle only for the category in use, none pre-checked, and lists the rest as not used', () => {
    const html = dialog('en', ['necessary', 'analytics']);
    expect(html.match(/role="switch"/g)).toHaveLength(1);
    const switches = html.match(/<input[^>]*role="switch"[^>]*>/g) ?? [];
    expect(switches).toHaveLength(1);
    expect(switches.some((tag) => / checked=""/.test(tag))).toBe(false);
    expect(html.match(/Not used on this site/g)).toHaveLength(2);
    expect(buttonClass(html, 'Accept all')).toBe(buttonClass(html, 'Reject non-essential'));
  });
});
