import type { NextConfig } from "next";

/**
 * Static export: the site deploys to any static host (Vercel, Netlify, cPanel, GitHub Pages).
 * Data, registration and the dashboard run on Supabase (see README).
 * Set NEXT_PUBLIC_BASE_PATH when hosting under a sub-path.
 */
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || undefined;

const nextConfig: NextConfig = {
  output: "export",
  basePath,
  // Optional: "./" produces a fully relative build (for previews hosted under an unknown path).
  assetPrefix: process.env.NEXT_ASSET_PREFIX || undefined,
  images: { unoptimized: true },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
