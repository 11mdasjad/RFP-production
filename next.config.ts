import type { NextConfig } from "next";

const isPleskExport = process.env.PLESK_STATIC_EXPORT === "1";

const nextConfig: NextConfig = {
  ...(isPleskExport ? { output: "export", trailingSlash: true } : {}),
  compress: true,
  poweredByHeader: false,
  images: {
    unoptimized: isPleskExport,
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 60 * 60 * 24 * 30, // 30 days cache
  },
};

export default nextConfig;
