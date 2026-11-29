import type { NextConfig } from "next";

// These restrictions are enforced in both development and production.
// Resource and script restrictions are evaluated separately in Report-Only mode.
const baselineCsp = [
  "object-src 'none'",
  "base-uri 'self'",
  "frame-ancestors 'none'",
  "form-action 'self'",
].join("; ");

// Production candidate: compatible with Next.js inline bootstrap scripts,
// ROOMA's theme bootstrap, inline styles, Leaflet tiles and local previews.
// This is not a strict XSS policy. Review before adding backend origins.
const reportOnlyCsp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://tile.openstreetmap.org",
  "font-src 'self' data:",
  "connect-src 'self'",
  "media-src 'self' blob:",
  "worker-src 'self' blob:",
  "frame-src 'none'",
  baselineCsp,
].join("; ");

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(), payment=()",
          },
          { key: "Content-Security-Policy", value: baselineCsp },
          ...(process.env.NODE_ENV === "production"
            ? [{ key: "Content-Security-Policy-Report-Only", value: reportOnlyCsp }]
            : []),
        ],
      },
    ];
  },
};

// HSTS is intentionally deferred until the deployment domain and HTTPS
// termination are confirmed. Do not enable preload or includeSubDomains blindly.
export default nextConfig;
