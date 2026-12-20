import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Auth actions receive passwords. Keep function arguments out of dev logs.
  logging: { serverFunctions: false },
  async redirects() {
    return [{ source: "/matches", destination: "/groups", permanent: false }];
  },
  experimental: { serverActions: { bodySizeLimit: "6mb" } },
  turbopack: {
    root: process.cwd(),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
