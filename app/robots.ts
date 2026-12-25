import type { MetadataRoute } from 'next';
import { FACILITY_INFO } from '@/lib/config/facility-info';

/**
 * Split AI crawler policy:
 * - Allow real-time search, citation, and user-initiated browsing agents so customers
 *   discovering SimDream via search or AI assistants still reach official booking pages.
 * - Explicitly disallow AI model-training crawlers and bulk data-harvesting scrapers.
 *
 * Note: `robots.txt` is a compliance signal honoured by legitimate pipelines, paired with
 * Chapter 14 Terms (`/rules#intellectual-property`), XMP asset metadata, and edge controls.
 */
const ALLOWED_AI_SEARCH_BOTS = [
  'OAI-SearchBot',
  'ChatGPT-User',
  'Claude-SearchBot',
  'Claude-User',
  'PerplexityBot',
  'Perplexity-User',
  'GoogleOther',
  'Amazonbot',
  'facebookexternalhit',
] as const;

const DISALLOWED_AI_TRAINING_AND_SCRAPER_BOTS = [
  'GPTBot',
  'ClaudeBot',
  'Google-Extended',
  'Applebot-Extended',
  'Meta-ExternalAgent',
  'CCBot',
  'Bytespider',
  'Diffbot',
  'Scrapy',
  'img2dataset',
  'DataForSeoBot',
  'Omgilibot',
] as const;

export default function robots(): MetadataRoute.Robots {
  const baseUrl = FACILITY_INFO.primaryDomain;

  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        // Prefix rules: '/admin' also covers the bare /admin dashboard root ('/admin/' did not).
        disallow: ['/admin', '/api'],
      },
      {
        userAgent: [...ALLOWED_AI_SEARCH_BOTS],
        allow: '/',
        disallow: ['/admin', '/api'],
      },
      {
        userAgent: [...DISALLOWED_AI_TRAINING_AND_SCRAPER_BOTS],
        disallow: '/',
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
    host: baseUrl,
  };
}
