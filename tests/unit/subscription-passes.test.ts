import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { CONSENT_VERSION, LEGAL_DOCUMENT_VERSION } from '@/lib/legal/versions';
import { GET, POST } from '@/app/api/subscriptions/checkout/route';
import { getServiceHubLinksForCategory } from '@/components/blog/blog-article-ui';
import { TRACK_CHECKOUT_UI_COPY } from '@/components/subscriptions/track-checkout-copy';
import { formatSavePercentPitch, getProBaseDiscount } from '@/lib/catalog/discount-pitch';
import { FLIGHT_ADDONS, SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import type { Language } from '@/lib/i18n/translations';
import * as wixModule from '@/lib/wix/plans';
import {
  CONSUMER_SUBSCRIPTION_PASSES,
  findSubscriptionPass,
  getSubscriptionPassFinancials,
  getSubscriptionPassTrainingAddons,
  PRO_SUBSCRIPTION_PASSES,
  SUBSCRIPTION_PASSES,
  SUBSCRIPTION_SECTION_COPY,
  subscriptionPassReturnPath,
} from '@/lib/data/subscription-passes';
import {
  CONSUMER_SUBSCRIPTION_PASSES_META,
  PRO_SUBSCRIPTION_PASSES_META,
  SUBSCRIPTION_PASSES_META,
  getSubscriptionPassMetaFinancials,
  subscriptionPassMetaReturnPath,
} from '@/lib/data/subscription-passes-meta';
import { SUBSCRIPTION_PAGE_COPY } from '@/lib/data/subscription-page-copy';
import {
  WORLD_TOUR_80_HEMISPHERES,
  WORLD_TOUR_80_MAX_RANGE_NM,
} from '@/lib/data/world-tour-80-meta';
import { WORLD_TOUR_80_COPY } from '@/lib/data/world-tour-80-copy';
import {
  ALL_LANGUAGES as CODES,
  ARABIC_RE as ARABIC,
  EASTERN_ARABIC_DIGITS_RE,
  FORBIDDEN_SCRIPTS,
  HEBREW_RE as HEBREW,
  UNHYPHENATED_HEBREW_PREFIX_RE,
  WIX_WORD_RE,
  findCopyHygieneViolations,
  stringLeaves as collectStringLeaves,
} from './_support/i18n-helpers';

const stringLeaves = (value: unknown): string[] => collectStringLeaves(value).map(([, text]) => text);
const LEGACY_TERMS: Record<Language, RegExp[]> = {
  en: [/\bpass(?:es)?\b/i, /multi-flight/i],
  he: [/כרטיסי/],
  ru: [/\bпасс/iu],
  fr: [/\bpass\b/iu],
  ar: [/بطاق/u],
  es: [/\bpass(?:es)?\b/iu, /multi-flight/i],
  de: [/\bpass(?:es)?\b/iu, /multi-flight/i],
};
const SUBSCRIPTION_TERMS: Record<Language, RegExp> = {
  en: /subscription/i,
  he: /מנוי/,
  ru: /абонемент|подписк/i,
  fr: /abonnement/i,
  ar: /اشتراك/,
  es: /subscription|suscripci[oó]n/i,
  de: /abonnement|abo/i,
};

describe('flight subscription catalogue', () => {
  it('ships exactly the six consumer tracks (four core + two 80-Day World Tour) and the two PRO tracks', () => {
    expect(SUBSCRIPTION_PASSES.map((pass) => [pass.id, pass.audience])).toEqual([
      ['flight-foundations-5x60', 'consumer'],
      ['advanced-captain-5x90', 'consumer'],
      ['atpl-concepts-10x60', 'consumer'],
      ['airline-readiness-10x90', 'consumer'],
      ['world-tour-80-10x60', 'consumer'],
      ['world-tour-80-10x90', 'consumer'],
      ['pro-interview-3x90', 'pro'],
      ['pro-interview-5x60', 'pro'],
    ]);
    expect(SUBSCRIPTION_PASSES.map((pass) => [pass.sessions, pass.sessionMinutes])).toEqual([
      [5, 60],
      [5, 90],
      [10, 60],
      [10, 90],
      [10, 60],
      [10, 90],
      [3, 90],
      [5, 60],
    ]);
    expect(CONSUMER_SUBSCRIPTION_PASSES).toHaveLength(6);
    expect(PRO_SUBSCRIPTION_PASSES).toHaveLength(2);
  });

  it('validates both 10-leg Around the World in 80 Days routes against Boeing 737 MAX 8 range and 7-locale purity', () => {
    for (const hemisphere of Object.values(WORLD_TOUR_80_HEMISPHERES)) {
      expect(hemisphere.legs).toHaveLength(10);
      const sumNm = hemisphere.legs.reduce((sum, leg) => sum + leg.distanceNm, 0);
      expect(hemisphere.totalDistanceNm, hemisphere.id).toBe(sumNm);
      expect(hemisphere.maxLegNm, hemisphere.id).toBe(Math.max(...hemisphere.legs.map((l) => l.distanceNm)));
      expect(hemisphere.maxLegNm, hemisphere.id).toBeLessThanOrEqual(WORLD_TOUR_80_MAX_RANGE_NM);
      expect(hemisphere.legs.some((leg) => leg.highlightTag === 'date-line'), hemisphere.id).toBe(true);
    }

    for (const lang of CODES) {
      const copy = WORLD_TOUR_80_COPY[lang];
      const leaves = stringLeaves(copy);
      expect(leaves.filter((text) => text.trim() === ''), lang).toEqual([]);
      expect(
        leaves.flatMap((text) => findCopyHygieneViolations(lang, text, { hebrewPrefix: true })),
        `${lang} copy hygiene`
      ).toEqual([]);
    }
  });

  it('builds consumer tracks on recreational packages and PRO tracks on the PRO tiers, returning each to its own route', () => {
    for (const pass of CONSUMER_SUBSCRIPTION_PASSES) {
      expect(SIMULATOR_PACKAGES.find((entry) => entry.id === pass.packageId)?.category, pass.id).toBe('recreational');
      expect(subscriptionPassReturnPath(pass)).toBe(`/subscriptions#${pass.id}`);
    }
    for (const pass of PRO_SUBSCRIPTION_PASSES) {
      expect(SIMULATOR_PACKAGES.find((entry) => entry.id === pass.packageId)?.category, pass.id).toBe('training');
      expect(subscriptionPassReturnPath(pass)).toBe('/pro#pro-tracks');
    }
    // The approved PRO track prices and their savings against the single PRO sessions.
    expect(PRO_SUBSCRIPTION_PASSES.map((pass) => [pass.id, pass.priceIls, getSubscriptionPassFinancials(pass)])).toEqual([
      ['pro-interview-3x90', 3635, { standardValueIls: 3855, savingsIls: 220, savingsPercent: 6 }],
      ['pro-interview-5x60', 4040, { standardValueIls: 4750, savingsIls: 710, savingsPercent: 15 }],
    ]);

    // PRO-60 base-rate sale pitch percentages across single PRO sessions and PRO tracks.
    expect(getProBaseDiscount(60, 950)).toEqual({ baseValueIls: 950, savingsIls: 0, savingsPercent: 0 });
    expect(getProBaseDiscount(90, 1285)).toEqual({ baseValueIls: 1425, savingsIls: 140, savingsPercent: 10 });
    expect(getProBaseDiscount(120, 1710)).toEqual({ baseValueIls: 1900, savingsIls: 190, savingsPercent: 10 });
    expect(getProBaseDiscount(270, 3635)).toEqual({ baseValueIls: 4275, savingsIls: 640, savingsPercent: 15 });
    expect(getProBaseDiscount(300, 4040)).toEqual({ baseValueIls: 4750, savingsIls: 710, savingsPercent: 15 });
    for (const lang of CODES) {
      const pitch = formatSavePercentPitch(lang, 15);
      expect(pitch, lang).toContain('15');
      expect(pitch, lang).toContain('%');
      for (const forbidden of FORBIDDEN_SCRIPTS[lang]) {
        expect(pitch, `${lang} script purity (${forbidden.name})`).not.toMatch(forbidden.pattern);
      }

      // Pre-checkout modal + Consumer-vs-PRO scope notice copy must be localized, script-pure, and Wix-free.
      const modalCopy = TRACK_CHECKOUT_UI_COPY[lang];
      for (const leaf of stringLeaves(modalCopy)) {
        expect(leaf.trim().length, lang).toBeGreaterThan(0);
        expect(findCopyHygieneViolations(lang, leaf, { easternDigits: false }), `${lang} modal/scope`).toEqual([]);
      }

      // Airline-prep blog hubs must never steer PRO candidates to consumer /subscriptions.
      const airlineHubs = getServiceHubLinksForCategory('airline_prep', lang);
      expect(airlineHubs.some((hub) => hub.href === '/pro'), lang).toBe(true);
      expect(airlineHubs.some((hub) => hub.href === '/subscriptions'), lang).toBe(false);
    }
  });

  it('derives standard value and savings from the authoritative base package prices', () => {
    for (const pass of SUBSCRIPTION_PASSES) {
      const basePackage = SIMULATOR_PACKAGES.find((entry) => entry.id === pass.packageId);
      expect(basePackage, pass.id).toBeDefined();
      expect(basePackage?.durationMinutes, pass.id).toBe(pass.sessionMinutes);

      const financials = getSubscriptionPassFinancials(pass);
      expect(financials.standardValueIls, pass.id).toBe(basePackage!.priceIls * pass.sessions);
      expect(financials.savingsIls, pass.id).toBe(financials.standardValueIls - pass.priceIls);
      expect(financials.savingsIls, pass.id).toBeGreaterThan(0);
      expect(financials.savingsPercent, pass.id).toBeGreaterThan(0);
      expect(pass.validityMonths, pass.id).toBe(12);
    }
  });

  it('uses real add-on registry identifiers for every training theme without copying their prices or minutes', () => {
    // PRO tracks carry zero add-on noise (AGENTS.md §3).
    for (const pass of PRO_SUBSCRIPTION_PASSES) expect(pass.trainingAddonIds, pass.id).toEqual([]);
    for (const pass of SUBSCRIPTION_PASSES) {
      expect(pass).not.toHaveProperty('standardValueIls');
      expect(pass).not.toHaveProperty('trainingAddonPriceIls');
      expect(pass).not.toHaveProperty('trainingAddonMinutes');
      if (pass.audience === 'consumer') expect(pass.trainingAddonIds.length, pass.id).toBeGreaterThan(0);
      expect(getSubscriptionPassTrainingAddons(pass).map((addon) => addon.id)).toEqual(pass.trainingAddonIds);
      for (const addonId of pass.trainingAddonIds) {
        expect(FLIGHT_ADDONS.some((addon) => addon.id === addonId), `${pass.id} ${addonId}`).toBe(true);
      }
    }
  });

  it('keeps slim subscription-passes-meta in exact parity with full subscription-passes', () => {
    expect(SUBSCRIPTION_PASSES_META).toEqual(
      SUBSCRIPTION_PASSES.map(({ copy: _copy, ...meta }) => meta)
    );
    expect(CONSUMER_SUBSCRIPTION_PASSES_META.map((p) => p.id)).toEqual(
      CONSUMER_SUBSCRIPTION_PASSES.map((p) => p.id)
    );
    expect(PRO_SUBSCRIPTION_PASSES_META.map((p) => p.id)).toEqual(
      PRO_SUBSCRIPTION_PASSES.map((p) => p.id)
    );
    for (const pass of SUBSCRIPTION_PASSES) {
      expect(getSubscriptionPassMetaFinancials(pass)).toEqual(getSubscriptionPassFinancials(pass));
      expect(subscriptionPassMetaReturnPath(pass)).toBe(subscriptionPassReturnPath(pass));
    }
  });

  it('looks up known pass ids and refuses unknown ids', () => {
    for (const pass of SUBSCRIPTION_PASSES) expect(findSubscriptionPass(pass.id)).toBe(pass);
    expect(findSubscriptionPass('untrusted-pass-id')).toBeUndefined();
    expect(findSubscriptionPass(null)).toBeUndefined();
  });
});

describe('flight subscription five-language discipline', () => {
  it.each(CODES)('provides complete, non-empty copy in %s', (language) => {
    const section = SUBSCRIPTION_SECTION_COPY[language] ?? SUBSCRIPTION_SECTION_COPY.en;
    expect(stringLeaves(section).filter((text) => text.trim() === '')).toEqual([]);
    expect(stringLeaves(SUBSCRIPTION_PAGE_COPY[language] ?? SUBSCRIPTION_PAGE_COPY.en).filter((text) => text.trim() === '')).toEqual([]);
    for (const pass of SUBSCRIPTION_PASSES) {
      const copy = pass.copy[language] ?? pass.copy.en;
      expect(copy.title.trim(), `${pass.id} title`).not.toHaveLength(0);
      expect(copy.summary.trim(), `${pass.id} summary`).not.toHaveLength(0);
      expect(copy.curriculum, `${pass.id} curriculum`).toHaveLength(5);
      expect(copy.curriculum.filter((item) => item.trim() === '')).toEqual([]);
    }
  });

  it.each(CODES)('keeps foreign scripts out of %s subscription copy', (language) => {
    const copy = [
      ...stringLeaves(SUBSCRIPTION_SECTION_COPY[language] ?? SUBSCRIPTION_SECTION_COPY.en),
      ...stringLeaves(SUBSCRIPTION_PAGE_COPY[language] ?? SUBSCRIPTION_PAGE_COPY.en),
      ...SUBSCRIPTION_PASSES.flatMap((pass) => stringLeaves(pass.copy[language] ?? pass.copy.en)),
    ];
    expect(copy.filter((text) => FORBIDDEN_SCRIPTS[language].some(({ pattern }) => pattern.test(text)))).toEqual([]);
  });

  it.each(CODES)('uses localized subscription vocabulary in %s without legacy pass terminology', (language) => {
    const copy = [
      ...stringLeaves(SUBSCRIPTION_SECTION_COPY[language] ?? SUBSCRIPTION_SECTION_COPY.en),
      ...stringLeaves(SUBSCRIPTION_PAGE_COPY[language] ?? SUBSCRIPTION_PAGE_COPY.en),
      ...SUBSCRIPTION_PASSES.flatMap((subscription) => stringLeaves(subscription.copy[language] ?? subscription.copy.en)),
    ];
    expect(copy.some((text) => SUBSCRIPTION_TERMS[language].test(text))).toBe(true);
    expect(copy.filter((text) => LEGACY_TERMS[language].some((pattern) => pattern.test(text)))).toEqual([]);
  });

  it.each(['he', 'ar'] as const)('uses its own script for %s curriculum prose', (language) => {
    const ownScript = language === 'he' ? HEBREW : ARABIC;
    const curriculum = SUBSCRIPTION_PASSES.flatMap((pass) => pass.copy[language].curriculum);
    expect(curriculum.filter((item) => !ownScript.test(item))).toEqual([]);
  });
});

/**
 * Product decision (2026-11-11): `/subscriptions` sells to non-professional customers. Airline
 * interviews, assessments and screening, and the professional acronyms, belong to `/pro` and its
 * PRO tracks. "Airline captain" as the mentor stays (brand pillar 2).
 */
const PRO_VOCABULARY: Record<Exclude<Language, 'es'>, RegExp> = {
  en: /interview|assessment|screening|\bSOP\b|\bQRH\b|\bV1\b|raw[- ]data|\bATPL\b|airline[- ]style|airline syllabus/i,
  he: /מיון|מיונ|מבדק|\bSOP\b|\bQRH\b|\bV1\b|\bATPL\b|Raw Data|בסגנון חברת תעופה|בסגנון חברות תעופה|סילבוס חברת תעופה/,
  ru: /отбор|скрининг|собеседован|\bSOP\b|\bQRH\b|\bV1\b|\bATPL\b|сырым данным|в стиле авиакомпании|в стиле авиалиний/i,
  fr: /sélection|entretien|\bSOP\b|\bQRH\b|\bV1\b|\bATPL\b|raw data|style compagnie/i,
  ar: /مقابلة|مقابلات|اختبار قبول|اختبارات|\bSOP\b|\bQRH\b|\bV1\b|\bATPL\b|البيانات الخام|بأسلوب شركات الطيران/,
  de: /interview|auswahl|screening|\bSOP\b|\bQRH\b|\bV1\b|raw[- ]data|\bATPL\b|airline[- ]/i,
};

describe('consumer flight tracks never speak to airline candidates', () => {
  it.each(Object.keys(PRO_VOCABULARY) as Array<keyof typeof PRO_VOCABULARY>)(
    'keeps interview, assessment and cockpit acronyms out of the %s consumer copy',
    (language) => {
      const page = SUBSCRIPTION_PAGE_COPY[language];
      const copy = [
        ...CONSUMER_SUBSCRIPTION_PASSES.flatMap((pass) => stringLeaves(pass.copy[language])),
        ...page.pillars.flatMap((pillar) => [pillar.title, pillar.description]),
        page.filter5,
        page.filter10,
        ...page.stages.flatMap((stage) => [stage.title, stage.description]),
        ...page.comparisonRows.flatMap((row) => [row.feature, row.single, row.sub5, row.sub10]),
        page.heroTitle,
        page.heroSubtitle,
      ];
      expect(copy.filter((text) => PRO_VOCABULARY[language].test(text))).toEqual([]);
    }
  );

  it('names the flagship consumer track the Captains’ Course in every language', () => {
    const flagship = findSubscriptionPass('airline-readiness-10x90')!;
    expect(flagship.copy.en.title).toBe('Captains’ Course · 10 × 90 min');
    expect(flagship.copy.he.title).toBe('קורס הקברניטים · 10 × 90 דקות');
  });

  it.each(Object.keys(PRO_VOCABULARY) as Array<keyof typeof PRO_VOCABULARY>)(
    'keeps the PRO tracks explicitly about airline interview preparation in %s',
    (language) => {
      for (const pass of PRO_SUBSCRIPTION_PASSES) {
        expect(PRO_VOCABULARY[language].test(pass.copy[language].title), `${pass.id} ${language} title`).toBe(true);
      }
    }
  );
});

describe('PRO track scripts', () => {
  it.each(['he', 'ar'] as const)('writes the %s PRO summaries and curriculum in their own script', (language) => {
    const ownScript = language === 'he' ? HEBREW : ARABIC;
    const curriculum = PRO_SUBSCRIPTION_PASSES.flatMap((pass) => [pass.copy[language].summary, ...pass.copy[language].curriculum]);
    expect(curriculum.filter((item) => !ownScript.test(item))).toEqual([]);
  });
});

/**
 * Product decision (2026-11-09): the portal sells the outcome of a track, never its
 * duration. Limited-time phrasing reads as a deadline and a lock-in, so it is banned
 * from the marketing copy. The validity term is a real commercial condition and is
 * disclosed exactly once, in the billing FAQ answer, as reassurance.
 */
const LIMITED_TIME_TERMS: Record<Exclude<Language, 'es'>, RegExp> = {
  en: /\b12[- ]?months?\b|\bannual|\b365\b|\byears?\b|\bvalid(?:ity)?\b|\bexpir|\bunlimited\b/i,
  he: /12 חודש|שנתי|שנה|365|תוקף|פג|ללא הגבלה/,
  ru: /12 месяц|годов|(?:^|\s)года?(?=[\s.,;:!?]|$)|365|срок действ|действует|действителен|истек|безлимит|неограничен/iu,
  fr: /12 mois|annuel|\ban\b|année|365|validit|valable|expir|illimit/i,
  ar: /12 شهر|سنوي|سنة|365|صلاحي|صالح|تنتهي|غير محدود/,
  de: /\b12[- ]?monat|\bjährlich|\bjahr|\b365\b|\bgültig|\bläuft ab|\bunbegrenzt/i,
};

describe('flight track copy never leads with a deadline', () => {
  it.each(Object.keys(LIMITED_TIME_TERMS) as Array<keyof typeof LIMITED_TIME_TERMS>)(
    'mentions the validity only in the %s billing FAQ answer, never as a limited-time hook',
    (language) => {
      const page = SUBSCRIPTION_PAGE_COPY[language];
      const billingFaqAnswer = page.faqs[3].answer;
      const copy = [
        ...stringLeaves(SUBSCRIPTION_SECTION_COPY[language]),
        ...stringLeaves(page),
        ...SUBSCRIPTION_PASSES.flatMap((track) => stringLeaves(track.copy[language])),
      ];
      const offenders = copy.filter((text) => LIMITED_TIME_TERMS[language].test(text));
      expect(offenders).toEqual([billingFaqAnswer]);
      // The one disclosure is reassurance, not a hook: it sits next to the no-renewal promise.
      expect(page.faqs[3].question).toMatch(SUBSCRIPTION_TERMS[language]);
    }
  );

  it('keeps the commercial validity on the data model for Wix, where it belongs', () => {
    for (const track of SUBSCRIPTION_PASSES) expect(track.validityMonths).toBe(12);
  });

  it.each(['he', 'ar'] as const)('writes the %s first-person reasons in their own script', (language) => {
    const ownScript = language === 'he' ? HEBREW : ARABIC;
    const page = SUBSCRIPTION_PAGE_COPY[language];
    const prose = [page.heroTitle, page.heroSubtitle, page.reasonsTitle, ...page.pillars.flatMap((pillar) => [pillar.title, pillar.description])];
    expect(prose.filter((text) => !ownScript.test(text))).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// /api/subscriptions/checkout API Route
// ---------------------------------------------------------------------------

const BASE_URL = 'https://simdream.co.il/api/subscriptions/checkout';
const CANONICAL_WIX_HOST = 'headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com';
const VALID_CONSENT = {
  consentAccepted: true,
  legalDocumentVersion: LEGAL_DOCUMENT_VERSION,
  consentVersion: CONSENT_VERSION,
};
const VALID_CONSENT_FORM = {
  consentAccepted: 'true',
  legalDocumentVersion: LEGAL_DOCUMENT_VERSION,
  consentVersion: CONSENT_VERSION,
};

function postCheckout(
  body?: unknown,
  opts: { url?: string; headers?: Record<string, string>; rawBody?: string } = {}
) {
  const isJson = opts.rawBody === undefined && body !== undefined;
  const headers: Record<string, string> = {
    ...(isJson ? { 'Content-Type': 'application/json' } : {}),
    ...opts.headers,
  };
  return POST(
    new NextRequest(opts.url ?? BASE_URL, {
      method: 'POST',
      headers,
      body: opts.rawBody ?? (body !== undefined ? JSON.stringify(body) : undefined),
    })
  );
}

function getCheckout(query = '', opts: { url?: string; headers?: Record<string, string> } = {}) {
  const base = opts.url ?? BASE_URL;
  return GET(new NextRequest(query ? `${base}?${query}` : base, { method: 'GET', headers: opts.headers }));
}

describe('/api/subscriptions/checkout API Route', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('rejects unknown/missing plan IDs and missing consent with 400, and redirects GET safely to /subscriptions with private, no-store', async () => {
    const unknown = await postCheckout({ planId: 'unknown-id-123', ...VALID_CONSENT });
    expect(unknown.status).toBe(400);
    const unknownBody = await unknown.json();
    expect(unknownBody).toEqual({ error: 'Unknown or invalid subscription pass id' });
    expect(unknownBody.planId).toBeUndefined();

    const emptyForm = await postCheckout(undefined, {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      rawBody: new URLSearchParams({ note: 'no pass here', ...VALID_CONSENT_FORM }).toString(),
    });
    expect(emptyForm.status).toBe(400);

    const missingConsentJson = await postCheckout({ planId: 'flight-foundations-5x60' });
    expect(missingConsentJson.status).toBe(400);
    expect(missingConsentJson.headers.get('cache-control')).toBe('private, no-store');

    const resolveSpy = vi.spyOn(wixModule, 'resolveWixPlanId');
    const urlCreateSpy = vi.spyOn(wixModule, 'createPlanCheckoutUrl');
    for (const stale of [
      { ...VALID_CONSENT, legalDocumentVersion: '2025-01-01' },
      { ...VALID_CONSENT, consentVersion: '2025-01-01.1' },
    ]) {
      const res = await postCheckout({ planId: 'flight-foundations-5x60', ...stale });
      expect(res.status).toBe(400);
      expect(res.headers.get('cache-control')).toBe('private, no-store');
    }
    expect(resolveSpy).not.toHaveBeenCalled();
    expect(urlCreateSpy).not.toHaveBeenCalled();

    const missingConsentForm = await postCheckout(undefined, {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      rawBody: new URLSearchParams({ planId: 'flight-foundations-5x60' }).toString(),
    });
    expect(missingConsentForm.status).toBe(400);

    const malformedJson = await postCheckout(undefined, {
      url: `${BASE_URL}?plan=atpl-concepts-10x60`,
      headers: { 'Content-Type': 'application/json' },
      rawBody: '{not json',
    });
    expect(malformedJson.status).toBe(400);
    expect(malformedJson.headers.get('cache-control')).toBe('private, no-store');

    const nullJson = await postCheckout(undefined, {
      headers: { 'Content-Type': 'application/json', Origin: 'https://simdream.co.il' },
      rawBody: 'null',
    });
    expect(nullJson.status).toBe(400);

    const planSpy = vi.spyOn(wixModule, 'resolveWixPlanId');
    const urlSpy = vi.spyOn(wixModule, 'createPlanCheckoutUrl');
    const getRes = await getCheckout('plan=pack-5-60');
    expect(getRes.status).toBe(303);
    expect(getRes.headers.get('location')).toMatch(/^https:\/\/simdream\.co\.il\/subscriptions$/);
    expect(getRes.headers.get('cache-control')).toBe('private, no-store');
    const getEnRes = await getCheckout('plan=pack-5-60&language=en');
    expect(getEnRes.status).toBe(303);
    expect(getEnRes.headers.get('location')).toMatch(/^https:\/\/simdream\.co\.il\/en\/subscriptions$/);
    expect(planSpy).not.toHaveBeenCalled();
    expect(urlSpy).not.toHaveBeenCalled();
  });

  it('returns Wix checkout redirect URL, signed-in member planId without redirect, or Dispatch fallback', async () => {
    vi.spyOn(wixModule, 'resolveWixPlanId').mockResolvedValueOnce('wix-plan-guid-123');
    vi.spyOn(wixModule, 'createPlanCheckoutUrl').mockResolvedValueOnce('https://checkout.wix.com/hosted-payment-plan');
    const hosted = await postCheckout({ planId: 'flight-foundations-5x60', ...VALID_CONSENT });
    expect(hosted.status).toBe(200);
    expect(await hosted.json()).toMatchObject({
      checkoutUrl: 'https://checkout.wix.com/hosted-payment-plan',
      planId: 'flight-foundations-5x60',
      wixConnected: true,
    });

    const redirectSpy = vi.spyOn(wixModule, 'createPlanCheckoutUrl').mockClear();
    vi.spyOn(wixModule, 'resolveWixPlanId').mockResolvedValueOnce('wix-plan-guid-member');
    const member = await postCheckout({ planId: 'advanced-captain-5x90', wixMemberCheckout: true, ...VALID_CONSENT });
    expect(member.status).toBe(200);
    expect(await member.json()).toMatchObject({
      planId: 'advanced-captain-5x90',
      wixPlanId: 'wix-plan-guid-member',
      wixConnected: true,
      wixMemberCheckout: true,
    });
    expect(redirectSpy).not.toHaveBeenCalled();

    vi.spyOn(wixModule, 'resolveWixPlanId').mockResolvedValueOnce(null);
    const fallback = await postCheckout({ planId: 'advanced-captain-5x90', ...VALID_CONSENT });
    expect(fallback.status).toBe(200);
    expect(await fallback.json()).toMatchObject({
      checkoutUrl: expect.stringContaining('/contact?subject=subscription&plan=advanced-captain-5x90'),
      wixConnected: false,
    });

    vi.spyOn(wixModule, 'resolveWixPlanId')
      .mockRejectedValueOnce(new Error('Wix 503'))
      .mockRejectedValueOnce('non-error-failure');
    const failed = await postCheckout({ planId: 'advanced-captain-5x90', ...VALID_CONSENT }, { headers: { Accept: 'application/json' } });
    expect(failed.status).toBe(200);
    expect(await failed.json()).toMatchObject({
      wixConnected: false,
      checkoutUrl: expect.stringContaining('notice=dispatch_assisted'),
    });
    expect(console.warn).toHaveBeenCalledWith(
      '[subscriptions:checkout] Wix Pricing Plans redirect generation failed:',
      'Error'
    );
    expect((await postCheckout({ planId: 'advanced-captain-5x90', ...VALID_CONSENT }, { headers: { Accept: 'application/json' } })).status).toBe(200);
    expect(console.warn).toHaveBeenCalledWith(
      '[subscriptions:checkout] Wix Pricing Plans redirect generation failed:',
      'unknown'
    );
  });

  it('redirects with 303 for classic HTML form POST redirect to Wix checkout', async () => {
    vi.spyOn(wixModule, 'resolveWixPlanId').mockResolvedValueOnce('wix-plan-guid');
    vi.spyOn(wixModule, 'createPlanCheckoutUrl').mockResolvedValueOnce('https://checkout.wix.com/plan-456');

    const res = await postCheckout(undefined, {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'text/html' },
      rawBody: new URLSearchParams({ passId: 'flight-foundations-5x60', ...VALID_CONSENT_FORM }).toString(),
    });
    expect(res.status).toBe(303);
    expect(res.headers.get('location')).toContain('https://checkout.wix.com/plan-456');
  });

  it.each([
    {
      label: 'form POST accepting JSON',
      run: () =>
        postCheckout(undefined, {
          headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
          rawBody: new URLSearchParams({ planId: 'advanced-captain-5x90', ...VALID_CONSENT_FORM }).toString(),
        }),
      expectedPlan: 'advanced-captain-5x90',
    },
    {
      label: 'passId alias in JSON body',
      run: () => postCheckout({ passId: ' flight-foundations-5x60 ', ...VALID_CONSENT }),
      expectedPlan: 'flight-foundations-5x60',
    },
    {
      label: 'form POST preserving language=ru',
      run: () =>
        postCheckout(undefined, {
          headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json', Origin: 'https://simdream.co.il' },
          rawBody: new URLSearchParams({ planId: 'flight-foundations-5x60', language: 'ru', ...VALID_CONSENT_FORM }).toString(),
        }),
      expectedPlan: 'flight-foundations-5x60',
      expectedUrlPart: '/ru/contact?',
    },
    {
      label: 'mixed-case JSON Content-Type preserving language=en',
      run: () =>
        postCheckout(undefined, {
          headers: { 'Content-Type': 'Application/JSON; Charset=UTF-8', Accept: 'text/html, application/json', Origin: 'https://simdream.co.il' },
          rawBody: JSON.stringify({ planId: 'flight-foundations-5x60', language: 'en', ...VALID_CONSENT }),
        }),
      expectedPlan: 'flight-foundations-5x60',
      expectedUrlPart: '/en/contact?',
    },
    {
      label: 'uppercase form Content-Type preserving language=fr',
      run: () =>
        postCheckout(undefined, {
          headers: { 'Content-Type': 'APPLICATION/X-WWW-FORM-URLENCODED; CHARSET=UTF-8', Accept: 'application/json', Origin: 'https://simdream.co.il' },
          rawBody: new URLSearchParams({ planId: 'flight-foundations-5x60', language: 'fr', ...VALID_CONSENT_FORM }).toString(),
        }),
      expectedPlan: 'flight-foundations-5x60',
      expectedUrlPart: '/fr/contact?',
    },
  ])('parses input channel: $label', async ({ run, expectedPlan, expectedUrlPart }) => {
    vi.spyOn(wixModule, 'resolveWixPlanId').mockResolvedValueOnce(null);
    const res = await run();
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.planId).toBe(expectedPlan);
    if (expectedUrlPart) expect(data.checkoutUrl).toContain(expectedUrlPart);
  });

  it('rejects POST without consent body and caps huge form bodies at 413', async () => {
    vi.spyOn(wixModule, 'resolveWixPlanId').mockResolvedValue(null);
    const consumed = new NextRequest(`${BASE_URL}?passId=advanced-captain-5x90`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ planId: 'ignored', ...VALID_CONSENT_FORM }).toString(),
    });
    await consumed.text();
    expect((await POST(consumed)).status).toBe(400);

    const hugeForm = await postCheckout(undefined, {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Origin: 'https://simdream.co.il' },
      rawBody: `planId=flight-foundations-5x60&pad=${'a'.repeat(20 * 1024)}`,
    });
    expect(hugeForm.status).toBe(413);
  });

  it('accepts HTTPS same-origin & Wix preview POSTs behind TLS-terminating proxy and blocks cross-site GET/forged origins', async () => {
    vi.spyOn(wixModule, 'resolveWixPlanId').mockResolvedValue('wix-plan-pro-3x90');
    vi.spyOn(wixModule, 'createPlanCheckoutUrl').mockResolvedValue('https://checkout.wix.com/pro-3x90');

    for (const extra of [{}, { 'x-forwarded-proto': 'http', 'x-forwarded-host': '' }] as Array<Record<string, string>>) {
      const res = await postCheckout(
        { planId: 'pro-interview-3x90', language: 'en', ...VALID_CONSENT },
        {
          url: `http://${CANONICAL_WIX_HOST}/api/subscriptions/checkout`,
          headers: { host: CANONICAL_WIX_HOST, origin: `https://${CANONICAL_WIX_HOST}`, 'sec-fetch-site': 'same-origin', ...extra },
        }
      );
      expect(res.status).toBe(200);
      expect(await res.json()).toMatchObject({ planId: 'pro-interview-3x90', wixConnected: true, checkoutUrl: 'https://checkout.wix.com/pro-3x90' });
    }

    const previewRes = await postCheckout(
      { planId: 'pro-interview-3x90', language: 'en', ...VALID_CONSENT },
      {
        url: `https://${CANONICAL_WIX_HOST}/api/subscriptions/checkout`,
        headers: { host: CANONICAL_WIX_HOST, origin: `https://9prbxd-${CANONICAL_WIX_HOST}`, 'sec-fetch-site': 'same-origin' },
      }
    );
    expect(previewRes.status).toBe(200);
    expect(await previewRes.json()).toMatchObject({ planId: 'pro-interview-3x90', wixConnected: true });

    const crossSiteGet = await getCheckout('planId=flight-foundations-5x60', {
      headers: { 'sec-fetch-site': 'cross-site', 'sec-fetch-mode': 'no-cors' },
    });
    expect(crossSiteGet.status).toBe(403);

    vi.stubEnv('NEXT_PUBLIC_APP_URL', 'https://simdream.co.il');
    const evilHostGet = await getCheckout('planId=flight-foundations-5x60', {
      url: 'https://evil.example/api/subscriptions/checkout',
      headers: { accept: 'text/html' },
    });
    expect(evilHostGet.status).toBe(303);
    expect(evilHostGet.headers.get('location')).toBe('https://simdream.co.il/subscriptions');

    // Cross-site top-level GET navigation still redirects cleanly with 303; oversized form-urlencoded POST returns 413.
    const crossSiteNavGet = await getCheckout('language=en', {
      headers: { 'sec-fetch-site': 'cross-site', 'sec-fetch-mode': 'navigate' },
    });
    expect(crossSiteNavGet.status).toBe(303);
    expect(crossSiteNavGet.headers.get('location')).toBe('https://simdream.co.il/en/subscriptions');

    const oversizedForm = await POST(
      new NextRequest(BASE_URL, {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded', origin: 'https://simdream.co.il' },
        body: `planId=pro-interview-3x90&pad=${'x'.repeat(20 * 1024)}`,
      })
    );
    expect(oversizedForm.status).toBe(413);
  });

  it.each([
    ['cross-origin behind HTTP proxy', `http://${CANONICAL_WIX_HOST}/api/subscriptions/checkout`, 'https://attacker.example', 'cross-site'],
    ['another Wix tenant', `https://${CANONICAL_WIX_HOST}/api/subscriptions/checkout`, 'https://other-tenant-9999.wix-site-host.com', undefined],
    ['HTTP downgrade of preview host', `https://${CANONICAL_WIX_HOST}/api/subscriptions/checkout`, `http://9prbxd-${CANONICAL_WIX_HOST}`, undefined],
    ['multi-label subdomain spoof', `https://${CANONICAL_WIX_HOST}/api/subscriptions/checkout`, `https://evil.9prbxd-${CANONICAL_WIX_HOST}`, undefined],
    ['prefix on non-Wix domain', `https://${CANONICAL_WIX_HOST}/api/subscriptions/checkout`, 'https://9prbxd-simdream.co.il', undefined],
  ])('rejects forged origin (%s) with 403', async (_label, url, origin, fetchSite) => {
    const res = await postCheckout(
      { planId: 'pro-interview-3x90', language: 'en' },
      { url, headers: { host: CANONICAL_WIX_HOST, origin, ...(fetchSite ? { 'sec-fetch-site': fetchSite } : {}) } }
    );
    expect(res.status).toBe(403);
  });

  it('derives https Wix host in production when NEXT_PUBLIC_APP_URL is unset, rejects spoofed hosts, and ignores x-forwarded-host', async () => {
    vi.resetModules();
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('ALLOW_IN_MEMORY_STORE', 'true');
    vi.stubEnv('NEXT_PUBLIC_APP_URL', '');
    vi.stubEnv('NEXT_PUBLIC_WIX_CLIENT_ID', '');
    const { POST: prodPost } = await import('@/app/api/subscriptions/checkout/route');

    const callProd = (url: string, headers: Record<string, string>) =>
      prodPost(
        new NextRequest(url, {
          method: 'POST',
          headers: { 'content-type': 'application/json', ...headers },
          body: JSON.stringify({ planId: 'pro-interview-3x90', language: 'en', ...VALID_CONSENT }),
        })
      );

    const wixRes = await callProd(`http://${CANONICAL_WIX_HOST}/api/subscriptions/checkout`, {
      host: CANONICAL_WIX_HOST,
      origin: `https://${CANONICAL_WIX_HOST}`,
    });
    expect(wixRes.status).toBe(200);
    expect(((await wixRes.json()) as { checkoutUrl: string }).checkoutUrl).toMatch(
      new RegExp(`^https://${CANONICAL_WIX_HOST.replace(/\./g, '\\.')}/en/contact\\?`)
    );

    const evilRes = await callProd('https://evil.example/api/subscriptions/checkout', { host: 'evil.example', origin: 'https://evil.example' });
    expect(((await evilRes.json()) as { checkoutUrl: string }).checkoutUrl).toMatch(/^https:\/\/www\.simdream\.co\.il\/en\/contact\?/);

    const xfhRes = await callProd(BASE_URL, { 'x-forwarded-host': 'evil.attacker.wix-site-host.com' });
    expect(xfhRes.status).toBe(200);
    const xfhBody = (await xfhRes.json()) as { checkoutUrl: string };
    expect(xfhBody.checkoutUrl).toMatch(/^https:\/\/www\.simdream\.co\.il\//);
    expect(xfhBody.checkoutUrl).not.toContain('evil.attacker');
  });
});
