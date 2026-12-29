/**
 * Authoritative media manifest for the Home Page (`/`) editorial spreads.
 *
 * Pairs real Tel Aviv Boeing 737 MAX simulator photography (for hardware,
 * captain mentorship, and hero LCP) with bespoke rights-clear aviation
 * editorial plates (`public/media/home/*.webp`) so no two Hero Spotlight
 * slides share an image and every primary section on `/` alternates rich
 * photographic moments with quiet typographic grids.
 */

interface HomeEditorialImageSpec {
  readonly imageSrc: string;
  readonly width: number;
  readonly height: number;
}

export const HOME_SPOTLIGHT_EDITORIAL = {
  worldTrios: {
    imageSrc: '/media/home/spotlight-world-trios.webp',
    width: 960,
    height: 540,
  },
  worldTour: {
    imageSrc: '/media/home/spotlight-world-tour.webp',
    width: 960,
    height: 540,
  },
  crewClub: {
    imageSrc: '/media/home/spotlight-crew-club.webp',
    width: 960,
    height: 540,
  },
  proIfr: {
    imageSrc: '/media/home/spotlight-pro-ifr.webp',
    width: 960,
    height: 540,
  },
  journal: {
    imageSrc: '/media/home/spotlight-journal.webp',
    width: 960,
    height: 540,
  },
} as const satisfies Record<string, HomeEditorialImageSpec>;

export const HOME_ROUTE_GATE_MEDIA: Readonly<Record<'experiences' | 'pro', HomeEditorialImageSpec>> = {
  experiences: {
    imageSrc: '/media/home/route-gate-experiences.webp',
    width: 800,
    height: 350,
  },
  pro: {
    imageSrc: '/media/cockpit/captain-mentorship.webp',
    width: 1200,
    height: 900,
  },
};

export const HOME_JOURNEY_TRIPTYCH: readonly [
  HomeEditorialImageSpec,
  HomeEditorialImageSpec,
  HomeEditorialImageSpec,
] = [
  { imageSrc: '/media/home/journey-briefing.webp', width: 640, height: 360 },
  { imageSrc: '/media/home/journey-flight.webp', width: 640, height: 360 },
  { imageSrc: '/media/home/journey-debrief.webp', width: 640, height: 360 },
];

export const HOME_WHY_FLAGSHIP_MEDIA: readonly [
  HomeEditorialImageSpec,
  HomeEditorialImageSpec,
] = [
  { imageSrc: '/media/cockpit/captain-seat-daylight.webp', width: 1200, height: 900 },
  { imageSrc: '/media/cockpit/alpine-approach.webp', width: 1600, height: 901 },
];

export const HOME_CLOSING_SPREAD_MEDIA: HomeEditorialImageSpec = {
  imageSrc: '/media/home/closing-runway-spread.webp',
  width: 960,
  height: 540,
};
