import { SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { GIFT_CARD_DESIGNS } from '@/lib/catalog/gift-card-designs';
import {
  CONSUMER_SUBSCRIPTION_PASSES_META,
  PRO_SUBSCRIPTION_PASSES_META,
  getSubscriptionPassMetaFinancials,
} from '@/lib/data/subscription-passes-meta';
import { applyBirthdayDiscount, getBirthdayEligiblePackages, type BirthdayPrice } from '@/lib/discounts/birthday';

/**
 * Everything /offers states about money, read from the registries (AGENTS.md §8): no price, duration
 * or percentage on the page is typed by hand. Pure functions, no React.
 */

export interface BirthdayExample {
  packageId: string;
  durationMinutes: number;
  price: BirthdayPrice;
}

/** The flagship eligible flight (the featured consumer package, else the first eligible one). */
export function getBirthdayExample(): BirthdayExample {
  const eligible = getBirthdayEligiblePackages();
  const featured = eligible.find((entry) => SIMULATOR_PACKAGES.find((pkg) => pkg.id === entry.id)?.featured);
  const chosen = featured ?? eligible[0];
  if (!chosen) throw new Error('No package is eligible for the birthday discount.');
  return { packageId: chosen.id, durationMinutes: chosen.durationMinutes, price: applyBirthdayDiscount(chosen.priceIls, chosen.discountPercent) };
}

export interface DaytimePromotion {
  id: string;
  slug: string;
  durationMinutes: number;
  priceIls: number;
}

/** The Discounted Promotion package: the one flagged `daytimeOnly` in the registry. */
export function getDaytimePromotion(): DaytimePromotion {
  const promo = SIMULATOR_PACKAGES.find((pkg) => pkg.daytimeOnly);
  if (!promo) throw new Error('The package registry has no Discounted Promotion.');
  return { id: promo.id, slug: promo.slug, durationMinutes: promo.durationMinutes, priceIls: promo.priceIls };
}

/** Largest saving of the consumer flight tracks against single flights, in whole percent. */
export function getConsumerTrackSavingPercent(): number {
  return Math.max(...CONSUMER_SUBSCRIPTION_PASSES_META.map((pass) => getSubscriptionPassMetaFinancials(pass).savingsPercent));
}

/** Smallest and largest saving of the professional tracks, in whole percent. */
export function getProTrackSavingRange(): { minPercent: number; maxPercent: number } {
  const percents = PRO_SUBSCRIPTION_PASSES_META.map((pass) => getSubscriptionPassMetaFinancials(pass).savingsPercent);
  return { minPercent: Math.min(...percents), maxPercent: Math.max(...percents) };
}

/** Cheapest and dearest gift card the voucher page sells. */
export function getGiftCardRange(): { minIls: number; maxIls: number } {
  const amounts = GIFT_CARD_DESIGNS.map((design) => design.amountIls);
  return { minIls: Math.min(...amounts), maxIls: Math.max(...amounts) };
}

export interface SaluteHeroesOffer {
  packageId: string;
  slug: string;
  durationMinutes: number;
  priceIls: number;
  discountPercent: number;
  couponCode: string;
}

/**
 * Saluting Our Heroes (`BRAVO15`): 15% off the 90-minute Captains' Challenge (`pkg-ultimate-90`)
 * for active security, military, rescue, and emergency volunteers. Price & slug come from the registry.
 */
export function getSaluteHeroesOffer(): SaluteHeroesOffer {
  const pkg = SIMULATOR_PACKAGES.find((item) => item.id === 'pkg-ultimate-90');
  if (!pkg) throw new Error('The package registry has no pkg-ultimate-90 for Saluting Our Heroes.');
  return {
    packageId: pkg.id,
    slug: pkg.slug,
    durationMinutes: pkg.durationMinutes,
    priceIls: pkg.priceIls,
    discountPercent: 15,
    couponCode: 'BRAVO15',
  };
}
