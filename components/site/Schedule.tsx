"use client";

import { useState } from "react";
import type { ScheduleItem } from "@/lib/content";
import { useSite } from "@/lib/site";
import { SectionHead } from "./ui";

function Row({ it }: { it: ScheduleItem }) {
  return (
    <article className={`grid gap-3 border-t border-line py-6 md:grid-cols-[120px_minmax(0,1fr)_auto] md:items-start md:gap-8 ${it.feature ? "relative" : ""}`}>
      <div>
        <p className="tnum text-xl font-semibold tracking-tight">{it.time}</p>
        <p className="text-sm text-mute">{it.part}</p>
      </div>
      <div>
        <h3 className="flex flex-wrap items-center gap-2 text-lg font-semibold tracking-tight">
          {it.title}
          {it.feature && <span className="rounded-full bg-gold-l px-2.5 py-0.5 text-xs font-semibold text-[#8a6418]">Signature</span>}
        </h3>
        <p className="mt-1.5 text-[15px] leading-relaxed text-slate">{it.note}</p>
      </div>
      <div className="flex flex-wrap gap-2 md:justify-end">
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
    <section id="schedule" className="bg-white py-14" aria-labelledby="sch-title">
      <div className="wrap grid gap-12 lg:grid-cols-[minmax(0,0.75fr)_minmax(0,1.25fr)] lg:gap-20">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <SectionHead id="sch-title" title={texts.scheduleTitle} lede={texts.scheduleLede} />
          <div role="tablist" aria-label="Conference days" className="mt-8 grid grid-cols-2 gap-2">
            {tabs.map((t) => {
              const on = t.k === day;
              return (
                <button key={String(t.k)} role="tab" aria-selected={on} onClick={() => setDay(t.k)} className={`rounded-xl border px-4 py-3 text-left transition-colors ${on ? "border-navy bg-navy text-white" : "border-line bg-white hover:border-ink"}`}>
                  <span className="block font-semibold">{t.label}</span>
                  <span className={`block text-sm ${on ? "text-white/60" : "text-mute"}`}>{t.sub}</span>
                </button>
              );
            })}
          </div>
          <p className="mt-6 text-sm leading-relaxed text-mute">{scheduleNote}</p>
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
