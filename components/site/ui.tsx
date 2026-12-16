"use client";

import { useSyncExternalStore } from "react";
import { useSite } from "@/lib/site";

export const waLink = (number: string, text: string) => `https://wa.me/${number}?text=${encodeURIComponent(text)}`;

export const ASSET = (process.env.NEXT_PUBLIC_ASSET_BASE ?? process.env.NEXT_PUBLIC_BASE_PATH ?? "") + "/assets";

export function Logo({ size = 40, className = "" }: { size?: number; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`${ASSET}/brand/logo-${size > 96 ? 512 : 160}.webp`} alt="MAARIF MUN logo" width={size} height={size} className={`rounded-full ${className}`} />;
}

/** The Maarif knot from the official logo, drawn as a mask so it can take any colour. */
export function Knot({ size = 48, className = "" }: { size?: number | string; className?: string }) {
  const url = `url(${ASSET}/brand/knot.png)`;
  return (
    <span
      aria-hidden="true"
      className={`inline-block bg-current ${className}`}
      style={{ width: size, height: size, WebkitMaskImage: url, maskImage: url, WebkitMaskSize: "contain", maskSize: "contain", WebkitMaskRepeat: "no-repeat", maskRepeat: "no-repeat" }}
    />
  );
}

const organisationBadges: Record<string, string> = {
  nato: "NATO", imf: "IMF", "au-org": "AU", un: "UN", eu: "EU",
  wb: "WB", who: "WHO", "arab-league": "LAS", oic: "OIC", icc: "ICC",
};
const organisationAliases: Record<string, string> = {
  "african-union": "au-org", auc: "au-org", "world-bank": "wb",
  "united-nations": "un", "european-union": "eu", "league-of-arab-states": "arab-league",
};
export function Flag({ code, label }: { code: string; label: string }) {
  const raw = code.trim().toLowerCase();
  const normalized = organisationAliases[raw] || raw;
  const badge = Object.prototype.hasOwnProperty.call(organisationBadges, normalized) ? organisationBadges[normalized] : undefined;
  if (badge && normalized !== "un" && normalized !== "eu") {
    return <svg className="flag" viewBox="0 0 64 48" role="img" aria-label={label || badge} width={28} height={21}>
      <rect width="64" height="48" rx="4" fill={normalized === "au-org" || normalized === "oic" || normalized === "arab-league" ? "#176b46" : "#174477"} />
      {normalized === "nato" ? <g stroke="white" fill="none"><circle cx="32" cy="24" r="13" strokeWidth="1.5"/><path d="M32 3L36 20L53 24L36 28L32 45L28 28L11 24L28 20Z" fill="white"/><path d="M32 3V45M11 24H53" stroke="#174477"/></g> : <text x="32" y="30" textAnchor="middle" fontSize="18" fontWeight="700" fontFamily="Arial,sans-serif" fill="white">{badge}</text>}
    </svg>;
  }
  const valid = /^[a-z]{2}(?:-[a-z]{2,3})?$/.test(normalized);
  const fallback = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 21"><rect width="28" height="21" rx="2" fill="#e2e8f0"/><circle cx="14" cy="10.5" r="7" fill="none" stroke="#64748b"/><path d="M7 10.5h14M14 3.5v14" stroke="#64748b"/></svg>');
  // eslint-disable-next-line @next/next/no-img-element
  return <img key={normalized} className="flag" src={valid ? `${ASSET}/flags-ui/${normalized}.svg` : fallback} alt={`Flag: ${label || normalized}`} loading="lazy" decoding="async" width={28} height={21} onError={(e) => {
    const img = e.currentTarget;
    if (img.dataset.fallbackStage === "done") return;
    if (img.dataset.fallbackStage === "cdn" || !valid) {
      img.dataset.fallbackStage = "done";
      img.src = fallback;
    } else {
      img.dataset.fallbackStage = "cdn";
      img.src = `https://flagcdn.com/${normalized}.svg`;
    }
  }} />;
}

const subscribe = (cb: () => void) => {
  const id = window.setInterval(cb, 1000);
  return () => window.clearInterval(id);
};
const nowSeconds = () => Math.floor(Date.now() / 1000);

export function useCountdown() {
  const { content: { conference } } = useSite();
  const now = useSyncExternalStore(subscribe, nowSeconds, () => 0);
  const target = Math.floor(Date.parse(conference.opening) / 1000);
  const left = now === 0 ? null : Math.max(0, target - now);
  const pad = (n: number) => String(n).padStart(2, "0");
  if (left === null) return { ready: false, d: "--", h: "--", m: "--", s: "--" };
  return { ready: true, d: pad(Math.floor(left / 86400)), h: pad(Math.floor((left % 86400) / 3600)), m: pad(Math.floor((left % 3600) / 60)), s: pad(left % 60) };
}

export function Countdown({ tone = "dark" }: { tone?: "dark" | "light" }) {
  const c = useCountdown();
  const cells: [string, string][] = [[c.d, "Days"], [c.h, "Hours"], [c.m, "Minutes"], [c.s, "Seconds"]];
  return (
    <div role="timer" aria-label="Time until the opening ceremony" className="grid grid-cols-4 gap-2">
      {cells.map(([v, l]) => (
        <div key={l} className={`rounded-xl px-2 py-3 text-center ${tone === "dark" ? "bg-white/[0.06]" : "bg-mist"}`}>
          <div className="tnum text-[clamp(1.6rem,3.2vw,2.2rem)] font-semibold leading-none tracking-tight">{v}</div>
          <div className={`mt-2 text-xs ${tone === "dark" ? "text-white/60" : "text-mute"}`}>{l}</div>
        </div>
      ))}
    </div>
  );
}

export function SectionHead({ title, lede, light = false, id }: { title: string; lede?: string; light?: boolean; id?: string }) {
  return (
    <div className="max-w-2xl">
      <h2 id={id} className={`h2 ${light ? "text-white" : "text-ink"}`}>{title}</h2>
      {lede && <p className={`mt-4 text-lg leading-relaxed ${light ? "text-white/70" : "text-slate"}`}>{lede}</p>}
    </div>
  );
}

export function CopyButton({ value, className = "" }: { value: string; className?: string }) {
  return (
    <button
      type="button"
      className={className}
      onClick={(e) => {
        const b = e.currentTarget;
        const done = () => { const t = b.textContent; b.textContent = "Copied"; window.setTimeout(() => { b.textContent = t; }, 1400); };
        navigator.clipboard?.writeText(value).then(done, done);
      }}
    >
      Copy
    </button>
  );
}

export function WhatsAppIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38a9.9 9.9 0 0 0 4.74 1.21h.01c5.46 0 9.91-4.45 9.91-9.91A9.85 9.85 0 0 0 12.04 2zm5.8 14.1c-.24.68-1.42 1.3-1.96 1.35-.5.05-.97.24-3.27-.68-2.77-1.09-4.52-3.93-4.66-4.11-.13-.18-1.1-1.47-1.1-2.8 0-1.33.7-1.99.95-2.26.24-.27.53-.34.71-.34h.51c.16 0 .38-.06.6.46.24.55.8 1.9.87 2.04.07.14.12.3.02.48-.09.18-.14.3-.27.46-.14.16-.29.36-.41.48-.14.14-.28.29-.12.56.16.27.7 1.16 1.5 1.88 1.04.92 1.91 1.21 2.18 1.35.27.14.43.11.59-.07.16-.18.68-.79.86-1.06.18-.27.36-.23.61-.14.25.09 1.58.75 1.85.88.27.14.45.2.52.32.07.11.07.66-.17 1.34z" />
    </svg>
  );
}
