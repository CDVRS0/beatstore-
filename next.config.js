/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    remotePatterns: [{
      protocol: "https",
      hostname: process.env.NEXT_PUBLIC_CDN_HOSTNAME || (process.env.NEXT_PUBLIC_CDN_URL ? new URL(process.env.NEXT_PUBLIC_CDN_URL).hostname : "localhost"),
    }],
  },
  serverExternalPackages: ["@prisma/client", "bcryptjs"],
  outputFileTracingIncludes: { "/api/*": ["./public/fonts/DejaVuSans.ttf", "./docs/licensing/summary-and-checklist.pdf"] },
  poweredByHeader: false,
  async headers() {
    const cdn = process.env.NEXT_PUBLIC_CDN_URL ? new URL(process.env.NEXT_PUBLIC_CDN_URL).origin : "";
    const r2 = process.env.R2_ACCOUNT_ID ? `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com` : "https://*.r2.cloudflarestorage.com";
    const csp = [
      "default-src 'self'",
      `script-src 'self' 'unsafe-inline' https://www.googletagmanager.com https://js.stripe.com${process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""}`,
      "script-src-attr 'none'",
      "style-src 'self' 'unsafe-inline'",
      `img-src 'self' data: blob: ${cdn} https://www.googletagmanager.com https://www.google-analytics.com`,
      `media-src 'self' blob: ${cdn}`,
      `connect-src 'self' ${cdn} ${r2} https://*.google-analytics.com https://www.googletagmanager.com https://api.stripe.com${process.env.NODE_ENV === "development" ? " ws: wss:" : ""}`,
      "frame-src https://js.stripe.com https://hooks.stripe.com",
      "font-src 'self'", "object-src 'none'", "base-uri 'self'",
      "form-action 'self' https://checkout.stripe.com", "frame-ancestors 'none'",
      ...(process.env.NODE_ENV === "production" ? ["upgrade-insecure-requests"] : []),
    ].join("; ");
    return [
      { source: "/:path*", headers: [
        { key: "Content-Security-Policy", value: csp },
        { key: "Strict-Transport-Security", value: "max-age=63072000" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
      ] },
      ...["/api/downloads/:path*", "/api/order-documents/:path*", "/api/products/download/:path*", "/order/success", "/products/success", "/cart/recover/:path*"].map(source => ({ source, headers: [
        { key: "Referrer-Policy", value: "no-referrer" },
        { key: "X-Robots-Tag", value: "noindex, nofollow" },
        { key: "Cache-Control", value: "private, no-store" },
      ] })),
    ];
  },
};

module.exports = nextConfig;
