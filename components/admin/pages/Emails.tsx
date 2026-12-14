"use client";

import { useEffect, useState } from "react";
import { callFn, supabase } from "@/lib/supabase";
import { useData, type PrivateSettings } from "../data";
import { Btn, Card, Field, Input, PageHead, SaveBar, Textarea, Toggle, useToast } from "../ui";

type Secret = { name: string; is_set: boolean; hint: string | null; updated_at: string | null };
const VARS = ["name", "ref", "committee", "seat", "category", "institution", "amount", "holdUntil", "paymentLink", "reason"];
const TPL = { received: "Registration received", confirmed: "Seat confirmed", rejected: "Payment not verified" } as const;

const EMPTY: PrivateSettings = {
  adminRecipients: [], fromName: "MAARIF MUN Secretariat", fromEmail: "", replyTo: "", siteUrl: "",
  notify: { newRegistration: true, proofSubmitted: true },
  templates: { received: { subject: "", body: "" }, confirmed: { subject: "", body: "" }, rejected: { subject: "", body: "" } },
};

export default function Emails() {
  const { priv, can, reload } = useData();
  const toast = useToast();
  const src = priv ?? EMPTY;
  const [draft, setDraft] = useState<PrivateSettings>(src);
  const [base, setBase] = useState(src);
  const [saving, setSaving] = useState(false);
  const [secrets, setSecrets] = useState<Secret[]>([]);
  const [keyInput, setKeyInput] = useState({ RESEND_API_KEY: "", TURNSTILE_SECRET: "" });
  const [recipient, setRecipient] = useState("");
  const [testTo, setTestTo] = useState("");
  const [tpl, setTpl] = useState<keyof typeof TPL>("received");
  if (base !== src) { setBase(src); if (JSON.stringify(draft) === JSON.stringify(base)) setDraft(src); }
  const dirty = JSON.stringify(draft) !== JSON.stringify(src);
  const owner = can("owner");

  const loadSecrets = async () => { const { data } = await supabase().rpc("secret_status"); setSecrets((data as Secret[]) ?? []); };
  useEffect(() => { const id = requestAnimationFrame(() => { void loadSecrets(); }); return () => cancelAnimationFrame(id); }, []);

  const save = async () => {
    setSaving(true);
    const { data: saved, error } = await supabase().from("private_settings").update({ data: draft }).eq("id", "main").select("id");
    setSaving(false);
    if (error || !saved?.length) return toast(error?.message ?? "Not saved — your session may have expired. Sign in again.", "err");
    toast("Email settings saved"); await reload();
  };
  const saveSecret = async (name: "RESEND_API_KEY" | "TURNSTILE_SECRET", value: string) => {
    const { error } = await supabase().rpc("set_secret", { p_name: name, p_value: value });
    if (error) return toast(error.message === "not allowed" ? "Only the owner can change API keys." : error.message, "err");
    setKeyInput({ ...keyInput, [name]: "" });
    toast(value ? "Key saved securely" : "Key removed"); await loadSecrets();
  };
  const addRecipient = () => {
    const e = recipient.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e)) return toast("Enter a valid email address", "err");
    if (!draft.adminRecipients.includes(e)) setDraft({ ...draft, adminRecipients: [...draft.adminRecipients, e] });
    setRecipient("");
  };
  const test = async () => {
    if (dirty) return toast("Save your changes first", "err");
    const r = await callFn("admin", { action: "test-email", to: testTo }, { auth: true });
    if (r.ok) toast(`Test email sent to ${testTo}`); else toast(r.error, "err");
  };
  const resend = secrets.find((s) => s.name === "RESEND_API_KEY");
  const turn = secrets.find((s) => s.name === "TURNSTILE_SECRET");
  const ready = resend?.is_set && draft.fromEmail && draft.adminRecipients.length;

  return (
    <>
      <PageHead title="Email & API" sub="Where registration emails come from, and who receives them." />
      <div className={`mb-5 flex items-start gap-3 rounded-2xl px-5 py-4 text-sm ${ready ? "bg-teal-l text-teal-d" : "bg-[#fff6e5] text-[#8a5a00]"}`}>
        <span className={`mt-1 h-2 w-2 shrink-0 rounded-full ${ready ? "bg-teal" : "bg-gold"}`} />
        {ready ? "Email is configured. Delegates and the Secretariat receive messages automatically." : "Email isn't fully set up yet. Add a Resend API key, a sender address on your verified domain, and at least one recipient."}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="space-y-5 p-6">
          <p className="text-lg font-semibold">Resend</p>
          {[["RESEND_API_KEY", "Resend API key", "Create one at resend.com → API Keys (permission: Sending access).", resend] as const, ["TURNSTILE_SECRET", "Turnstile secret key (optional)", "Only if you added a Turnstile site key under Payments.", turn] as const].map(([name, label, hint, st]) => (
            <Field key={name} label={label} hint={<>{hint} {st?.is_set ? <b className="text-teal-d">Saved ({st.hint}).</b> : <b>Not set.</b>} Keys are stored in a locked table that only the server can read — they can never be read back from the dashboard.</>}>
              <div className="flex gap-2">
                <Input type="password" placeholder={st?.is_set ? "Enter a new key to replace" : name === "RESEND_API_KEY" ? "re_…" : "0x…"} value={keyInput[name]} onChange={(e) => setKeyInput({ ...keyInput, [name]: e.target.value.trim() })} disabled={!owner} autoComplete="off" />
                <Btn variant="dark" disabled={!owner || !keyInput[name]} onClick={() => saveSecret(name, keyInput[name])}>Save</Btn>
                {st?.is_set && owner && <Btn variant="ghost" onClick={() => saveSecret(name, "")}>Remove</Btn>}
              </div>
            </Field>
          ))}
          {!owner && <p className="text-xs text-mute">Only the owner can change API keys.</p>}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Sender name"><Input value={draft.fromName} onChange={(e) => setDraft({ ...draft, fromName: e.target.value })} /></Field>
            <Field label="Sender email" hint="Must be on a domain verified in Resend, e.g. registrations@yourdomain.com"><Input type="email" value={draft.fromEmail} onChange={(e) => setDraft({ ...draft, fromEmail: e.target.value.trim() })} /></Field>
          </div>
          <Field label="Reply-to for delegate emails" hint="When a delegate replies to an email, it goes here. Defaults to the first recipient below."><Input type="email" value={draft.replyTo} onChange={(e) => setDraft({ ...draft, replyTo: e.target.value.trim() })} /></Field>
          <Field label="Website address" hint="Used for the dashboard link in Secretariat emails, e.g. https://maarifmun.com"><Input value={draft.siteUrl ?? ""} onChange={(e) => setDraft({ ...draft, siteUrl: e.target.value.trim() })} /></Field>
        </Card>

        <div className="space-y-5">
          <Card className="p-6">
            <p className="text-lg font-semibold">Recipients</p>
            <p className="mt-1 text-sm text-mute">New registrations, receipts and contact messages go to these inboxes. Each email&apos;s reply-to is the delegate, so you can answer them directly.</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {draft.adminRecipients.map((r) => (
                <span key={r} className="inline-flex items-center gap-2 rounded-full bg-mist py-1 pl-3 pr-1 text-sm font-medium">{r}<button type="button" aria-label={`Remove ${r}`} onClick={() => setDraft({ ...draft, adminRecipients: draft.adminRecipients.filter((x) => x !== r) })} className="rounded-full px-2 text-mute hover:bg-white hover:text-ink">×</button></span>
              ))}
              {!draft.adminRecipients.length && <span className="text-sm text-mute">No recipients yet.</span>}
            </div>
            <div className="mt-3 flex gap-2"><Input type="email" placeholder="secretariat@example.com" value={recipient} onChange={(e) => setRecipient(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addRecipient(); } }} /><Btn onClick={addRecipient}>Add</Btn></div>
            <div className="mt-5 space-y-3 border-t border-line pt-5">
              {([["newRegistration", "Email me for every new registration"], ["proofSubmitted", "Email me when a receipt is uploaded"]] as const).map(([k, l]) => (
                <div key={k} className="flex items-center justify-between gap-4 text-sm"><span>{l}</span><Toggle checked={draft.notify?.[k] !== false} onChange={(v) => setDraft({ ...draft, notify: { ...draft.notify, [k]: v } })} label={l} /></div>
              ))}
            </div>
          </Card>
          <Card className="p-6">
            <p className="font-semibold">Send a test email</p>
            <div className="mt-3 flex gap-2"><Input type="email" placeholder="you@example.com" value={testTo} onChange={(e) => setTestTo(e.target.value)} /><Btn variant="dark" onClick={test} disabled={!testTo}>Send test</Btn></div>
          </Card>
        </div>
      </div>

      <Card className="mt-5 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-lg font-semibold">Delegate email templates</p>
          <div className="inline-flex rounded-lg bg-mist p-1">{(Object.keys(TPL) as (keyof typeof TPL)[]).map((k) => <button key={k} onClick={() => setTpl(k)} className={`rounded-md px-3 py-1.5 text-[13px] font-semibold ${tpl === k ? "bg-white shadow-sm" : "text-slate"}`}>{TPL[k]}</button>)}</div>
        </div>
        <p className="mt-2 text-sm text-mute">{tpl === "received" ? "Sent right after registration, with the payment link." : tpl === "confirmed" ? "Sent when you verify a payment." : "Sent when you reject a registration."} Variables: {VARS.map((v) => <code key={v} className="mx-0.5 rounded bg-mist px-1.5 py-0.5 text-[12px]">{`{{${v}}}`}</code>)}</p>
        <div className="mt-4 space-y-3">
          <Field label="Subject"><Input value={draft.templates?.[tpl]?.subject ?? ""} onChange={(e) => setDraft({ ...draft, templates: { ...draft.templates, [tpl]: { ...draft.templates[tpl], subject: e.target.value } } })} /></Field>
          <Field label="Message"><Textarea rows={10} className="font-mono text-[13px]" value={draft.templates?.[tpl]?.body ?? ""} onChange={(e) => setDraft({ ...draft, templates: { ...draft.templates, [tpl]: { ...draft.templates[tpl], body: e.target.value } } })} /></Field>
        </div>
      </Card>
      <SaveBar dirty={dirty} saving={saving} onSave={save} onReset={() => setDraft(src)} />
    </>
  );
}
