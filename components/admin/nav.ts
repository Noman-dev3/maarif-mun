"use client";

import { useSyncExternalStore } from "react";

export const PAGES = ["checkin", "overview", "delegates", "ambassadors", "teams", "seats", "messages", "content", "payments", "emails", "team", "activity"] as const;

const subscribeHash = (cb: () => void) => { window.addEventListener("hashchange", cb); return () => window.removeEventListener("hashchange", cb); };

export function useRoute() {
  const hash = useSyncExternalStore(subscribeHash, () => window.location.hash, () => "");
  const parts = hash.replace(/^#\/?/, "").split("/").filter(Boolean);
  const page = parts[0] && (PAGES as readonly string[]).includes(parts[0]) ? parts[0] : "overview";
  return { page, param: parts[1] ? decodeURIComponent(parts[1]) : undefined };
}

export const go = (page: string, param?: string) => { window.location.hash = `#/${page}${param ? `/${encodeURIComponent(param)}` : ""}`; };
