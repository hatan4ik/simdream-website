'use client';

import React from 'react';

interface CockpitDialWatermarkProps {
  stroke: string;
}

/**
 * Fine-line Boeing 737 cockpit compass-rose & altimeter dial watermark.
 * Mirrors the engraved instrument rings on SimDream's 7 approved metallic gift cards
 * with near-zero bundle weight (pure inline SVG).
 */
export function CockpitDialWatermark({ stroke }: CockpitDialWatermarkProps) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 220 220"
      fill="none"
      className="pointer-events-none absolute -bottom-10 -end-10 h-44 w-44 select-none"
    >
      {/* Outer heading bezel */}
      <circle cx="110" cy="110" r="98" stroke={stroke} strokeWidth="1.2" />
      <circle cx="110" cy="110" r="88" stroke={stroke} strokeWidth="0.9" strokeDasharray="3 5" />
      <circle cx="110" cy="110" r="62" stroke={stroke} strokeWidth="1" />
      <circle cx="110" cy="110" r="32" stroke={stroke} strokeWidth="0.8" strokeDasharray="2 4" />

      {/* Cardinal & intercardinal heading ticks */}
      <g stroke={stroke} strokeWidth="1.2" strokeLinecap="round">
        <line x1="110" y1="12" x2="110" y2="24" />
        <line x1="110" y1="196" x2="110" y2="208" />
        <line x1="12" y1="110" x2="24" y2="110" />
        <line x1="196" y1="110" x2="208" y2="110" />
        <line x1="40.7" y1="40.7" x2="49.2" y2="49.2" />
        <line x1="170.8" y1="170.8" x2="179.3" y2="179.3" />
        <line x1="179.3" y1="40.7" x2="170.8" y2="49.2" />
        <line x1="49.2" y1="170.8" x2="40.7" y2="179.3" />
      </g>

      {/* Artificial horizon pitch ladder */}
      <g stroke={stroke} strokeWidth="1" strokeLinecap="round">
        <line x1="76" y1="110" x2="96" y2="110" />
        <line x1="124" y1="110" x2="144" y2="110" />
        <line x1="94" y1="92" x2="126" y2="92" />
        <line x1="94" y1="128" x2="126" y2="128" />
        <path d="M104 110 L110 104 L116 110" />
      </g>
    </svg>
  );
}

/**
 * Crisp decorative preview QR matrix rendered on the boarding pass redeem stub.
 * Real issued certificates carry the customer's unique verification URL/code.
 */
export function BoardingPassQrPreview() {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 29 29"
      shapeRendering="crispEdges"
      className="h-14 w-14 shrink-0"
    >
      <rect width="29" height="29" fill="#ffffff" />
      <g fill="#0f172a">
        {/* Top-left finder */}
        <path d="M1 1h7v7H1zM2 2v5h5V2zM3 3h3v3H3z" fillRule="evenodd" />
        {/* Top-right finder */}
        <path d="M21 1h7v7h-7zM22 2v5h5V2zM23 3h3v3h-3z" fillRule="evenodd" />
        {/* Bottom-left finder */}
        <path d="M1 21h7v7H1zM2 22v5h5v-5zM3 23h3v3H3z" fillRule="evenodd" />
        {/* Timing & data modules */}
        <rect x="10" y="2" width="2" height="2" />
        <rect x="14" y="2" width="3" height="2" />
        <rect x="18" y="3" width="2" height="2" />
        <rect x="10" y="6" width="2" height="3" />
        <rect x="14" y="6" width="2" height="2" />
        <rect x="17" y="7" width="2" height="2" />
        <rect x="2" y="10" width="3" height="2" />
        <rect x="6" y="11" width="3" height="2" />
        <rect x="11" y="10" width="2" height="3" />
        <rect x="15" y="10" width="3" height="2" />
        <rect x="20" y="10" width="2" height="3" />
        <rect x="24" y="10" width="3" height="2" />
        <rect x="2" y="14" width="2" height="3" />
        <rect x="6" y="15" width="2" height="2" />
        <rect x="10" y="15" width="3" height="2" />
        <rect x="15" y="14" width="2" height="3" />
        <rect x="19" y="15" width="3" height="2" />
        <rect x="24" y="14" width="2" height="3" />
        <rect x="3" y="18" width="4" height="2" />
        <rect x="10" y="19" width="2" height="2" />
        <rect x="14" y="19" width="3" height="2" />
        <rect x="19" y="19" width="2" height="2" />
        <rect x="23" y="19" width="4" height="2" />
        <rect x="10" y="23" width="2" height="4" />
        <rect x="14" y="22" width="3" height="2" />
        <rect x="14" y="26" width="2" height="2" />
        <rect x="18" y="23" width="3" height="3" />
        <rect x="22" y="22" width="2" height="2" />
        <rect x="25" y="23" width="2" height="4" />
        <rect x="21" y="26" width="3" height="2" />
      </g>
    </svg>
  );
}
