import type { NextConfig } from "next";

const supabaseHost = process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname : "supabase2.partharsid.dev";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), browsing-topics=()" },
  { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
];

const nextConfig: NextConfig = {
  async rewrites() {
    return {
      beforeFiles: [
      // Umami tracker through this site's own address (first-party, so ad blockers don't hide visitors)
      { source: "/api/_v/s.js", destination: "http://umami.analytics.svc.cluster.local:3000/s.js" },
      { source: "/api/_v/e", destination: "http://umami.analytics.svc.cluster.local:3000/e" },
      ],
      afterFiles: [],
      fallback: [],
    };
  },
  poweredByHeader: false,
  experimental: {
    globalNotFound: true,
    // Decode JPEGs top-to-bottom instead of holding the whole decoded photo: less native memory per resize.
    imgOptSequentialRead: true,
  },
  images: {
    // Memory (2026-12): resizing phone photos (4032x3024) to AVIF took ~700 MB per request in sharp/libvips and
    // got the pod OOM-killed at its 768Mi limit. WebP only, no 2048/3840 widths, and keep resized copies for 30 days.
    formats: ["image/webp"],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920],
    minimumCacheTTL: 2592000,
    // Property photos uploaded from /admin live in Supabase Storage.
    remotePatterns: [{ protocol: "https", hostname: supabaseHost, pathname: "/storage/v1/object/public/**" }],
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      { source: "/media/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=86400" }] },
      { source: "/brand/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=2592000" }] },
    ];
  },
  async redirects() {
    // Old public paths from the previous site: one permanent hop to the closest page (Search Console showed
    // these as 404/403 or multi-hop redirect chains, wasting whatever Google had learned about them).
    const to = (destination: string, ...sources: string[]) => sources.map((source) => ({ source, destination, permanent: true as const }));
    return [
      ...to("/en", "/audit.pdf", "/sign-in", "/cart", "/login", "/register"),
      ...to("/en/about", "/about", "/testimonial", "/our-partner"),
      ...to("/en/services", "/how-it-work", "/how-it-works", "/service", "/services-list"),
      ...to("/en/listings", "/all-locations", "/search-home", "/gallery", "/case", "/case/:path*", "/properties", "/property/:path*"),
      ...to("/en/blog", "/news", "/blog-list"),
      ...to("/en/locations/kondapur", "/gated-community-plots-in-kondapur-a-perfect-blend-of-luxury-and-safety"),
      ...to("/en/privacy", "/privacy", "/privacy-policy"),
      ...to("/en/contact", "/contact-us"),
    ];
  },
};

export default nextConfig;
