"use client";

import { useState } from "react";
import { emailError, mailDomainError, messageError, nameError, schoolError } from "@/supabase/functions/_shared/validate";
import { useSite } from "@/lib/site";
import { secureUrl } from "@/lib/content";
import { callFn, publicFile } from "@/lib/supabase";
import { CopyButton, SectionHead, waLink, WhatsAppIcon } from "./ui";

const DELEGATION = "School / University Delegation";
const TOPICS = ["Individual Registration", DELEGATION, "Payment Verification", "Committee & Study Guides", "Something else"];

type Status = { k: "idle" } | { k: "sending" } | { k: "sent" } | { k: "error"; msg: string };

export default function Contact() {
  const { content: { contactCopy, conference, replyTime, secretariat, texts, sections } } = useSite();
  const [mode, setMode] = useState<"whatsapp" | "email">("whatsapp");
  const [topic, setTopic] = useState(TOPICS[0]);
  const [to, setTo] = useState(0);
  const [name, setName] = useState("");
  const [school, setSchool] = useState("");
  const [email, setEmail] = useState("");
  const [replyEmail, setReplyEmail] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<Status>({ k: "idle" });
  const [bot, setBot] = useState("");

  const person = secretariat[to] ?? secretariat[0] ?? { name: "", wa: "", role: "", phone: "" };
  const text = `Assalam o Alaikum ${person.name}. I am writing about ${topic.toLowerCase()} for ${conference.name} ${conference.edition}.${name ? `\n\nName: ${name}` : ""}${school ? `\nSchool / University: ${school}` : ""}${replyEmail.trim() ? `\nEmail: ${replyEmail.trim()}` : ""}${msg ? `\n\n${msg}` : ""}`;

  const sendEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    const v: Record<string, string> = {};
    const checks = { name: nameError(name, false), email: emailError(email), school: school.trim() ? schoolError(school) : "", msg: messageError(msg) };
    for (const [k, message] of Object.entries(checks)) if (message) v[k] = message;
    setErr(v);
    if (Object.keys(v).length) return;
    if (bot) return;
    setStatus({ k: "sending" });
    const problem = await mailDomainError(email);
    if (problem) { setErr({ email: problem }); setStatus({ k: "idle" }); return; }
    const r = await callFn("contact", { name, email, school, topic, message: msg, botcheck: bot });
    if (r.ok) { setStatus({ k: "sent" }); setMsg(""); } else setStatus({ k: "error", msg: r.error });
  };

  if (!sections.contact) return null;
  return (
    <section id="contact" className="bg-mist py-14" aria-labelledby="con-title">
      <div className="wrap">
        <SectionHead id="con-title" title={texts.contactTitle} lede={texts.contactLede} />

        <div className="mt-12 grid gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
          <div className="space-y-3">
            {secretariat.map((p) => (
              <div key={p.wa} className="flex flex-wrap items-center gap-4 rounded-2xl bg-white p-5">
                {p.photo ?
                  // eslint-disable-next-line @next/next/no-img-element
                  <img alt="" src={publicFile(p.photo)} className="size-14 rounded-full object-cover" loading="lazy" /> :
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-navy text-[15px] font-semibold text-white" aria-hidden="true">
                  {p.name.split(" ").map((w) => w[0]).join("").slice(0, 2)}
                </span>}
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{p.name}</p>
                  <p className="text-sm text-slate">{p.role}</p>
                  <p className="tnum mt-0.5 text-sm text-mute">{p.phone}</p>
                  {p.email && !emailError(p.email) && (
                    <a className="mt-1 block text-sm font-medium text-teal hover:underline [overflow-wrap:anywhere]" href={`mailto:${encodeURIComponent(p.email.trim()).replace("%40", "@")}`}>{p.email.trim()}</a>
                  )}
                </div>
                <div className="flex w-full gap-2 sm:w-auto">
                  <CopyButton value={p.phone} className="flex-1 rounded-full border border-line px-4 py-2 text-sm font-medium hover:border-ink sm:flex-none" />
                  <a href={`https://wa.me/${p.wa}`} target="_blank" rel="noopener noreferrer" className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-teal px-4 py-2 text-sm font-semibold text-white hover:bg-teal-d sm:flex-none">
                    <WhatsAppIcon /> Chat
                  </a>
                </div>
              </div>
            ))}
            <div className="rounded-2xl bg-white p-5">
              <p className="text-sm text-mute">{contactCopy.venue}</p>
              <p className="mt-1 font-semibold">{conference.host}</p>
              <p className="mt-1 text-[15px] leading-relaxed text-slate">{conference.address}</p>
              <a href={secureUrl(conference.mapsUrl)||undefined} target="_blank" rel="noopener noreferrer" className="mt-4 inline-block text-[15px] font-semibold text-teal hover:underline">{contactCopy.map}</a>
            </div>
            <p className="px-1 text-sm text-mute">{contactCopy.reply}: {replyTime}</p>
          </div>

          <div className="rounded-3xl bg-white p-6 md:p-8">
            <div role="tablist" aria-label="How to contact" className="inline-flex rounded-full bg-mist p-1">
              {(["whatsapp", "email"] as const).map((m) => (
                <button key={m} role="tab" aria-selected={mode === m} onClick={() => { if (m === "email" && topic === DELEGATION) setTopic(TOPICS[0]); setErr({}); setMode(m); setStatus({ k: "idle" }); }} className={`rounded-full px-5 py-2 text-sm font-semibold transition-colors ${mode === m ? "bg-white text-ink shadow-sm" : "text-slate"}`}>
                  {m === "whatsapp" ? "WhatsApp" : "Email"}
                </button>
              ))}
            </div>

            {status.k === "sent" && mode === "email" ? (
              <div className="mt-8" role="status">
                <p className="text-2xl font-semibold tracking-tight">{contactCopy.sent}</p>
                <p className="mt-2 text-slate">The Secretariat has received your email and will reply to {email}.</p>
                <button type="button" onClick={() => setStatus({ k: "idle" })} className="btn btn-line mt-6">Send another message</button>
              </div>
            ) : (
              <form className="mt-6 grid gap-4 sm:grid-cols-2" noValidate onSubmit={mode === "email" ? sendEmail : (e) => { e.preventDefault();
                const problem = replyEmail.trim() && emailError(replyEmail);
                if (problem) { setErr({ replyEmail: problem }); return; }
                window.open(waLink(person.wa, text), "_blank", "noopener"); }}>
                <label className="sm:col-span-2">
                  <span className="text-sm font-medium">Topic</span>
                  <select className="field mt-1.5" value={topic} onChange={(e) => setTopic(e.target.value)}>{TOPICS.filter((t) => mode === "whatsapp" || t !== DELEGATION).map((t) => <option key={t}>{t}</option>)}</select>
                </label>
                {mode === "whatsapp" && (
                  <label className="sm:col-span-2">
                    <span className="text-sm font-medium">Send to</span>
                    <select className="field mt-1.5" value={to} onChange={(e) => setTo(Number(e.target.value))}>
                      {secretariat.map((p, i) => <option key={p.wa} value={i}>{p.name} — {p.role}</option>)}
                    </select>
                  </label>
                )}
                <label>
                  <span className="text-sm font-medium">Your name</span>
                  <input className="field mt-1.5" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" aria-invalid={!!err.name} />
                  {err.name && <span className="mt-1 block text-sm text-[#c0392b]">{err.name}</span>}
                </label>
                <label>
                  <span className="text-sm font-medium">School / University</span>
                  <input className="field mt-1.5" value={school} onChange={(e) => setSchool(e.target.value)} autoComplete="organization" aria-invalid={!!err.school} />
                  {err.school && <span className="mt-1 block text-sm text-[#c0392b]">{err.school}</span>}
                </label>
                {mode === "email" ? (
                  <label className="sm:col-span-2">
                    <span className="text-sm font-medium">Your email</span>
                    <input className="field mt-1.5" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" aria-invalid={!!err.email} />
                    {err.email && <span className="mt-1 block text-sm text-[#c0392b]">{err.email}</span>}
                  </label>
                ) : (
                  <label className="sm:col-span-2">
                    <span className="text-sm font-medium">Your email (optional)</span>
                    <input className="field mt-1.5" type="email" value={replyEmail} onChange={(e) => { setReplyEmail(e.target.value); setErr({}); }} autoComplete="email" aria-invalid={!!err.replyEmail} />
                    {err.replyEmail && <span role="alert" className="mt-1 block text-sm text-[#c0392b]">{err.replyEmail}</span>}
                  </label>
                )}
                <label className="sm:col-span-2">
                  <span className="text-sm font-medium">Message {mode === "whatsapp" && <span className="font-normal text-mute">(optional)</span>}</span>
                  <textarea className="field mt-1.5 min-h-28 resize-y" value={msg} onChange={(e) => setMsg(e.target.value)} aria-invalid={!!err.msg} />
                  {err.msg && <span className="mt-1 block text-sm text-[#c0392b]">{err.msg}</span>}
                </label>
                <input type="text" value={bot} onChange={(e) => setBot(e.target.value)} tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" name="botcheck" />
                {mode === "whatsapp" && (
                  <div className="rounded-xl bg-mist p-4 text-sm leading-relaxed text-slate sm:col-span-2">
                    <p className="mb-1.5 text-xs font-medium text-mute">Preview</p>
                    <p className="whitespace-pre-line">{text}</p>
                  </div>
                )}
                {status.k === "error" && <p role="alert" className="rounded-xl bg-[#fdecea] px-4 py-3 text-sm text-[#a5281b] sm:col-span-2">{status.msg}</p>}
                <div className="sm:col-span-2">
                  <button type="submit" disabled={status.k === "sending"} className="btn btn-teal w-full sm:w-auto">
                    {mode === "whatsapp" ? (<><WhatsAppIcon /> Open WhatsApp chat</>) : status.k === "sending" ? "Sending…" : "Send email"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
