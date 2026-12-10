import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ['@libsql/client'],
  experimental: {
    serverActions: {
      // Saved uploads are capped at 1 MB (lib/upload-limits.ts) and travel
      // to the server as base64, which is about a third larger. The default
      // 1 MB action body limit rejected files near the cap.
      bodySizeLimit: '2mb',
    },
  },
  async redirects() {
    return [
      // The moodboard became the reference library. Keep old links working.
      { source: '/moodboard', destination: '/library', permanent: true },
      { source: '/moodboard/:path*', destination: '/library', permanent: true },
      // Practice sessions and the monthly review were removed; the library is the product.
      { source: '/practice', destination: '/library', permanent: false },
      { source: '/review', destination: '/library', permanent: false },
    ];
  },
};

export default nextConfig;
