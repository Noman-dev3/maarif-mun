"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { defaultContent, type SiteContent } from "@/lib/content";
import { defaultSettings, mergeContent, type PublicSettings } from "@/lib/site";
import { supabase } from "@/lib/supabase";

export type Fee = { registration_id:string; original:number; payable:number; kind:"full"|"half"|"custom"|"waiver"; reason:string; remarks:string|null; approved_by:string; created_at:string };
export type Registration = {
  fees?:Fee[];
 delegation?:import("@/supabase/functions/_shared/validate").Team|null;
  id: string; ref: string; created_at: string; updated_at: string; full_name: string; age: number | null; email: string; whatsapp: string; institution: string; maarif_student_number: string | null;
  policies_accepted_at: string | null; reg_type: string; committee: string; seat: string; second_choice?:string|null; experience: string | null; status: string;
  hold_expires_at: string | null; amount: number | null; currency: string | null; proof_path: string | null; proof_submitted_at: string | null;
  payment_note: string | null; verified_at: string | null; confirmation_source: "waiver" | "bank" | "cash" | "whatsapp" | "upload" | null; admin_notes: string | null; email_log: { at: string; template: string; to: string; ok: boolean; error?: string }[];
};
export type Admin = { user_id: string; email: string; name: string | null; role: "owner" | "admin" | "viewer"; created_at: string };
export type Message = { id: string; created_at: string; name: string; email: string; school: string | null; topic: string | null; message: string; status: string };
export type Override = { committee: string; seat: string; status: "available" | "pending" | "taken"; note: string | null };
export type PrivateSettings = {
  adminRecipients: string[]; fromName: string; fromEmail: string; replyTo: string; siteUrl?: string;
  smtpHost?: string; smtpPort?: number; smtpUsername?: string;
  notify: { newRegistration: boolean; proofSubmitted: boolean };
  templates: Record<"received" | "confirmed" | "rejected", { subject: string; body: string }>;
};

const REG_COLS = "delegation, id, ref, created_at, updated_at, full_name, age, email, whatsapp, institution, maarif_student_number, policies_accepted_at, reg_type, committee, seat, second_choice, experience, status, hold_expires_at, amount, currency, proof_path, proof_submitted_at, payment_note, verified_at, confirmation_source, admin_notes, email_log";

type Ctx = {
  me: { id: string; email: string; role: Admin["role"] };
  regs: Registration[]; messages: Message[]; overrides: Override[]; admins: Admin[];
  content: SiteContent; settings: PublicSettings; priv: PrivateSettings | null;
  loading: boolean; reload: () => Promise<void>;
  can: (r: Admin["role"]) => boolean;
  effectiveStatus: (r: Registration) => string;
};
const DataCtx = createContext<Ctx | null>(null);
export const useData = () => useContext(DataCtx)!;

const rank = { viewer: 1, admin: 2, owner: 3 };

export function DataProvider({ me, children }: { me: Ctx["me"]; children: React.ReactNode }) {
  const [regs, setRegs] = useState<Registration[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [overrides, setOverrides] = useState<Override[]>([]);
  const [admins, setAdmins] = useState<Admin[]>([]);
  const [content, setContent] = useState<SiteContent>(defaultContent);
  const [settings, setSettings] = useState<PublicSettings>(defaultSettings);
  const [priv, setPriv] = useState<PrivateSettings | null>(null);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    const db = supabase();
    const [r, m, o, a, c, s, p, history] = await Promise.all([
      db.from("registrations").select(REG_COLS).order("created_at", { ascending: false }).limit(5000),
      db.from("contact_messages").select("*").order("created_at", { ascending: false }).limit(1000),
      db.from("seat_overrides").select("committee, seat, status, note"),
      db.from("admins").select("*").order("created_at"),
      db.from("site_content").select("data").eq("id", "main").maybeSingle(),
      db.from("public_settings").select("data").eq("id", "main").maybeSingle(),
      me.role === "owner" ? db.from("private_settings").select("data").eq("id", "main").maybeSingle() : Promise.resolve({ data: null }),
      me.role==="owner"?db.from("fee_adjustments").select("registration_id,original,payable,kind,reason,remarks,approved_by,created_at").order("id",{ascending:false}):Promise.resolve({data:null}),
    ]);
    const fees=history.data as Fee[]|null;
    setRegs(((r.data ?? []) as Registration[]).map(row=>({...row,fees:fees?.filter(f=>f.registration_id===row.id)})));
    if (m.data) setMessages(m.data as Message[]);
    if (o.data) setOverrides(o.data as Override[]);
    if (a.data) setAdmins(a.data as Admin[]);
    // keep object identity when nothing changed, so open editors are not reset by live refreshes
    const same = <T,>(next: T) => (prev: T) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next);
    if (c.data?.data) setContent(same(mergeContent(defaultContent, c.data.data)));
    if (s.data?.data) setSettings(same(mergeContent(defaultSettings, s.data.data)));
    if (p.data?.data) setPriv(same(p.data.data as PrivateSettings | null));
    setLoading(false);
  }, [me.role]);

  useEffect(() => {
    const id = requestAnimationFrame(() => { void reload(); });
    // live updates when delegates register or upload receipts
    const ch = supabase()
      .channel("admin-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "registrations" }, () => void reload())
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "contact_messages" }, () => void reload())
      .subscribe();
    return () => { cancelAnimationFrame(id); void supabase().removeChannel(ch); };
  }, [reload]);

  const value = useMemo<Ctx>(() => ({
    me, regs, messages, overrides, admins, content, settings, priv, loading, reload,
    can: (r) => rank[me.role] >= rank[r],
    effectiveStatus: (r) => ((r.status === "pending_payment" || (r.delegation && r.status==="proof_submitted")) && r.hold_expires_at && Date.parse(r.hold_expires_at) < Date.now() ? "expired" : r.status),
  }), [me, regs, messages, overrides, admins, content, settings, priv, loading, reload]);

  return <DataCtx.Provider value={value}>{children}</DataCtx.Provider>;
}

/** Seat status as the public sees it: live registrations take priority. */
export function useSeatMap() {
  const { regs, overrides, effectiveStatus } = useData();
  return useMemo(() => {
    const m = new Map<string, { status: "available" | "pending" | "taken"; reg?: Registration; override?: Override }>();
    for (const r of regs) {
      if (r.committee === "Observer") continue;
      const st = effectiveStatus(r);
      if(r.delegation){
        if(["paid","pending_payment","proof_submitted"].includes(st)) for(const member of r.delegation.members)
          m.set(member.committee+":"+member.seat,{status:st==="paid"?"taken":"pending",reg:{...r,full_name:member.name}});
        continue;
      }
      if (st === "paid") m.set(`${r.committee}:${r.seat}`, { status: "taken", reg: r });
      else if (st === "pending_payment" || st === "proof_submitted") m.set(`${r.committee}:${r.seat}`, { status: "pending", reg: r });
    }
    for (const o of overrides) m.set(`${o.committee}:${o.seat}`, { status: o.status, ...(m.get(`${o.committee}:${o.seat}`) ?? {}), override: o });
    return m;
  }, [regs, overrides, effectiveStatus]);
}
