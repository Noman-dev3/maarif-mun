import { readdirSync, readFileSync } from "node:fs";
import type { NextConfig } from "next";

/**
 * Static export: the site deploys to any static host (Vercel, Netlify, cPanel, GitHub Pages).
 * Data, registration and the dashboard run on Supabase (see README).
 * Set NEXT_PUBLIC_BASE_PATH when hosting under a sub-path.
 */
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || undefined;

// Discover concrete indexable App Router pages at build time. Never guess
// parameters for dynamic routes or include parallel and private directories.
const pages = readdirSync("app", { recursive: true, encoding: "utf8" })
  .filter((file) => /(^|\/)page\.[jt]sx?$/.test(file))
  .filter(
    (file) =>
      !/(^|\/)[_@]|\[/.test(file) &&
      !/index\s*:\s*false/.test(readFileSync("app/" + file, "utf8")),
  )
  .map(
    (file) =>
      "/" +
      file
        .split("/")
        .slice(0, -1)
        .filter((part) => !part.startsWith("("))
        .map(encodeURIComponent)
        .join("/"),
  );

const nextConfig: NextConfig = {
  // Vercel can regenerate the sitemap while the site pages remain static.
  ...(process.env.VERCEL ? {} : { output: "export" as const }),
  env: { PUBLIC_SITE_ROUTES: JSON.stringify([...new Set(pages)].sort()) },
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
