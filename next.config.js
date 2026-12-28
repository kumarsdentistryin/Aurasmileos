const createNextIntlPlugin = require('next-intl/plugin')

// Locale comes from the clinic record, not the URL, so there is no routing
// config here — just the pointer to the request config. See docs/LOCALIZATION.md.
const withNextIntl = createNextIntlPlugin('./lib/i18n/request.ts')

// Only these origins may call the API from a browser with credentials. Set
// APP_ALLOWED_ORIGINS (comma-separated) to the app and mobile origins; without
// it, the app itself (NEXTAUTH_URL) is the only one. A wildcard is never sent
// together with Allow-Credentials: that combination is rejected by browsers
// anyway and tells every site it may read responses.
const configuredOrigins = (process.env.APP_ALLOWED_ORIGINS || process.env.NEXTAUTH_URL || '')
  .split(',')
  .map((origin) => origin.trim().replace(/\/$/, ''))
  .filter(Boolean)

const corsHeaders =
  configuredOrigins.length > 0
    ? [
        { key: 'Access-Control-Allow-Origin', value: configuredOrigins[0] },
        { key: 'Vary', value: 'Origin' },
        { key: 'Access-Control-Allow-Methods', value: 'GET, POST, PUT, PATCH, DELETE, OPTIONS' },
        {
          key: 'Access-Control-Allow-Headers',
          value: 'Content-Type, Authorization, Cookie, X-CSRF-Token',
        },
        { key: 'Access-Control-Allow-Credentials', value: 'true' },
      ]
    : []

// A strict-ish policy that still allows the app's own inline bootstrap scripts
// and the payment gateway's checkout frame. Extend sources here, never inline.
const contentSecurityPolicy = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'self'",
  "form-action 'self'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "connect-src 'self' https: wss:",
  "frame-src 'self' https://api.razorpay.com https://checkout.razorpay.com https://*.razorpay.com",
  "media-src 'self' blob:",
  "worker-src 'self' blob:",
].join('; ')

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  // pino does dynamic requires (transports); keep it a native server dependency
  // rather than bundling it into route handlers.
  serverExternalPackages: ['pino'],
  images: {
    unoptimized: true,
  },
  experimental: {
    serverActions: {
      bodySizeLimit: '10mb',
    },
    // dynamic: 0 made every menu click wait for a fresh server render.
    // Reuse the last screen for 30s. A save still refetches its own data.
    staleTimes: {
      dynamic: 30,
      static: 180,
    },
  },
  // Production optimizations
  poweredByHeader: false,
  compress: true,
  reactStrictMode: true,
  // Ignore TypeScript errors in test files during build
  typescript: {
    ignoreBuildErrors: false,
  },
  // Logging
  logging: {
    fetches: {
      fullUrl: false,
    },
  },
  async headers() {
    return [
      // Next.js rejects an empty headers array. CI builds without
      // APP_ALLOWED_ORIGINS / NEXTAUTH_URL, so omit CORS until an origin exists.
      ...(corsHeaders.length > 0
        ? [
            {
              // CORS for the API (mobile app / known web origins only).
              source: '/api/:path*',
              headers: corsHeaders,
            },
          ]
        : []),
      {
        // Security headers for all routes
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'X-XSS-Protection', value: '1; mode=block' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(self), microphone=(self), geolocation=()' },
          { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
          { key: 'Content-Security-Policy', value: contentSecurityPolicy },
        ],
      },
    ]
  },
}

module.exports = withNextIntl(nextConfig)
