"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Card, Empty, fmtDate, PageHead } from "../ui";

type Row = { id: number; at: string; actor_email: string | null; action: string; entity: string; entity_id: string | null; details: Record<string, string> | null };

const describe = (r: Row) => {
  const d = r.details ?? {};
  switch (r.action) {
    case "registration.status": return `${d.ref ?? r.entity_id}: ${String(d.from).replace("_", " ")} → ${String(d.to).replace("_", " ")} (${d.seat ?? ""})`;
    case "registration.notes": return `Updated notes on ${r.entity_id}`;
    case "site_content.update": return "Edited website content";
    case "public_settings.update": return "Changed payment / registration settings";
    case "private_settings.update": return "Changed email settings";
    case "secret.updated": return `Updated ${r.entity_id}`;
    case "secret.removed": return `Removed ${r.entity_id}`;
    case "admin.created": return `Added team member ${r.entity_id} (${d.role})`;
    case "admin.role": return `Changed a team member's role to ${d.role}`;
    case "admin.removed": return `Removed team member ${r.entity_id}`;
    case "admin.setup": return "Created the owner account";
    default: return r.action.startsWith("seat_overrides") ? `Manual seat change: ${r.entity_id}` : r.action;
  }
};

export default function Activity() {
  const [rows, setRows] = useState<Row[] | null>(null);
  useEffect(() => {
    supabase().from("audit_log").select("*").order("at", { ascending: false }).limit(300).then(({ data }) => setRows((data as Row[]) ?? []));
  }, []);
  return (
    <>
      <PageHead title="Activity log" sub="Every change made in the dashboard, with who made it." />
      <Card className="divide-y divide-line">
        {rows?.map((r) => (
          <div key={r.id} className="flex flex-wrap items-baseline justify-between gap-2 px-5 py-3.5 text-[14px]">
            <p><span className="font-semibold">{r.actor_email ?? "System"}</span> <span className="text-slate">— {describe(r)}</span></p>
            <p className="text-xs text-mute">{fmtDate(r.at)}</p>
          </div>
        ))}
        {rows && !rows.length && <Empty title="No activity yet" />}
        {!rows && <Empty title="Loading…" />}
      </Card>
    </>
  );
}
