import type { NextConfig } from "next";

// No 'unsafe-eval': three.js (the only CDN library the page loads) never evaluates strings. 'unsafe-inline' stays for
// scripts because the simulator is a single-file page.
const csp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://cdnjs.cloudflare.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdnjs.cloudflare.com",
  "font-src 'self' data: https://fonts.gstatic.com https://cdnjs.cloudflare.com",
  "img-src 'self' data: blob: https:",
  "media-src 'self' data: blob: https:",
  "connect-src 'self' https: wss:",
  "frame-ancestors 'self'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join("; ");

const securityHeaders = [
  { key: "X-DNS-Prefetch-Control", value: "on" },
  { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains; preload" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), interest-cohort=()" },
  { key: "X-XSS-Protection", value: "1; mode=block" },
  { key: "Content-Security-Policy", value: csp },
];

const nextConfig: NextConfig = {
  // the simulator page is read from disk by /fs, which also strips it with the terser that ships inside Next:
  // make sure both reach a traced (serverless) deployment ("/" is a rewrite to /fs)
  outputFileTracingIncludes: {
    "/fs": ["./flight.html", "./node_modules/next/dist/compiled/terser/**/*"],
  },
  async rewrites() {
    return [{ source: "/", destination: "/fs" }];
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // add-ons and the elevation worker: versioned by query string, cached for a day and refreshed in the background,
      // so repeat visits do not revalidate every script one by one
      {
        source: "/skyfall/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }],
      },
    ];
  },
};

export default nextConfig;
