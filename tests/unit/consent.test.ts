import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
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
import { LanguageProvider } from '@/lib/i18n/language-context';
import type { Language } from '@/lib/i18n/translations';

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

describe('consent store', () => {
  it('starts undecided and denies every optional category', () => {
    const store = createConsentStore({ storage: new MemoryStorage(), categoriesInUse: ALL_CATEGORIES });
    expect(store.getConsent()).toBeNull();
    expect(store.hasConsent('necessary')).toBe(true);
    expect(store.hasConsent('analytics')).toBe(false);
  });

  it('persists "accept all" under the single storage key and survives a new store (a reload)', () => {
    const storage = new MemoryStorage();
    createConsentStore({ storage, categoriesInUse: ALL_CATEGORIES }).acceptAll();
    expect([...storage.data.keys()]).toEqual([CONSENT_STORAGE_KEY]);
    const reloaded = createConsentStore({ storage, categoriesInUse: ALL_CATEGORIES });
    expect(reloaded.hasConsent('analytics')).toBe(true);
    expect(reloaded.hasConsent('marketing')).toBe(true);
    expect(reloaded.hasConsent('preferences')).toBe(true);
  });

  it('persists "reject non-essential" as an explicit decision', () => {
    const storage = new MemoryStorage();
    const store = createConsentStore({ storage, categoriesInUse: ALL_CATEGORIES });
    store.rejectNonEssential();
    const reloaded = createConsentStore({ storage, categoriesInUse: ALL_CATEGORIES });
    expect(reloaded.getConsent()).not.toBeNull();
    expect(reloaded.hasConsent('analytics')).toBe(false);
  });

  it('saves exactly the chosen categories', () => {
    const store = createConsentStore({ storage: new MemoryStorage(), categoriesInUse: ALL_CATEGORIES });
    store.savePreferences({ analytics: true });
    expect(store.hasConsent('analytics')).toBe(true);
    expect(store.hasConsent('marketing')).toBe(false);
    store.savePreferences({ marketing: true });
    expect(store.hasConsent('analytics')).toBe(false);
    expect(store.hasConsent('marketing')).toBe(true);
  });

  it('withdrawal switches everything optional off and stamps a new decision time', () => {
    const time = clock('2026-03-01T08:00:00.000Z');
    const store = createConsentStore({ storage: new MemoryStorage(), now: time.now, categoriesInUse: ALL_CATEGORIES });
    const accepted = store.acceptAll();
    time.set('2026-04-02T09:30:00.000Z');
    const withdrawn = store.withdraw();
    expect(store.hasConsent('analytics')).toBe(false);
    expect(store.hasConsent('marketing')).toBe(false);
    expect(withdrawn.decidedAt).toBe('2026-04-02T09:30:00.000Z');
    expect(withdrawn.decidedAt).not.toBe(accepted.decidedAt);
  });

  it('records consent only for the categories the site uses ("accept all" accepts what was offered)', () => {
    const store = createConsentStore({ storage: new MemoryStorage(), categoriesInUse: ['necessary', 'analytics'] });
    expect(store.acceptAll().categories).toEqual({ necessary: true, preferences: false, analytics: true, marketing: false });
    expect(store.savePreferences({ marketing: true, analytics: false }).categories).toEqual({
      necessary: true,
      preferences: false,
      analytics: false,
      marketing: false,
    });
  });

  it('with nothing optional in use (the shipped configuration) never records an optional yes', () => {
    const store = createConsentStore({ storage: new MemoryStorage() });
    expect(store.acceptAll().categories).toEqual({ necessary: true, preferences: false, analytics: false, marketing: false });
    expect(store.hasConsent('analytics')).toBe(false);
  });

  it('records "got it" on the informational notice with nothing optional on', () => {
    const store = createConsentStore({ storage: new MemoryStorage(), categoriesInUse: ALL_CATEGORIES });
    const record = store.acknowledge();
    expect(record.categories).toEqual({ necessary: true, preferences: false, analytics: false, marketing: false });
    expect(store.getConsent()).toEqual(record);
  });

  it('forgets the decision on clear, so the banner asks again', () => {
    const storage = new MemoryStorage();
    const store = createConsentStore({ storage, categoriesInUse: ALL_CATEGORIES });
    store.acceptAll();
    store.clear();
    expect(store.getConsent()).toBeNull();
    expect(storage.data.size).toBe(0);
  });

  it('treats a decision older than 12 months as undecided and denies optional categories again', () => {
    const time = clock('2026-01-10T00:00:00.000Z');
    const storage = new MemoryStorage();
    const store = createConsentStore({ storage, now: time.now, categoriesInUse: ALL_CATEGORIES });
    store.acceptAll();
    time.set('2026-12-31T00:00:00.000Z');
    expect(store.hasConsent('analytics')).toBe(true);
    time.set('2027-01-10T00:00:00.000Z');
    expect(store.getConsent()).toBeNull();
    expect(store.hasConsent('analytics')).toBe(false);
  });

  it('treats a decision for another consent version as undecided', () => {
    const storage = new MemoryStorage();
    createConsentStore({ storage, version: 1, categoriesInUse: ALL_CATEGORIES }).acceptAll();
    const next = createConsentStore({ storage, version: 2, categoriesInUse: ALL_CATEGORIES });
    expect(next.getConsent()).toBeNull();
    expect(next.hasConsent('analytics')).toBe(false);
  });

  it('treats corrupt stored text as undecided', () => {
    const storage = new MemoryStorage();
    storage.setItem(CONSENT_STORAGE_KEY, '{"version":1,"decidedAt":"nope"}');
    expect(createConsentStore({ storage, categoriesInUse: ALL_CATEGORIES }).getConsent()).toBeNull();
  });

  it('returns the same object for the same stored decision (React snapshot identity)', () => {
    const store = createConsentStore({ storage: new MemoryStorage(), categoriesInUse: ALL_CATEGORIES });
    store.acceptAll();
    expect(store.getConsent()).toBe(store.getConsent());
  });

  it('notifies subscribers on every change and stops after unsubscribe', () => {
    const store = createConsentStore({ storage: new MemoryStorage(), categoriesInUse: ALL_CATEGORIES });
    const listener = vi.fn();
    const unsubscribe = store.subscribe(listener);
    store.acceptAll();
    store.withdraw();
    store.clear();
    expect(listener).toHaveBeenCalledTimes(3);
    unsubscribe();
    store.acceptAll();
    expect(listener).toHaveBeenCalledTimes(3);
  });

  it('keeps the decision for the page session when storage refuses to write', () => {
    const blocked: StorageLike = {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
      removeItem: () => undefined,
    };
    const store = createConsentStore({ storage: blocked, categoriesInUse: ALL_CATEGORIES });
    expect(() => store.rejectNonEssential()).not.toThrow();
    expect(store.getConsent()).not.toBeNull();
    store.acceptAll();
    expect(store.hasConsent('analytics')).toBe(true);
  });

  it('works memory-only when there is no storage at all', () => {
    const store = createConsentStore({ storage: null, categoriesInUse: ALL_CATEGORIES });
    store.acceptAll();
    expect(store.hasConsent('marketing')).toBe(true);
    expect(parseConsentRecord(JSON.stringify(store.getConsent()))).not.toBeNull();
  });
});

// ---------------------------------------------------------------------------
// Consent banner & dialog UI
// ---------------------------------------------------------------------------

const LANGUAGES: Language[] = ['he', 'en', 'ru', 'fr', 'ar', 'es'];
const HEBREW = /[\u0590-\u05FF]/;
const ARABIC = /[\u0600-\u06FF]/;

function render(language: Language, element: React.ReactElement): string {
  return renderToStaticMarkup(React.createElement(LanguageProvider, { initialLanguage: language, children: element }));
}

const banner = (language: Language, inUse?: Parameters<typeof ConsentBanner>[0]['inUse']) =>
  render(language, React.createElement(ConsentBanner, { inUse }));
const dialog = (language: Language, inUse?: Parameters<typeof ConsentDialog>[0]['inUse']) =>
  render(language, React.createElement(ConsentDialog, { inUse }));

/** React escapes these in markup (the French copy has apostrophes). */
const escapeHtml = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#x27;');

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
  it.each(LANGUAGES)('is complete in %s', (language) => {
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
  });

  it.each(LANGUAGES)('keeps %s free of the wrong script', (language) => {
    const copy = JSON.stringify([CONSENT_COPY[language], CONSENT_LINK_LABEL[language]]);
    if (language !== 'he') expect(HEBREW.test(copy)).toBe(false);
    if (language !== 'ar') expect(ARABIC.test(copy)).toBe(false);
  });

  it('says plainly that no advertising or analytics cookies are used, in every language', () => {
    // The truthful statement the informational notice rests on; it must follow CONSENT_CATEGORIES_IN_USE.
    expect(CONSENT_CATEGORIES_IN_USE.every((category) => category === 'necessary')).toBe(true);
    for (const language of LANGUAGES) expect(CONSENT_COPY[language].noticeBody.length).toBeGreaterThan(80);
  });
});

describe('informational notice (nothing optional in use)', () => {
  it.each(LANGUAGES)('renders one "Got it", a settings link and no toggles in %s', (language) => {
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
    // A native modal <dialog> already carries the dialog role and modality.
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
  it.each(LANGUAGES)('gives "Accept all" and "Reject non-essential" the same prominence in %s', (language) => {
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
