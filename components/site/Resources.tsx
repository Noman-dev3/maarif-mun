"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useEffect } from "react";
import { useSite } from "@/lib/site";
import { publicFile } from "@/lib/supabase";
import { discountedFee } from "@/supabase/functions/_shared/eligibility";
import { SectionHead, waLink, WhatsAppIcon } from "./ui";

export function PolicyLink({ kind }: { kind: "conduct" | "refund" }) {
  const [opened, setOpened] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const { content: { policies, conference } } = useSite();
  const title = kind === "conduct" ? "Code of Conduct" : "Refund & Cancellation Policy";
  return <>
    <button type="button" className="text-left font-semibold text-teal-d underline underline-offset-4" onClick={() => { setOpened(true); dialog.current?.showModal(); }}>{title}</button>
    <dialog ref={dialog} aria-label={title} className="m-auto max-h-[82dvh] w-[92vw] max-w-2xl overflow-auto rounded-2xl bg-white text-ink backdrop:bg-navy/65">
      <div className="sticky top-0 flex items-center justify-between gap-3 border-b border-line bg-white p-5">
        <h3 className="text-lg font-semibold">{title}</h3>
        <button type="button" className="rounded-full bg-mist px-4 py-2" onClick={() => dialog.current?.close()}>Close</button>
      </div>
      {opened && <div className="p-6 text-left text-[15px] leading-relaxed">
        <p className="mb-4 font-semibold">{conference.name} · {conference.dates}</p>
        <p className="whitespace-pre-line">{policies[kind]}</p>
        <a className="btn btn-line mt-6" download={title + ".txt"} href={"data:text/plain;charset=utf-8," + encodeURIComponent([conference.name, conference.dates, title, policies[kind]].join("\n\n"))}>Download text</a>
      </div>}
    </dialog>
  </>;
}

export function Fees() {
  const { settings, content: { texts, sections, secretariat } } = useSite();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const rates = settings.pricing.rates.Delegate;
  const fees = [rates?.school, rates?.private, settings.observerFees.maarif, settings.observerFees.nonMaarif];
  return <section id="eligibility" className="wrap py-14">
    {sections.eligibility && <>
      <SectionHead title={texts.eligibilityTitle} lede={texts.eligibilityLede} />
      <dl className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {["Maarif delegate", "Private delegate", "Maarif observer", "Other observer"].map((label,i) => {
          const base = fees[i];
          const fee = base ? discountedFee(base, settings.pricing.earlyBird, now) : null;
          return <div key={label} className="rounded-2xl bg-mist p-4 md:p-6">
            <dt className="text-sm text-slate">{label}</dt>
            <dd className="mt-2 font-semibold text-navy md:text-xl">{fee === null ? "—" : settings.currency + " " + fee.toLocaleString("en-US")}</dd>
            {fee !== null && fee < (base ?? 0) && <dd className="mt-1 text-xs text-teal-d">Early bird</dd>}
          </div>;
        })}
      </dl>
    </>}
    {sections.advisers && secretariat[0]?.wa && <div className="mt-6 flex flex-wrap items-center justify-between gap-5 rounded-2xl border border-line p-6">
      <div className="max-w-2xl"><h3 className="font-semibold">{texts.advisersTitle}</h3><p className="mt-2 text-sm leading-relaxed text-slate">{texts.advisersLede}</p></div>
      <a className="btn btn-teal" href={waLink(secretariat[0].wa,"I would like to register a delegation. Institution and campus: ___ . Number of delegations (1 or 2): ___ .")} target="_blank" rel="noopener noreferrer"><WhatsAppIcon />{texts.advisersCta}</a>
    </div>}
  </section>;
}

function TrackRegistration() {
  const router = useRouter();
  const [error,setError] = useState(false);
  return <details className="mt-5 border-t border-line pt-4">
    <summary className="cursor-pointer font-semibold text-teal-d">Track my registration</summary>
    <p className="my-3 text-sm">Open the private payment link in your registration email or paste it here. Your reference alone cannot open your record.</p>
    <form onSubmit={event=>{
      event.preventDefault();
      const field = event.currentTarget.elements.namedItem("link") as HTMLInputElement;
      try {
        const url = new URL(field.value.trim());
        const params = new URLSearchParams(url.hash.slice(1) || url.search);
        const ref = params.get("ref"), token = params.get("t");
        if (url.protocol === "https:" && ["maarifmun.org","www.maarifmun.org","maarif-mun.vercel.app"].includes(url.hostname) &&
          /^\/pay\/?$/.test(url.pathname) && ref && token && /^[a-f0-9]{64}$/.test(token)) {
          field.value = "";
          router.push("/pay/#"+new URLSearchParams({ref,t:token}).toString());
          return;
        }
      } catch { /* show the same message for incomplete links */ }
      setError(true);
    }}>
      <input name="link" required type="password" autoComplete="off" className="field" aria-label="Private registration link" placeholder="Private payment link" />
      <button className="btn btn-teal mt-3" type="submit">View status</button>
      {error && <p role="alert" className="mt-2">Paste the complete MAARIF MUN payment link from your email.</p>}
    </form>
  </details>;
}

export function Resources() {
  const { content: { resources, committees, disciplines } } = useSite();
  const files = [["Rules of Procedure", resources.rulesPdf],["Delegate Handbook",resources.handbookPdf],["Parental Consent Form",resources.consentPdf], ...committees.map(c=>[c.id+" study guide",c.guidePdf || c.guideUrl || ""])];
  return <section id="resources" className="wrap py-14">
    <SectionHead title="Delegate resources" />
    <div className="mt-6 grid gap-4 sm:grid-cols-2">
      <div className="rounded-2xl bg-mist p-6"><h3 className="mb-4 font-semibold">Conference policies</h3>
        <div className="flex flex-col items-start gap-4"><PolicyLink kind="conduct"/><PolicyLink kind="refund"/></div>
      </div>
      <div className="rounded-2xl border border-line p-6">
        <details><summary className="cursor-pointer font-semibold">Delegate handbook &amp; judging criteria</summary>
          {disciplines.map(d=><p key={d.title} className="mt-3 text-sm leading-relaxed"><strong>{d.title}</strong> — {d.text}</p>)}
        </details>
        {files.some(([,url])=>url) ? files.map(([name,url])=>url && <a key={name} href={publicFile(url)} target="_blank" rel="noopener noreferrer" className="mt-3 block text-teal-d underline">{name}</a>) : <p className="mt-3 text-sm text-slate">Study guides will appear here when published.</p>}
        <TrackRegistration />
      </div>
    </div>
  </section>;
}
