"use client";

import { useState } from "react";
import { callFn } from "@/lib/supabase";
import { useData } from "../data";
import { Btn, Card, Field, fmtDate, Input, Modal, PageHead, Select, useToast } from "../ui";

const ROLE_TEXT = { owner: "Everything, including team and API keys", admin: "Delegates, payments, content and email settings", viewer: "Read-only access" };

export default function Team() {
  const { admins, me, can, reload } = useData();
  const toast = useToast();
  const [add, setAdd] = useState(false);
  const [f, setF] = useState({ name: "", email: "", password: "", role: "admin" });
  const [busy, setBusy] = useState(false);
  const owner = can("owner");

  const call = async (body: Record<string, unknown>, ok: string) => {
    setBusy(true);
    const r = await callFn("admin", body, { auth: true });
    setBusy(false);
    if (!r.ok) { toast(r.error, "err"); return false; }
    toast(ok); await reload(); return true;
  };

  return (
    <>
      <PageHead title="Team" sub="Everyone with dashboard access. Each member must use two-step verification." actions={owner && <Btn variant="dark" onClick={() => setAdd(true)}>Add member</Btn>} />
      <Card className="divide-y divide-line">
        {admins.map((a) => (
          <div key={a.user_id} className="flex flex-wrap items-center gap-4 px-5 py-4">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-mist text-sm font-bold uppercase text-navy">{(a.name || a.email).slice(0, 2)}</span>
            <div className="min-w-0 flex-1"><p className="font-semibold">{a.name || a.email} {a.user_id === me.id && <span className="text-xs font-medium text-mute">(you)</span>}</p><p className="text-sm text-mute">{a.email} · added {fmtDate(a.created_at, false)}</p></div>
            {owner && a.user_id !== me.id ? (
              <div className="flex items-center gap-2">
                <Select className="!w-32" value={a.role} onChange={(e) => call({ action: "set-role", user_id: a.user_id, role: e.target.value }, "Role updated")} aria-label="Role"><option value="owner">Owner</option><option value="admin">Admin</option><option value="viewer">Viewer</option></Select>
                <Btn variant="danger" size="sm" disabled={busy} onClick={() => { if (window.confirm(`Remove ${a.email}? They lose access immediately.`)) void call({ action: "remove-admin", user_id: a.user_id }, "Member removed"); }}>Remove</Btn>
              </div>
            ) : <span className="rounded-full bg-mist px-3 py-1 text-xs font-semibold capitalize">{a.role}</span>}
          </div>
        ))}
      </Card>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">{Object.entries(ROLE_TEXT).map(([k, v]) => <Card key={k} className="p-4"><p className="font-semibold capitalize">{k}</p><p className="mt-1 text-sm text-mute">{v}</p></Card>)}</div>

      <Modal open={add} onClose={() => setAdd(false)} title="Add a team member">
        <form className="space-y-3" onSubmit={async (e) => { e.preventDefault(); if (await call({ action: "create-admin", ...f }, "Member added")) { setAdd(false); setF({ name: "", email: "", password: "", role: "admin" }); } }}>
          <Field label="Name"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
          <Field label="Email"><Input type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
          <Field label="Temporary password" hint="12+ characters with letters and numbers. Share it privately; they set up their authenticator app on first sign-in."><Input required value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} autoComplete="new-password" /></Field>
          <Field label="Role"><Select value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}><option value="admin">Admin</option><option value="viewer">Viewer</option><option value="owner">Owner</option></Select></Field>
          <div className="flex justify-end gap-2 pt-2"><Btn onClick={() => setAdd(false)}>Cancel</Btn><Btn type="submit" variant="dark" disabled={busy}>{busy ? "Adding…" : "Add member"}</Btn></div>
        </form>
      </Modal>
    </>
  );
}
