'use client';

import React, { useMemo } from 'react';
import { encodeQrMatrix, qrMatrixToSvgPath } from '@/lib/qr';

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

const DEFAULT_QR_URL = 'https://www.simdream.co.il/book';

/**
 * Real ISO/IEC 18004 scannable QR code rendered on the boarding pass redeem stub.
 * On `/gifts` preview it encodes the selected flight package's booking URL; issued certificates
 * carry the buyer's unique `/r/SDGC-<DUR>-<8-CHAR>` single-use redemption URL.
 */
export function BoardingPassQrPreview({
  value = DEFAULT_QR_URL,
  ariaLabel = 'QR code to book and redeem flight',
}: {
  value?: string;
  ariaLabel?: string;
}) {
  const { viewBoxSize, pathData } = useMemo(
    () => qrMatrixToSvgPath(encodeQrMatrix(value || DEFAULT_QR_URL), 2),
    [value]
  );

  return (
    <svg
      role="img"
      aria-label={ariaLabel}
      focusable="false"
      viewBox={`0 0 ${viewBoxSize} ${viewBoxSize}`}
      shapeRendering="crispEdges"
      className="h-16 w-16 shrink-0"
      data-qr-value={value || DEFAULT_QR_URL}
    >
      <rect width={viewBoxSize} height={viewBoxSize} fill="#ffffff" />
      <path d={pathData} fill="#0f172a" />
    </svg>
  );
}
