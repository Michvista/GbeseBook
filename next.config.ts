import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  ...(process.env.GBESE_E2E === "1" ? { distDir: ".next-e2e" } : {}),
  ...(process.env.GBESE_E2E === "1" ? { devIndicators: false } : {}),
  poweredByHeader: false,
  experimental: {
    serverActions: {
      bodySizeLimit: "8mb",
    },
  },
};

export default nextConfig;
