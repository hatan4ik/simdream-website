/**
 * Slim structural & numeric registry for the "Around the World in 80 Days"
 * Boeing 737 MAX 8 global tours (Northern & Southern Hemisphere eastbound loops)
 * and the Charity Flight Relay fundraising hub.
 *
 * Client components import only from this file and receive single-locale prose
 * via the `world-tour-80` i18n namespace (`public/data/i18n/ns/world-tour-80/<lang>.json`),
 * keeping all 7-locale copy dictionaries out of client and Worker JS bundles.
 */

export type WorldTourHemisphereId = 'northern' | 'southern';

type WorldTourHighlightTag =
  | 'date-line'
  | 'etops-180'
  | 'short-field'
  | 'rnp-ar'
  | 'cat3'
  | 'classic';

interface WorldTourLegMeta {
  legNumber: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;
  fromIcao: string;
  toIcao: string;
  distanceNm: number;
  highlightTag?: WorldTourHighlightTag;
}

interface WorldTourHemisphereMeta {
  id: WorldTourHemisphereId;
  totalDistanceNm: number;
  maxLegNm: number;
  legs: readonly WorldTourLegMeta[];
}

interface WorldTourLegCopy {
  routeName: string;
  brief: string;
}

interface WorldTourHemisphereCopy {
  tabLabel: string;
  subtitle: string;
  homeBaseNote?: string;
  legs: readonly [
    WorldTourLegCopy,
    WorldTourLegCopy,
    WorldTourLegCopy,
    WorldTourLegCopy,
    WorldTourLegCopy,
    WorldTourLegCopy,
    WorldTourLegCopy,
    WorldTourLegCopy,
    WorldTourLegCopy,
    WorldTourLegCopy,
  ];
}

interface WorldTourFundraisingFormatCopy {
  title: string;
  tag: string;
  description: string;
}

export interface WorldTour80NamespaceCopy {
  badge: string;
  title: string;
  subtitle: string;
  telemetryAircraft: string;
  telemetryLegs: string;
  telemetryDateLine: string;
  legPrefix: string;
  nmUnit: string;
  totalLabel: string;
  tags: Record<WorldTourHighlightTag, string>;
  hemispheres: Record<WorldTourHemisphereId, WorldTourHemisphereCopy>;
  packagesTitle: string;
  packagesSubtitle: string;
  dedicated60Badge: string;
  dedicated90Badge: string;
  dedicated90CoPilotNote: string;
  express120Badge: string;
  express120Title: string;
  express120Desc: string;
  express120Cta: string;
  startTourCta: string;
  existingTrackTitle: string;
  existingTrackDesc: string;
  fundraisingBadge: string;
  fundraisingTitle: string;
  fundraisingSubtitle: string;
  fundraisingFormats: readonly [
    WorldTourFundraisingFormatCopy,
    WorldTourFundraisingFormatCopy,
    WorldTourFundraisingFormatCopy,
  ];
  fundraisingComplianceNote: string;
  fundraisingCta: string;
  fundraisingContactPrefill: string;
}

export const WORLD_TOUR_80_MAX_RANGE_NM = 3550 as const;

export const WORLD_TOUR_80_HEMISPHERES: Readonly<Record<WorldTourHemisphereId, WorldTourHemisphereMeta>> = {
  northern: {
    id: 'northern',
    totalDistanceNm: 18890,
    maxLegNm: 3315,
    legs: [
      { legNumber: 1, fromIcao: 'EGLL', toIcao: 'HECA', distanceNm: 1910, highlightTag: 'classic' },
      { legNumber: 2, fromIcao: 'HECA', toIcao: 'VABB', distanceNm: 2340 },
      { legNumber: 3, fromIcao: 'VABB', toIcao: 'VECC', distanceNm: 900 },
      { legNumber: 4, fromIcao: 'VECC', toIcao: 'VHHX', distanceNm: 1430, highlightTag: 'classic' },
      { legNumber: 5, fromIcao: 'VHHX', toIcao: 'RJTT', distanceNm: 1565 },
      { legNumber: 6, fromIcao: 'RJTT', toIcao: 'PHNL', distanceNm: 3315, highlightTag: 'date-line' },
      { legNumber: 7, fromIcao: 'PHNL', toIcao: 'KSFO', distanceNm: 2085, highlightTag: 'etops-180' },
      { legNumber: 8, fromIcao: 'KSFO', toIcao: 'KJFK', distanceNm: 2245 },
      { legNumber: 9, fromIcao: 'KJFK', toIcao: 'EICK', distanceNm: 2795, highlightTag: 'etops-180' },
      { legNumber: 10, fromIcao: 'EICK', toIcao: 'EGLL', distanceNm: 305, highlightTag: 'cat3' },
    ],
  },
  southern: {
    id: 'southern',
    totalDistanceNm: 23130,
    maxLegNm: 3180,
    legs: [
      { legNumber: 1, fromIcao: 'FACT', toIcao: 'HTKJ', distanceNm: 2100 },
      { legNumber: 2, fromIcao: 'HTKJ', toIcao: 'FIMP', distanceNm: 1575 },
      { legNumber: 3, fromIcao: 'FIMP', toIcao: 'YPPH', distanceNm: 3180, highlightTag: 'etops-180' },
      { legNumber: 4, fromIcao: 'YPPH', toIcao: 'NZQN', distanceNm: 2690, highlightTag: 'rnp-ar' },
      { legNumber: 5, fromIcao: 'NZQN', toIcao: 'NTAA', distanceNm: 2670, highlightTag: 'date-line' },
      { legNumber: 6, fromIcao: 'NTAA', toIcao: 'SCIP', distanceNm: 2295, highlightTag: 'etops-180' },
      { legNumber: 7, fromIcao: 'SCIP', toIcao: 'SAWH', distanceNm: 2500 },
      { legNumber: 8, fromIcao: 'SAWH', toIcao: 'SBRJ', distanceNm: 2245, highlightTag: 'short-field' },
      { legNumber: 9, fromIcao: 'SBGL', toIcao: 'FHSH', distanceNm: 2170, highlightTag: 'etops-180' },
      { legNumber: 10, fromIcao: 'FHSH', toIcao: 'FACT', distanceNm: 1705, highlightTag: 'classic' },
    ],
  },
};
