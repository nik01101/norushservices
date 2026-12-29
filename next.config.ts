
import type {NextConfig} from 'next';

const isDev = process.env.NODE_ENV === 'development';

// Only Google Maps (addresses) and Firebase (database and login) are allowed besides this site.
// Google's sources are its own list for Maps:
// https://developers.google.com/maps/documentation/javascript/content-security-policy
const contentSecurityPolicy = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://*.googleapis.com https://*.gstatic.com https://*.google.com https://*.ggpht.com https://*.googleusercontent.com blob:",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: blob: https://*.googleapis.com https://*.gstatic.com https://*.google.com https://*.googleusercontent.com",
  `connect-src 'self' https://*.googleapis.com https://*.gstatic.com https://*.google.com data: blob:${isDev ? ' ws:' : ''}`,
  "frame-src https://no-rush-ba08a.firebaseapp.com https://*.google.com",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

const securityHeaders = [
  { key: 'Content-Security-Policy', value: contentSecurityPolicy },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  // the Google Maps key is limited by website, so Google must still receive the origin
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  { key: 'Strict-Transport-Security', value: 'max-age=31536000' },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // The home and services pages are ready-made and refresh every minute (see lib/service-cards.ts).
  // Google's cache may keep an old copy for 5 minutes, so a new price is never hidden for long.
  expireTime: 300,
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
  /* config options here */
  typescript: {
    ignoreBuildErrors: true,
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  images: {
    // Photos are saved at the size they are shown (see src/img). Resizing them on the server
    // took up to 10 seconds for the first visitor of each size.
    unoptimized: true,
  },
  webpack: (config) => {
    config.module.rules.push({
      test: /\.(woff|woff2|eot|ttf|otf|svg)$/,
      type: "asset/resource",
      generator: {
        filename: 'static/media/[name].[hash][ext]',
      },
    });

    return config;
  }
};

export default nextConfig;
