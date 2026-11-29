/** Departure window of the 45-minute Discounted Promotion, in minutes from midnight; both ends are sold. */
export const PROMO_45_FIRST_DEPARTURE_MINUTES = 10 * 60;
export const PROMO_45_LAST_DEPARTURE_MINUTES = 18 * 60;

export function isWithin45MinutePromoWindow(startMinutes: number): boolean {
  return startMinutes >= PROMO_45_FIRST_DEPARTURE_MINUTES && startMinutes <= PROMO_45_LAST_DEPARTURE_MINUTES;
}
