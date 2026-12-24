"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRoute } from "./nav";
import { supabase } from "@/lib/supabase";
import { Logo } from "@/components/site/ui";
import { AuthShell, Login, MfaEnroll, MfaVerify, NewPassword } from "./Auth";
import { DataProvider, useData, type Admin } from "./data";
import { Icon, ToastProvider } from "./ui";
import CheckIn from "./pages/CheckIn";
import Overview from "./pages/Overview";
import Delegates from "./pages/Delegates";
import Seats from "./pages/Seats";
import ContentEditor from "./pages/ContentEditor";
import Payments from "./pages/Payments";
import Emails from "./pages/Emails";
import Team from "./pages/Team";
import Activity from "./pages/Activity";
import Messages from "./pages/Messages";
import Ambassadors from "./pages/Ambassadors";

type Phase =
  | { k: "loading" } | { k: "login" } | { k: "denied" } | { k: "newpass" }
  | { k: "enroll"; factorId: string; qr: string; secret: string } | { k: "verify"; factorId: string }
  | { k: "ready"; me: { id: string; email: string; role: Admin["role"] } };

const IDLE_MS = 60 * 60 * 1000; // sign out after an hour of inactivity

export default function AdminApp() {
  const [phase, setPhase] = useState<Phase>({ k: "loading" });
  const recovery = useRef(false);

  const resolve = useCallback(async () => {
    const db = supabase();
    const { data: { session } } = await db.auth.getSession();
    if (!session) return setPhase({ k: "login" });
    const { data: role } = await db.rpc("my_admin_role");
    if (role !== "owner" && role !== "admin") { await db.auth.signOut(); return setPhase({ k: "denied" }); }
    const { data: aal } = await db.auth.mfa.getAuthenticatorAssuranceLevel();
    if (aal?.currentLevel !== "aal2") {
      const { data: f } = await db.auth.mfa.listFactors();
      const verified = f?.totp.find((x) => x.status === "verified");
      if (verified) return setPhase({ k: "verify", factorId: verified.id });
      for (const x of f?.all ?? []) if (x.status !== "verified") await db.auth.mfa.unenroll({ factorId: x.id });
      const { data: en, error } = await db.auth.mfa.enroll({ factorType: "totp", friendlyName: `MAARIF MUN ${Date.now()}` });
      if (error || !en) return setPhase({ k: "login" });
      return setPhase({ k: "enroll", factorId: en.id, qr: en.totp.qr_code, secret: en.totp.secret });
    }
    const { data: permitted } = await db.rpc("is_admin", { min_role: role });
    if (permitted !== true) return setPhase({ k: "denied" });
    if (recovery.current) return setPhase({ k: "newpass" });
    setPhase({ k: "ready", me: { id: session.user.id, email: session.user.email ?? "", role: role as Admin["role"] } });
  }, []);

  useEffect(() => {
    const { data: sub } = supabase().auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") { recovery.current = true; setTimeout(() => void resolve(), 0); }
      if (event === "SIGNED_OUT") setPhase((p) => (p.k === "denied" ? p : { k: "login" }));
    });
    const id = requestAnimationFrame(() => { void resolve(); });
    return () => { sub.subscription.unsubscribe(); cancelAnimationFrame(id); };
  }, [resolve]);

  const signOut = useCallback(async () => { await supabase().auth.signOut(); setPhase({ k: "login" }); }, []);

  // Recheck when an open dashboard resumes or team permissions change.
  useEffect(() => {
    if (phase.k !== "ready") return;
    let active = true;
    const check = async () => {
      const db = supabase();
      const { data } = await db.rpc("is_admin", { min_role: phase.me.role });
      const { data: { session } } = await db.auth.getSession();
      if (active && (data !== true || session?.user.id !== phase.me.id)) setPhase({ k: "denied" });
    };
    const timer = window.setInterval(check, 60000);
    window.addEventListener("focus", check);
    return () => { active = false; clearInterval(timer); window.removeEventListener("focus", check); };
  }, [phase]);

  switch (phase.k) {
    case "loading": return <div className="flex min-h-svh items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-2 border-line border-t-teal" aria-label="Loading" /></div>;
    case "login": return <Login onDone={resolve} />;
    case "denied": return <AuthShell title="No dashboard access" sub="Sign in with an authorised admin or owner account and verify your authenticator code."><button className="text-sm font-semibold text-teal" onClick={() => setPhase({ k: "login" })}>Back to sign in</button></AuthShell>;
    case "enroll": return <MfaEnroll {...phase} onDone={resolve} onCancel={signOut} />;
    case "verify": return <MfaVerify factorId={phase.factorId} onDone={resolve} onCancel={signOut} />;
    case "newpass": return <NewPassword onDone={() => { recovery.current = false; void resolve(); }} />;
    case "ready":
      return (
        <ToastProvider>
          <DataProvider me={phase.me}>
            <Shell onSignOut={signOut} />
          </DataProvider>
        </ToastProvider>
      );
  }
}

/* ───────────────────────── layout */
const NAV = [
  { id: "overview", label: "Overview", icon: "home" },
  { id: "teams", label:"Delegations", icon:"users" },
  { id: "delegates", label: "Registrations", icon: "users" },
  { id: "ambassadors", label: "Ambassadors", icon: "users", min:"admin" as const },
  { id: "checkin", label: "Pass check-in", icon: "shield", min:"admin" as const },
  { id: "seats", label: "Seats", icon: "grid" },
  { id: "messages", label: "Messages", icon: "inbox" },
  { id: "content", label: "Website content", icon: "edit", min: "admin" as const },
  { id: "payments", label: "Payments", icon: "card", min: "admin" as const },
  { id: "emails", label: "Email & API", icon: "mail", min: "owner" as const },
  { id: "team", label: "Team", icon: "shield" },
  { id: "activity", label: "Activity log", icon: "clock" },
];

function Shell({ onSignOut }: { onSignOut: () => void }) {
  const { me, regs, messages, can, effectiveStatus } = useData();
  const { page, param } = useRoute();
  const [open, setOpen] = useState(false);
  const toVerify = regs.filter((r) => effectiveStatus(r) === "proof_submitted").length;
  const newMsgs = messages.filter((m) => m.status === "new").length;

  // idle sign-out
  useEffect(() => {
    let t = window.setTimeout(onSignOut, IDLE_MS);
    const reset = () => { window.clearTimeout(t); t = window.setTimeout(onSignOut, IDLE_MS); };
    const ev = ["pointerdown", "keydown", "scroll"];
    ev.forEach((e) => window.addEventListener(e, reset, { passive: true }));
    return () => { window.clearTimeout(t); ev.forEach((e) => window.removeEventListener(e, reset)); };
  }, [onSignOut]);

  const badge = (id: string) => (id === "delegates" ? toVerify : id === "messages" ? newMsgs : 0);
  const items = NAV.filter((n) => !n.min || can(n.min));

  return (
    <div className="min-h-svh bg-mist text-ink">
      <aside className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-line bg-white transition-transform lg:translate-x-0 ${open ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="flex h-16 items-center gap-3 border-b border-line px-5"><Logo size={34} /><div className="leading-tight"><p className="text-[15px] font-semibold">MAARIF MUN</p><p className="text-xs text-mute">Secretariat</p></div></div>
        <nav className="flex-1 space-y-0.5 overflow-y-auto p-3" aria-label="Dashboard">
          {items.map((n) => {
            const on = page === n.id, b = badge(n.id);
            return (
              <a key={n.id} href={`#/${n.id}`} onClick={() => setOpen(false)} aria-current={on ? "page" : undefined}
                className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-[14px] font-medium transition-colors ${on ? "bg-navy text-white" : "text-slate hover:bg-mist hover:text-ink"}`}>
                <Icon name={n.icon} className="h-[18px] w-[18px]" />{n.label}
                {b > 0 && <span className={`ml-auto rounded-full px-2 py-0.5 text-[11px] font-bold ${on ? "bg-white/20 text-white" : "bg-teal text-white"}`}>{b}</span>}
              </a>
            );
          })}
        </nav>
        <div className="border-t border-line p-3">
          <div className="flex items-center gap-3 rounded-lg px-2 py-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-mist text-sm font-bold uppercase text-navy">{me.email.slice(0, 2)}</span>
            <div className="min-w-0 flex-1"><p className="truncate text-[13px] font-semibold">{me.email}</p><p className="text-xs capitalize text-mute">{me.role}</p></div>
            <button type="button" onClick={onSignOut} className="rounded-md p-2 text-slate hover:bg-mist hover:text-ink" aria-label="Sign out" title="Sign out"><Icon name="out" className="h-[18px] w-[18px]" /></button>
          </div>
        </div>
      </aside>
      {open && <button type="button" aria-label="Close menu" className="fixed inset-0 z-30 bg-navy/30 lg:hidden" onClick={() => setOpen(false)} />}

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-line bg-white/90 px-4 backdrop-blur md:px-8">
          <button type="button" className="rounded-md p-2 lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu"><Icon name="menu" /></button>
          <p className="text-sm text-mute">{new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}</p>
          <a href={`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-[13px] font-semibold hover:border-ink/40">View site <Icon name="ext" className="h-3.5 w-3.5" /></a>
        </header>
        <main className="mx-auto max-w-[1280px] px-4 py-8 md:px-8">
          {page === "checkin" && can("admin") && <CheckIn key={param} code={param}/>}
          {page === "overview" && <Overview />}
          {page === "ambassadors" && can("admin") && <Ambassadors />}
          {page === "teams" && <Delegates key="teams" teams param={param} />}
          {page === "delegates" && <Delegates param={param} />}
          {page === "seats" && <Seats />}
          {page === "messages" && <Messages />}
          {page === "content" && can("admin") && <ContentEditor />}
          {page === "payments" && can("admin") && <Payments />}
          {page === "emails" && can("owner") && <Emails />}
          {page === "team" && <Team />}
          {page === "activity" && <Activity />}
        </main>
      </div>
    </div>
  );
}
