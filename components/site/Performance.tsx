"use client";

import { SpeedInsights } from "@vercel/speed-insights/next";
import { usePathname } from "next/navigation";

export default function Performance() {
  const path = usePathname();
  // The dashboard and private payment links must never enter performance reports.
  if (!path || /\/(admin|pay)(\/|$)/.test(path)) return null;
  return (
    <SpeedInsights beforeSend={(event) => {
      const url = new URL(event.url, window.location.origin);
      if (/\/(admin|pay)(\/|$)/.test(url.pathname)) return null;
      return { ...event, url: url.origin + url.pathname };
    }} />
  );
}
