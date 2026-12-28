import { SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';

const CORPORATE_CRM_PACKAGE = SIMULATOR_PACKAGES.find((pkg) => pkg.id === 'pkg-corporate-crm');
if (!CORPORATE_CRM_PACKAGE) {
  throw new Error('Missing pkg-corporate-crm in SIMULATOR_PACKAGES');
}

interface WorkshopTier {
  id: 'half-day' | 'full-day';
  bookable: boolean;
  packageId?: string;
  durationMinutes: number;
  durationHours: number;
  maxParticipants: number;
  priceIls: number;
}

/**
 * Shared corporate workshop tiers consumed by `/workshops` and the `page-faqs` namespace.
 * `halfDay` derives strictly from `pkg-corporate-crm` in `SIMULATOR_PACKAGES`; `fullDay` stays
 * outside `SIMULATOR_PACKAGES` to preserve catalog parity and site-wide `LocalBusiness.priceRange`.
 */
export const WORKSHOP_TIERS: {
  readonly halfDay: WorkshopTier;
  readonly fullDay: WorkshopTier;
} = {
  halfDay: {
    id: 'half-day',
    bookable: true,
    packageId: CORPORATE_CRM_PACKAGE.id,
    durationMinutes: CORPORATE_CRM_PACKAGE.durationMinutes,
    durationHours: CORPORATE_CRM_PACKAGE.durationMinutes / 60,
    maxParticipants: CORPORATE_CRM_PACKAGE.guestSeats,
    priceIls: CORPORATE_CRM_PACKAGE.priceIls,
  },
  fullDay: {
    id: 'full-day',
    bookable: false,
    durationMinutes: 480,
    durationHours: 8,
    maxParticipants: 12,
    priceIls: 11900,
  },
} as const;
