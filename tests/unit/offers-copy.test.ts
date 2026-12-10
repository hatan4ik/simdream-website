import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Language } from '@/lib/i18n/languages';
import { CREW_CLUB_COPY, loadCrewClubCopy } from '@/lib/loyalty/crew-club-copy';
import { CREW_CLUB_PROMO_COPY } from '@/lib/loyalty/crew-club-promo-copy';
import { OFFERS_COPY, fillOffersTemplate, loadOffersCopy } from '@/lib/offers/offers-copy';
import { getSaluteHeroesOffer } from '@/lib/offers/offers-data';
import { SALUTE_HEROES_COPY, getSaluteHeroesCopy } from '@/lib/offers/salute-heroes-copy';
import { REFUND_COPY, loadRefundCopy } from '@/lib/refund/copy';
import { REPO_ROOT } from './_support/source';

const LOCALES: readonly Language[] = ['he', 'en', 'ru', 'fr', 'ar', 'es', 'de'];

describe('Lazy per-locale copy loaders (offers, crew-club, refund)', () => {
  it.each(LOCALES)('loads and caches %s copy matching the static tables', async (lang) => {
    const [offersA, offersB] = await Promise.all([loadOffersCopy(lang), loadOffersCopy(lang)]);
    expect(offersA).toEqual(OFFERS_COPY[lang]);
    expect(offersB).toBe(offersA);

    const [crewA, crewB] = await Promise.all([loadCrewClubCopy(lang), loadCrewClubCopy(lang)]);
    expect(crewA).toEqual(CREW_CLUB_COPY[lang]);
    expect(crewB).toBe(crewA);

    const [refundA, refundB] = await Promise.all([loadRefundCopy(lang), loadRefundCopy(lang)]);
    expect(refundA).toEqual(REFUND_COPY[lang]);
    expect(refundB).toBe(refundA);
  });

  it('delegates fillOffersTemplate to shared fillTemplate semantics without prototype lookup leakage', () => {
    expect(fillOffersTemplate('{percent}% off {total}', { percent: 15, total: '₪690' })).toBe('15% off ₪690');
    expect(fillOffersTemplate('{missing} and {toString}', {})).toBe('{missing} and {toString}');
  });

  it('keeps client view components off the synchronous 7-locale copy barrels', () => {
    const offersView = readFileSync(path.join(REPO_ROOT, 'components/offers/OffersPageContent.tsx'), 'utf8');
    expect(offersView).not.toMatch(/\bOFFERS_COPY\b/);
    expect(offersView).toMatch(/\bloadOffersCopy\b/);

    const crewClubView = readFileSync(path.join(REPO_ROOT, 'components/crew-club/CrewClubView.tsx'), 'utf8');
    expect(crewClubView).not.toMatch(/\b(CREW_CLUB_COPY|getCrewClubCopy)\b/);
    expect(crewClubView).toMatch(/\bloadCrewClubCopy\b/);

    const refundView = readFileSync(path.join(REPO_ROOT, 'components/refund/RefundRequestView.tsx'), 'utf8');
    expect(refundView).not.toMatch(/\b(REFUND_COPY|refundCopyFor)\b/);
    expect(refundView).toMatch(/\bloadRefundCopy\b/);
  });

  it('derives Saluting Our Heroes (BRAVO15) strictly from pkg-ultimate-90 and ships complete 7-locale copy', () => {
    const offer = getSaluteHeroesOffer();
    expect(offer).toEqual({
      packageId: 'pkg-ultimate-90',
      slug: 'ultimate-aviator-90',
      durationMinutes: 90,
      priceIls: 850,
      discountPercent: 15,
      couponCode: 'BRAVO15',
    });

    const expectedGroupIds = SALUTE_HEROES_COPY.en.groups.map((g) => g.id);
    expect(expectedGroupIds).toHaveLength(7);

    for (const lang of LOCALES) {
      const copy = getSaluteHeroesCopy(lang);
      expect(copy.groups.map((g) => g.id)).toEqual(expectedGroupIds);
      expect(copy.body).toContain('{percent}');
      expect(copy.body).toContain('{minutes}');
      expect(copy.body).toContain('{price}');
      const serialized = JSON.stringify(copy);
      expect(serialized).not.toMatch(/\bwix\b/i);
      if (lang === 'ar') {
        expect(serialized).not.toMatch(/[٠-٩]/);
      }
      if (lang === 'he') {
        expect(serialized).not.toMatch(/(?:^|[\s("׳״])[בלמהוכש](?:[A-Za-z0-9₪])/);
      }
    }
  });

  it('ships benefit-led /offers Crew Club promo copy across all 7 locales without French volé calque', () => {
    for (const lang of LOCALES) {
      const promo = CREW_CLUB_PROMO_COPY[lang];
      expect(promo.offersTitle.trim().length).toBeGreaterThan(10);
      expect(promo.offersBody.trim().length).toBeGreaterThan(20);
      expect(promo.offersHighlights).toHaveLength(3);
      expect(promo.offersCta.trim().length).toBeGreaterThan(4);
    }
    expect(CREW_CLUB_PROMO_COPY.fr.title).not.toMatch(/\bvolé\b/i);
    expect(CREW_CLUB_PROMO_COPY.fr.body).not.toMatch(/\brevolant\b/i);
  });
});
