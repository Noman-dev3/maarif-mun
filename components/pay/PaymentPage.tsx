"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { useSite, type PublicSettings } from "@/lib/site";
import { callFn, publicFile } from "@/lib/supabase";
import { CopyButton, Logo, waLink, WhatsAppIcon } from "@/components/site/ui";

type Reg = {
 team?:{committee:string;name:string;seat:string}[];
  paymentDetails?: Pick<PublicSettings, "instructions" | "accounts" | "qrUrl"> | null;
  ref: string; name: string; committee: string; seat: string; regType: string; institution: string;
  status: "pending_payment" | "proof_submitted" | "paid" | "rejected" | "expired" | "cancelled";
  amount: number | null; currency: string | null; holdUntil: string | null; proofSubmittedAt: string | null;
};

const subscribe = (cb: () => void) => { const id = window.setInterval(cb, 1000); return () => window.clearInterval(id); };
const fmt = (d?: string | null) => (d ? new Date(d).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" }) : "");

function subscribeToLink(refresh: () => void) {
  window.addEventListener("hashchange", refresh);
  window.addEventListener("popstate", refresh);
  return () => {
    window.removeEventListener("hashchange", refresh);
    window.removeEventListener("popstate", refresh);
  };
}

function readLink() {
  // Registration links keep the credentials together in the fragment. Tracking
  // parameters in the query must not hide them. Also accept older query links.
  const fragment = window.location.hash.slice(1);
  const params = new URLSearchParams(fragment.replace(/&amp;t=/g, "&t="));
  const query = new URLSearchParams(window.location.search);
  const ref = params.get("ref") || query.get("ref") || "";
  const t = params.get("t") || query.get("t") || "";
  return new URLSearchParams({ ref, t }).toString();
}

function HoldTimer({ until }: { until: string }) {
  const now = useSyncExternalStore(subscribe, () => Math.floor(Date.now() / 1000), () => 0);
  if (!now) return null;
  const left = Math.max(0, Math.floor(Date.parse(until) / 1000) - now);
  const h = Math.floor(left / 3600), m = Math.floor((left % 3600) / 60), s = left % 60;
  return <span className="tnum">{left === 0 ? "expired" : `${h}h ${String(m).padStart(2, "0")}m ${String(s).padStart(2, "0")}s`}</span>;
}

const STEPS = ["Registered", "Payment", "Verification", "Confirmed"];
const stepOf = (s: Reg["status"]) => (s === "paid" ? 3 : s === "proof_submitted" ? 2 : 1);

export default function PaymentPage() {
  // The static HTML cannot know the fragment. Wait for the browser snapshot
  // before declaring a link incomplete, and reset all form state on link changes.
  const link = useSyncExternalStore(subscribeToLink, readLink, () => null);
  return <PaymentView key={link === null ? "loading" : "link:" + link} link={link} />;
}

function PaymentView({ link }: { link: string | null }) {
  const { content: { secretariat, conference, paymentCopy }, settings } = useSite();
  const [result, setResult] = useState<Reg | { error: string } | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [upErr, setUpErr] = useState("");

  const params = new URLSearchParams(link ?? "");
  const ref = params.get("ref") ?? "", token = params.get("t") ?? "";

  const incomplete = link !== null && (!ref || !token);
  const reg = result && "ref" in result ? result : null;
  const err = incomplete ? "This payment link is incomplete. Open the full private link from your registration email."
    : result && "error" in result ? result.error : "";

  const load = useCallback(async () => {
    if (!ref || !token) return;
    const r = await callFn<Reg>("payment", { ref, token });
    setResult(r.ok ? r : { error: r.error || "Could not load your payment. Please try again." });
  }, [ref, token]);

  useEffect(() => {
    if (!ref || !token) return;
    const id = requestAnimationFrame(() => { void load(); });
    return () => cancelAnimationFrame(id);
  }, [ref, token, load]);

  useEffect(()=>()=>{ if(preview) URL.revokeObjectURL(preview); },[preview]);
  const pick = (f: File | null) => {
    setUpErr("");
    setFile(null); setPreview("");
    if (!f) { setFile(null); setPreview(""); return; }
    if (!["image/png", "image/jpeg", "image/webp", "application/pdf"].includes(f.type)) { setUpErr("Upload a PNG, JPG, WebP image or a PDF."); return; }
    if (!f.size) { setUpErr("Select a non-empty receipt."); return; }
    if (f.size > 5 * 1024 * 1024) { setUpErr("The file is larger than 5 MB."); return; }
    setFile(f);
    setPreview(f.type.startsWith("image/") ? URL.createObjectURL(f) : "");
  };

  const upload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) { setUpErr("Please attach a screenshot or PDF of your payment."); return; }
    setBusy(true); setUpErr("");
    const fd = new FormData();
    fd.append("ref", ref); fd.append("token", token); fd.append("note", note); fd.append("file", file);
    const r = await callFn("payment", fd);
    setBusy(false);
    if (r.ok) { pick(null); await load(); } else setUpErr(r.error);
  };

  const sg = secretariat[0];
  const details = reg?.paymentDetails;
  const accounts = (Array.isArray(details?.accounts) && details.accounts.length ? details.accounts : settings.accounts)
    .filter(a => a && (a.number || a.iban));
  const qr = details?.qrUrl || settings.qrUrl;
  const observer = reg?.committee === "Observer";
  const amount = reg && reg.amount != null ? `${reg.currency ?? settings.currency} ${Number(reg.amount).toLocaleString("en-US")}` : null;

  return (
    <main className="min-h-svh bg-mist">
      <header className="border-b border-line bg-white">
        <div className="wrap flex h-[68px] items-center justify-between">
          <a href={`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/`} className="flex items-center gap-3"><Logo size={36} /><span className="font-semibold tracking-tight">{conference.name} <span className="font-normal text-mute">· Payment</span></span></a>
          {reg && <span className="tnum shrink-0 whitespace-nowrap rounded-full bg-mist px-3 py-1.5 text-sm font-semibold">{reg.ref}</span>}
        </div>
      </header>

      <div className="wrap py-10 md:py-16">
        {err ? (
          <div className="mx-auto max-w-lg rounded-3xl bg-white p-8 text-center">
            <p className="text-2xl font-semibold tracking-tight">{incomplete ? "Full payment link required" : "Unable to load payment details"}</p>
            <p role="alert" className="mt-2 text-slate">{err}</p>
            {!incomplete && <button type="button" className="mx-auto mt-5 block font-semibold text-teal underline" onClick={() => { setResult(null); void load(); }}>Try again</button>}
            {sg && <a className="btn btn-teal mt-6" href={waLink(sg.wa, "Assalam o Alaikum, I need help with my MAARIF MUN payment link.")} target="_blank" rel="noopener noreferrer"><WhatsAppIcon /> Contact the Secretariat</a>}
          </div>
        ) : !reg ? (
          <div className="mx-auto max-w-lg animate-pulse rounded-3xl bg-white p-8"><div className="h-6 w-1/2 rounded bg-mist" /><div className="mt-4 h-4 w-3/4 rounded bg-mist" /><div className="mt-2 h-4 w-2/3 rounded bg-mist" /></div>
        ) : (
          <>
            <ol className="mx-auto mb-10 grid max-w-3xl grid-cols-4 gap-2" aria-label="Progress">
              {STEPS.map((s, i) => {
                const on = i <= stepOf(reg.status);
                return (
                  <li key={s} className="text-center">
                    <span className={`block h-1.5 rounded-full ${on ? "bg-teal" : "bg-line"}`} />
                    <span className={`mt-2 block text-xs font-medium sm:text-sm ${on ? "text-ink" : "text-mute"}`}>{s}</span>
                  </li>
                );
              })}
            </ol>

            {reg.team && <section className="mb-5 rounded-2xl bg-white p-6"><h2 className="font-semibold">Institutional delegation · {reg.ref}</h2><p>One collective payment for all seven delegates. A receipt requires manual verification.</p>{reg.team.map(m=><p className="mt-2 break-words text-sm" key={m.committee}>{m.committee} · {m.seat} · {m.name}</p>)}</section>}
            {reg.status === "paid" ? (
              <div className="mx-auto max-w-xl overflow-hidden rounded-3xl bg-navy text-white">
                <div className="flex items-center gap-3 border-b border-white/10 p-6"><Logo size={48} /><div><p className="font-semibold">{conference.name}</p><p className="text-sm text-white/60">{conference.edition} · {reg.team?"Delegation":observer ? "Observer" : "Delegate"} pass</p></div><span className="ml-auto rounded-full bg-teal px-3 py-1 text-xs font-semibold">Confirmed</span></div>
                <div className="p-6"><p className="text-3xl font-semibold tracking-tight">{reg.name}</p><p className="mt-1 text-white/70">{reg.institution}</p>
                  <dl className="mt-6 grid grid-cols-2 gap-5 text-sm">{[[observer ? "Access" : "Committee", reg.committee], [reg.team?"Common country":observer ? "Registration" : "Seat", reg.team?reg.team[0].seat:observer ? reg.regType : reg.seat], ["Reference", reg.ref]].map(([k, v]) => <div key={k}><dt className="text-white/50">{k}</dt><dd className="mt-0.5 font-semibold">{v}</dd></div>)}</dl></div>
                <p className="bg-white/5 px-6 py-4 text-sm text-white/70">Your registration is confirmed. Check your email for confirmation. See you on {conference.dates}.</p>
              </div>
            ) : reg.status === "rejected" || reg.status === "expired" || reg.status === "cancelled" ? (
              <div className="mx-auto max-w-lg rounded-3xl bg-white p-8 text-center">
                <p className="text-2xl font-semibold tracking-tight">{reg.status === "expired" ? "Your payment window has expired" : "This registration is closed"}</p>
                <p className="mt-2 text-slate">{reg.status === "expired" ? observer || reg.team ? "Please register again or contact the Secretariat." : `The hold on ${reg.seat} (${reg.committee}) ended before payment was received. Register again if the seat is still open, or contact the Secretariat.` : "Please contact the Secretariat about this registration."}</p>
                <div className="mt-6 flex flex-wrap justify-center gap-3">
                  <a className="btn btn-line" href={`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/#register`}>Register again</a>
                  {sg && <a className="btn btn-teal" href={waLink(sg.wa, `Assalam o Alaikum, about my MAARIF MUN registration ${reg.ref}.`)} target="_blank" rel="noopener noreferrer"><WhatsAppIcon /> Contact</a>}
                </div>
              </div>
            ) : (
              <div className="grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
                <section className="rounded-3xl bg-white p-6 md:p-9" aria-labelledby="pay-title">
                  <p className="text-sm font-medium text-teal">Step 2 of 4</p>
                  <h1 id="pay-title" className="mt-2 text-3xl font-semibold tracking-tight md:text-4xl">{paymentCopy.title}</h1>
                  <p className="mt-3 text-slate">{details?.instructions || settings.instructions}</p>

                  <div className="mt-7 flex flex-wrap items-center gap-x-8 gap-y-4 rounded-2xl bg-mist p-5">
                    <div><p className="text-sm text-mute">Amount</p><p className="tnum text-2xl font-semibold tracking-tight">{amount ?? "As advised by the Secretariat"}</p></div>
                    <div><p className="text-sm text-mute">Payment reference</p><p className="flex items-center gap-2 text-lg font-semibold">{reg.ref}<CopyButton value={reg.ref} className="rounded-full border border-line bg-white px-3 py-1 text-xs font-medium" /></p></div>
                    {(reg.status === "pending_payment" || (reg.team && reg.status === "proof_submitted")) && reg.holdUntil && <div><p className="text-sm text-mute">Seat held for</p><p className="text-lg font-semibold text-[#8a6418]"><HoldTimer until={reg.holdUntil} /></p></div>}
                  </div>

                  {!accounts.length && !qr && (
                    <div role="alert" className="mt-6 rounded-xl bg-mist p-5">
                      <p>Bank details couldn’t load. Please retry before transferring funds.</p>
                      <button type="button" className="mt-3 font-semibold text-teal underline" onClick={() => { setResult(null); void load(); }}>Reload payment details</button>
                      {sg?.wa && <a className="mt-3 block text-teal underline" href={waLink(sg.wa, "I need help loading the payment details.")}>Contact the Secretariat</a>}
                    </div>
                  )}
                  <div className="mt-7 grid gap-6 sm:grid-cols-[200px_minmax(0,1fr)]">
                    {qr ? (
                      <figure className="rounded-2xl border border-line p-3 text-center">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={publicFile(qr)} alt="Payment QR code" className="mx-auto aspect-square w-full rounded-lg object-contain" />
                        <figcaption className="mt-2 text-xs text-mute">Scan to pay</figcaption>
                      </figure>
                    ) : null}
                    <ul className={`space-y-3 ${qr ? "" : "sm:col-span-2"}`}>
                      {accounts.map((a, i) => (
                        <li key={i} className="rounded-2xl border border-line p-4">
                          <p className="text-sm font-semibold text-teal">{a.label}</p>
                          <dl className="mt-2 space-y-1.5 text-[15px]">
                            {([["Bank / service", a.bank], ["Account title", a.title], ["Account number", a.number], ["IBAN", a.iban ?? ""]] as const).filter(([, v]) => v).map(([k, v]) => (
                              <div key={k} className="flex flex-wrap items-center justify-between gap-2"><dt className="text-mute">{k}</dt><dd className="flex min-w-0 flex-wrap items-center gap-2 font-medium"><span className="tnum break-all">{v}</span>{k !== "Bank / service" && <CopyButton value={v} className="rounded-full border border-line px-2.5 py-0.5 text-xs" />}</dd></div>
                            ))}
                          </dl>
                        </li>
                      ))}
                    </ul>
                  </div>
                </section>

                <aside className="space-y-6">
                  <section className="rounded-3xl bg-white p-6 md:p-8" aria-labelledby="up-title">
                    {reg.status === "proof_submitted" ? (
                      <div role="status">
                        <span className="inline-flex rounded-full bg-gold-l px-3 py-1 text-sm font-semibold text-[#8a6418]">Under verification</span>
                        <h2 id="up-title" className="mt-4 text-2xl font-semibold tracking-tight">{paymentCopy.received}</h2>
                        <p className="mt-2 text-slate">Uploaded {fmt(reg.proofSubmittedAt)}. {paymentCopy.review} {reg.team ? "All seven places remain on hold until the payment deadline. Contact the Secretariat if verification is still pending near that time." : "Your registration is on hold meanwhile."}</p>
                        <button type="button" className="mt-5 text-sm font-semibold text-teal underline underline-offset-4" onClick={() => setResult({ ...reg, status: "pending_payment" })}>Upload a different receipt</button>
                      </div>
                    ) : (
                      <form onSubmit={upload} noValidate>
                        <h2 id="up-title" className="text-2xl font-semibold tracking-tight">{paymentCopy.upload}</h2>
                        <p className="mt-2 text-[15px] text-slate">A screenshot or PDF of the transfer. Max 5 MB.</p>
                        <label className={`mt-5 flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed p-6 text-center transition-colors ${file ? "border-teal bg-teal-l/40" : "border-line hover:border-ink"}`}
                          onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); pick(e.dataTransfer.files?.[0] ?? null); }}>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          {preview ? <img src={preview} alt="Receipt preview" className="max-h-48 rounded-lg" /> : <span className="text-3xl" aria-hidden="true">↑</span>}
                          <span className="font-semibold">{file ? file.name : "Choose a file or drop it here"}</span>
                          <span className="text-sm text-mute">PNG, JPG, WebP or PDF</span>
                          <input type="file" accept="image/png,image/jpeg,image/webp,application/pdf" className="sr-only" onChange={(e) => pick(e.target.files?.[0] ?? null)} />
                        </label>
                        <label className="mt-4 block"><span className="text-sm font-medium">Note for the Secretariat <span className="font-normal text-mute">(optional)</span></span>
                          <input className="field mt-1.5" value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Paid via JazzCash from 0300…" /></label>
                        {upErr && <p role="alert" className="mt-4 rounded-xl bg-[#fdecea] px-4 py-3 text-sm text-[#a5281b]">{upErr}</p>}
                        <button type="submit" disabled={busy} className="btn btn-teal mt-5 w-full disabled:opacity-70">{busy ? "Uploading…" : paymentCopy.submit}</button>
                      </form>
                    )}
                  </section>
                  <section className="rounded-3xl bg-white p-6">
                    <p className="text-sm text-mute">Your registration</p>
                    <p className="mt-1 text-lg font-semibold">{reg.name}</p>
                    <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">{[[observer ? "Access" : "Committee", reg.committee], [reg.team?"Common country":observer ? "Registration" : "Seat", reg.team?reg.team[0].seat:observer ? reg.regType : reg.seat], ["Type", reg.regType]].map(([k, v]) => <div key={k}><dt className="text-mute">{k}</dt><dd className="font-medium">{v}</dd></div>)}</dl>
                    <p className="mt-4 border-t border-line pt-4 text-sm text-slate">Bookmark this page — the same link is in your email. Questions? {sg && <a className="font-semibold text-teal" href={waLink(sg.wa, `Assalam o Alaikum, about my MAARIF MUN payment ${reg.ref}.`)} target="_blank" rel="noopener noreferrer">Message {sg.name}</a>}</p>
                  </section>
                </aside>
              </div>
            )}
          </>
        )}
      </div>
    </main>
  );
}
