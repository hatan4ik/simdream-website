import { getReservedMinutesForFlight } from './kantorovich-engine';

export interface KantorovichPricing {
  basePriceIls: number;
  dynamicPriceIls: number;
  isPrimeTime: boolean;
  yieldPerMinIls: number;
}

const DURATION_PRICES_ILS = new Map<number, number>([
  [30, 450],
  [45, 490],
  [60, 690],
  [90, 850],
  [120, 1200],
]);

/**
 * Dynamic Shadow Pricing per Kantorovich Model:
 * - 30 min (45m reserved): 450 ILS (10.00 ILS/min)
 * - 45 min Promo (60m reserved): 490 ILS (8.17 ILS/min) - Departures 10:00-18:00 only
 * - 60 min Standard (75m reserved): 690 ILS (9.20 ILS/min)
 * - 90 min Long (105m reserved): 850 ILS flat all day (8.10 ILS/min)
 * - 120 min Grand Consumer (150m reserved): 1200 ILS (8.00 ILS/min)
 */
export function getKantorovichPricing(
  durationMinutes: number,
  startMinutes: number,
  isSaturday: boolean
): KantorovichPricing {
  const isPrimeTime = isSaturday || startMinutes >= 18 * 60;
  const reserved = getReservedMinutesForFlight(durationMinutes);
  const priceIls = DURATION_PRICES_ILS.get(durationMinutes) ?? durationMinutes * 12;

  return {
    basePriceIls: priceIls,
    dynamicPriceIls: priceIls,
    isPrimeTime,
    yieldPerMinIls: +(priceIls / reserved).toFixed(2),
  };
}
