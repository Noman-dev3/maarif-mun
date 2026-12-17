import type { MetadataRoute } from "next";
import { origin, privatePaths } from "@/lib/search";
import { SUPABASE_URL, SUPABASE_KEY } from "@/lib/public-config";

export const dynamic = "force-static";
export const revalidate = 60;

// Read only publication timestamps. A temporary CMS outage must not hide pages.
async function publishedAt(table: "site_content" | "public_settings") {
  try {
    const res = await fetch(
      SUPABASE_URL +
        "/rest/v1/" +
        table +
        "?select=updated_at&id=eq.main&limit=1",
      {
        headers: { apikey: SUPABASE_KEY },
        next: { revalidate: 60 },
        signal: AbortSignal.timeout(3000),
      },
    );
    if (res.ok) {
      const timestamp = Date.parse((await res.json())[0]?.updated_at);
      if (Number.isFinite(timestamp) && timestamp <= Date.now())
        return timestamp;
    }
  } catch {
    /* The route list is available offline. */
  }
  return 0;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const paths: string[] = JSON.parse(process.env.PUBLIC_SITE_ROUTES || '["/"]');
  const last = Math.max(
    ...(await Promise.all([
      publishedAt("site_content"),
      publishedAt("public_settings"),
    ])),
  );
  return paths
    .filter(
      (path) =>
        !privatePaths.some((p) => path === p || path.startsWith(p + "/")),
    )
    .map((path) => ({
      url: origin + path,
      ...(path === "/" && last ? { lastModified: new Date(last) } : {}),
    }));
}
