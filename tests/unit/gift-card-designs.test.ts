import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import {
  DEFAULT_GIFT_CARD_DESIGN_ID,
  GIFT_CARD_ART,
  GIFT_CARD_DESIGNS,
  MIN_GIFT_VOUCHER_AMOUNT_ILS,
  getGiftCardDesign,
  giftCardDesignForAmount,
} from '@/lib/catalog/gift-card-designs';

interface WebpMetadata {
  format: 'webp';
  width: number;
  height: number;
  hasAlpha: boolean;
  alphChunkSize: number;
  imageChunkType: 'VP8 ' | 'VP8L';
}

interface JpegMetadata {
  format: 'jpeg';
  width: number;
  height: number;
}

function parseWebpMetadata(buffer: Buffer): WebpMetadata {
  if (buffer.length < 30 || buffer.toString('ascii', 0, 4) !== 'RIFF' || buffer.toString('ascii', 8, 12) !== 'WEBP') {
    throw new Error('Not a valid RIFF WEBP image');
  }

  const chunkType = buffer.toString('ascii', 12, 16);

  if (chunkType === 'VP8 ') {
    if (buffer[23] !== 0x9d || buffer[24] !== 0x01 || buffer[25] !== 0x2a) {
      throw new Error('Invalid VP8 frame start code');
    }
    return {
      format: 'webp',
      width: buffer.readUInt16LE(26) & 0x3fff,
      height: buffer.readUInt16LE(28) & 0x3fff,
      hasAlpha: false,
      alphChunkSize: 0,
      imageChunkType: 'VP8 ',
    };
  }

  if (chunkType === 'VP8L') {
    if (buffer[20] !== 0x2f) {
      throw new Error('Invalid VP8L signature byte');
    }
    const bits = buffer.readUInt32LE(21);
    return {
      format: 'webp',
      width: (bits & 0x3fff) + 1,
      height: ((bits >> 14) & 0x3fff) + 1,
      hasAlpha: Boolean((bits >> 28) & 1),
      alphChunkSize: 0,
      imageChunkType: 'VP8L',
    };
  }

  if (chunkType === 'VP8X') {
    const flags = buffer[20];
    const width = 1 + (buffer[24] | (buffer[25] << 8) | (buffer[26] << 16));
    const height = 1 + (buffer[27] | (buffer[28] << 8) | (buffer[29] << 16));
    let alphChunkSize = 0;
    let imageChunkType: 'VP8 ' | 'VP8L' | null = null;

    let offset = 12;
    while (offset + 8 <= buffer.length) {
      const id = buffer.toString('ascii', offset, offset + 4);
      const size = buffer.readUInt32LE(offset + 4);
      if (id === 'ALPH') alphChunkSize = size;
      if (id === 'VP8 ' || id === 'VP8L') imageChunkType = id;
      offset += 8 + size + (size & 1);
    }

    if (!imageChunkType) {
      throw new Error('VP8X container missing VP8/VP8L bitstream chunk');
    }

    return {
      format: 'webp',
      width,
      height,
      hasAlpha: Boolean(flags & 0x10),
      alphChunkSize,
      imageChunkType,
    };
  }

  throw new Error(`Unsupported WebP chunk type: ${chunkType}`);
}

function parseJpegMetadata(buffer: Buffer): JpegMetadata {
  if (buffer.length < 4 || buffer[0] !== 0xff || buffer[1] !== 0xd8) {
    throw new Error('Not a valid JPEG image');
  }

  let offset = 2;
  while (offset + 4 <= buffer.length) {
    if (buffer[offset] !== 0xff) {
      offset += 1;
      continue;
    }
    while (offset < buffer.length && buffer[offset] === 0xff) {
      offset += 1;
    }
    if (offset >= buffer.length) break;
    const marker = buffer[offset++];
    // Standalone markers with no length field (SOI, EOI, RST0-RST7, TEM).
    if (marker === 0xd8 || marker === 0xd9 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      continue;
    }
    if (offset + 2 > buffer.length) break;
    const segmentLength = buffer.readUInt16BE(offset);
    if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
      if (offset + 7 > buffer.length) break;
      const height = buffer.readUInt16BE(offset + 3);
      const width = buffer.readUInt16BE(offset + 5);
      return { format: 'jpeg', width, height };
    }
    if (segmentLength < 2) break;
    offset += segmentLength;
  }

  throw new Error('JPEG SOF0/SOF1/SOF2 marker not found');
}

describe('gift-card design registry', () => {
  it('offers seven locally served, optimized visual directions with a safe default', () => {
    expect(GIFT_CARD_DESIGNS).toHaveLength(7);
    expect(getGiftCardDesign(DEFAULT_GIFT_CARD_DESIGN_ID).id).toBe(DEFAULT_GIFT_CARD_DESIGN_ID);
    expect(GIFT_CARD_DESIGNS.every((design) => design.image.startsWith('/gift-cards/') && design.emailImage.startsWith('/gift-cards/'))).toBe(true);
    expect(new Set(GIFT_CARD_DESIGNS.map((design) => design.id)).size).toBe(GIFT_CARD_DESIGNS.length);
  });

  it('only accepts registry IDs and safely falls back for an untrusted design value', () => {
    expect(getGiftCardDesign('aurora').id).toBe('aurora');
    expect(getGiftCardDesign('https://untrusted.example.invalid/card.jpg').id).toBe(DEFAULT_GIFT_CARD_DESIGN_ID);
  });

  it('sells every design at one balance, from the minimum purchase up', () => {
    expect(Object.fromEntries(GIFT_CARD_DESIGNS.map((design) => [design.id, design.amountIls]))).toEqual({
      skyline: 50,
      ivory: 100,
      moonlight: 200,
      aurora: 300,
      sunset: 500,
      dusk: 700,
      pearl: 1000,
    });
    expect(Math.min(...GIFT_CARD_DESIGNS.map((design) => design.amountIls))).toBe(MIN_GIFT_VOUCHER_AMOUNT_ILS);
    expect(new Set(GIFT_CARD_DESIGNS.map((design) => design.amountIls)).size).toBe(GIFT_CARD_DESIGNS.length);
    expect(new Set(GIFT_CARD_DESIGNS.map((design) => design.wixVariantId)).size).toBe(GIFT_CARD_DESIGNS.length);
    expect(GIFT_CARD_DESIGNS.every((design) => design.wixMediaId.endsWith('~mv2.jpg'))).toBe(true);
    expect(giftCardDesignForAmount(300)?.id).toBe('aurora');
    expect(giftCardDesignForAmount(250)).toBeUndefined();
  });

  // The preview shows each card whole at its natural proportions, with no per-design cropping, so
  // every file must share one canvas and the web art must keep its transparent rounded corners.
  describe('art files', () => {
    const publicFile = (path: string) => join(process.cwd(), 'public', path);

    it.each(GIFT_CARD_DESIGNS.map((design) => [design.id, design] as const))('ships %s with matching web and email art', (_id, design) => {
      expect(existsSync(publicFile(design.image)), design.image).toBe(true);
      expect(existsSync(publicFile(design.emailImage)), design.emailImage).toBe(true);

      const web = parseWebpMetadata(readFileSync(publicFile(design.image)));
      expect(web.format).toBe('webp');
      expect([web.width, web.height]).toEqual([GIFT_CARD_ART.width, GIFT_CARD_ART.height]);
      expect(web.hasAlpha).toBe(true);

      const email = parseJpegMetadata(readFileSync(publicFile(design.emailImage)));
      expect(email.format).toBe('jpeg');
      // Same proportions as the web art, so the email shows the same composition.
      expect(email.width / email.height).toBeCloseTo(GIFT_CARD_ART.width / GIFT_CARD_ART.height, 2);
    });

    it.each(GIFT_CARD_DESIGNS.map((design) => [design.id, design] as const))('embeds a non-empty alpha mask chunk in %s for transparent rounded corners', (_id, design) => {
      const web = parseWebpMetadata(readFileSync(publicFile(design.image)));
      expect(web.hasAlpha).toBe(true);
      if (web.imageChunkType === 'VP8 ') {
        // Lossy VP8 frames with VP8X alpha must carry a real ALPH chunk containing the rounded-corner mask.
        expect(web.alphChunkSize).toBeGreaterThan(256);
      }
    });

    it('keeps the web art light enough for a phone', () => {
      for (const design of GIFT_CARD_DESIGNS) {
        expect(statSizeKb(publicFile(design.image)), design.image).toBeLessThan(150);
      }
    });
  });
});

function statSizeKb(path: string): number {
  return statSync(path).size / 1024;
}
