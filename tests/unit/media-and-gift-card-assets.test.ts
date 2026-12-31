import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_CERTIFICATE_DESIGN_ID,
  DEFAULT_GIFT_CARD_DESIGN_ID,
  GIFT_CARD_ART,
  GIFT_CARD_DESIGNS,
  MIN_GIFT_VOUCHER_AMOUNT_ILS,
  getCertificateDesign,
  getGiftCardDesign,
  giftCardDesignForAmount,
} from '@/lib/catalog/gift-card-designs';
import { ADVENTURES, WORLD_ROUTES } from '@/lib/data/experience-routes';
import { WORLD_TOUR_80_HEMISPHERES } from '@/lib/data/world-tour-80-meta';
import {
  ADVENTURE_BANNER_DIMENSIONS,
  getAdventureBannerSrc,
} from '@/lib/media/adventure-banners';
import {
  HOME_CLOSING_SPREAD_MEDIA,
  HOME_JOURNEY_TRIPTYCH,
  HOME_ROUTE_GATE_MEDIA,
  HOME_SPOTLIGHT_EDITORIAL,
  HOME_WHY_FLAGSHIP_MEDIA,
} from '@/lib/media/home-editorial-media';
import {
  WORLD_ROUTE_BANNER_DIMENSIONS,
  getWorldRouteBannerSrc,
} from '@/lib/media/world-route-banners';
import {
  WORLD_TOUR_CHARITY_BANNER_SRC,
  WORLD_TOUR_CHARITY_DIMENSIONS,
  WORLD_TOUR_HERO_DIMENSIONS,
  WORLD_TOUR_LEG_DIMENSIONS,
  getWorldTourHeroSrc,
  getWorldTourLegBannerSrc,
} from '@/lib/media/world-tour-media';
import {
  ABOUT_REEL_TEASERS,
  ABOUT_SHOWCASE_MEDIA,
  EXPERIENCE_ROUTE_SCENARIOS,
  FEAR_OF_FLYING_MEDIA,
  HOME_HERO_MEDIA,
  MEDIA_CONTROL_COPY,
  isApprovedMediaUrl,
  type ApprovedCockpitMedia,
} from '@/lib/media/cockpit-media';
import { ALL_LANGUAGES } from './_support/i18n-helpers';

// ---------------------------------------------------------------------------
// Cockpit media provenance and performance-safe contract
// ---------------------------------------------------------------------------

function assertApprovedMediaAsset(
  media: Pick<ApprovedCockpitMedia, 'posterSrc' | 'videoSrc' | 'webmSrc'>
): void {
  if (!isApprovedMediaUrl(media.posterSrc)) {
    throw new Error(`Unapproved, voucher-artwork, or GIF poster media URL: ${media.posterSrc}`);
  }
  if (media.videoSrc !== undefined && !isApprovedMediaUrl(media.videoSrc)) {
    throw new Error(`Unapproved or GIF video media URL: ${media.videoSrc}`);
  }
  if (media.webmSrc !== undefined && !isApprovedMediaUrl(media.webmSrc)) {
    throw new Error(`Unapproved or GIF webm media URL: ${media.webmSrc}`);
  }
}

const BLOG_MEDIA_URLS: ReadonlySet<string> = new Set(
  (JSON.parse(readFileSync(join(process.cwd(), 'public/data/blog-posts.json'), 'utf-8')) as Array<{ coverImage?: string }>)
    .map((p) => p.coverImage)
    .filter((u): u is string => typeof u === 'string' && u.length > 0)
);

const MAX_STILL_BYTES = 300 * 1024;
const MAX_VIDEO_BYTES = 2 * 1024 * 1024;

describe('cockpit media provenance and performance-safe contract', () => {
  it('rejects .gif files, voucher artwork, and unapproved third-party origins', () => {
    expect(isApprovedMediaUrl('/media/cockpit.gif')).toBe(false);
    expect(isApprovedMediaUrl('/media/cockpit.GIF?v=2')).toBe(false);
    expect(isApprovedMediaUrl('/gift-cards/moonlight.webp')).toBe(false);
    expect(isApprovedMediaUrl('/gift-cards/skyline.webp')).toBe(false);
    expect(isApprovedMediaUrl('https://static.wixstatic.com/media/clip.gif')).toBe(false);
    expect(isApprovedMediaUrl('https://images.unsplash.com/photo-123.jpg')).toBe(false);
    expect(isApprovedMediaUrl('http://static.wixstatic.com/media/photo.webp')).toBe(false);
    expect(isApprovedMediaUrl('//evil.example/clip.mp4')).toBe(false);
    expect(isApprovedMediaUrl('')).toBe(false);

    expect(() =>
      assertApprovedMediaAsset({
        posterSrc: 'https://static.wixstatic.com/media/49097a_e88e8006233746c89766cbfb2e0b3888~mv2.webp',
        videoSrc: '/media/demo.gif',
      })
    ).toThrow(/Unapproved.*GIF/);

    expect(() =>
      assertApprovedMediaAsset({ posterSrc: '/gift-cards/moonlight.webp' })
    ).toThrow(/voucher-artwork/);
  });

  it('accepts verified local non-voucher paths and HTTPS Wix Media hosts', () => {
    expect(isApprovedMediaUrl('/media/cockpit/alpine-approach.webp')).toBe(true);
    expect(isApprovedMediaUrl('/media/cockpit/final-approach-loop.mp4')).toBe(true);
    expect(isApprovedMediaUrl('https://static.wixstatic.com/media/49097a_test~mv2.webp')).toBe(true);
    expect(isApprovedMediaUrl('https://video.wixstatic.com/video/49097a_test/1080p/mp4/file.mp4')).toBe(true);
  });

  it('backs every registered media item with a verified asset, size budget, explicit dimensions, and 7-language copy', () => {
    const allMedia = [
      HOME_HERO_MEDIA,
      ...ABOUT_SHOWCASE_MEDIA,
      FEAR_OF_FLYING_MEDIA,
      ...ABOUT_REEL_TEASERS,
      ...EXPERIENCE_ROUTE_SCENARIOS.map((s) => s.media),
    ];

    // Hero and Fear-of-Flying must stay static poster-only (no hero video / no anxious autoplay).
    expect(HOME_HERO_MEDIA.videoSrc).toBeUndefined();
    expect(FEAR_OF_FLYING_MEDIA.videoSrc).toBeUndefined();
    // At most one video loop inside the About showcase viewport.
    expect(ABOUT_SHOWCASE_MEDIA.filter((item) => Boolean(item.videoSrc))).toHaveLength(1);

    for (const item of allMedia) {
      expect(() => assertApprovedMediaAsset(item)).not.toThrow();
      expect(item.width).toBeGreaterThan(0);
      expect(item.height).toBeGreaterThan(0);
      expect(item.scenarioTag.length).toBeGreaterThan(0);

      if (item.posterSrc.startsWith('/')) {
        const diskPath = join(process.cwd(), 'public', item.posterSrc.slice(1));
        expect(existsSync(diskPath), `Missing public asset ${item.posterSrc}`).toBe(true);
        expect(statSync(diskPath).size, `Oversized still ${item.posterSrc}`).toBeLessThanOrEqual(MAX_STILL_BYTES);
      } else {
        expect(
          BLOG_MEDIA_URLS.has(item.posterSrc),
          `External Wix Media URL ${item.posterSrc} must come from verified repository media`
        ).toBe(true);
      }

      if (item.videoSrc?.startsWith('/')) {
        const videoDiskPath = join(process.cwd(), 'public', item.videoSrc.slice(1));
        expect(existsSync(videoDiskPath), `Missing public video ${item.videoSrc}`).toBe(true);
        expect(statSync(videoDiskPath).size, `Oversized video ${item.videoSrc}`).toBeLessThanOrEqual(MAX_VIDEO_BYTES);
      }

      for (const lang of ALL_LANGUAGES) {
        expect(item.alt[lang]?.trim().length ?? 0, `Missing ${lang} alt text for ${item.id}`).toBeGreaterThan(0);
        if (item.caption) {
          expect(item.caption[lang]?.trim().length ?? 0, `Missing ${lang} caption for ${item.id}`).toBeGreaterThan(0);
        }
      }
    }

    for (const lang of ALL_LANGUAGES) {
      expect(MEDIA_CONTROL_COPY[lang]?.playLabel.trim().length ?? 0).toBeGreaterThan(0);
      expect(MEDIA_CONTROL_COPY[lang]?.pauseLabel.trim().length ?? 0).toBeGreaterThan(0);
    }
  });

  it('maps every experience route visual scenario to a real WORLD_ROUTES airport and factual ICAO/runway tag', () => {
    expect(EXPERIENCE_ROUTE_SCENARIOS.map((s) => s.runwayTag)).toEqual([
      'VHHX • RWY 13',
      'VQPR • RWY 15',
      'LOWI • RWY 08',
    ]);

    for (const scenario of EXPERIENCE_ROUTE_SCENARIOS) {
      const route = WORLD_ROUTES.find((r) => r.id === scenario.routeId);
      expect(route, `Unknown routeId ${scenario.routeId}`).toBeDefined();
      expect(route!.airports[scenario.airportIndex].icao).toBe(scenario.icao);
    }
  });

  it('provides 7-language badges for every About Reel teaser without embedding social iframes or nested buttons', () => {
    expect(ABOUT_REEL_TEASERS).toHaveLength(2);
    for (const teaser of ABOUT_REEL_TEASERS) {
      expect(['Instagram', 'YouTube']).toContain(teaser.channel);
      expect(teaser.videoSrc).toBeUndefined();
      for (const lang of ALL_LANGUAGES) {
        expect(teaser.badge[lang]?.trim().length ?? 0).toBeGreaterThan(0);
      }
    }
  });

  it('ships a unique, optimized 16:7 WebP scenic banner with SimDream XMP rights metadata for every World Trio route', () => {
    const MAX_BANNER_BYTES = 80 * 1024;
    const seen = new Set<string>();

    expect(getWorldRouteBannerSrc('route-does-not-exist')).toBeUndefined();

    for (const route of WORLD_ROUTES) {
      const src = getWorldRouteBannerSrc(route.id);
      expect(src, `Missing banner for ${route.id}`).toBe(`/media/routes/${route.id}.webp`);
      expect(isApprovedMediaUrl(src!), `Unapproved banner URL ${src}`).toBe(true);
      expect(seen.has(src!), `Duplicate banner URL ${src}`).toBe(false);
      seen.add(src!);

      const diskPath = join(process.cwd(), 'public', src!.slice(1));
      expect(existsSync(diskPath), `Missing public banner file ${src}`).toBe(true);

      const raw = readFileSync(diskPath);
      expect(raw.length, `Oversized banner ${src} (${raw.length} bytes)`).toBeLessThanOrEqual(MAX_BANNER_BYTES);

      const webp = parseWebpMetadata(raw);
      expect([webp.width, webp.height], `Unexpected banner dimensions for ${src}`).toEqual([
        WORLD_ROUTE_BANNER_DIMENSIONS.width,
        WORLD_ROUTE_BANNER_DIMENSIONS.height,
      ]);
      expect(raw.includes(Buffer.from('Simulation Systems (Israel) Sim Dream LTD')), `${src} XMP creator`).toBe(true);
      expect(
        raw.includes(Buffer.from('https://www.simdream.co.il/rules#intellectual-property')),
        `${src} XMP WebStatement`
      ).toBe(true);
    }

    expect(seen.size).toBe(WORLD_ROUTES.length);
  });

  it('ships unique, optimized WebP scenic banners with SimDream XMP rights metadata for all 10 Flight Adventures and 23 World Tour assets', () => {
    const verifyBanner = (src: string, expectedDims: [number, number], maxBytes: number) => {
      expect(isApprovedMediaUrl(src), `Unapproved banner URL ${src}`).toBe(true);
      const diskPath = join(process.cwd(), 'public', src.slice(1));
      expect(existsSync(diskPath), `Missing public banner file ${src}`).toBe(true);
      const raw = readFileSync(diskPath);
      expect(raw.length, `Oversized banner ${src} (${raw.length} bytes)`).toBeLessThanOrEqual(maxBytes);
      const webp = parseWebpMetadata(raw);
      expect([webp.width, webp.height], `Unexpected dimensions for ${src}`).toEqual(expectedDims);
      expect(raw.includes(Buffer.from('Simulation Systems (Israel) Sim Dream LTD')), `${src} XMP creator`).toBe(true);
      expect(
        raw.includes(Buffer.from('https://www.simdream.co.il/rules#intellectual-property')),
        `${src} XMP WebStatement`
      ).toBe(true);
    };

    // 10 Flight Adventures
    expect(getAdventureBannerSrc('adventure-does-not-exist')).toBeUndefined();
    const advSeen = new Set<string>();
    for (const adventure of ADVENTURES) {
      const src = getAdventureBannerSrc(adventure.id);
      expect(src, `Missing adventure banner for ${adventure.id}`).toBe(`/media/adventures/${adventure.id}.webp`);
      expect(advSeen.has(src!), `Duplicate adventure banner ${src}`).toBe(false);
      advSeen.add(src!);
      verifyBanner(src!, [ADVENTURE_BANNER_DIMENSIONS.width, ADVENTURE_BANNER_DIMENSIONS.height], 85 * 1024);
    }
    expect(advSeen.size).toBe(ADVENTURES.length);

    // 2 World Tour Hemisphere Heroes + 1 Charity Relay Banner
    verifyBanner(getWorldTourHeroSrc('northern'), [WORLD_TOUR_HERO_DIMENSIONS.width, WORLD_TOUR_HERO_DIMENSIONS.height], 130 * 1024);
    verifyBanner(getWorldTourHeroSrc('southern'), [WORLD_TOUR_HERO_DIMENSIONS.width, WORLD_TOUR_HERO_DIMENSIONS.height], 130 * 1024);
    verifyBanner(WORLD_TOUR_CHARITY_BANNER_SRC, [WORLD_TOUR_CHARITY_DIMENSIONS.width, WORLD_TOUR_CHARITY_DIMENSIONS.height], 120 * 1024);

    // 20 World Tour Leg Banners (10 Northern + 10 Southern)
    expect(getWorldTourLegBannerSrc('northern', 99)).toBeUndefined();
    const legSeen = new Set<string>();
    for (const hemisphere of ['northern', 'southern'] as const) {
      for (const leg of WORLD_TOUR_80_HEMISPHERES[hemisphere].legs) {
        const src = getWorldTourLegBannerSrc(hemisphere, leg.legNumber);
        expect(src, `Missing leg banner for ${hemisphere}-${leg.legNumber}`).toBeDefined();
        expect(legSeen.has(src!), `Duplicate leg banner ${src}`).toBe(false);
        legSeen.add(src!);
        verifyBanner(src!, [WORLD_TOUR_LEG_DIMENSIONS.width, WORLD_TOUR_LEG_DIMENSIONS.height], 85 * 1024);
      }
    }
    expect(legSeen.size).toBe(20);
  });

  it('ships verified, dimension-accurate editorial WebPs with SimDream XMP rights metadata for the Home Page spreads', () => {
    const allHomePlates = [
      ...Object.values(HOME_SPOTLIGHT_EDITORIAL),
      ...Object.values(HOME_ROUTE_GATE_MEDIA),
      ...HOME_JOURNEY_TRIPTYCH,
      ...HOME_WHY_FLAGSHIP_MEDIA,
      HOME_CLOSING_SPREAD_MEDIA,
    ];
    for (const plate of allHomePlates) {
      expect(isApprovedMediaUrl(plate.imageSrc), plate.imageSrc).toBe(true);
      const diskPath = join(process.cwd(), 'public', plate.imageSrc.slice(1));
      expect(existsSync(diskPath), `Missing home editorial plate ${plate.imageSrc}`).toBe(true);
      const raw = readFileSync(diskPath);
      expect(raw.length, `Oversized home plate ${plate.imageSrc}`).toBeLessThanOrEqual(200 * 1024);
      const webp = parseWebpMetadata(raw);
      expect([webp.width, webp.height], `Unexpected dimensions for ${plate.imageSrc}`).toEqual([
        plate.width,
        plate.height,
      ]);
      expect(raw.includes(Buffer.from('Simulation Systems (Israel) Sim Dream LTD')), `${plate.imageSrc} XMP creator`).toBe(true);
      expect(
        raw.includes(Buffer.from('https://www.simdream.co.il/rules#intellectual-property')),
        `${plate.imageSrc} XMP WebStatement`
      ).toBe(true);
    }
  });
});

// ---------------------------------------------------------------------------
// Gift-card design registry and binary art integrity
// ---------------------------------------------------------------------------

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
    if (buffer[23] !== 0x9d || buffer[24] !== 0x01 || buffer[25] !== 0x2a) throw new Error('Invalid VP8 frame start code');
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
    if (buffer[20] !== 0x2f) throw new Error('Invalid VP8L signature byte');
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
    if (!imageChunkType) throw new Error('VP8X container missing VP8/VP8L bitstream chunk');
    return { format: 'webp', width, height, hasAlpha: Boolean(flags & 0x10), alphChunkSize, imageChunkType };
  }
  throw new Error(`Unsupported WebP chunk type: ${chunkType}`);
}

function parseJpegMetadata(buffer: Buffer): JpegMetadata {
  if (buffer.length < 4 || buffer[0] !== 0xff || buffer[1] !== 0xd8) throw new Error('Not a valid JPEG image');
  let offset = 2;
  while (offset + 4 <= buffer.length) {
    if (buffer[offset] !== 0xff) {
      offset += 1;
      continue;
    }
    while (offset < buffer.length && buffer[offset] === 0xff) offset += 1;
    if (offset >= buffer.length) break;
    const marker = buffer[offset++];
    if (marker === 0xd8 || marker === 0xd9 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
    if (offset + 2 > buffer.length) break;
    const segmentLength = buffer.readUInt16BE(offset);
    if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
      if (offset + 7 > buffer.length) break;
      return { format: 'jpeg', height: buffer.readUInt16BE(offset + 3), width: buffer.readUInt16BE(offset + 5) };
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
    expect(DEFAULT_CERTIFICATE_DESIGN_ID).toBe('skyline');
    expect(getCertificateDesign('dusk').id).toBe('dusk');
    expect(getCertificateDesign('https://untrusted.example.invalid/card.jpg').id).toBe(DEFAULT_CERTIFICATE_DESIGN_ID);
  });

  it('ships complete high-contrast boarding pass tokens for every approved gift-card palette', () => {
    for (const design of GIFT_CARD_DESIGNS) {
      const bp = design.boardingPass;
      expect(bp.headerBg).toMatch(/^#[0-9a-f]{6}$/i);
      expect(bp.headerInk).toMatch(/^#[0-9a-f]{6}$/i);
      expect(bp.stubGradient.length).toBeGreaterThan(10);
      expect(bp.stubInk).toMatch(/^#[0-9a-f]{6}$/i);
      expect(bp.accentTextOnWhite).toMatch(/^#[0-9a-f]{6}$/i);
      // Brand orange badge must always carry dark ink, never white text.
      if (bp.badgeBg.toLowerCase() === '#ff5500') {
        expect(bp.badgeInk.toLowerCase()).not.toBe('#ffffff');
      }
    }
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

  describe('art files', () => {
    const publicFile = (p: string) => join(process.cwd(), 'public', p);

    it.each(GIFT_CARD_DESIGNS.map((design) => [design.id, design] as const))('ships %s with matching web and email art', (_id, design) => {
      expect(existsSync(publicFile(design.image)), design.image).toBe(true);
      expect(existsSync(publicFile(design.emailImage)), design.emailImage).toBe(true);

      const web = parseWebpMetadata(readFileSync(publicFile(design.image)));
      expect(web.format).toBe('webp');
      expect([web.width, web.height]).toEqual([GIFT_CARD_ART.width, GIFT_CARD_ART.height]);
      expect(web.hasAlpha).toBe(true);

      const email = parseJpegMetadata(readFileSync(publicFile(design.emailImage)));
      expect(email.format).toBe('jpeg');
      expect(email.width / email.height).toBeCloseTo(GIFT_CARD_ART.width / GIFT_CARD_ART.height, 2);
    });

    it.each(GIFT_CARD_DESIGNS.map((design) => [design.id, design] as const))('embeds a non-empty alpha mask chunk in %s for transparent rounded corners', (_id, design) => {
      const web = parseWebpMetadata(readFileSync(publicFile(design.image)));
      expect(web.hasAlpha).toBe(true);
      if (web.imageChunkType === 'VP8 ') {
        expect(web.alphChunkSize).toBeGreaterThan(256);
      }
    });

    it('keeps the web art light enough for a phone', () => {
      for (const design of GIFT_CARD_DESIGNS) {
        expect(statSync(publicFile(design.image)).size / 1024, design.image).toBeLessThan(150);
      }
    });

    it('embeds XMP ownership and rights metadata into all original SimDream brand, cockpit, OG, and gift-card assets', () => {
      const ownedAssets = [
        '/brand/simdream-logo.png',
        '/brand/simdream-logo.webp',
        '/brand/simdream-plane.png',
        '/media/cockpit/alpine-approach.webp',
        '/media/cockpit/captain-mentorship.webp',
        '/media/cockpit/captain-seat-daylight.webp',
        '/media/cockpit/coastal-approach.webp',
        '/media/cockpit/final-approach-poster.webp',
        '/media/cockpit/runway-golden-hour.webp',
        '/media/ground-school/idan-eisenberg.webp',
        '/media/ground-school/oleg-kazak.webp',
        '/media/og/alpine-approach.jpg',
        '/media/og/captain-mentorship.jpg',
        '/media/og/captain-seat-daylight.jpg',
        '/media/og/pro-ifr.jpg',
        '/media/og/world-trios.jpg',
        '/media/og/world-tour.jpg',
        '/media/og/crew-club.jpg',
        '/media/og/flight-journal.jpg',
        '/media/og/ground-school.jpg',
        ...GIFT_CARD_DESIGNS.flatMap((d) => [d.image, d.emailImage]),
      ];

      for (const assetPath of ownedAssets) {
        const raw = readFileSync(publicFile(assetPath));
        expect(raw.includes(Buffer.from('Simulation Systems (Israel) Sim Dream LTD')), `${assetPath} creator`).toBe(true);
        expect(
          raw.includes(Buffer.from('https://www.simdream.co.il/rules#intellectual-property')),
          `${assetPath} WebStatement`
        ).toBe(true);
      }
    });
  });
});
