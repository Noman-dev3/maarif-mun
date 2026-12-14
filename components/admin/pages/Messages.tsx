"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { useData } from "../data";
import { Btn, Card, Empty, fmtDate, PageHead, useToast } from "../ui";

export default function Messages() {
  const { messages, can, reload } = useData();
  const toast = useToast();
  const [filter, setFilter] = useState<"new" | "all" | "archived">("new");
  const [open, setOpen] = useState<string | null>(null);
  const list = messages.filter((m) => (filter === "all" ? m.status !== "archived" : m.status === filter));

  const setStatus = async (id: string, status: string) => {
    const { error } = await supabase().from("contact_messages").update({ status }).eq("id", id);
    if (error) toast(error.message, "err"); else await reload();
  };

  return (
    <>
      <PageHead title="Messages" sub="Enquiries sent from the contact form. Replies go straight to the sender." />
      <div className="mb-4 inline-flex rounded-lg bg-white p-1 ring-1 ring-line">
        {(["new", "all", "archived"] as const).map((f) => <button key={f} onClick={() => setFilter(f)} className={`rounded-md px-4 py-1.5 text-sm font-semibold capitalize ${filter === f ? "bg-navy text-white" : "text-slate"}`}>{f === "new" ? `Unread (${messages.filter((m) => m.status === "new").length})` : f}</button>)}
      </div>
      <Card className="divide-y divide-line overflow-hidden">
        {list.map((m) => (
          <div key={m.id}>
            <button type="button" onClick={() => { setOpen(open === m.id ? null : m.id); if (m.status === "new" && can("admin")) void setStatus(m.id, "read"); }} className="flex w-full items-start gap-3 px-5 py-4 text-left hover:bg-mist/70">
              {m.status === "new" && <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-teal" aria-label="Unread" />}
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline justify-between gap-2"><p className="font-semibold">{m.name} <span className="font-normal text-mute">· {m.email}</span></p><p className="text-xs text-mute">{fmtDate(m.created_at)}</p></div>
                <p className="text-sm text-slate">{m.topic ?? "General"}{m.school ? ` · ${m.school}` : ""}</p>
                {open !== m.id && <p className="mt-1 truncate text-sm text-mute">{m.message}</p>}
              </div>
            </button>
            {open === m.id && (
              <div className="px-5 pb-5 pl-10">
                <p className="whitespace-pre-line rounded-xl bg-mist p-4 text-[15px] leading-relaxed">{m.message}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <a className="inline-flex h-8 items-center rounded-lg bg-teal px-3 text-[13px] font-semibold text-white" href={`mailto:${m.email}?subject=${encodeURIComponent(`Re: ${m.topic ?? "Your enquiry"} — MAARIF MUN`)}`}>Reply by email</a>
                  {can("admin") && m.status !== "archived" && <Btn size="sm" onClick={() => setStatus(m.id, "archived")}>Archive</Btn>}
                  {can("admin") && m.status === "archived" && <Btn size="sm" onClick={() => setStatus(m.id, "read")}>Restore</Btn>}
                </div>
              </div>
            )}
          </div>
        ))}
        {!list.length && <Empty title="No messages here" />}
      </Card>
    </>
  );
}
