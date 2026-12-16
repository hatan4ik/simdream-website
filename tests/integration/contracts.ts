/**
 * Response contracts for active API routes, expressed as strict zod schemas.
 * Strict objects reject unknown keys, so any field added to or removed from a
 * response fails the suite until the contract is updated on purpose.
 */
import { z } from 'zod';

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
/** HH:mm; 24:00 is the Saturday closing boundary. */
const clockTime = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$|^24:00$/);
const isoDateTime = z.iso.datetime();
const nonNegativeInt = z.number().int().nonnegative();
const money = z.number().finite().nonnegative();

export const errorBody = z.strictObject({ error: z.string().min(1) });
export const validationErrorBody = z.strictObject({
  error: z.literal('Invalid request.'),
  fields: z.record(z.string(), z.string().min(1)),
});

const flightSlot = z
  .strictObject({
    id: z.string().min(1),
    date: isoDate,
    startTime: clockTime,
    endTime: clockTime,
    reservedEndTime: clockTime,
    durationMinutes: z.number().int().positive(),
    totalReservedMinutes: z.number().int().positive(),
    available: z.boolean(),
    blockPeriod: z.enum(['morning', 'afternoon', 'evening', 'friday_closer', 'saturday_prime']),
    blockLabel: z.string().min(1),
    isPrimeTime: z.boolean(),
    dynamicPriceIls: money,
    basePriceIls: money,
    yieldPerMinIls: money,
    smartRecommendation: z
      .enum(['optimal_150_pair', 'friday_30m_closer', 'zero_waste_fit', 'daytime_promo_fit'])
      .nullable()
      .optional(),
    recommendationNote: z.string().optional(),
    disabledReason: z
      .enum(['booked', 'orphan_gap', 'daytime_only_promo', 'promo_days_only', 'friday_closer_30m_only', 'exceeds_closing', 'departed'])
      .nullable()
      .optional(),
    disabledNote: z.string().optional(),
    suggestedAlternativeTime: z.string().optional(),
    maxAvailableMinutes: z.number().int().positive().optional(),
  })
  .refine(
    (slot) =>
      slot.available
        ? slot.disabledReason === null && typeof slot.maxAvailableMinutes === 'number'
        : typeof slot.disabledReason === 'string' && typeof slot.disabledNote === 'string',
    'An open slot carries maxAvailableMinutes; a closed slot carries a disabled reason and note.'
  );
export type FlightSlotContract = z.infer<typeof flightSlot>;

export const slotList = z.array(flightSlot);

export const DURATION_KEYS = ['30', '45', '60', '90', '120'] as const;
const durationAvailability = z.record(
  z.enum(DURATION_KEYS),
  z.strictObject({ availableCount: nonNegativeInt, minPriceIls: money })
);

export const slotsWithEfficiency = z.strictObject({
  slots: slotList,
  durationAvailability,
  wixBookingsAuthoritative: z.boolean(),
});

export const simulatorPackage = z.strictObject({
  id: z.string().min(1),
  title: z.string().min(1),
  slug: z.string().regex(/^[a-z0-9-]+$/),
  category: z.enum(['recreational', 'training', 'corporate', 'fear_of_flying']),
  durationMinutes: z.union([z.literal(30), z.literal(45), z.literal(60), z.literal(90), z.literal(120), z.literal(240)]),
  priceIls: z.number().positive(),
  primeTimePriceIls: z.number().positive().optional(),
  priceUsd: z.number().positive(),
  shortDesc: z.string().min(1),
  description: z.string().min(1),
  featured: z.boolean().optional(),
  badge: z.string().optional(),
  daytimeOnly: z.boolean().optional(),
  kantorovichVar: z.enum(['x1', 'x2', 'x3', 'x4', 'pro']).optional(),
  yieldPerMinIls: z.number().positive().optional(),
  features: z.array(z.string().min(1)).min(1),
  includesBriefing: z.boolean(),
  instructorIncluded: z.boolean(),
  guestSeats: nonNegativeInt,
});
export const packageList = z.array(simulatorPackage);

export const workshopCreated = z.strictObject({ id: z.uuid(), status: z.literal('new') });
export const groundSchoolInquiryCreated = z.strictObject({ id: z.uuid(), status: z.literal('new') });

const reviewLanguage = z.enum(['he', 'en', 'ru', 'fr', 'ar', 'es', 'de']);

const googleReview = z.strictObject({
  id: z.string().min(1),
  author: z.string().min(1),
  // Author attribution links only ever point at https (Google Maps profile and lh3 photo), or are absent.
  authorUrl: z.url().startsWith('https://').nullable(),
  authorPhotoUrl: z.url().startsWith('https://lh3.googleusercontent.com/').nullable(),
  rating: z.number().min(0).max(5),
  quote: z.string().min(1),
  relativeTime: z.string(),
  // RFC 3339 from Google, or empty when Google supplied no publish time.
  publishedAt: z.union([isoDateTime, z.literal('')]),
  language: reviewLanguage,
  // Present only when Google translated the review: the text as written, so a reader can switch to it.
  original: z.strictObject({ text: z.string().min(1), language: reviewLanguage }).nullable(),
  characterCount: z.number().int().positive(),
  highlightPill: z.string().optional(),
});

export const reviewsSnapshot = z.strictObject({
  lastUpdated: isoDateTime,
  source: z.string().min(1),
  language: reviewLanguage,
  overallRating: z.number().min(0).max(5),
  totalReviewsCount: nonNegativeInt,
  directReviewsUrl: z.url(),
  reviews: z.array(googleReview),
  hasMore: z.boolean(),
  nextPage: z.number().int().positive().nullable(),
});

/** Parses a response body against its contract; a mismatch fails with zod's issue list. */
export function expectContract<T extends z.ZodType>(schema: T, value: unknown): z.infer<T> {
  return schema.parse(value);
}
