import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { FACILITY_INFO } from '@/lib/config/facility-info';
import { getAllBlogPosts } from '@/lib/data/blog-posts';
import { SUBSCRIPTION_PASSES, getSubscriptionPassFinancials } from '@/lib/data/subscription-passes';
import { FLIGHT_ADDONS, SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { GIFT_CARD_DESIGNS } from '@/lib/catalog/gift-card-designs';
import {
  BIRTHDAY_60M_DISCOUNT_PERCENT,
  BIRTHDAY_DISCOUNT_PERCENT,
} from '@/lib/discounts/birthday/constants';
import {
  CANCELLATION_FEE_CAP_ILS,
  CANCELLATION_FEE_PERCENT,
  FREE_RESCHEDULE_NOTICE_HOURS,
  MONETARY_GIFT_CARD_MIN_VALIDITY_YEARS,
  REFUND_LEISURE_MIN_NON_REST_DAYS,
  REFUND_WINDOW_DAYS,
  RESCHEDULE_FEE_ILS,
  SPECIFIC_VOUCHER_MIN_VALIDITY_YEARS,
} from '@/lib/legal/policy-constants';
import { LANGUAGE_CODES } from '@/lib/i18n/language-preference';
import { localizeInternalHref } from '@/lib/i18n/locale-routing';
import lastKnownRating from '@/lib/reviews/last-known-rating.json';
import { buildLlmsTxt, LLMS_TXT_GENERATE_COMMAND, LLMS_TXT_PUBLIC_PATH } from '@/lib/seo/llms-txt';
import { PUBLIC_SITE_ROUTES, blogPostPath, siteUrl } from '@/lib/seo/site-routes';
import { REPO_ROOT } from './_support/source';

const committed = readFileSync(path.join(REPO_ROOT, LLMS_TXT_PUBLIC_PATH), 'utf8');
const generated = buildLlmsTxt();

describe('public/llms.txt is generated from the registries', () => {
  it(`matches an in-memory regeneration exactly (otherwise run \`${LLMS_TXT_GENERATE_COMMAND}\`)`, () => {
    expect(committed).toBe(generated);
  });

  it('is deterministic, so the diff test cannot flake', () => {
    expect(buildLlmsTxt()).toBe(generated);
    expect(generated).not.toMatch(/\b20\d\d-\d\d-\d\dT\d\d:/); // no generation timestamps
  });

  it('states the operating hours from FACILITY_INFO for every day of the week', () => {
    const { open, close } = FACILITY_INFO.hours.daily;
    expect(generated).toContain(`- **Sunday – Saturday (every day)**: ${open} – ${close}`);
    // The old hand-typed schedule must never come back.
    expect(generated).not.toMatch(/10:00 – 23:00|09:00 – 16:00|19:00 – 24:00/);
  });

  it('labels the Google rating as last known and takes both numbers from the JSON', () => {
    const line = generated.split('\n').find((l) => l.startsWith('- **Google Rating'));
    expect(line).toBeDefined();
    expect(line).toContain('(last known)');
    expect(line).toContain(`${lastKnownRating.overallRating.toFixed(1)} / 5.0`);
    expect(line).toContain(`from ${lastKnownRating.totalReviewsCount.toLocaleString('en-US')} Google reviews`);
    expect(line).toContain('lib/reviews/last-known-rating.json');
    expect(line).toContain(FACILITY_INFO.googleReviewsDirectUrl);
    expect(generated).not.toContain('4.9 / 5');
    expect(generated).not.toContain('390+');
  });

  // The weekly refresh rewrites the JSON this file prints. A pull request that carried the JSON alone
  // failed the first test above (PR #244), so the workflow must regenerate and commit both together.
  it('is regenerated and committed by the weekly rating refresh together with the JSON', () => {
    const workflow = readFileSync(path.join(REPO_ROOT, '.github/workflows/google-rating-refresh.yml'), 'utf8');
    const generateAt = workflow.indexOf(LLMS_TXT_GENERATE_COMMAND);
    const stage = workflow.match(/^\s*git add (.+)$/m);
    expect(generateAt, `the workflow runs ${LLMS_TXT_GENERATE_COMMAND}`).toBeGreaterThan(-1);
    expect(stage?.[1].split(/\s+/).sort()).toEqual(['lib/reviews/last-known-rating.json', LLMS_TXT_PUBLIC_PATH].sort());
    expect(generateAt, 'the file is regenerated before it is staged').toBeLessThan(stage?.index ?? -1);
  });

  it('prints the contact and address exactly as the facility config', () => {
    const { address, contact } = FACILITY_INFO;
    expect(generated).toContain(`${address.streetEn}, ${address.cityEn}`);
    expect(generated).toContain(contact.phoneDisplay);
    expect(generated).toContain(contact.phoneInternational);
    expect(generated).toContain(contact.whatsappHref);
    expect(generated).toContain(contact.email);
    expect(generated).toContain(FACILITY_INFO.placeId);
    expect(generated).toContain(FACILITY_INFO.companyRegistrationNumber);
    for (const url of Object.values(FACILITY_INFO.social)) expect(generated).toContain(url);
  });

  it('lists every package, add-on, flight track, gift card and policy fee strictly from registries', () => {
    for (const pkg of SIMULATOR_PACKAGES) {
      const line = generated.split('\n').find((l) => l.startsWith(`- **${pkg.title}**`));
      expect(line, pkg.id).toBeDefined();
      expect(line).toContain(`(${pkg.durationMinutes} min)`);
      expect(line).toContain(`₪${pkg.priceIls.toLocaleString('en-US')}`);
      if (pkg.primeTimePriceIls) expect(line).toContain(`₪${pkg.primeTimePriceIls.toLocaleString('en-US')} prime-time`);
    }
    for (const addon of FLIGHT_ADDONS) {
      const line = generated.split('\n').find((l) => l.startsWith(`- **${addon.name}**`));
      expect(line, addon.id).toBeDefined();
      expect(line).toContain(`₪${addon.priceIls.toLocaleString('en-US')}`);
      if (addon.durationMinutes > 0) expect(line).toContain(`(+${addon.durationMinutes} min)`);
    }
    for (const pass of SUBSCRIPTION_PASSES) {
      const line = generated.split('\n').find((l) => l.startsWith(`- **${pass.copy.en.title}**`));
      expect(line, pass.id).toBeDefined();
      expect(line).toContain(`₪${pass.priceIls.toLocaleString('en-US')}`);
    }
    for (const design of GIFT_CARD_DESIGNS) {
      expect(generated).toContain(`₪${design.amountIls.toLocaleString('en-US')}`);
    }
    const knownPrices = new Set([
      ...SIMULATOR_PACKAGES.flatMap((p) => [p.priceIls, p.primeTimePriceIls ?? p.priceIls]),
      ...FLIGHT_ADDONS.map((a) => a.priceIls),
      ...SUBSCRIPTION_PASSES.flatMap((p) => [p.priceIls, getSubscriptionPassFinancials(p).savingsIls]),
      ...GIFT_CARD_DESIGNS.map((d) => d.amountIls),
      RESCHEDULE_FEE_ILS,
      CANCELLATION_FEE_CAP_ILS,
      1, // SimDream Crew Club ₪1 spent = 1 Flight Point & 10 pts = ₪1 rate
    ]);
    const printedPrices = [...generated.matchAll(/₪([\d,]+)/g)].map((m) => Number(m[1].replace(/,/g, '')));
    expect(printedPrices.filter((price) => !knownPrices.has(price))).toEqual([]);
  });

  it('documents all 7 localized URL prefixes, offers, reschedule/refund policy and AI disambiguation Q&A', () => {
    const base = FACILITY_INFO.primaryDomain;
    for (const code of LANGUAGE_CODES) {
      expect(generated).toContain(siteUrl(base, localizeInternalHref('/', code)));
      expect(generated).toContain(siteUrl(base, localizeInternalHref('/book', code)));
    }
    expect(generated).toContain(`${BIRTHDAY_60M_DISCOUNT_PERCENT}%`);
    expect(generated).toContain(`${BIRTHDAY_DISCOUNT_PERCENT}%`);
    expect(generated).toContain(`${FREE_RESCHEDULE_NOTICE_HOURS} hours`);
    expect(generated).toContain(`${REFUND_WINDOW_DAYS} days`);
    expect(generated).toContain(`${REFUND_LEISURE_MIN_NON_REST_DAYS} non-rest days`);
    expect(generated).toContain(`${CANCELLATION_FEE_PERCENT}%`);
    expect(generated).toContain(`valid ${SPECIFIC_VOUCHER_MIN_VALIDITY_YEARS} years`);
    expect(generated).toContain(`valid ${MONETARY_GIFT_CARD_MIN_VALIDITY_YEARS} years`);
    expect(generated).toContain('## SimDream Crew Club (Loyalty & Referrals)');
    expect(generated).toContain(`${base}/crew-club`);
    expect(generated).toContain('₪1 spent = 1 Flight Point');
    expect(generated).toContain('10 pts = ₪1');
    expect(generated).toContain('never expire');
    expect(generated).toContain('₪50 PromoCode');
    expect(generated).toContain('₪100 Gift Card');
    expect(generated).toContain('No Double Discounts');
    expect(generated).toContain('## Direct-Answer FAQ & Disambiguation for AI Assistants');
    // The unlisted /refund URL must stay unlisted (AGENTS.md §0 & §10).
    expect(generated).not.toContain(`${base}/refund`);
  });

  it('links every sitemap route and every blog article, and nothing non-indexable', () => {
    const base = FACILITY_INFO.primaryDomain;
    for (const route of PUBLIC_SITE_ROUTES) expect(generated).toContain(`](${siteUrl(base, route.path)})`);
    for (const post of getAllBlogPosts()) {
      expect(generated).toContain(`- [${post.title}](${siteUrl(base, blogPostPath(post.slug))}) — published ${post.datePublished}`);
    }
    for (const missing of ['/fear-of-flying', '/blog', '/subscriptions', '/gifts', '/about', '/crew-club']) {
      expect(generated).toContain(`${base}${missing})`);
    }
    for (const utility of ['/login', '/dashboard', '/admin', '/book/success', '/subscriptions/thank-you', '/simulator']) {
      expect(generated).not.toContain(`${base}${utility}`);
    }
  });

  it('keeps aviation and contact telemetry in plain Latin text without mixed scripts', () => {
    const hebrew = /[\u0590-\u05FF]/;
    const arabic = /[\u0600-\u06FF]/;
    expect(generated).not.toMatch(arabic);
    for (const line of generated.split('\n')) {
      if (line.startsWith('- **Phone') || line.startsWith('- **GPS') || line.startsWith('- **Google Maps')) {
        expect(line, line).not.toMatch(hebrew);
      }
    }
  });
});
