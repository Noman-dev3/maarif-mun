"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { supabase as sb, publicFile } from "@/lib/supabase";

/* ───────── icons (stroke, 20px) */
const P: Record<string, string> = {
  home: "M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z",
  users: "M16 19v-1a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v1M9 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6M22 19v-1a4 4 0 0 0-3-3.87M16 4.13a3 3 0 0 1 0 5.74",
  grid: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
  edit: "M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4",
  card: "M3 6h18v12H3zM3 10h18M7 15h3",
  mail: "M3 6h18v12H3zM3 7l9 6 9-6",
  shield: "M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z",
  clock: "M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18",
  inbox: "M3 13h5l1 3h6l1-3h5M5 5h14l2 8v6H3v-6z",
  out: "M15 4h4v16h-4M10 16l-4-4 4-4M6 12h10",
  search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14M20 20l-4-4",
  x: "M6 6l12 12M18 6 6 18",
  check: "M5 12l5 5L20 7",
  down: "M12 4v12M6 12l6 6 6-6M4 20h16",
  ext: "M14 4h6v6M20 4l-9 9M18 14v5H5V6h5",
  menu: "M4 6h16M4 12h16M4 18h16",
  plus: "M12 5v14M5 12h14",
  up: "M6 15l6-6 6 6",
  dn: "M6 9l6 6 6-6",
  trash: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13",
  refresh: "M20 11a8 8 0 1 0-2.34 5.66M20 4v7h-7",
  upload: "M12 16V4M6 10l6-6 6 6M4 20h16",
};
export function Icon({ name, className = "h-5 w-5" }: { name: keyof typeof P | string; className?: string }) {
  return <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={P[name] ?? ""} /></svg>;
}

/* ───────── primitives */
export const Card = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => (
  <div className={`rounded-2xl border border-line bg-white ${className}`}>{children}</div>
);

export function Btn({ variant = "line", size = "md", className = "", ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "line" | "ghost" | "danger" | "dark"; size?: "sm" | "md" }) {
  const v = {
    primary: "bg-teal text-white hover:bg-teal-d",
    dark: "bg-navy text-white hover:bg-navy-2",
    line: "border border-line bg-white text-ink hover:border-ink/40",
    ghost: "text-slate hover:bg-mist hover:text-ink",
    danger: "border border-[#f3c6c0] bg-white text-[#b42318] hover:bg-[#fef3f2]",
  }[variant];
  const s = size === "sm" ? "h-8 px-3 text-[13px]" : "h-10 px-4 text-sm";
  return <button type="button" {...p} className={`inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${v} ${s} ${className}`} />;
}

export function Input(p: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...p} className={`h-10 w-full rounded-lg border border-line bg-white px-3 text-[15px] text-ink outline-none transition focus:border-teal focus:ring-3 focus:ring-teal/15 disabled:bg-mist ${p.className ?? ""}`} />;
}
export function Textarea(p: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...p} className={`w-full rounded-lg border border-line bg-white px-3 py-2 text-[15px] leading-relaxed text-ink outline-none transition focus:border-teal focus:ring-3 focus:ring-teal/15 ${p.className ?? ""}`} />;
}
export function Select(p: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...p} className={`h-10 w-full appearance-none rounded-lg border border-line bg-white bg-[url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='10' height='6'><path d='M1 1l4 4 4-4' stroke='%2310203d' stroke-width='1.4' fill='none'/></svg>")] bg-[length:10px] bg-[right_12px_center] bg-no-repeat pl-3 pr-8 text-[15px] text-ink outline-none focus:border-teal focus:ring-3 focus:ring-teal/15 ${p.className ?? ""}`} />;
}
export function Field({ label, hint, children, className = "" }: { label: string; hint?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1.5 block text-[13px] font-semibold text-ink">{label}</span>
      {children}
      {hint && <span className="mt-1.5 block text-xs leading-relaxed text-mute">{hint}</span>}
    </label>
  );
}
export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)} className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${checked ? "bg-teal" : "bg-line"}`}>
      <span className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${checked ? "translate-x-5" : "translate-x-0.5"}`} />
    </button>
  );
}

export const STATUS: Record<string, { label: string; cls: string }> = {
  pending_payment: { label: "Awaiting payment", cls: "bg-[#fff6e5] text-[#8a5a00]" },
  proof_submitted: { label: "To verify", cls: "bg-[#eaf2ff] text-[#1d4ed8]" },
  paid: { label: "Confirmed", cls: "bg-teal-l text-teal-d" },
  rejected: { label: "Rejected", cls: "bg-[#fef3f2] text-[#b42318]" },
  expired: { label: "Expired", cls: "bg-mist text-mute" },
  cancelled: { label: "Cancelled", cls: "bg-mist text-mute" },
};
export function Badge({ status }: { status: string }) {
  const s = STATUS[status] ?? { label: status, cls: "bg-mist text-slate" };
  return <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${s.cls}`}>{s.label}</span>;
}

export function PageHead({ title, sub, actions }: { title: string; sub?: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div><h1 className="text-[26px] font-semibold tracking-tight text-ink">{title}</h1>{sub && <p className="mt-1 text-[15px] text-slate">{sub}</p>}</div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Empty({ title, text }: { title: string; text?: string }) {
  return <div className="px-6 py-14 text-center"><p className="font-semibold text-ink">{title}</p>{text && <p className="mt-1 text-sm text-mute">{text}</p>}</div>;
}

/* ───────── drawer / modal */
export function Drawer({ open, onClose, title, children, wide = false }: { open: boolean; onClose: () => void; title: React.ReactNode; children: React.ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true">
      <button type="button" aria-label="Close" className="absolute inset-0 bg-navy/30 backdrop-blur-[2px]" onClick={onClose} />
      <div className={`absolute inset-y-0 right-0 flex w-full flex-col bg-white shadow-2xl ${wide ? "max-w-3xl" : "max-w-xl"}`}>
        <div className="flex items-center justify-between gap-4 border-b border-line px-6 py-4"><div className="min-w-0 flex-1">{title}</div><Btn variant="ghost" size="sm" onClick={onClose} aria-label="Close"><Icon name="x" /></Btn></div>
        <div className="flex-1 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

export function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" aria-label="Close" className="absolute inset-0 bg-navy/30 backdrop-blur-[2px]" onClick={onClose} />
      <div className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"><p className="text-lg font-semibold tracking-tight">{title}</p><div className="mt-4">{children}</div></div>
    </div>
  );
}

/* ───────── toasts */
type Toast = { id: number; text: string; tone: "ok" | "err" };
const ToastCtx = createContext<(text: string, tone?: "ok" | "err") => void>(() => {});
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [list, setList] = useState<Toast[]>([]);
  const push = useCallback((text: string, tone: "ok" | "err" = "ok") => {
    const id = Date.now() + Math.random();
    setList((l) => [...l, { id, text, tone }]);
    window.setTimeout(() => setList((l) => l.filter((t) => t.id !== id)), 4200);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed bottom-5 right-5 z-[80] flex flex-col gap-2" aria-live="polite">
        {list.map((t) => (
          <div key={t.id} className={`pointer-events-auto flex max-w-sm items-start gap-2 rounded-xl px-4 py-3 text-sm font-medium shadow-lg ${t.tone === "ok" ? "bg-navy text-white" : "bg-[#b42318] text-white"}`}>
            <Icon name={t.tone === "ok" ? "check" : "x"} className="mt-0.5 h-4 w-4 shrink-0" />{t.text}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
export const useToast = () => useContext(ToastCtx);

export const fmtDate = (d?: string | null, time = true) => (d ? new Date(d).toLocaleString("en-GB", time ? { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" } : { day: "numeric", month: "short", year: "numeric" }) : "—");
export const money = (n: number, cur = "PKR") => `${cur} ${n.toLocaleString("en-US",{maximumFractionDigits:2})}`;

/* ───────── uploads to the public "site" bucket (logo, QR code, images) */
export async function uploadSiteFile(file: File, folder: string): Promise<{ path?: string; error?: string }> {
  if (!file.size || (folder==="resources" ? file.type!=="application/pdf" : !["image/png","image/jpeg","image/webp","image/gif","image/avif"].includes(file.type))) return {error:"Select a supported image or resource PDF."};
  if (file.size > 5 * 1024 * 1024) return { error: "Files must be under 5 MB." };
  const ext = (file.name.split(".").pop() ?? "bin").toLowerCase().replace(/[^a-z0-9]/g, "");
  const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error } = await sb().storage.from("site").upload(path, file, { contentType: file.type, cacheControl: "31536000" });
  return error ? { error: error.message } : { path };
}

export function ImageField({ value, onChange, folder, label }: { value: string; onChange: (v: string) => void; folder: string; label: string }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  return (
    <div className="flex items-center gap-4">
      <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-line bg-mist">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {value ? <img src={publicFile(value)} alt={label} className="h-full w-full object-contain" /> : <Icon name="upload" className="h-5 w-5 text-mute" />}
      </div>
      <div className="flex flex-wrap gap-2">
        <label className="inline-flex h-8 cursor-pointer items-center rounded-lg border border-line bg-white px-3 text-[13px] font-semibold hover:border-ink/40">
          {busy ? "Uploading…" : value ? "Replace" : "Upload"}
          <input type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" className="sr-only" onChange={async (e) => {
            const f = e.target.files?.[0]; e.target.value = "";
            if (!f) return;
            setBusy(true);
            const r = await uploadSiteFile(f, folder).catch(()=>({error:"Upload failed. Please retry.",path:undefined}));
            setBusy(false);
            if (r.error) toast(r.error, "err"); else onChange(r.path!);
          }} />
        </label>
        {value && <Btn size="sm" variant="ghost" onClick={() => onChange("")}>Remove</Btn>}
      </div>
    </div>
  );
}

/** Sticky save bar shown when a form has unsaved changes. */
export function SaveBar({ dirty, saving, onSave, onReset }: { dirty: boolean; saving: boolean; onSave: () => void; onReset: () => void }) {
  if (!dirty) return null;
  return (
    <div className="sticky bottom-4 z-20 mt-6 flex items-center justify-between gap-4 rounded-2xl bg-navy px-5 py-3 text-white shadow-xl">
      <p className="text-sm font-medium">You have unsaved changes</p>
      <div className="flex gap-2"><Btn variant="ghost" size="sm" className="!text-white/80 hover:!bg-white/10" onClick={onReset}>Discard</Btn><Btn variant="primary" size="sm" onClick={onSave} disabled={saving}>{saving ? "Saving…" : "Save changes"}</Btn></div>
    </div>
  );
}
