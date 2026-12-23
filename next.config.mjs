import path from 'node:path';

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  // Disable Turbopack for production builds (Cloudflare Workers compatibility)
  experimental: {},
  poweredByHeader: false,
  compress: true,
  generateEtags: true,
  images: {
    unoptimized: true,
    formats: ['image/avif', 'image/webp'],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048, 3840],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
    minimumCacheTTL: 60,
    dangerouslyAllowSVG: true,
    contentDispositionType: 'attachment',
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
    remotePatterns: [],
  },
  productionBrowserSourceMaps: false,
  reactStrictMode: true,
  webpack: (config, { webpack }) => {
    // Next.js's App Router client runtime (`next/dist/client/app-globals`) always
    // requires `../build/polyfills/polyfill-module`. That module installs
    // Array.prototype.at/flat/flatMap, Object.fromEntries/hasOwn,
    // String.prototype.trimStart/trimEnd, Symbol.prototype.description and
    // Promise.prototype.finally only when a browser lacks them.
    //
    // This project has no Browserslist override, so Next.js compiles for its own
    // modern target (Chrome 111, Edge 111, Firefox 111, Safari 16.4). Every one
    // of those methods is native there, so the module ships nothing but feature
    // checks to every visitor on every route. PageSpeed reports it as legacy
    // JavaScript in the route's shared chunk.
    //
    // Replace exactly that module with a local file that keeps the one polyfill
    // the target still needs (see the file for `URL.canParse`). Webpack tests
    // this plugin against the unresolved request, so the pattern accepts only
    // the relative specifier emitted by `next/dist/client/*` and Next.js's own
    // `next/dist/build/polyfills/` path; a same-named file from any other
    // package cannot match. The import still resolves and bundles, so hydration
    // is unchanged; the separate legacy `polyfills` entry and the `fetch`
    // polyfill are not affected, and no browser target changes. If a Browserslist
    // configuration is ever added below this target, remove this block.
    const nextPolyfillModule =
      /^(?:\.\.\/build[\\/]polyfills[\\/]polyfill-module|(?:.*[\\/])?next[\\/]dist[\\/]build[\\/]polyfills[\\/]polyfill-module)(?:[.]js)?$/;
    config.plugins.push(
      new webpack.NormalModuleReplacementPlugin(
        nextPolyfillModule,
        path.join(import.meta.dirname, 'app', 'lib', 'polyfills', 'polyfill-module-replacement.js')
      )
    );
    return config;
  },
  generateBuildId: async () => {
    return process.env.GITHUB_SHA || `build-${Date.now()}`;
  },
  /** Allow same-origin audio assets through media-src; no external audio host is needed. */
  async headers() {
    return [
      {
        source: '/:path*.(avif|webp|png|jpg|jpeg|gif|svg|ico|mp3|wav)',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
      {
        source: '/((?!api|_next).*)',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, s-maxage=3600, stale-while-revalidate=86400',
          },
          {
            key: 'X-DNS-Prefetch-Control',
            value: 'on',
          },
          {
            key: 'Strict-Transport-Security',
            // Keep the repository declaration aligned with the approved one-year
            // Cloudflare policy; preload remains deliberately disabled.
            value: 'max-age=31536000; includeSubDomains',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'X-Frame-Options',
            value: 'SAMEORIGIN',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },

          {
            // Keep 'unsafe-inline' for Next.js inline bootstrap scripts; no nonce
            // implementation is proven safe here. script-src-attr separately refuses
            // inline event-handler attributes, which React does not use.
            key: 'Content-Security-Policy',
            value: "default-src 'self'; script-src 'self' 'unsafe-inline'" + (process.env.NODE_ENV === 'development' ? " 'unsafe-eval'" : '') + " https://challenges.cloudflare.com https://www.googletagmanager.com https://static.cloudflareinsights.com; script-src-attr 'none'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob: https://www.google-analytics.com https://analytics.google.com https://region1.analytics.google.com; connect-src 'self' https://challenges.cloudflare.com https://www.google-analytics.com https://region1.google-analytics.com https://analytics.google.com https://region1.analytics.google.com; frame-src 'self' https://challenges.cloudflare.com; media-src 'self' data:; object-src 'none'; base-uri 'self'; form-action 'self' https://checkout.stripe.com; frame-ancestors 'self';",
          },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=(), payment=()',
          },
          {
            key: 'Cross-Origin-Opener-Policy',
            value: 'same-origin',
          }],
      },
    ];
  },
  // Permanent redirects: legacy map aliases and domain consistency.
  async redirects() {
    return [
      {
        source: '/stories',
        destination: '/map',
        permanent: true,
      },
      // Both legacy URLs serve the same map page as /map (SEO audit finding
      // F-H1). Consolidate them on the canonical URL instead of letting a
      // duplicate 200 response inherit the homepage title.
      {
        source: '/lucky-map-of-canada',
        destination: '/map',
        permanent: true,
      },
      {
        source: '/where-luck-has-been-found-in-canada',
        destination: '/map',
        permanent: true,
      },
      {
        source: '/:path*',
        has: [
          {
            type: 'host',
            value: 'www.luckypickcanada.ca',
          },
        ],
        destination: 'https://luckypickcanada.ca/:path*',
        permanent: true,
      },
    ];
  },
};

nextConfig.env = {
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY,
};

export default nextConfig;
