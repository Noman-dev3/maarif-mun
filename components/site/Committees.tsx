"use client";

import { useState } from "react";
import { individualSeat, seatStats, statusLabel, statusNote, seatDisplayName, pnaSeatRole, compareSeatNames, type Committee, type Seat } from "@/lib/content";
import { useSite } from "@/lib/site";
import { Flag, SectionHead } from "./ui";

export const SEAT_EVENT = "mmun:select-seat";
export type SeatEventDetail = { committee: string; seat: string };

export function selectSeat(committee: string, seat: string) {
  window.dispatchEvent(new CustomEvent<SeatEventDetail>(SEAT_EVENT, { detail: { committee, seat } }));
  document.getElementById("register")?.scrollIntoView({ behavior: "smooth", block: "start" });
}

function openDelegationRegistration() {
  const option = document.getElementById("participation-delegation");
  if (!option) return;
  option.click();
  document.getElementById("register")?.scrollIntoView({ block: "start" });
}

function SeatIcon({ seat }: { seat: Seat }) {
  if (seat.custom === "pna") {
    return (
      <svg className="flag" viewBox="0 0 64 48" aria-label="National Assembly emblem" role="img">
        <rect width="64" height="48" fill="#F1E9D8" /><rect y="37" width="64" height="11" fill="#00897B" />
        <rect x="13" y="32" width="38" height="4" fill="#E2AE46" />
        <path d="M32 9c-8.6 0-15 6.4-15 14h30c0-7.6-6.4-14-15-14z" fill="#0B1E47" /><rect x="17" y="24" width="30" height="4" fill="#0B1E47" />
      </svg>
    );
  }
  if (seat.custom === "hcc") {
    return (
      <svg className="flag" viewBox="0 0 64 48" aria-label="Historical crest" role="img">
        <rect width="64" height="48" fill="#0B1E47" /><circle cx="32" cy="24" r="15" fill="none" stroke="#E2AE46" strokeWidth="1.4" />
        <path d="M32 13l2.6 5.4 5.9.8-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z" fill="#E2AE46" />
      </svg>
    );
  }
  return <Flag code={seat.flag} label={seat.name} />;
}

const dot: Record<NonNullable<Seat["status"]>, string> = { available: "bg-teal", pending: "bg-gold", taken: "bg-mute/50" };

function Matrix({ c }: { c: Committee }) {
  const {content:{programme,sections},settings,seatReady,refreshSeats}=useSite();
  const [openOnly, setOpenOnly] = useState(false);
  if (!seatReady) return <button type="button" className="btn btn-line mt-5" onClick={refreshSeats}>Check seat availability</button>;
  const seats = (openOnly ? c.seats.filter(individualSeat) : [...c.seats]).sort((a, b) => compareSeatNames(c.id, a.name, b.name));
  const st = seatStats(c);

  return (
    <div className="mt-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-slate">
          <span className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-teal" />{st.available} open</span>
          {st.delegationOnly > 0 && <span className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-indigo-400" />{st.delegationOnly} delegations only</span>}
          <span className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-gold" />{st.pending} on hold</span>
          <span className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-mute/50" />{st.taken} taken</span>
        </div>
        <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-ink">
          <input type="checkbox" checked={openOnly} onChange={(e) => setOpenOnly(e.target.checked)} className="h-4 w-4 accent-[#00897b]" />
          {programme.openOnly}
        </label>
      </div>
      <ul className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3" aria-label={`${c.id} country matrix`}>
        {seats.map((s) => {
          const st = s.status ?? "available";
          const open = individualSeat(s);
          const reserved = st === "available" && s.delegationOnly;
          return (
            <li key={s.name}>
              <button
                type="button"
                disabled={(!open && !reserved) || !sections.register || !settings.registrationOpen}
                onClick={reserved ? openDelegationRegistration : () => selectSeat(c.id, s.name)}
                title={open ? `Request ${s.name} in ${c.id}` : reserved ? "Open delegation registration" : statusNote[st]}
                className={`group flex w-full items-center gap-3 rounded-xl border px-3.5 py-3 text-left transition-colors ${open ? "border-line bg-white hover:border-teal hover:bg-teal-l/40" : reserved ? "border-line bg-mist enabled:cursor-pointer enabled:hover:border-indigo-400" : "cursor-not-allowed border-line bg-mist"}`}
              >
                <SeatIcon seat={s} />
                <span className="min-w-0 flex-1">
                  <span className={`block text-[15px] font-medium ${c.id === "PNA" || reserved ? "whitespace-normal break-words" : "truncate"} ${st === "taken" ? "text-mute line-through" : "text-ink"}`}>{seatDisplayName(c.id, s.name)}</span>
                  {c.id === "PNA" && pnaSeatRole(s.name) && <span className="block whitespace-normal break-words text-xs text-mute">{pnaSeatRole(s.name)}</span>}
                  {s.state && <span className="block truncate text-xs text-mute">{s.state}</span>}
                </span>
                <span className="flex shrink-0 items-center gap-1.5 text-xs text-slate">
                  <span className={`h-1.5 w-1.5 rounded-full ${reserved ? "bg-indigo-400" : dot[st]}`} />
                  {open ? <span className="text-teal group-hover:underline">Request</span> : reserved ? (
                    <span className="text-slate group-hover:underline">
                      Delegations only{sections.register && settings.registrationOpen && <span aria-hidden="true"> →</span>}
                    </span>
                  ) : statusLabel[st]}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="mt-4 text-sm text-mute">{sections.register && settings.registrationOpen ? programme.seatNote : ""}</p>
    </div>
  );
}

export default function Committees() {
  const { content: { committees, texts, sections, programme, agendaNotice },seatReady } = useSite();
  const [active, setActive] = useState(committees[0]?.id ?? "");
  const c = committees.find((x) => x.id === active) ?? committees[0];
  if (!sections.committees || !c) return null;

  const meta: [string, string][] = [["Delegation", c.delegation], ["Language", c.language], ["Study guide", c.guidePdf || c.guideUrl ? "See resources" : c.guide]];
  return (
    <section id="committees" className="bg-mist py-14" aria-labelledby="com-title">
      <div className="wrap">
        <SectionHead id="com-title" title={texts.committeesTitle} lede={texts.committeesLede} />

        <div role="tablist" aria-label="Committees" className="-mx-5 mt-10 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] md:mx-0 md:flex-wrap md:px-0">
          {committees.map((x) => {
            const on = x.id === active;
            return (
              <button
                key={x.id}
                role="tab"
                aria-selected={on}
                aria-controls="committee-panel"
                id={`tab-${x.id}`}
                onClick={() => setActive(x.id)}
                className={`shrink-0 rounded-full px-5 py-2.5 text-[15px] font-semibold transition-colors ${on ? "bg-navy text-white" : "bg-white text-slate hover:text-ink"}`}
              >
                {x.id}
                <span className={`ml-2 text-xs font-medium ${on ? "text-white/60" : "text-mute"}`}>{seatReady ? seatStats(x).available : "…"}</span>
              </button>
            );
          })}
        </div>

        <div key={c.id} id="committee-panel" role="tabpanel" aria-labelledby={`tab-${c.id}`} className="mt-6 rounded-3xl bg-white p-6 md:p-10">
          <div className="grid gap-10 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)] lg:gap-14">
            <div>
              <p className="text-sm font-semibold text-teal">{c.id}</p>
              <h3 className="mt-2 text-[clamp(1.6rem,3vw,2.3rem)] font-semibold leading-tight tracking-tight">{c.title}</h3>
              <p className="mt-3 text-lg text-slate">{c.blurb}</p>
              <p className="mt-6 text-[16px] leading-[1.75] text-slate">{c.overview}</p>
              <div className="mt-8 grid gap-3 sm:grid-cols-2">
                {[[agendaNotice ? "Theme A" : "Agenda A", c.topicA], [agendaNotice ? "Theme B" : "Agenda B", c.topicB]].map(([k, v]) => (
                  <div key={k} className="rounded-xl border border-line p-4">
                    <p className="text-sm text-mute">{k}</p>
                    <p className="mt-1.5 font-medium leading-snug">{v}</p>
                  </div>
                ))}
              </div>
              {agendaNotice && (
                <p className="mt-4 rounded-xl bg-teal-l px-4 py-3 text-sm font-semibold text-teal-d">
                  {agendaNotice}{c.id === "CC" && " Crisis scenarios will be revealed live during the conference."}
                </p>
              )}
            </div>
            <div>
              <dl className="divide-y divide-line rounded-2xl border border-line">
                {meta.map(([k, v]) => (
                  <div key={k} className="flex items-center justify-between gap-4 px-5 py-4 text-[15px]">
                    <dt className="text-mute">{k}</dt>
                    <dd className="text-right font-medium">{v}</dd>
                  </div>
                ))}
              </dl>
              <div className="mt-5 rounded-2xl bg-navy p-5 text-white">
                <p className="text-sm text-white/60">{programme.profile}</p>
                <p className="mt-2 leading-relaxed">{c.profile}</p>
              </div>
            </div>
          </div>
          <Matrix key={c.id} c={c} />
        </div>
      </div>
    </section>
  );
}
