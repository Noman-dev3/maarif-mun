"use client";

import { useState } from "react";
import type { ScheduleItem } from "@/lib/content";
import { useSite } from "@/lib/site";
import { SectionHead } from "./ui";

function Row({ it }: { it: ScheduleItem }) {
  return (
    <article className={`grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 border-t border-line py-4 ${it.feature ? "relative" : ""}`}>
      <div>
        <p className="tnum text-base font-semibold tracking-tight">{it.time}</p>
        <p className="text-sm text-mute">{it.part}</p>
      </div>
      <div>
        <h3 className="flex flex-wrap items-center gap-2 text-base font-semibold tracking-tight">
          {it.title}
          {it.feature && <span className="rounded-full bg-gold-l px-2.5 py-0.5 text-xs font-semibold text-[#8a6418]">Signature</span>}
        </h3>
        <p className="mt-1 text-sm text-slate">{it.note}</p>
      </div>
      <div className="col-start-2 flex flex-wrap gap-2">
        <span className="rounded-full bg-teal-l px-3 py-1 text-xs font-medium text-teal-d">{it.venue}</span>
        <span className="rounded-full bg-mist px-3 py-1 text-xs font-medium text-slate">{it.dress}</span>
      </div>
    </article>
  );
}

export default function Schedule() {
  const { content: { programme,schedule, scheduleNote, texts, sections } } = useSite();
  const [day, setDay] = useState<number | "all">(0);
  const tabs: { k: number | "all"; label: string; sub: string }[] = [
    ...schedule.map((d, i) => ({ k: i, label: d.label, sub: d.date })),
    { k: "all", label: programme.full, sub: programme.all },
  ];
  const days = day === "all" ? schedule : [schedule[day] ?? schedule[0]].filter(Boolean);
  if (!sections.schedule || !schedule.length) return null;
  return (
    <section id="schedule" className="bg-white py-9" aria-labelledby="sch-title">
      <div className="wrap grid gap-5 lg:grid-cols-[minmax(0,0.75fr)_minmax(0,1.25fr)] lg:gap-20">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <SectionHead id="sch-title" title={texts.scheduleTitle} />
          <div role="tablist" aria-label="Conference days" className="mt-4 grid grid-cols-2 gap-2">
            {tabs.map((t) => {
              const on = t.k === day;
              return (
                <button key={String(t.k)} role="tab" aria-selected={on} onClick={() => setDay(t.k)} className={`rounded-xl border px-3 py-2 text-left transition-colors ${on ? "border-navy bg-navy text-white" : "border-line bg-white hover:border-ink"}`}>
                  <span className="block font-semibold">{t.label}</span>
                  <span className={`block text-sm ${on ? "text-white/60" : "text-mute"}`}>{t.sub}</span>
                </button>
              );
            })}
          </div>
          <p className="mt-3 text-sm leading-relaxed text-mute">{scheduleNote}</p>
        </div>
        <div key={day} role="tabpanel" aria-live="polite">
          {days.map((d) => (
            <div key={d.label} className="mb-10 last:mb-0">
              {day === "all" && <p className="mb-2 text-sm font-semibold text-teal">{d.label} · {d.date}</p>}
              <div className="border-b border-line">{d.items.map((it) => <Row key={it.title} it={it} />)}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
