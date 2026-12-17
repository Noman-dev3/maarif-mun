"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { defaultContent, type SeatStatus, type SiteContent } from "@/lib/content";
import { supabase } from "@/lib/supabase";

export type PaymentAccount = { label: string; bank: string; title: string; number: string; iban?: string };
export type PricingRate = { school: number; private: number };
export type PricingConfig = {
  rates: Record<string, Partial<PricingRate>>;
  earlyBird: { enabled: boolean; discountType: "percent" | "fixed"; discountValue: number; cutoffAt: string };
};
export type PublicSettings = {
  registrationOpen: boolean; holdHours: number; currency: string; fees: Record<string, number>; observerFee: number; observerFees: { maarif: number; nonMaarif: number };
  pricing: PricingConfig;
  qrUrl: string; accounts: PaymentAccount[]; instructions: string; turnstileSiteKey?: string;
};
export const defaultSettings: PublicSettings = {
  registrationOpen: false, holdHours: 48, currency: "PKR", fees: {}, observerFee: 0, observerFees: { maarif: 0, nonMaarif: 0 },
  pricing: { rates: {}, earlyBird: { enabled: false, discountType: "percent", discountValue: 0, cutoffAt: "" } },
  qrUrl: "", accounts: [], instructions: "",
};

type Ctx = { seatReady: boolean; content: SiteContent; settings: PublicSettings; seatStatus: Map<string, SeatStatus>; live: boolean; loaded: boolean; refreshSeats: () => Promise<void> };
const SiteCtx = createContext<Ctx>({ seatReady: false, content: defaultContent, settings: defaultSettings, seatStatus: new Map(), live: false, loaded: false, refreshSeats: async () => {} });

/** Deep-merges CMS data over the built-in defaults (arrays are replaced as a whole). */
export function mergeContent<T>(base: T, over: unknown): T {
  if (over === null || over === undefined) return base;
  if (Array.isArray(base)) return Array.isArray(over) ? over as T : base;
  if (typeof base !== "object" || base === null) return (typeof over === typeof base || base === null ? over : base) as T;
  if (typeof over !== "object" || Array.isArray(over)) return base;
  const out: Record<string, unknown> = { ...(base as Record<string, unknown>) };
  for (const [k, v] of Object.entries(over as Record<string, unknown>)) {
    if (["__proto__", "prototype", "constructor"].includes(k)) continue;
    out[k] = Object.hasOwn(out,k) ? mergeContent(out[k], v) : v;
  }
  return out as T;
}

export function SiteProvider({ children }: { children: React.ReactNode }) {
  const [content, setContent] = useState<SiteContent>(defaultContent);
  const [settings, setSettings] = useState<PublicSettings>(defaultSettings);
  const [seatReady,setSeatReady] = useState(false);
  const [seatStatus, setSeatStatus] = useState<Map<string, SeatStatus>>(new Map());
  const [live, setLive] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const refreshSeats = useCallback(async () => {
    const { data } = await Promise.resolve(supabase().rpc("seat_status")).catch(()=>({data:null}));
    setSeatReady(Array.isArray(data));
    if (Array.isArray(data)) setSeatStatus(new Map(data.map((r: { committee: string; seat: string; status: SeatStatus }) => [`${r.committee}:${r.seat}`, r.status])));
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      const db = supabase();
      const [c, s] = await Promise.all([
        db.from("site_content").select("data").eq("id", "main").maybeSingle(),
        db.from("public_settings").select("data").eq("id", "main").maybeSingle(),
      ]);
      if (!alive) return;
      if (c.data?.data) {
        const merged = mergeContent(defaultContent, c.data.data);
        setContent(merged);
      }
      if (c.data?.data && s.data?.data) setSettings(mergeContent(defaultSettings, s.data.data));
      setLive(!!c.data?.data && !!s.data?.data);
      setLoaded(true);
      await refreshSeats();
    })();
    const id = window.setInterval(refreshSeats, 60_000);
    return () => { alive = false; window.clearInterval(id); };
  }, [refreshSeats]);

  // brand colours from the CMS
  useEffect(() => {
    const t = content.theme, r = document.documentElement.style;
    if (t?.navy) r.setProperty("--color-navy", t.navy);
    if (t?.teal) r.setProperty("--color-teal", t.teal);
    if (t?.gold) r.setProperty("--color-gold", t.gold);
    if (t?.ink) r.setProperty("--color-ink", t.ink);
  }, [content.theme]);

  const value = useMemo(() => {
    // attach live seat status to every committee seat
    const committees = content.committees.map((c) => ({ ...c, seats: c.seats.map((s) => ({ ...s, status: seatStatus.get(`${c.id}:${s.name}`) ?? "available" as SeatStatus })) }));
    return { content: { ...content, committees }, settings, seatStatus, seatReady, live, loaded, refreshSeats };
  }, [content, settings, seatStatus, seatReady, live, loaded, refreshSeats]);

  return <SiteCtx.Provider value={value}>{children}</SiteCtx.Provider>;
}

export const useSite = () => useContext(SiteCtx);
