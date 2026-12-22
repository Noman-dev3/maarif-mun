"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { Flag } from "@/components/site/ui";
import { useData, useSeatMap } from "../data";
import { go } from "../nav";
import { Badge, Btn, Card, Modal, PageHead, Textarea, useToast } from "../ui";

const tone = { available: "border-line bg-white", pending: "border-[#f2d48b] bg-[#fffaf0]", taken: "border-teal/40 bg-teal-l/60" };

export default function Seats() {
  const { content, can, reload, effectiveStatus } = useData();
  const map = useSeatMap();
  const toast = useToast();
  const [active, setActive] = useState(content.committees[0]?.id ?? "");
  const [sel, setSel] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const c = content.committees.find((x) => x.id === active) ?? content.committees[0];
  if (!c) return null;
  const info = sel ? map.get(`${c.id}:${sel}`) : undefined;

  const setOverride = async (status: "available" | "pending" | "taken" | null) => {
    if (!sel) return;
    const db = supabase();
    const { error } = status === null
      ? await db.from("seat_overrides").delete().eq("committee", c.id).eq("seat", sel)
      : await db.from("seat_overrides").upsert({ committee: c.id, seat: sel, status, note: note || null });
    if (error) return toast(error.message, "err");
    toast(status === null ? "Manual status cleared" : `Seat marked ${status === "available" ? "open" : status === "pending" ? "on hold" : "taken"}`);
    setSel(null); setNote("");
    await reload();
  };

  const counts = c.seats.reduce((a, s) => { const st = map.get(`${c.id}:${s.name}`)?.status ?? "available"; a[st]++; return a; }, { available: 0, pending: 0, taken: 0 });

  return (
    <>
      <PageHead title="Seats" sub="Live country matrix. Click a seat to see who holds it or to set it manually." />
      <div className="mb-4 flex gap-2 overflow-x-auto pb-1">
        {content.committees.map((x) => (
          <button key={x.id} onClick={() => setActive(x.id)} className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold ${x.id === c.id ? "bg-navy text-white" : "bg-white text-slate ring-1 ring-line hover:text-ink"}`}>{x.id}</button>
        ))}
      </div>
      <Card className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><p className="text-lg font-semibold">{c.title}</p><p className="text-sm text-mute">{c.seats.length} seats</p></div>
          <div className="flex gap-4 text-sm"><span><b className="tnum">{counts.available}</b> open</span><span><b className="tnum">{counts.pending}</b> held</span><span><b className="tnum">{counts.taken}</b> taken</span></div>
        </div>
        <ul className="mt-5 grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {c.seats.map((s) => {
            const v = map.get(`${c.id}:${s.name}`);
            const st = v?.status ?? "available";
            return (
              <li key={s.name}>
                <button type="button" onClick={() => { setSel(s.name); setNote(v?.override?.note ?? ""); }} className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition hover:shadow-sm ${tone[st]}`}>
                  <Flag code={s.flag} label={s.name} />
                  <span className="min-w-0 flex-1"><span className="block truncate text-[14px] font-semibold">{s.name}</span><span className="block truncate text-[12px] text-mute">{v?.reg ? v.reg.full_name : s.delegationOnly && st === "available" ? "Delegations only" : v?.override ? `Manual · ${v.override.note ?? st}` : "Open"}</span></span>
                </button>
              </li>
            );
          })}
        </ul>
      </Card>

      <Modal open={!!sel} onClose={() => setSel(null)} title={`${c.id} · ${sel ?? ""}`}>
        {info?.reg ? (
          <div className="rounded-xl bg-mist p-4">
            <div className="flex items-center justify-between gap-3"><p className="font-semibold">{info.reg.full_name}</p><Badge status={effectiveStatus(info.reg)} /></div>
            <p className="mt-1 text-sm text-mute">{info.reg.institution} · {info.reg.ref}</p>
            <Btn size="sm" className="mt-3" onClick={() => go("delegates", info.reg!.ref)}>Open delegate</Btn>
          </div>
        ) : <p className="text-sm text-slate">No delegate holds this seat.</p>}
        {can("admin") && (
          <div className="mt-5">
            <p className="text-[13px] font-semibold">Manual status</p>
            <p className="mt-1 text-xs text-mute">Overrides the registration status on the public site (e.g. reserved for a guest delegation).</p>
            <Textarea className="mt-2" rows={2} placeholder="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
            <div className="mt-3 flex flex-wrap gap-2">
              <Btn size="sm" onClick={() => setOverride("available")}>Open</Btn>
              <Btn size="sm" onClick={() => setOverride("pending")}>On hold</Btn>
              <Btn size="sm" variant="dark" onClick={() => setOverride("taken")}>Taken</Btn>
              {info?.override && <Btn size="sm" variant="ghost" onClick={() => setOverride(null)}>Clear manual status</Btn>}
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
