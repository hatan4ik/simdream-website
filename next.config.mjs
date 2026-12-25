import { collectAllowedDevOrigins } from './lib/config/allowed-dev-origins.mjs';

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Next 16 blocks non-allowlisted origins for HMR/dev assets, which prevents the
  // client bundle from hydrating interactive buttons. Only loopback is allowed by
  // default; opening the dev server to a phone (iPhone Safari, Samsung/Android
  // browsers), a Wi-Fi LAN IP, mDNS (.local) or a tunnel is opt-in with
  // DEV_ALLOW_REMOTE_ORIGINS=true (see lib/config/allowed-dev-origins.mjs).
  allowedDevOrigins: collectAllowedDevOrigins(),
  experimental: {
    // Next 16's React debug channel blocks `await initialServerResponse` in
    // app-index.js until the dev HMR WebSocket delivers REACT_DEBUG_CHUNK. If a
    // mobile browser on LAN, tunnel, or cellular cannot open the dev WebSocket,
    // hydrateRoot() never runs and all buttons remain unclickable.
    reactDebugChannel: false,
  },
  // Do not advertise the framework (X-Powered-By: Next.js) or ship browser source maps.
  poweredByHeader: false,
  productionBrowserSourceMaps: false,
  // Strip verbose console.log/debug/info calls from production bundles while preserving error/warn telemetry.
  compiler: {
    removeConsole:
      process.env.NODE_ENV === 'production'
        ? { exclude: ['error', 'warn'] }
        : false,
  },
  // Deduplicate zod into a single server copy in the OpenNext / Wix Worker bundle.
  serverExternalPackages: ['zod'],
  // Lets a test build go to a separate folder (NEXT_DIST_DIR) without disturbing .next.
  distDir: process.env.NEXT_DIST_DIR || '.next',
  // Propagate sandboxed test/local runtime mode into client bundles so browser
  // Wix client config matches SSR and never falls back to the live staging appId.
  env: {
    NEXT_PUBLIC_SANDBOX_RUNTIME:
      process.env.NEXT_DIST_DIR === '.next-test'
        ? 'test'
        : process.env.ALLOW_IN_MEMORY_STORE === 'true'
          ? 'local'
          : '',
  },
  // No remote image hosts are allowed. The site renders no remote images, and a
  // wildcard turned /_next/image into an optimizer proxy for any HTTPS host.
  // Wix's managed OpenNext worker serves public assets but does not expose Next's
  // /_next/image optimization endpoint. Ship the local brand and editorial images
  // directly so the same build works on Wix hosting and local Next servers.
  images: {
    unoptimized: true,
  },
  turbopack: {
    root: process.cwd(),
  },
  async redirects() {
    return [
      {
        source: '/simulator',
        destination: '/pro',
        permanent: true,
      },
      {
        source: '/:lang(en|ru|fr|ar|es|de)/simulator',
        destination: '/:lang/pro',
        statusCode: 301,
      },
      {
        source: '/training',
        destination: '/pro',
        permanent: true,
      },
      {
        source: '/:lang(en|ru|fr|ar|es|de)/training',
        destination: '/:lang/pro',
        statusCode: 301,
      },
      {
        // The live Editor site's fear-of-flying page.
        source: '/aerophobia',
        destination: '/fear-of-flying',
        permanent: true,
      },
      {
        source: '/:lang(en|ru|fr|ar|es|de)/aerophobia',
        destination: '/:lang/fear-of-flying',
        statusCode: 301,
      },
      // Legacy Wix paths that have an exact, behaviour-preserving replacement.
      // Do not add broad fallbacks for /promotion, /aerophobia, /blog or
      // /service-page/:slug: each needs an approved content/SKU migration map.
      {
        source: '/book-online',
        destination: '/book',
        permanent: true,
      },
      {
        source: '/:lang(en|ru|fr|ar|es|de)/book-online',
        destination: '/:lang/book',
        statusCode: 301,
      },
      {
        // Next matches URL-encoded request paths in redirects().
        source: '/%D7%9C%D7%A7%D7%A0%D7%95%D7%AA-%D7%9B%D7%9E%D7%AA%D7%A0%D7%94',
        destination: '/gifts',
        permanent: true,
      },
      {
        source: '/vouchers',
        destination: '/gifts',
        statusCode: 301,
      },
      {
        source: '/:lang(en|ru|fr|ar|es|de)/vouchers',
        destination: '/:lang/gifts',
        statusCode: 301,
      },
      {
        source: '/cooperation',
        destination: '/workshops',
        permanent: true,
      },
      {
        source: '/:lang(en|ru|fr|ar|es|de)/cooperation',
        destination: '/:lang/workshops',
        statusCode: 301,
      },
      {
        source: '/pricing-plans/list',
        destination: '/subscriptions',
        permanent: true,
      },
      {
        source: '/:lang(en|ru|fr|ar|es|de)/pricing-plans/list',
        destination: '/:lang/subscriptions',
        statusCode: 301,
      },
      {
        source: '/blog/:slug',
        destination: '/post/:slug',
        permanent: true,
      },
      {
        source: '/:lang(en|ru|fr|ar|es|de)/blog/:slug',
        destination: '/:lang/post/:slug',
        statusCode: 301,
      },
      {
        source: '/world-tour',
        destination: '/experiences?category=world-tour',
        statusCode: 301,
      },
      {
        source: '/:lang(en|ru|fr|ar|es|de)/world-tour',
        destination: '/:lang/experiences?category=world-tour',
        statusCode: 301,
      },
    ];
  },
  async headers() {
    return [
      {
        source: '/fonts/:path*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          // Browsers honour HSTS only over HTTPS, so this is inert on local http servers.
          { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
        ],
      },
    ];
  },
};

export default nextConfig;
