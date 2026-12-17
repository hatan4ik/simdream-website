/**
 * Minimal ISO/IEC 18004 QR Code encoder (Byte mode, Error Correction Level M, Versions 1–6).
 * Pure TypeScript, zero runtime dependencies, deterministic in both browsers and Cloudflare Workers.
 * Capacity at ECC-M: V1=14, V2=26, V3=42, V4=62, V5=84, V6=106 bytes.
 */

export interface QrMatrix {
  readonly version: number;
  readonly size: number;
  /** Row-major `size * size` array: 1 = dark module, 0 = light module. */
  readonly modules: Uint8Array;
}

interface VersionSpec {
  readonly version: number;
  readonly size: number;
  /** Total data codewords at ECC-M across all blocks. */
  readonly dataCodewords: number;
  /** ECC codewords per block at ECC-M. */
  readonly ecCodewordsPerBlock: number;
  /** Number of RS blocks at ECC-M (all equal length for V1–V6 M). */
  readonly numBlocks: number;
  readonly alignmentCenters: readonly number[];
}

const VERSION_SPECS: readonly VersionSpec[] = [
  { version: 1, size: 21, dataCodewords: 16, ecCodewordsPerBlock: 10, numBlocks: 1, alignmentCenters: [] },
  { version: 2, size: 25, dataCodewords: 28, ecCodewordsPerBlock: 16, numBlocks: 1, alignmentCenters: [6, 18] },
  { version: 3, size: 29, dataCodewords: 44, ecCodewordsPerBlock: 26, numBlocks: 1, alignmentCenters: [6, 22] },
  { version: 4, size: 33, dataCodewords: 64, ecCodewordsPerBlock: 18, numBlocks: 2, alignmentCenters: [6, 26] },
  { version: 5, size: 37, dataCodewords: 86, ecCodewordsPerBlock: 24, numBlocks: 2, alignmentCenters: [6, 30] },
  { version: 6, size: 41, dataCodewords: 108, ecCodewordsPerBlock: 16, numBlocks: 4, alignmentCenters: [6, 34] },
];

/** Precomputed 15-bit format info values for ECC-M (bits `00`) across mask patterns 0..7. */
const FORMAT_BITS_M: readonly number[] = [
  0x5412, 0x5125, 0x5e7c, 0x5b4b, 0x45f9, 0x40ce, 0x4f97, 0x4aa0,
];

function gfMultiply(a: number, b: number): number {
  let result = 0;
  let x = a;
  let y = b;
  while (y > 0) {
    if ((y & 1) !== 0) result ^= x;
    x <<= 1;
    if ((x & 0x100) !== 0) x ^= 0x11d;
    y >>= 1;
  }
  return result;
}

function reedSolomonGenerator(degree: number): Uint8Array {
  let poly = new Uint8Array([1]);
  let root = 1;
  for (let i = 0; i < degree; i++) {
    const next = new Uint8Array(poly.length + 1);
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j]!;
      next[j + 1] ^= gfMultiply(poly[j]!, root);
    }
    poly = next;
    root = gfMultiply(root, 2);
  }
  return poly;
}

function reedSolomonRemainder(data: Uint8Array, ecLen: number): Uint8Array {
  const gen = reedSolomonGenerator(ecLen);
  const rem = new Uint8Array(ecLen);
  for (let i = 0; i < data.length; i++) {
    const factor = data[i]! ^ rem[0]!;
    rem.copyWithin(0, 1);
    rem[ecLen - 1] = 0;
    for (let j = 0; j < ecLen; j++) {
      rem[j] ^= gfMultiply(gen[j + 1]!, factor);
    }
  }
  return rem;
}

function buildCodewords(bytes: Uint8Array, spec: VersionSpec): Uint8Array {
  const bits: number[] = [];
  const pushBits = (value: number, count: number) => {
    for (let i = count - 1; i >= 0; i--) bits.push((value >>> i) & 1);
  };

  // Mode indicator 0100 (Byte), 8-bit character count (Versions 1–9), raw UTF-8 bytes
  pushBits(0b0100, 4);
  pushBits(bytes.length, 8);
  for (let i = 0; i < bytes.length; i++) pushBits(bytes[i]!, 8);

  const totalDataBits = spec.dataCodewords * 8;
  const terminatorLen = Math.min(4, totalDataBits - bits.length);
  pushBits(0, terminatorLen);
  while (bits.length % 8 !== 0) bits.push(0);

  const data = new Uint8Array(spec.dataCodewords);
  const usedBytes = bits.length / 8;
  for (let i = 0; i < usedBytes; i++) {
    let b = 0;
    for (let j = 0; j < 8; j++) b = (b << 1) | bits[i * 8 + j]!;
    data[i] = b;
  }
  for (let i = usedBytes; i < spec.dataCodewords; i++) {
    data[i] = (i - usedBytes) % 2 === 0 ? 0xec : 0x11;
  }

  const blockDataLen = spec.dataCodewords / spec.numBlocks;
  const dataBlocks: Uint8Array[] = [];
  const ecBlocks: Uint8Array[] = [];
  for (let b = 0; b < spec.numBlocks; b++) {
    const slice = data.subarray(b * blockDataLen, (b + 1) * blockDataLen);
    dataBlocks.push(slice);
    ecBlocks.push(reedSolomonRemainder(slice, spec.ecCodewordsPerBlock));
  }

  const out = new Uint8Array(spec.dataCodewords + spec.numBlocks * spec.ecCodewordsPerBlock);
  let pos = 0;
  for (let i = 0; i < blockDataLen; i++) {
    for (let b = 0; b < spec.numBlocks; b++) out[pos++] = dataBlocks[b]![i]!;
  }
  for (let i = 0; i < spec.ecCodewordsPerBlock; i++) {
    for (let b = 0; b < spec.numBlocks; b++) out[pos++] = ecBlocks[b]![i]!;
  }
  return out;
}

function initFunctionPatterns(spec: VersionSpec): { modules: Uint8Array; isFunction: Uint8Array } {
  const { size } = spec;
  const modules = new Uint8Array(size * size);
  const isFunction = new Uint8Array(size * size);

  const setFn = (row: number, col: number, dark: boolean) => {
    if (row < 0 || col < 0 || row >= size || col >= size) return;
    const idx = row * size + col;
    modules[idx] = dark ? 1 : 0;
    isFunction[idx] = 1;
  };

  const drawFinder = (top: number, left: number) => {
    for (let dy = -1; dy <= 7; dy++) {
      for (let dx = -1; dx <= 7; dx++) {
        const dark =
          dx >= 0 && dx <= 6 && dy >= 0 && dy <= 6 &&
          (dx === 0 || dx === 6 || dy === 0 || dy === 6 || (dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4));
        setFn(top + dy, left + dx, dark);
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    setFn(6, i, i % 2 === 0);
    setFn(i, 6, i % 2 === 0);
  }

  // Alignment patterns (Versions 2–6)
  for (const cy of spec.alignmentCenters) {
    for (const cx of spec.alignmentCenters) {
      if ((cx === 6 && cy === 6) || (cx === 6 && cy === size - 7) || (cx === size - 7 && cy === 6)) continue;
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          const dist = Math.max(Math.abs(dx), Math.abs(dy));
          setFn(cy + dy, cx + dx, dist !== 1);
        }
      }
    }
  }

  // Reserve format info strips & dark module
  for (let i = 0; i < 9; i++) {
    if (i !== 6) {
      setFn(8, i, false);
      setFn(i, 8, false);
    }
  }
  for (let i = 0; i < 8; i++) {
    setFn(8, size - 1 - i, false);
    setFn(size - 1 - i, 8, false);
  }
  setFn(size - 8, 8, true);

  return { modules, isFunction };
}

function placeCodewords(modules: Uint8Array, isFunction: Uint8Array, size: number, codewords: Uint8Array): void {
  let bitIdx = 0;
  const totalBits = codewords.length * 8;
  let upward = true;

  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let step = 0; step < size; step++) {
      const row = upward ? size - 1 - step : step;
      for (let j = 0; j < 2; j++) {
        const col = right - j;
        const idx = row * size + col;
        if (isFunction[idx]) continue;
        const dark = bitIdx < totalBits ? ((codewords[bitIdx >>> 3]! >>> (7 - (bitIdx & 7))) & 1) : 0;
        modules[idx] = dark;
        bitIdx++;
      }
    }
    upward = !upward;
  }
}

function maskMatches(mask: number, row: number, col: number): boolean {
  switch (mask) {
    case 0: return (row + col) % 2 === 0;
    case 1: return row % 2 === 0;
    case 2: return col % 3 === 0;
    case 3: return (row + col) % 3 === 0;
    case 4: return (Math.floor(row / 2) + Math.floor(col / 3)) % 2 === 0;
    case 5: return ((row * col) % 2) + ((row * col) % 3) === 0;
    case 6: return (((row * col) % 2) + ((row * col) % 3)) % 2 === 0;
    default: return (((row + col) % 2) + ((row * col) % 3)) % 2 === 0;
  }
}

function applyFormatInfo(modules: Uint8Array, size: number, mask: number): void {
  const bits = FORMAT_BITS_M[mask]!;
  const bitAt = (i: number) => (bits >>> i) & 1;

  // Around top-left finder
  for (let i = 0; i <= 5; i++) modules[i * size + 8] = bitAt(i);
  modules[7 * size + 8] = bitAt(6);
  modules[8 * size + 8] = bitAt(7);
  modules[8 * size + 7] = bitAt(8);
  for (let i = 9; i < 15; i++) modules[8 * size + (14 - i)] = bitAt(i);

  // Split across bottom-left and top-right finders
  for (let i = 0; i < 8; i++) modules[8 * size + (size - 1 - i)] = bitAt(i);
  for (let i = 8; i < 15; i++) modules[(size - 15 + i) * size + 8] = bitAt(i);
}

function penaltyScore(modules: Uint8Array, size: number): number {
  let score = 0;
  let darkCount = 0;

  for (let r = 0; r < size; r++) {
    let runRow = 1;
    let runCol = 1;
    for (let c = 0; c < size; c++) {
      const val = modules[r * size + c]!;
      darkCount += val;
      if (c > 0) {
        if (val === modules[r * size + (c - 1)]!) runRow++;
        else { if (runRow >= 5) score += 3 + (runRow - 5); runRow = 1; }
        const cVal = modules[c * size + r]!;
        if (cVal === modules[(c - 1) * size + r]!) runCol++;
        else { if (runCol >= 5) score += 3 + (runCol - 5); runCol = 1; }
      }
      if (r < size - 1 && c < size - 1) {
        if (val === modules[r * size + c + 1]! && val === modules[(r + 1) * size + c]! && val === modules[(r + 1) * size + c + 1]!) {
          score += 3;
        }
      }
    }
    if (runRow >= 5) score += 3 + (runRow - 5);
    if (runCol >= 5) score += 3 + (runCol - 5);
  }

  const percentDiff = Math.abs(darkCount * 20 - size * size * 10);
  score += Math.floor(percentDiff / (size * size)) * 10;
  return score;
}

/** Encodes a UTF-8 string (up to 106 bytes) into an ISO/IEC 18004 QR Code matrix (ECC-M). */
export function encodeQrMatrix(text: string): QrMatrix {
  const bytes = new TextEncoder().encode(text);
  // Byte mode overhead is 12 bits (4 mode + 8 length) = 2 bytes required headroom
  const spec = VERSION_SPECS.find((candidate) => bytes.length + 2 <= candidate.dataCodewords);
  if (!spec) {
    throw new Error(`QR payload exceeds maximum capacity (${bytes.length} bytes > 106 bytes).`);
  }

  const codewords = buildCodewords(bytes, spec);
  const { modules: base, isFunction } = initFunctionPatterns(spec);
  placeCodewords(base, isFunction, spec.size, codewords);

  let bestModules: Uint8Array | null = null;
  let bestPenalty = Number.POSITIVE_INFINITY;

  for (let mask = 0; mask < 8; mask++) {
    const candidate = base.slice();
    for (let r = 0; r < spec.size; r++) {
      for (let c = 0; c < spec.size; c++) {
        const idx = r * spec.size + c;
        if (!isFunction[idx] && maskMatches(mask, r, c)) {
          candidate[idx] ^= 1;
        }
      }
    }
    applyFormatInfo(candidate, spec.size, mask);
    const score = penaltyScore(candidate, spec.size);
    if (score < bestPenalty) {
      bestPenalty = score;
      bestModules = candidate;
    }
  }

  return { version: spec.version, size: spec.size, modules: bestModules! };
}

/** Converts a QR matrix into a single compact SVG `<path>` string with quiet zone. */
export function qrMatrixToSvgPath(
  matrix: QrMatrix,
  quietZone = 2
): { viewBoxSize: number; pathData: string } {
  const parts: string[] = [];
  for (let r = 0; r < matrix.size; r++) {
    let c = 0;
    while (c < matrix.size) {
      if (matrix.modules[r * matrix.size + c] === 1) {
        const start = c;
        while (c < matrix.size && matrix.modules[r * matrix.size + c] === 1) c++;
        parts.push(`M${start + quietZone} ${r + quietZone}h${c - start}v1h-${c - start}z`);
      } else {
        c++;
      }
    }
  }
  return {
    viewBoxSize: matrix.size + quietZone * 2,
    pathData: parts.join(''),
  };
}
