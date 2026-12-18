"use client";

import { institutionName } from "@/lib/institution";

import { useMemo } from "react";
import { useData, useSeatMap } from "../data";
import { go } from "../nav";
import { Badge, Card, fmtDate, money, PageHead } from "../ui";

function Stat({ label, value, sub, tone = "" }: { label: string; value: React.ReactNode; sub?: React.ReactNode; tone?: string }) {
  return (
    <Card className="p-5">
      <p className="text-[13px] font-medium text-mute">{label}</p>
      <p className={`tnum mt-2 text-[28px] font-semibold leading-none tracking-tight ${tone}`}>{value}</p>
      {sub && <p className="mt-2 text-[13px] text-slate">{sub}</p>}
    </Card>
  );
}

export default function Overview() {
  const { regs, can, content, settings, effectiveStatus, messages } = useData();
  const seatMap = useSeatMap();

  const s = useMemo(() => {
    const size = (r:typeof regs[number])=>r.delegation?7:1;
    const st = regs.map((r) => ({ r, s: effectiveStatus(r) }));
    const by = (k: string) => st.filter((x) => x.s === k).length;
    const paid = st.filter((x) => x.s === "paid");
    const revenue = st.filter(x=>x.s==="paid" || (x.s==="cancelled" && x.r.delegation && x.r.verified_at)).reduce((a, x) => a + Number(x.r.amount ?? 0), 0);
    const outstanding = st.filter((x) => x.s === "pending_payment" || x.s === "proof_submitted").reduce((a, x) => a + Number(x.r.amount ?? 0), 0);
    const totalSeats = content.committees.reduce((a, c) => a + c.seats.length, 0);
    let taken = 0, held = 0;
    for (const v of seatMap.values()) { if (v.status === "taken") taken++; else if (v.status === "pending") held++; }
    // last 30 days
    const days: { d: string; n: number; label: string }[] = [];
    const today = new Date(new Date().toISOString().slice(0, 10) + "T12:00:00Z").getTime();
    for (let i = 29; i >= 0; i--) {
      const d = new Date(today - i * 86400_000);
      const key = d.toISOString().slice(0, 10);
      days.push({ d: key, n: 0, label: d.toLocaleDateString("en-GB", { day: "numeric", month: "short" }) });
    }
    for (const r of regs) { const k = r.created_at.slice(0, 10); const x = days.find((y) => y.d === k); if (x) x.n+=size(r); }
    const committees = content.committees.map((c) => {
      let t = 0, p = 0;
      for (const seat of c.seats) { const v = seatMap.get(`${c.id}:${seat.name}`); if (v?.status === "taken") t++; else if (v?.status === "pending") p++; }
      return { id: c.id, total: c.seats.length, taken: t, pending: p };
    });
    const cats = ["Delegates","Observers"].map((name) => ({ name, n: st.filter((x) => (x.r.committee === "Observer") === (name === "Observers") && x.s !== "expired" && x.s !== "rejected" && x.s !== "cancelled").reduce((n,x)=>n+size(x.r),0) }));
    const institutions = new Set(regs.map((r) => institutionName(r.institution, r.reg_type).toLowerCase())).size;
    return { total: regs.reduce((n,r)=>n+size(r),0), paid: paid.reduce((n,x)=>n+size(x.r),0), verify: by("proof_submitted"), awaiting: by("pending_payment"), revenue, outstanding, totalSeats, taken, held, days, committees, cats, institutions };
  }, [regs, content, effectiveStatus, seatMap]);

  const max = Math.max(1, ...s.days.map((d) => d.n));
  const fill = Math.round(((s.taken + s.held) / Math.max(1, s.totalSeats)) * 100);
  const cur = settings.currency;
  const active=regs.filter(r=>["paid","pending_payment","proof_submitted"].includes(effectiveStatus(r)));
  const waived=active.filter(r=>r.confirmation_source==="waiver");
  const discounted=active.filter(r=>["custom","half"].includes(r.fees?.[0]?.kind??""));
  const savings=(rows:typeof regs)=>money(rows.reduce((n,r)=>n+Number(r.fees?.[0]?.original??r.amount)-Number(r.amount),0),cur);
  const people=(rows:typeof regs)=>rows.reduce((n,r)=>n+(r.delegation?7:1),0);

  return (
    <>
      <PageHead title="Overview" sub={`${content.conference.name} · ${content.conference.edition} · ${content.conference.dates}`} />

      {s.verify > 0 && (
        <button type="button" onClick={() => go("delegates", "status:proof_submitted")} className="mb-6 flex w-full items-center justify-between gap-4 rounded-2xl bg-navy px-5 py-4 text-left text-white">
          <span><span className="font-semibold">{s.verify} payment{s.verify > 1 ? "s" : ""} waiting for verification.</span> <span className="text-white/70">Review the receipts to confirm these seats.</span></span>
          <span className="shrink-0 rounded-lg bg-white/10 px-3 py-1.5 text-sm font-semibold">Review →</span>
        </button>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Registrations" value={s.total} sub={`${s.institutions} institution${s.institutions === 1 ? "" : "s"}`} />
        <Stat label="Confirmed participants" value={s.paid} tone="text-teal" sub={`${s.awaiting} awaiting payment`} />
        <Stat label="Revenue verified" value={money(s.revenue, cur)} sub={`${money(s.outstanding, cur)} outstanding`} />
        <Stat label="Seats filled" value={`${fill}%`} sub={`${s.taken} taken · ${s.held} held · ${s.totalSeats} total`} />
      </div>

      {can("owner") && (regs.some(r=>!r.fees)?<p>Fee history unavailable. Refresh to view concessions.</p>:<div className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Full fee confirmed" value={people(active.filter(r=>r.status==="paid"&&!waived.includes(r)&&!discounted.includes(r)))} sub="Participants"/>
        <Stat label="Discounted" value={people(discounted)} sub={savings(discounted)+" off active fees"}/>
        <Stat label="Complimentary" value={people(waived)} sub={savings(waived)+" waived"}/>
        <Stat label="Outstanding" value={money(s.outstanding,cur)} sub="Awaiting verification or payment"/>
      </div>)}
      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Card className="p-5">
          <div className="flex items-baseline justify-between"><p className="font-semibold">Registrations, last 30 days</p><p className="text-sm text-mute">{s.days.reduce((a, d) => a + d.n, 0)} total</p></div>
          <div className="mt-5 flex h-44 items-end gap-[3px]" role="img" aria-label="Daily registrations chart">
            {s.days.map((d) => (
              <div key={d.d} className="group relative flex h-full flex-1 items-end">
                <div className={`w-full rounded-t ${d.n ? "bg-teal" : "bg-line"}`} style={{ height: `${d.n ? Math.max(6, (d.n / max) * 100) : 3}%` }} />
                <span className="pointer-events-none absolute -top-7 left-1/2 z-10 hidden -translate-x-1/2 whitespace-nowrap rounded bg-navy px-2 py-1 text-[11px] text-white group-hover:block">{d.label}: {d.n}</span>
              </div>
            ))}
          </div>
          <div className="mt-2 flex justify-between text-[11px] text-mute"><span>{s.days[0].label}</span><span>Today</span></div>
        </Card>
        <Card className="p-5">
          <p className="font-semibold">Pipeline</p>
          <ul className="mt-4 space-y-3 text-[14px]">
            {[["Awaiting payment", s.awaiting, "pending_payment"], ["To verify", s.verify, "proof_submitted"], ["Confirmed", s.paid, "paid"]].map(([, n, k]) => (
              <li key={k as string}>
                <button type="button" onClick={() => go("delegates", `status:${k}`)} className="flex w-full items-center justify-between rounded-lg px-1 py-1 hover:bg-mist"><Badge status={k as string} /><span className="tnum font-semibold">{n as number}</span></button>
              </li>
            ))}
          </ul>
          <p className="mt-6 font-semibold">By participation type</p>
          <div className="mt-3 space-y-2">
            {s.cats.map((c) => {
              const tot = Math.max(1, s.cats.reduce((a, x) => a + x.n, 0));
              return <div key={c.name}><div className="flex justify-between text-[13px]"><span>{c.name}</span><span className="tnum text-mute">{c.n}</span></div><div className="mt-1 h-2 rounded-full bg-mist"><div className="h-2 rounded-full bg-navy" style={{ width: `${(c.n / tot) * 100}%` }} /></div></div>;
            })}
          </div>
          <p className="mt-6 text-[13px] text-slate">{messages.filter((m) => m.status === "new").length} unread message(s) · Registration {settings.registrationOpen ? "open" : "closed"}</p>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Card className="p-5">
          <div className="flex items-baseline justify-between"><p className="font-semibold">Seat occupancy by committee</p><button className="text-sm font-semibold text-teal" onClick={() => go("seats")}>Seat map →</button></div>
          <ul className="mt-4 space-y-3.5">
            {s.committees.map((c) => (
              <li key={c.id}>
                <div className="flex justify-between text-[13px]"><span className="font-semibold">{c.id}</span><span className="tnum text-mute">{c.taken} taken · {c.pending} held · {c.total - c.taken - c.pending} open</span></div>
                <div className="mt-1.5 flex h-2.5 overflow-hidden rounded-full bg-mist">
                  <div className="bg-teal" style={{ width: `${(c.taken / c.total) * 100}%` }} />
                  <div className="bg-gold" style={{ width: `${(c.pending / c.total) * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex gap-4 text-xs text-mute"><span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-teal" />Taken</span><span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-gold" />Held</span><span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-mist ring-1 ring-line" />Open</span></div>
        </Card>
        <Card className="overflow-hidden">
          <div className="flex items-baseline justify-between p-5 pb-3"><p className="font-semibold">Latest registrations</p><button className="text-sm font-semibold text-teal" onClick={() => go("delegates")}>View all →</button></div>
          <ul className="divide-y divide-line">
            {regs.slice(0, 7).map((r) => (
              <li key={r.id}>
                <button type="button" onClick={() => go("delegates", r.ref)} className="flex w-full items-center gap-3 px-5 py-3 text-left hover:bg-mist">
                  <div className="min-w-0 flex-1"><p className="truncate text-[14px] font-semibold">{r.full_name}</p><p className="truncate text-[12px] text-mute">{r.committee} · {r.seat} · {fmtDate(r.created_at)}</p></div>
                  <Badge status={effectiveStatus(r)} />
                </button>
              </li>
            ))}
            {!regs.length && <li className="px-5 py-10 text-center text-sm text-mute">No registrations yet.</li>}
          </ul>
        </Card>
      </div>
    </>
  );
}
