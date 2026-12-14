"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";
import type { PublicSettings } from "@/lib/site";
import { useData } from "../data";
import { Btn, Card, Field, Icon, ImageField, Input, PageHead, SaveBar, Textarea, Toggle, useToast } from "../ui";

export default function Payments() {
  const { settings, content, reload } = useData();
  const toast = useToast();
  const [draft, setDraft] = useState<PublicSettings>(settings);
  const [base, setBase] = useState(settings);
  const [saving, setSaving] = useState(false);
  if (base !== settings) { setBase(settings); if (JSON.stringify(draft) === JSON.stringify(base)) setDraft(settings); }
  const dirty = JSON.stringify(draft) !== JSON.stringify(settings);
  const set = <K extends keyof PublicSettings>(k: K, v: PublicSettings[K]) => setDraft({ ...draft, [k]: v });

  const save = async () => {
    setSaving(true);
    const { data: saved, error } = await supabase().from("public_settings").update({ data: draft }).eq("id", "main").select("id");
    setSaving(false);
    if (error || !saved?.length) return toast(error?.message ?? "Not saved — your session may have expired. Sign in again.", "err");
    toast("Payment settings saved — live on the site");
    await reload();
  };

  const feeKeys = [...content.categories.map((c) => ({ id: c.id, label: `${c.name} (${c.range})` })), { id: "Delegation", label: "Delegation (per delegate)" }];

  return (
    <>
      <PageHead title="Payments" sub="What delegates see on the payment page after they register." />
      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="space-y-5 p-6">
          <div className="flex items-center justify-between gap-4">
            <div><p className="font-semibold">Registration open</p><p className="text-sm text-mute">When off, the form shows “Registration is closed”.</p></div>
            <Toggle checked={draft.registrationOpen} onChange={(v) => set("registrationOpen", v)} label="Registration open" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Seat hold (hours)" hint="Unpaid seats are released after this."><Input type="number" min={1} max={720} value={draft.holdHours} onChange={(e) => set("holdHours", Number(e.target.value))} /></Field>
            <Field label="Currency"><Input value={draft.currency} maxLength={5} onChange={(e) => set("currency", e.target.value.toUpperCase())} /></Field>
          </div>
          <div>
            <p className="mb-2 text-[13px] font-semibold">Fees</p>
            <div className="space-y-2">
              {feeKeys.map((k) => (
                <div key={k.id} className="grid grid-cols-[minmax(0,1fr)_140px] items-center gap-3">
                  <span className="text-sm text-slate">{k.label}</span>
                  <Input type="number" min={0} value={draft.fees[k.id] ?? 0} onChange={(e) => set("fees", { ...draft.fees, [k.id]: Number(e.target.value) })} aria-label={`${k.label} fee`} />
                </div>
              ))}
            </div>
          </div>
          <Field label="Instructions"><Textarea rows={4} value={draft.instructions} onChange={(e) => set("instructions", e.target.value)} /></Field>
        </Card>

        <div className="space-y-5">
          <Card className="p-6">
            <p className="font-semibold">Payment QR code</p>
            <p className="mb-4 text-sm text-mute">Shown on the payment page. Upload the QR from your bank, Raast, JazzCash or Easypaisa app.</p>
            <ImageField value={draft.qrUrl} onChange={(v) => set("qrUrl", v)} folder="payment" label="QR code" />
          </Card>
          <Card className="p-6">
            <div className="flex items-center justify-between"><p className="font-semibold">Accounts</p><Btn size="sm" onClick={() => set("accounts", [...draft.accounts, { label: "", bank: "", title: "", number: "", iban: "" }])}><Icon name="plus" className="h-4 w-4" />Add account</Btn></div>
            <div className="mt-4 space-y-4">
              {draft.accounts.map((a, i) => {
                const up = (k: keyof typeof a, v: string) => set("accounts", draft.accounts.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
                return (
                  <div key={i} className="rounded-xl border border-line p-4">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Field label="Label"><Input placeholder="e.g. Bank transfer" value={a.label} onChange={(e) => up("label", e.target.value)} /></Field>
                      <Field label="Bank / service"><Input placeholder="e.g. Meezan Bank" value={a.bank} onChange={(e) => up("bank", e.target.value)} /></Field>
                      <Field label="Account title"><Input value={a.title} onChange={(e) => up("title", e.target.value)} /></Field>
                      <Field label="Account / mobile number"><Input value={a.number} onChange={(e) => up("number", e.target.value)} /></Field>
                      <Field label="IBAN (optional)" className="sm:col-span-2"><Input value={a.iban ?? ""} onChange={(e) => up("iban", e.target.value)} /></Field>
                    </div>
                    <div className="mt-3 flex justify-end gap-1">
                      <Btn size="sm" variant="ghost" disabled={i === 0} onClick={() => { const l = [...draft.accounts]; [l[i - 1], l[i]] = [l[i], l[i - 1]]; set("accounts", l); }}><Icon name="up" className="h-4 w-4" /></Btn>
                      <Btn size="sm" variant="danger" onClick={() => set("accounts", draft.accounts.filter((_, j) => j !== i))}><Icon name="trash" className="h-4 w-4" />Remove</Btn>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
          <Card className="p-6">
            <Field label="Cloudflare Turnstile site key (optional)" hint="Adds bot protection to the registration form. Add the matching secret key under Email & API."><Input value={draft.turnstileSiteKey ?? ""} onChange={(e) => set("turnstileSiteKey", e.target.value.trim())} /></Field>
          </Card>
        </div>
      </div>
      <SaveBar dirty={dirty} saving={saving} onSave={save} onReset={() => setDraft(settings)} />
    </>
  );
}
