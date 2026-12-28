'use client';

import React, { useMemo } from 'react';
import {
  WORLD_TOUR_80_HEMISPHERES,
  type WorldTourHemisphereId,
} from '@/lib/data/world-tour-80-meta';

interface GeoPoint {
  lat: number;
  lon: number;
}

const WAYPOINTS: Readonly<Record<string, GeoPoint>> = {
  EGLL: { lat: 51.47, lon: -0.45 },
  HECA: { lat: 30.12, lon: 31.41 },
  VABB: { lat: 19.09, lon: 72.87 },
  VECC: { lat: 22.65, lon: 88.45 },
  VHHX: { lat: 22.32, lon: 114.2 },
  RJTT: { lat: 35.55, lon: 139.78 },
  PHNL: { lat: 21.32, lon: -157.92 },
  KSFO: { lat: 37.62, lon: -122.38 },
  KJFK: { lat: 40.64, lon: -73.78 },
  EICK: { lat: 51.84, lon: -8.49 },
  FACT: { lat: -33.97, lon: 18.6 },
  HTKJ: { lat: -3.43, lon: 37.07 },
  FIMP: { lat: -20.43, lon: 57.68 },
  YPPH: { lat: -31.94, lon: 115.97 },
  NZQN: { lat: -45.02, lon: 168.74 },
  NTAA: { lat: -17.56, lon: -149.61 },
  SCIP: { lat: -27.16, lon: -109.42 },
  SAWH: { lat: -54.84, lon: -68.3 },
  SBRJ: { lat: -22.91, lon: -43.16 },
  SBGL: { lat: -22.81, lon: -43.25 },
  FHSH: { lat: -15.96, lon: -5.65 },
};

const MAP_W = 960;
const MAP_H = 360;
const DEG = Math.PI / 180;

/** Simplified natural-earth landmass silhouettes in equirectangular 960x360 coordinates. */
const CONTINENT_PATHS: readonly string[] = [
  // North & Central America
  'M 42,58 L 118,46 L 210,50 L 294,68 L 310,96 L 272,118 L 246,144 L 222,162 L 248,176 L 230,188 L 194,166 L 160,132 L 136,102 L 88,92 Z',
  // Greenland
  'M 342,24 L 412,20 L 424,52 L 382,72 L 352,60 Z',
  // South America
  'M 254,180 L 304,176 L 368,208 L 386,232 L 348,274 L 314,316 L 292,318 L 284,274 L 266,226 Z',
  // Europe
  'M 448,96 L 468,68 L 518,48 L 574,56 L 584,84 L 542,100 L 502,108 L 468,110 Z',
  // Africa
  'M 442,118 L 520,114 L 566,136 L 606,162 L 584,218 L 548,266 L 522,262 L 504,212 L 478,186 L 438,162 Z',
  // Madagascar
  'M 596,222 L 608,214 L 610,238 L 598,244 Z',
  // Asia
  'M 578,52 L 732,44 L 876,56 L 916,74 L 874,104 L 832,126 L 802,158 L 764,172 L 744,196 L 724,182 L 708,158 L 680,174 L 656,148 L 620,148 L 592,130 L 566,112 Z',
  // Japan
  'M 844,104 L 860,96 L 862,118 L 842,126 Z',
  // Indonesia / SE Asia archipelago
  'M 744,194 L 784,202 L 826,204 L 820,214 L 768,210 L 740,202 Z',
  // Australia
  'M 786,226 L 856,222 L 892,250 L 876,282 L 818,278 L 782,258 Z',
  // New Zealand
  'M 918,276 L 936,262 L 942,276 L 922,294 Z',
];

function project(lat: number, lon: number): [number, number] {
  const x = ((lon + 180) / 360) * MAP_W;
  const y = ((90 - lat) / 180) * MAP_H;
  return [Number(x.toFixed(1)), Number(y.toFixed(1))];
}

function greatCircleSegments(from: GeoPoint, to: GeoPoint, steps = 28): string[] {
  const lat1 = from.lat * DEG;
  const lon1 = from.lon * DEG;
  const lat2 = to.lat * DEG;
  const lon2 = to.lon * DEG;

  const x1 = Math.cos(lat1) * Math.cos(lon1);
  const y1 = Math.cos(lat1) * Math.sin(lon1);
  const z1 = Math.sin(lat1);
  const x2 = Math.cos(lat2) * Math.cos(lon2);
  const y2 = Math.cos(lat2) * Math.sin(lon2);
  const z2 = Math.sin(lat2);

  const dot = Math.max(-1, Math.min(1, x1 * x2 + y1 * y2 + z1 * z2));
  const omega = Math.acos(dot);
  const sinOmega = Math.sin(omega);

  const segments: Array<Array<[number, number]>> = [[]];
  let prevLon: number | null = null;

  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    let x: number;
    let y: number;
    let z: number;
    if (sinOmega < 1e-6) {
      x = x1;
      y = y1;
      z = z1;
    } else {
      const a = Math.sin((1 - f) * omega) / sinOmega;
      const b = Math.sin(f * omega) / sinOmega;
      x = a * x1 + b * x2;
      y = a * y1 + b * y2;
      z = a * z1 + b * z2;
    }
    const lat = Math.atan2(z, Math.sqrt(x * x + y * y)) / DEG;
    const lon = Math.atan2(y, x) / DEG;

    if (prevLon !== null && Math.abs(lon - prevLon) > 180) {
      segments.push([]);
    }
    segments[segments.length - 1].push(project(lat, lon));
    prevLon = lon;
  }

  return segments
    .filter((pts) => pts.length >= 2)
    .map((pts) => pts.map(([px, py], idx) => `${idx === 0 ? 'M' : 'L'}${px},${py}`).join(' '));
}

interface WorldTourRouteMapProps {
  hemisphere: WorldTourHemisphereId;
  activeLegNumber: number | null;
}

/**
 * Pure-SVG spherical great-circle flight path strip for the 10-leg Around the
 * World in 80 Days loops. Zero external map dependencies, zero Worker bytes,
 * and fully theme-mapped across Brand Daylight, Clean Studio, and Cockpit Night.
 */
export function WorldTourRouteMap({ hemisphere, activeLegNumber }: WorldTourRouteMapProps) {
  const meta = WORLD_TOUR_80_HEMISPHERES[hemisphere];

  const { arcs, stops } = useMemo(() => {
    const computedArcs = meta.legs.flatMap((leg) => {
      const from = WAYPOINTS[leg.fromIcao];
      const to = WAYPOINTS[leg.toIcao];
      if (!from || !to) return [];
      const paths = greatCircleSegments(from, to);
      const isHighlight = leg.highlightTag === 'date-line' || leg.highlightTag === 'etops-180';
      return paths.map((d, segIdx) => ({
        key: `${leg.legNumber}-${segIdx}`,
        legNumber: leg.legNumber,
        d,
        isHighlight,
      }));
    });

    const uniqueIcaos = Array.from(
      new Set(meta.legs.flatMap((leg) => [leg.fromIcao, leg.toIcao]))
    );
    const computedStops = uniqueIcaos
      .map((icao) => {
        const pt = WAYPOINTS[icao];
        if (!pt) return null;
        const [cx, cy] = project(pt.lat, pt.lon);
        return { icao, cx, cy };
      })
      .filter((entry): entry is { icao: string; cx: number; cy: number } => Boolean(entry));

    return { arcs: computedArcs, stops: computedStops };
  }, [meta]);

  return (
    <div
      dir="ltr"
      data-world-tour-map={hemisphere}
      className="rounded-2xl border border-slate-800 bg-slate-950/70 p-3 sm:p-4 overflow-hidden"
    >
      <svg
        viewBox={`0 0 ${MAP_W} ${MAP_H}`}
        aria-hidden="true"
        className="w-full h-auto block"
      >
        {/* Subtle graticule: Equator, Tropics, and meridians */}
        <g className="text-slate-400" stroke="currentColor" strokeOpacity="0.22" strokeWidth="0.75" fill="none">
          <line x1="0" y1="180" x2={MAP_W} y2="180" strokeDasharray="4 4" />
          <line x1="0" y1="90" x2={MAP_W} y2="90" />
          <line x1="0" y1="270" x2={MAP_W} y2="270" />
          <line x1="240" y1="0" x2="240" y2={MAP_H} />
          <line x1="480" y1="0" x2="480" y2={MAP_H} />
          <line x1="720" y1="0" x2="720" y2={MAP_H} />
        </g>

        {/* 180° International Date Line markers */}
        <g className="text-orange-500" stroke="currentColor" strokeOpacity="0.55" strokeWidth="1.25" strokeDasharray="5 4">
          <line x1="2" y1="8" x2="2" y2={MAP_H - 8} />
          <line x1={MAP_W - 2} y1="8" x2={MAP_W - 2} y2={MAP_H - 8} />
        </g>

        {/* Simplified landmasses */}
        <g className="text-slate-400" fill="currentColor" fillOpacity="0.18" stroke="currentColor" strokeOpacity="0.32" strokeWidth="0.8">
          {CONTINENT_PATHS.map((d, idx) => (
            <path key={idx} d={d} />
          ))}
        </g>

        {/* Great-circle eastbound flight legs */}
        <g fill="none" strokeLinecap="round">
          {arcs.map((arc) => {
            const isActive = activeLegNumber === arc.legNumber;
            const colorClass = arc.isHighlight ? 'text-orange-500' : 'text-sky-400';
            return (
              <path
                key={arc.key}
                d={arc.d}
                stroke="currentColor"
                className={colorClass}
                strokeWidth={isActive ? 3.5 : 2}
                strokeDasharray={arc.isHighlight && !isActive ? '6 4' : undefined}
                opacity={activeLegNumber === null || isActive ? 0.95 : 0.35}
              />
            );
          })}
        </g>

        {/* Waypoint pins & ICAO tags */}
        <g>
          {stops.map((stop) => (
            <g key={stop.icao}>
              <circle
                cx={stop.cx}
                cy={stop.cy}
                r="4"
                fill="currentColor"
                className="text-sky-400"
              />
              <text
                x={stop.cx}
                y={stop.cy - 8}
                textAnchor="middle"
                fontSize="10"
                fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                fontWeight="700"
                fill="currentColor"
                className="text-slate-200"
              >
                {stop.icao}
              </text>
            </g>
          ))}
        </g>
      </svg>
    </div>
  );
}
