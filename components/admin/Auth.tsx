"use client";

import { useState } from "react";
import { supabase, callFn } from "@/lib/supabase";
import { Knot, Logo } from "@/components/site/ui";
import { Btn, Icon, Input } from "./ui";

export function AuthShell({ title, sub, children }: { title: string; sub?: React.ReactNode; children: React.ReactNode }) {
  return (
    <main className="grid min-h-svh bg-white lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <aside className="relative hidden overflow-hidden bg-navy p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="flex items-center gap-3"><Logo size={44} /><div><p className="font-semibold">MAARIF MUN</p><p className="text-sm text-white/60">Secretariat dashboard</p></div></div>
        <Knot size={420} className="absolute -bottom-24 -right-24 text-white/[0.04]" />
        <div className="relative max-w-sm">
          <p className="text-[34px] font-semibold leading-[1.1] tracking-tight">Every delegate, seat and payment in one place.</p>
          <p className="mt-4 text-white/60">Protected with two-step verification. Access is limited to members of the Secretariat.</p>
        </div>
        <p className="relative text-xs text-white/40">2nd Edition · 29–31 January 2027 · Hayatabad Campus, Peshawar</p>
      </aside>
      <section className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-[380px]">
          <div className="mb-8 flex items-center gap-3 lg:hidden"><Logo size={40} /><p className="font-semibold">MAARIF MUN · Dashboard</p></div>
          <h1 className="text-[28px] font-semibold tracking-tight text-ink">{title}</h1>
          {sub && <p className="mt-2 text-[15px] leading-relaxed text-slate">{sub}</p>}
          <div className="mt-8">{children}</div>
        </div>
      </section>
    </main>
  );
}

const Err = ({ msg }: { msg: string }) => (msg ? <p role="alert" className="rounded-lg bg-[#fef3f2] px-3 py-2.5 text-sm text-[#b42318]">{msg}</p> : null);

function PasswordInput(p: React.InputHTMLAttributes<HTMLInputElement>) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Input {...p} type={show ? "text" : "password"} className="h-11 pr-16" />
      <button type="button" onClick={() => setShow(!show)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded px-2 py-1 text-xs font-semibold text-slate hover:text-ink">{show ? "Hide" : "Show"}</button>
    </div>
  );
}

const mfaErr = (e: { code?: string; message: string }, fallback: string) =>
  e.code === "mfa_ip_address_mismatch" || /ip address/i.test(e.message) ? "Your network changed mid-check (common on mobile data or VPN). Please enter the newest code again." : fallback;
const strong = (p: string) => p.length >= 12 && /[A-Za-z]/.test(p) && /\d/.test(p);

export function Setup({ onDone }: { onDone: () => void }) {
  const [f, setF] = useState({ name: "", email: "", password: "", confirm: "" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!strong(f.password)) return setErr("Use at least 12 characters with letters and numbers.");
    if (f.password !== f.confirm) return setErr("The passwords don't match.");
    setBusy(true); setErr("");
    const r = await callFn("setup-owner", { name: f.name, email: f.email, password: f.password });
    if (!r.ok) { setBusy(false); return setErr(r.error); }
    const { error } = await supabase().auth.signInWithPassword({ email: f.email, password: f.password });
    setBusy(false);
    if (error) return setErr(error.message);
    onDone();
  };
  return (
    <AuthShell title="Create the owner account" sub="First-time setup. This account will manage the Secretariat team, email settings and API keys. Setup closes permanently once it's done.">
      <form onSubmit={submit} className="space-y-4">
        <Input className="h-11" placeholder="Full name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoComplete="name" />
        <Input className="h-11" type="email" placeholder="Email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} autoComplete="email" />
        <PasswordInput placeholder="Password (12+ characters)" required value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} autoComplete="new-password" />
        <PasswordInput placeholder="Confirm password" required value={f.confirm} onChange={(e) => setF({ ...f, confirm: e.target.value })} autoComplete="new-password" />
        <Err msg={err} />
        <Btn type="submit" variant="dark" className="h-11 w-full" disabled={busy}>{busy ? "Creating…" : "Create account"}</Btn>
      </form>
    </AuthShell>
  );
}

export function Login({ onDone }: { onDone: () => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<"login" | "forgot" | "sent">("login");
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr("");
    if (mode === "forgot") {
      const { error } = await supabase().auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}${window.location.pathname}` });
      setBusy(false);
      if (error) return setErr(error.message);
      return setMode("sent");
    }
    const { error } = await supabase().auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) return setErr(error.message === "Invalid login credentials" ? "Incorrect email or password." : error.message);
    onDone();
  };
  if (mode === "sent") {
    return <AuthShell title="Check your inbox" sub={<>If an account exists for <b>{email}</b>, a reset link is on its way.</>}><Btn variant="line" className="h-11 w-full" onClick={() => setMode("login")}>Back to sign in</Btn></AuthShell>;
  }
  return (
    <AuthShell title={mode === "login" ? "Sign in" : "Reset password"} sub={mode === "login" ? "Secretariat access only." : "We'll email you a secure link to set a new password."}>
      <form onSubmit={submit} className="space-y-4">
        <Input className="h-11" type="email" placeholder="Email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" autoFocus />
        {mode === "login" && <PasswordInput placeholder="Password" required value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />}
        <Err msg={err} />
        <Btn type="submit" variant="dark" className="h-11 w-full" disabled={busy}>{busy ? "Please wait…" : mode === "login" ? "Continue" : "Send reset link"}</Btn>
        <button type="button" onClick={() => { setMode(mode === "login" ? "forgot" : "login"); setErr(""); }} className="w-full text-center text-sm font-medium text-slate hover:text-ink">
          {mode === "login" ? "Forgot your password?" : "Back to sign in"}
        </button>
      </form>
      <p className="mt-10 flex items-center gap-2 text-xs text-mute"><Icon name="shield" className="h-4 w-4" /> Protected by two-step verification</p>
    </AuthShell>
  );
}

function CodeInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <Input className="h-14 text-center text-2xl font-semibold tracking-[0.5em] tnum" inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="••••••"
      value={value} onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 6))} autoFocus aria-label="6-digit code" />
  );
}

export function MfaEnroll({ factorId, qr, secret, onDone, onCancel }: { factorId: string; qr: string; secret: string; onDone: () => void; onCancel: () => void }) {
  const [code, setCode] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr("");
    const { error } = await supabase().auth.mfa.challengeAndVerify({ factorId, code });
    setBusy(false);
    if (error) return setErr(mfaErr(error, "That code didn't work. Check the time on your phone and try the newest code."));
    onDone();
  };
  return (
    <AuthShell title="Set up two-step verification" sub="Scan the code with Google Authenticator, Microsoft Authenticator or 1Password, then enter the 6-digit code it shows.">
      <form onSubmit={submit} className="space-y-5">
        <div className="flex items-center gap-5 rounded-xl border border-line p-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qr} alt="Authenticator QR code" className="h-36 w-36 shrink-0" />
          <div className="min-w-0 text-sm"><p className="font-semibold">Can&apos;t scan?</p><p className="mt-1 text-mute">Enter this key manually:</p><p className="mt-1 break-all font-mono text-[12px] text-ink">{secret}</p></div>
        </div>
        <CodeInput value={code} onChange={setCode} />
        <Err msg={err} />
        <Btn type="submit" variant="dark" className="h-11 w-full" disabled={busy || code.length !== 6}>{busy ? "Verifying…" : "Verify and continue"}</Btn>
        <button type="button" onClick={onCancel} className="w-full text-center text-sm font-medium text-slate hover:text-ink">Sign out</button>
      </form>
    </AuthShell>
  );
}

export function MfaVerify({ factorId, onDone, onCancel }: { factorId: string; onDone: () => void; onCancel: () => void }) {
  const [code, setCode] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr("");
    const { error } = await supabase().auth.mfa.challengeAndVerify({ factorId, code });
    setBusy(false);
    if (error) { setCode(""); return setErr(mfaErr(error, "Incorrect code. Try again.")); }
    onDone();
  };
  return (
    <AuthShell title="Two-step verification" sub="Enter the 6-digit code from your authenticator app.">
      <form onSubmit={submit} className="space-y-5">
        <CodeInput value={code} onChange={setCode} />
        <Err msg={err} />
        <Btn type="submit" variant="dark" className="h-11 w-full" disabled={busy || code.length !== 6}>{busy ? "Verifying…" : "Verify"}</Btn>
        <button type="button" onClick={onCancel} className="w-full text-center text-sm font-medium text-slate hover:text-ink">Use a different account</button>
      </form>
    </AuthShell>
  );
}

export function NewPassword({ onDone }: { onDone: () => void }) {
  const [p, setP] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!strong(p)) return setErr("Use at least 12 characters with letters and numbers.");
    setBusy(true);
    const { error } = await supabase().auth.updateUser({ password: p });
    setBusy(false);
    if (error) return setErr(error.message);
    onDone();
  };
  return (
    <AuthShell title="Choose a new password" sub="At least 12 characters, with letters and numbers.">
      <form onSubmit={submit} className="space-y-4">
        <PasswordInput placeholder="New password" value={p} onChange={(e) => setP(e.target.value)} autoComplete="new-password" autoFocus />
        <Err msg={err} />
        <Btn type="submit" variant="dark" className="h-11 w-full" disabled={busy}>{busy ? "Saving…" : "Save password"}</Btn>
      </form>
    </AuthShell>
  );
}
