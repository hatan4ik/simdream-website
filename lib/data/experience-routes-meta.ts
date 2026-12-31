import type { AddonIconName, SimulatorPackage } from '@/types';
import type { WorldTrioModalCopy } from '@/components/experiences/world-trio-modal-he';

export type RouteRegion = 'israel' | 'europe' | 'americas' | 'asia_pacific' | 'africa_middle_east' | 'extreme';

export interface RouteAirport {
  /** Four-letter ICAO location indicator (telemetry, always LTR). */
  icao: string;
  /** Three-letter IATA code shown to guests. */
  iata: string;
}

export interface RouteAirportCopy {
  /** Airport name as a guest knows it. */
  name: string;
  /** The sight or the piece of airmanship that makes the approach memorable. */
  sight: string;
}

export interface WorldRouteCopy {
  title: string;
  tagline: string;
  /** First-person note from the captain, 1–2 sentences. */
  pilotNote: string;
  airports: [RouteAirportCopy, RouteAirportCopy, RouteAirportCopy];
  bestFor: string[];
}

export interface WorldRouteMeta {
  id: string;
  /** Present when the trio is sold as a booking add-on; price and minutes come from FLIGHT_ADDONS. */
  addonId?: string;
  /** Minimum booked session in minutes for on-request routes (defaults to MINIMUM_ROUTE_REQUEST_MINUTES = 60). */
  minimumSessionMinutes?: 60 | 90;
  region: RouteRegion;
  /** Captain's handling rating, 1 (relaxed sightseeing) to 5 (captain-only approach). */
  difficulty: 1 | 2 | 3 | 4 | 5;
  icon: AddonIconName;
  airports: [RouteAirport, RouteAirport, RouteAirport];
}

export interface AdventureCopy {
  title: string;
  description: string;
  /** Where in the world it is flown. */
  where: string;
}

export interface AdventureMeta {
  id: string;
  icon: AddonIconName;
  /** Recommended minimum booked session for the adventure to fit comfortably. */
  minimumSessionMinutes: 45 | 60 | 90;
}

/** Pure JSON-serializable section templates for `public/data/i18n/ns/experiences/<lang>.json`. */
export interface ExperienceRoutesSectionTemplates {
  badge: string;
  title: string;
  subtitle: string;
  captainIntro: string;
  statsRoutes: string;
  statsAirports: string;
  statsWorldwide: string;
  filterAll: string;
  regions: Record<RouteRegion, string>;
  bookableBadgeTemplate: string;
  onRequestBadge: string;
  onRequest90Badge: string;
  extraMinutesTemplate: string;
  difficultyLabel: string;
  difficultyLevels: Record<1 | 2 | 3 | 4 | 5, string>;
  pilotNoteLabel: string;
  bestForLabel: string;
  bookTrioCtaTemplate: string;
  requestRouteCta: string;
  requestRoute90Cta: string;
  bookingIntentEyebrow: string;
  bookingIntentDescriptionTemplate: string;
  bookingIntentAddOn: string;
  routeRequestEyebrow: string;
  routeRequestDescription: string;
  routeRequest90Description: string;
  routeRequestPriceNote: string;
  routeRequestSaved: string;
  routeRequestConfirmation: string;
  adventuresBadge: string;
  adventuresTitle: string;
  adventuresSubtitle: string;
  fromSessionTemplate: string;
  askCaptainCta: string;
  bookableHint: string;
  onRequestHint: string;
  howItWorksTitle: string;
  howItWorksSubtitle: string;
  includedPillarTitle: string;
  includedPillarDescTemplate: string;
  extendedPillarTitleTemplate: string;
  extendedPillarDescTemplate: string;
}

/** Section-level interface copy for the Experience Flights routes section. */
export interface ExperienceRoutesCopy {
  badge: string;
  title: string;
  subtitle: string;
  /** Short captain's introduction, first person. */
  captainIntro: string;
  statsRoutes: string;
  statsAirports: string;
  statsWorldwide: string;
  filterAll: string;
  regions: Record<RouteRegion, string>;
  bookableBadge: (minutes: number) => string;
  onRequestBadge: string;
  onRequest90Badge: string;
  /** Registry-derived upgrade summary: e.g. "90 min total · +₪200 vs 60m (Save ₪250)". */
  extraMinutes: (totalMinutes: number, upgradeDeltaFormatted?: string, savingsFormatted?: string) => string;
  difficultyLabel: string;
  difficultyLevels: Record<1 | 2 | 3 | 4 | 5, string>;
  pilotNoteLabel: string;
  bestForLabel: string;
  bookTrioCta: (minutes: number, totalFormatted?: string) => string;
  requestRouteCta: string;
  requestRoute90Cta: string;
  bookingIntentEyebrow: string;
  bookingIntentDescription: (minutes: number) => string;
  bookingIntentAddOn: string;
  routeRequestEyebrow: string;
  routeRequestDescription: string;
  routeRequest90Description: string;
  routeRequestPriceNote: string;
  routeRequestSaved: string;
  routeRequestConfirmation: string;
  adventuresBadge: string;
  adventuresTitle: string;
  adventuresSubtitle: string;
  /** e.g. "From a 60-minute session" */
  fromSession: (minutes: number) => string;
  askCaptainCta: string;
  bookableHint: string;
  onRequestHint: string;
  howItWorksTitle: string;
  howItWorksSubtitle: string;
  includedPillarTitle: string;
  includedPillarDesc: (count: number) => string;
  extendedPillarTitle: (minutes: number, upgradeDeltaFormatted?: string, totalFormatted?: string) => string;
  extendedPillarDesc: (minutes: number, savingsFormatted?: string, anchorFormatted?: string) => string;
}

/** Per-locale JSON payload emitted into `public/data/i18n/ns/experiences/<lang>.json`. */
export interface ExperiencesNamespaceCopy {
  section: ExperienceRoutesSectionTemplates;
  routes: Record<string, WorldRouteCopy>;
  adventures: Record<string, AdventureCopy>;
  modal: WorldTrioModalCopy;
}

/** A custom World Trio needs the full Captain's Command session, not a short discovery flight. */
export const MINIMUM_ROUTE_REQUEST_MINUTES = 60 as const;

export const ROUTE_REGIONS: RouteRegion[] = [
  'israel',
  'europe',
  'americas',
  'asia_pacific',
  'africa_middle_east',
  'extreme',
];

export const WORLD_ROUTES_META: readonly WorldRouteMeta[] = [
  { id: 'route-extreme-airports', addonId: 'addon-extreme-airports', region: 'extreme', difficulty: 5, icon: 'Compass', airports: [{ icao: 'VQPR', iata: 'PBH' }, { icao: 'VHHX', iata: 'HKG' }, { icao: 'LOWI', iata: 'INN' }] },
  { id: 'route-classical-eu', addonId: 'addon-classical-eu', region: 'europe', difficulty: 2, icon: 'Globe', airports: [{ icao: 'EGLL', iata: 'LHR' }, { icao: 'LFPG', iata: 'CDG' }, { icao: 'EHAM', iata: 'AMS' }] },
  { id: 'route-med-islands', addonId: 'addon-med-islands', region: 'europe', difficulty: 3, icon: 'Globe', airports: [{ icao: 'LGKR', iata: 'CFU' }, { icao: 'LGSK', iata: 'JSI' }, { icao: 'LFMN', iata: 'NCE' }] },
  { id: 'route-us-megacities', addonId: 'addon-us-megacities', region: 'americas', difficulty: 3, icon: 'Globe', airports: [{ icao: 'KLGA', iata: 'LGA' }, { icao: 'KDCA', iata: 'DCA' }, { icao: 'KSFO', iata: 'SFO' }] },
  { id: 'route-night-neon', addonId: 'addon-night-neon', region: 'asia_pacific', difficulty: 3, icon: 'Globe', airports: [{ icao: 'EGLC', iata: 'LCY' }, { icao: 'RJTT', iata: 'HND' }, { icao: 'KLAS', iata: 'LAS' }] },
  { id: 'route-alpine-mountains', addonId: 'addon-alpine-mountains', region: 'extreme', difficulty: 4, icon: 'Compass', airports: [{ icao: 'NZQN', iata: 'ZQN' }, { icao: 'LSGG', iata: 'GVA' }, { icao: 'LOWS', iata: 'SZG' }] },
  { id: 'route-tropical-ocean', addonId: 'addon-tropical-ocean', region: 'americas', difficulty: 3, icon: 'Globe', airports: [{ icao: 'TNCM', iata: 'SXM' }, { icao: 'SBRJ', iata: 'SDU' }, { icao: 'VRMM', iata: 'MLE' }] },
  { id: 'route-middle-east-legends', addonId: 'addon-middle-east-legends', region: 'africa_middle_east', difficulty: 3, icon: 'Globe', airports: [{ icao: 'OMDB', iata: 'DXB' }, { icao: 'LXGB', iata: 'GIB' }, { icao: 'LCLK', iata: 'LCA' }] },
  { id: 'route-israel-home-skies', region: 'israel', difficulty: 2, icon: 'Compass', airports: [{ icao: 'LLBG', iata: 'TLV' }, { icao: 'LLER', iata: 'ETM' }, { icao: 'LLOV', iata: 'VDA' }] },
  { id: 'route-atlantic-outposts', region: 'europe', difficulty: 4, icon: 'Compass', airports: [{ icao: 'LPMA', iata: 'FNC' }, { icao: 'EKVG', iata: 'FAE' }, { icao: 'GCXO', iata: 'TFN' }] },
  { id: 'route-arctic-lights', region: 'europe', difficulty: 3, icon: 'Compass', airports: [{ icao: 'ENTC', iata: 'TOS' }, { icao: 'ENSB', iata: 'LYR' }, { icao: 'BIKF', iata: 'KEF' }] },
  { id: 'route-himalaya-roof', region: 'extreme', difficulty: 5, icon: 'Compass', airports: [{ icao: 'VNKT', iata: 'KTM' }, { icao: 'VILH', iata: 'IXL' }, { icao: 'ZULS', iata: 'LXA' }] },
  { id: 'route-african-horizons', region: 'africa_middle_east', difficulty: 2, icon: 'Globe', airports: [{ icao: 'FACT', iata: 'CPT' }, { icao: 'HTKJ', iata: 'JRO' }, { icao: 'HECA', iata: 'CAI' }] },
  { id: 'route-pacific-winds', region: 'asia_pacific', difficulty: 3, icon: 'Globe', airports: [{ icao: 'NZWN', iata: 'WLG' }, { icao: 'YSSY', iata: 'SYD' }, { icao: 'PHNL', iata: 'HNL' }] },
  { id: 'route-andes-altitude', region: 'americas', difficulty: 4, icon: 'Compass', airports: [{ icao: 'MHTG', iata: 'TGU' }, { icao: 'SEQM', iata: 'UIO' }, { icao: 'SLLP', iata: 'LPB' }] },
  { id: 'route-north-american-wilderness', region: 'americas', difficulty: 3, icon: 'Compass', airports: [{ icao: 'KJAC', iata: 'JAC' }, { icao: 'PANC', iata: 'ANC' }, { icao: 'CYVR', iata: 'YVR' }] },
  { id: 'route-lost-runways', addonId: 'addon-lost-runways', region: 'extreme', difficulty: 4, icon: 'Compass', airports: [{ icao: 'LLET', iata: 'ETH' }, { icao: 'EDDI', iata: 'THF' }, { icao: 'LGAT', iata: 'ATH' }] },
  { id: 'route-italian-volcanoes', addonId: 'addon-italian-volcanoes', region: 'europe', difficulty: 4, icon: 'Compass', airports: [{ icao: 'LICR', iata: 'REG' }, { icao: 'LIRN', iata: 'NAP' }, { icao: 'LICC', iata: 'CTA' }] },
  { id: 'route-patagonia-end', addonId: 'addon-patagonia-end', region: 'americas', difficulty: 4, icon: 'Compass', airports: [{ icao: 'SAWH', iata: 'USH' }, { icao: 'SCCI', iata: 'PUQ' }, { icao: 'SAZS', iata: 'BRC' }] },
  { id: 'route-atlantic-stepping-stones', addonId: 'addon-atlantic-stepping-stones', region: 'europe', difficulty: 3, icon: 'Globe', airports: [{ icao: 'EINN', iata: 'SNN' }, { icao: 'LPLA', iata: 'TER' }, { icao: 'CYQX', iata: 'YQX' }] },
  { id: 'route-ring-of-fire-sea', addonId: 'addon-ring-of-fire-sea', region: 'asia_pacific', difficulty: 3, icon: 'Globe', airports: [{ icao: 'RJBB', iata: 'KIX' }, { icao: 'VMMC', iata: 'MFM' }, { icao: 'WADD', iata: 'DPS' }] },
  { id: 'route-east-asia-insiders', addonId: 'addon-east-asia-insiders', region: 'asia_pacific', difficulty: 4, icon: 'Compass', airports: [{ icao: 'RKPK', iata: 'PUS' }, { icao: 'RCSS', iata: 'TSA' }, { icao: 'RJFF', iata: 'FUK' }] },
  { id: 'route-red-sea-rift', addonId: 'addon-red-sea-rift', region: 'africa_middle_east', difficulty: 2, icon: 'Globe', airports: [{ icao: 'OJAQ', iata: 'AQJ' }, { icao: 'HESH', iata: 'SSH' }, { icao: 'OOMS', iata: 'MCT' }] },
  { id: 'route-aegean-meltemi', addonId: 'addon-aegean-meltemi', region: 'europe', difficulty: 3, icon: 'Globe', airports: [{ icao: 'LGRP', iata: 'RHO' }, { icao: 'LGSR', iata: 'JTR' }, { icao: 'LCPH', iata: 'PFO' }] },
  { id: 'route-isafjordur-aurora', addonId: 'addon-isafjordur-aurora', region: 'extreme', difficulty: 5, icon: 'Compass', airports: [{ icao: 'BIIS', iata: 'IFJ' }, { icao: 'EFRO', iata: 'RVN' }, { icao: 'PAFA', iata: 'FAI' }] },
  { id: 'route-new-seven-wonders', minimumSessionMinutes: 90, region: 'extreme', difficulty: 4, icon: 'Globe', airports: [{ icao: 'SPZO', iata: 'CUZ' }, { icao: 'LIRF', iata: 'FCO' }, { icao: 'ZBAA', iata: 'PEK' }] },
  { id: 'route-ancient-wonders', minimumSessionMinutes: 90, region: 'africa_middle_east', difficulty: 2, icon: 'Globe', airports: [{ icao: 'OJAI', iata: 'AMM' }, { icao: 'VIAG', iata: 'AGR' }, { icao: 'MMUN', iata: 'CUN' }] },
  { id: 'route-glacier-fjords', minimumSessionMinutes: 90, region: 'americas', difficulty: 5, icon: 'Compass', airports: [{ icao: 'PAJN', iata: 'JNU' }, { icao: 'BGSF', iata: 'SFJ' }, { icao: 'ENBO', iata: 'BOO' }] },
  { id: 'route-midnight-skylines', minimumSessionMinutes: 90, region: 'asia_pacific', difficulty: 3, icon: 'Globe', airports: [{ icao: 'WSSS', iata: 'SIN' }, { icao: 'OTHH', iata: 'DOH' }, { icao: 'ZSSS', iata: 'SHA' }] },
  { id: 'route-us-tight-strips', minimumSessionMinutes: 90, region: 'americas', difficulty: 4, icon: 'Compass', airports: [{ icao: 'KSAN', iata: 'SAN' }, { icao: 'KMDW', iata: 'MDW' }, { icao: 'KMIA', iata: 'MIA' }] },
  { id: 'route-books-flight-deck', minimumSessionMinutes: 90, region: 'europe', difficulty: 3, icon: 'BookOpen', airports: [{ icao: 'LFBO', iata: 'TLS' }, { icao: 'EGPH', iata: 'EDI' }, { icao: 'GMMN', iata: 'CMN' }] },
  { id: 'route-cinema-spies', minimumSessionMinutes: 90, region: 'europe', difficulty: 3, icon: 'Compass', airports: [{ icao: 'LIPZ', iata: 'VCE' }, { icao: 'LRCL', iata: 'CLJ' }, { icao: 'LTFM', iata: 'IST' }] },
  { id: 'route-grand-prix-skies', minimumSessionMinutes: 90, region: 'europe', difficulty: 3, icon: 'Zap', airports: [{ icao: 'LIML', iata: 'LIN' }, { icao: 'OBBI', iata: 'BAH' }, { icao: 'KAUS', iata: 'AUS' }] },
  { id: 'route-ifr-easter-eggs', addonId: 'addon-ifr-easter-eggs', region: 'americas', difficulty: 3, icon: 'Compass', airports: [{ icao: 'KATL', iata: 'ATL' }, { icao: 'KPSM', iata: 'PSM' }, { icao: 'KMCI', iata: 'MCI' }] },
  { id: 'route-ifr-pop-culture', minimumSessionMinutes: 90, region: 'americas', difficulty: 2, icon: 'Globe', airports: [{ icao: 'KMCO', iata: 'MCO' }, { icao: 'KBNA', iata: 'BNA' }, { icao: 'EIDW', iata: 'DUB' }] },
  { id: 'route-ifr-torture-test', minimumSessionMinutes: 90, region: 'extreme', difficulty: 5, icon: 'Compass', airports: [{ icao: 'KEGE', iata: 'EGE' }, { icao: 'LFLB', iata: 'CMF' }, { icao: 'KBUR', iata: 'BUR' }] },
  { id: 'route-spaceports-test-pilots', minimumSessionMinutes: 90, region: 'americas', difficulty: 3, icon: 'Zap', airports: [{ icao: 'KTTS', iata: 'TTS' }, { icao: 'KEDW', iata: 'EDW' }, { icao: 'KBFI', iata: 'BFI' }] },
  { id: 'route-forbidden-edge-runways', minimumSessionMinutes: 90, region: 'extreme', difficulty: 4, icon: 'Compass', airports: [{ icao: 'ZKPY', iata: 'FNJ' }, { icao: 'FHSH', iata: 'HLE' }, { icao: 'SCIP', iata: 'IPC' }] },
  { id: 'route-etops-ocean-lifelines', minimumSessionMinutes: 90, region: 'asia_pacific', difficulty: 4, icon: 'Globe', airports: [{ icao: 'PMDY', iata: 'MDY' }, { icao: 'PWAK', iata: 'AWK' }, { icao: 'TXKF', iata: 'BDA' }] },
];

export const ADVENTURES_META: readonly AdventureMeta[] = [
  { id: 'adventure-dead-sea-low-pass', icon: 'Compass', minimumSessionMinutes: 45 },
  { id: 'adventure-etops-crossing', icon: 'Globe', minimumSessionMinutes: 90 },
  { id: 'adventure-everest-flyover', icon: 'Compass', minimumSessionMinutes: 60 },
  { id: 'adventure-storm-diversion', icon: 'CloudLightning', minimumSessionMinutes: 60 },
  { id: 'adventure-round-the-world', icon: 'Globe', minimumSessionMinutes: 90 },
  { id: 'adventure-your-hometown', icon: 'Compass', minimumSessionMinutes: 45 },
  { id: 'adventure-old-eilat', icon: 'Compass', minimumSessionMinutes: 45 },
  { id: 'adventure-hudson-bird-strike', icon: 'CloudLightning', minimumSessionMinutes: 60 },
  { id: 'adventure-etna-ash-diversion', icon: 'CloudLightning', minimumSessionMinutes: 60 },
  { id: 'adventure-polar-night-sector', icon: 'Globe', minimumSessionMinutes: 90 },
];

/** Authoritative set of bookable World Trio add-on IDs (shared by booking & modal triggers). */
export const WORLD_TRIO_ADDON_IDS: ReadonlySet<string> = new Set(
  WORLD_ROUTES_META.flatMap((route) => (route.addonId ? [route.addonId] : []))
);

const WORLD_ROUTE_BY_ADDON_ID: ReadonlyMap<string, WorldRouteMeta> = new Map(
  WORLD_ROUTES_META.flatMap((route) => (route.addonId ? [[route.addonId, route] as const] : []))
);

/** Returns the curated World Trio metadata backing a bookable add-on id, if any. */
export function getWorldRouteByAddonId(addonId: string): WorldRouteMeta | undefined {
  return WORLD_ROUTE_BY_ADDON_ID.get(addonId);
}

/** True when an add-on ID represents one of the 18 bookable World Trio routes. */
export function isWorldTrioAddonId(addonId: string): boolean {
  return WORLD_TRIO_ADDON_IDS.has(addonId);
}

/** True when a flight package includes at least one World Trio (recreational 60m+). */
export function packageHasWorldTrio(
  pkg: Pick<SimulatorPackage, 'category' | 'durationMinutes'>
): boolean {
  return pkg.category === 'recreational' && pkg.durationMinutes >= 60;
}

/** Total number of distinct airports across all curated routes. */
export function countRouteAirports(routes: readonly Pick<WorldRouteMeta, 'airports'>[] = WORLD_ROUTES_META): number {
  return new Set(routes.flatMap((route) => route.airports.map((airport) => airport.icao))).size;
}

/** Hydrates pure JSON section templates into callable formatter helpers. */
export function hydrateExperienceRoutesCopy(t: ExperienceRoutesSectionTemplates): ExperienceRoutesCopy {
  return {
    badge: t.badge,
    title: t.title,
    subtitle: t.subtitle,
    captainIntro: t.captainIntro,
    statsRoutes: t.statsRoutes,
    statsAirports: t.statsAirports,
    statsWorldwide: t.statsWorldwide,
    filterAll: t.filterAll,
    regions: t.regions,
    bookableBadge: (minutes) => t.bookableBadgeTemplate.replace('{minutes}', String(minutes)),
    onRequestBadge: t.onRequestBadge,
    onRequest90Badge: t.onRequest90Badge,
    extraMinutes: (totalMinutes, upgradeDelta = '₪200', savings = '₪250') =>
      t.extraMinutesTemplate
        .replace('{minutes}', String(totalMinutes))
        .replace('{upgradeDelta}', upgradeDelta)
        .replace('{savings}', savings),
    difficultyLabel: t.difficultyLabel,
    difficultyLevels: t.difficultyLevels,
    pilotNoteLabel: t.pilotNoteLabel,
    bestForLabel: t.bestForLabel,
    bookTrioCta: (minutes, total = '₪890') =>
      t.bookTrioCtaTemplate.replace('{minutes}', String(minutes)).replace('{total}', total),
    requestRouteCta: t.requestRouteCta,
    requestRoute90Cta: t.requestRoute90Cta,
    bookingIntentEyebrow: t.bookingIntentEyebrow,
    bookingIntentDescription: (minutes) => t.bookingIntentDescriptionTemplate.replace('{minutes}', String(minutes)),
    bookingIntentAddOn: t.bookingIntentAddOn,
    routeRequestEyebrow: t.routeRequestEyebrow,
    routeRequestDescription: t.routeRequestDescription,
    routeRequest90Description: t.routeRequest90Description,
    routeRequestPriceNote: t.routeRequestPriceNote,
    routeRequestSaved: t.routeRequestSaved,
    routeRequestConfirmation: t.routeRequestConfirmation,
    adventuresBadge: t.adventuresBadge,
    adventuresTitle: t.adventuresTitle,
    adventuresSubtitle: t.adventuresSubtitle,
    fromSession: (minutes) => t.fromSessionTemplate.replace('{minutes}', String(minutes)),
    askCaptainCta: t.askCaptainCta,
    bookableHint: t.bookableHint,
    onRequestHint: t.onRequestHint,
    howItWorksTitle: t.howItWorksTitle,
    howItWorksSubtitle: t.howItWorksSubtitle,
    includedPillarTitle: t.includedPillarTitle,
    includedPillarDesc: (count) => t.includedPillarDescTemplate.replace('{count}', String(count)),
    extendedPillarTitle: (minutes, upgradeDelta = '₪200', total = '₪890') =>
      t.extendedPillarTitleTemplate
        .replace('{minutes}', String(minutes))
        .replace('{upgradeDelta}', upgradeDelta)
        .replace('{total}', total),
    extendedPillarDesc: (minutes, savings = '₪290', anchor = '₪1,140') =>
      t.extendedPillarDescTemplate
        .replace('{minutes}', String(minutes))
        .replace('{savings}', savings)
        .replace('{anchor}', anchor),
  };
}
