import type { MetadataRoute } from "next";
import { origin, privatePaths } from "@/lib/search";

export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
  if (process.env.VERCEL_ENV === "preview") {
    return { rules: { userAgent: "*", disallow: "/" } };
  }
  return {
    rules: { userAgent: "*", allow: "/", disallow: privatePaths },
    sitemap: origin + "/sitemap.xml",
  };
}
