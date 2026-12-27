import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";

const cspDirectives = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""} https://www.youtube.com https://s.ytimg.com https://www.googletagmanager.com https://sdk.cashfree.com https://static.cloudflareinsights.com`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://*.supabase.co https://*.giphy.com https://media.tenor.com https://*.tenor.com https://i.ytimg.com https://img.youtube.com https://lh3.googleusercontent.com https://*.mzstatic.com https://i.scdn.co https://www.googletagmanager.com https://*.google-analytics.com",
  "font-src 'self' data:",
  "media-src 'self' blob: data: https:",
  `connect-src 'self'${isDev ? " http://localhost:4747" : ""} https://*.supabase.co wss://*.supabase.co https://api.cashfree.com https://sandbox.cashfree.com https://*.giphy.com https://tenor.googleapis.com https://itunes.apple.com https://www.googletagmanager.com https://*.google-analytics.com https://*.analytics.google.com https://api.open-meteo.com https://geocoding-api.open-meteo.com https://cloudflareinsights.com`,
  "frame-src 'self' https://www.youtube.com https://www.youtube-nocookie.com https://sdk.cashfree.com https://payments.cashfree.com https://payments-test.cashfree.com",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self' https://payments.cashfree.com https://payments-test.cashfree.com https://checkout.dodopayments.com https://test.checkout.dodopayments.com",
  "frame-ancestors 'self'",
].join("; ");

const securityHeaders = [
  {
    key: "X-DNS-Prefetch-Control",
    value: "on",
  },
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
  {
    key: "Content-Security-Policy",
    value: cspDirectives,
  },
  {
    key: "X-Frame-Options",
    value: "SAMEORIGIN",
  },
  {
    key: "X-Content-Type-Options",
    value: "nosniff",
  },
  {
    key: "Referrer-Policy",
    value: "strict-origin-when-cross-origin",
  },
  {
    key: "Permissions-Policy",
    value: "camera=(self), microphone=(self), geolocation=()",
  },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
      // Revalidating cache for unhashed /public media assets (literal dot prevents matching API paths)
      {
        source: "/:path*.:ext(svg|jpg|jpeg|png|gif|ico|webp|mp4|webm|woff|woff2|ttf|eot)",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=86400, stale-while-revalidate=604800",
          },
        ],
      },
    ];
  },
  async redirects() {
    return [
      {
        source: "/watch",
        destination: "/cinema",
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
