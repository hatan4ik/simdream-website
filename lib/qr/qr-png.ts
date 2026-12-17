import { encodeQrMatrix, type QrMatrix } from './qr-encode';

/**
 * Pure-TypeScript 1-bit grayscale PNG encoder for QR matrices.
 * Uses uncompressed (stored) RFC-1950 zlib blocks so it runs identically in Node and Cloudflare
 * `workerd` with zero native bindings or third-party packages. Typical 170×170 QR PNG is ~4.5 KB.
 */

const PNG_SIGNATURE = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC32_TABLE[(c ^ bytes[i]!) & 0xff]! ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function adler32(bytes: Uint8Array): number {
  let a = 1;
  let b = 0;
  for (let i = 0; i < bytes.length; i++) {
    a = (a + bytes[i]!) % 65521;
    b = (b + a) % 65521;
  }
  return ((b << 16) | a) >>> 0;
}

function writeUint32BE(target: Uint8Array, offset: number, value: number): void {
  target[offset] = (value >>> 24) & 0xff;
  target[offset + 1] = (value >>> 16) & 0xff;
  target[offset + 2] = (value >>> 8) & 0xff;
  target[offset + 3] = value & 0xff;
}

function makePngChunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  writeUint32BE(out, 0, data.length);
  out[4] = type.charCodeAt(0);
  out[5] = type.charCodeAt(1);
  out[6] = type.charCodeAt(2);
  out[7] = type.charCodeAt(3);
  out.set(data, 8);
  writeUint32BE(out, 8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}

function zlibStore(raw: Uint8Array): Uint8Array {
  const maxBlock = 65535;
  const blockCount = Math.max(1, Math.ceil(raw.length / maxBlock));
  const out = new Uint8Array(2 + raw.length + blockCount * 5 + 4);
  out[0] = 0x78; // CMF: deflate, 32K window
  out[1] = 0x01; // FLG: no dict, check bits valid (0x7801 % 31 === 0)

  let src = 0;
  let dst = 2;
  for (let b = 0; b < blockCount; b++) {
    const len = Math.min(maxBlock, raw.length - src);
    const isFinal = b === blockCount - 1 ? 1 : 0;
    out[dst++] = isFinal;
    out[dst++] = len & 0xff;
    out[dst++] = (len >>> 8) & 0xff;
    const nlen = (~len) & 0xffff;
    out[dst++] = nlen & 0xff;
    out[dst++] = (nlen >>> 8) & 0xff;
    out.set(raw.subarray(src, src + len), dst);
    src += len;
    dst += len;
  }

  writeUint32BE(out, dst, adler32(raw));
  return out;
}

/** Renders a `QrMatrix` into a crisp 1-bit grayscale PNG (`0` = black module, `1` = white background). */
export function renderQrMatrixToPng(
  matrix: QrMatrix,
  options: { scale?: number; quietZone?: number } = {}
): Uint8Array {
  const scale = Math.max(1, Math.round(options.scale ?? 6));
  const quietZone = Math.max(1, Math.round(options.quietZone ?? 3));
  const totalModules = matrix.size + quietZone * 2;
  const pxSize = totalModules * scale;
  const rowBytes = Math.ceil(pxSize / 8);
  const raw = new Uint8Array(pxSize * (1 + rowBytes));

  for (let py = 0; py < pxSize; py++) {
    const rowStart = py * (1 + rowBytes);
    raw[rowStart] = 0; // PNG filter type 0 (None)
    const modY = Math.floor(py / scale) - quietZone;

    for (let px = 0; px < pxSize; px++) {
      const modX = Math.floor(px / scale) - quietZone;
      const isDark =
        modX >= 0 &&
        modY >= 0 &&
        modX < matrix.size &&
        modY < matrix.size &&
        matrix.modules[modY * matrix.size + modX] === 1;
      // 1-bit grayscale: 0 = black (dark module), 1 = white (light module / quiet zone)
      if (!isDark) {
        raw[rowStart + 1 + (px >>> 3)] |= 1 << (7 - (px & 7));
      }
    }
  }

  const ihdr = new Uint8Array(13);
  writeUint32BE(ihdr, 0, pxSize);
  writeUint32BE(ihdr, 4, pxSize);
  ihdr[8] = 1; // bit depth: 1-bit
  ihdr[9] = 0; // color type: grayscale
  ihdr[10] = 0; // compression: deflate
  ihdr[11] = 0; // filter: adaptive
  ihdr[12] = 0; // interlace: none

  const ihdrChunk = makePngChunk('IHDR', ihdr);
  const idatChunk = makePngChunk('IDAT', zlibStore(raw));
  const iendChunk = makePngChunk('IEND', new Uint8Array(0));

  const png = new Uint8Array(
    PNG_SIGNATURE.length + ihdrChunk.length + idatChunk.length + iendChunk.length
  );
  let offset = 0;
  png.set(PNG_SIGNATURE, offset); offset += PNG_SIGNATURE.length;
  png.set(ihdrChunk, offset); offset += ihdrChunk.length;
  png.set(idatChunk, offset); offset += idatChunk.length;
  png.set(iendChunk, offset);
  return png;
}

/** Encodes a payload string into a base64 PNG ready for SendGrid inline CID attachment. */
export function encodeQrPngBase64(
  text: string,
  options: { scale?: number; quietZone?: number } = {}
): string {
  const png = renderQrMatrixToPng(encodeQrMatrix(text), options);
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(png).toString('base64');
  }
  let binary = '';
  for (let i = 0; i < png.length; i++) binary += String.fromCharCode(png[i]!);
  return btoa(binary);
}
