"use client";

import { delegateCategory } from "@/supabase/functions/_shared/eligibility";
import { useEffectEvent, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { committeeLabel, type Committee } from "@/lib/content";
import { useSite } from "@/lib/site";
import { callFn } from "@/lib/supabase";
import { SEAT_EVENT, type SeatEventDetail } from "./Committees";
import { Logo, SectionHead, waLink, WhatsAppIcon } from "./ui";

type Form = { observer: boolean; name: string; email: string; whatsapp: string; institution: string; category: string; regType: string; age: string; committee: string; seat: string; experience: string };
const EMPTY: Form = { observer: false, name: "", email: "", whatsapp: "", institution: "", category: "", regType: "", age: "", committee: "", seat: "", experience: "" };
type Errors = Partial<Record<keyof Form, string>>;

/** Committees a category may request: its own committees plus the Open Category ones. */
const allowed = (committees: Committee[], category: string) => committees.filter((c) => !category || c.category === "Open Category" || c.category === category);

function validate(f: Form): Errors {
  const e: Errors = {};
  if (f.name.trim().length < 3) e.name = "Please enter your full name.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email.trim())) e.email = "Please enter a valid email address.";
  const d = f.whatsapp.replace(/\D/g, "");
  if (d.length < 10 || d.length > 15) e.whatsapp = "Please enter a WhatsApp number with country code, e.g. +92 3XX XXXXXXX.";
  if (f.institution.trim().length < 2) e.institution = "Please enter your school, college or university.";
  if (!f.observer && !delegateCategory(Number(f.age))) e.age = "Delegates must be aged 12 to 22. Enter your age in whole years.";
  if (!["School Delegate", "Private Delegate"].includes(f.regType)) e.regType = "Please select a registration type.";
  if (f.observer && (!/^[1-9]\d{0,2}$/.test(f.age) || Number(f.age) > 120)) e.age = "Enter your age in whole years (1–120).";
  if (!f.observer && !f.committee) e.committee = "Please select a committee.";
  if (!f.observer && !f.seat) e.seat = "Please select a country or portfolio.";
  return e;
}

type Status = { k: "idle" } | { k: "sending" } | { k: "error"; msg: string };

export default function Registration() {
  const { content: { secretariat, committees, categories, conference, registrationSteps, allocationPolicy, texts, sections }, settings, refreshSeats } = useSite();
  const [f, setF] = useState<Form>(EMPTY);
  const [errors, setErrors] = useState<Errors>({});
  const [tried, setTried] = useState(false);
  const [status, setStatus] = useState<Status>({ k: "idle" });
  const [notice, setNotice] = useState("");
  const [bot, setBot] = useState("");
  const summary = useRef<HTMLDivElement>(null);
  const router = useRouter();

  const committee = committees.find((c) => c.id === f.committee);
  const openSeats = useMemo(() => committee?.seats.filter((s) => (s.status ?? "available") === "available") ?? [], [committee]);
  const held = committee?.seats.filter((s) => s.status === "pending").length ?? 0;

  const update = (patch: Partial<Form>) => {
    const next = { ...f, ...patch };
    next.category = next.observer ? "" : delegateCategory(Number(next.age));
    if (next.committee && !allowed(committees, next.category).some((c) => c.id === next.committee)) {
      next.committee = "";
      next.seat = "";
      setNotice("That committee is outside your age group. Please choose another committee.");
    } else if (patch.committee !== undefined) {
      setNotice("");
    }
    if (patch.committee !== undefined && patch.committee !== f.committee) next.seat = patch.seat ?? "";
    setF(next);
    if (tried) setErrors(validate(next));
  };

  // Seat chosen in the committee matrix, or arriving from ?committee=UNSC&country=Pakistan
  const apply = useEffectEvent((id: string, seatName: string) => {
    const c = committees.find((x) => x.id === id.toUpperCase());
    if (!c) return;
    const category = delegateCategory(Number(f.age));
    if (category && c.category !== "Open Category" && c.category !== category) {
      setNotice(`${c.id} is outside your age group. Please choose another committee.`);
      return;
    }
    const seat = c.seats.find((s) => s.name.toLowerCase() === seatName.toLowerCase());
    const available = seat && (seat.status ?? "available") === "available";
    update({ observer: false, committee: c.id, seat: available ? seat.name : "" });
    if (seat) setNotice(available ? `${seat.name} selected in ${c.id}. Complete your details below to request it.` : `${seat.name} is unavailable. Please pick another open seat.`);
  });
  useEffect(() => {
    const onSeat = (e: Event) => { const d = (e as CustomEvent<SeatEventDetail>).detail; apply(d.committee, d.seat); };
    window.addEventListener(SEAT_EVENT, onSeat);
    const p = new URLSearchParams(window.location.search);
    const raf = p.get("committee") ? requestAnimationFrame(() => apply(p.get("committee") ?? "", p.get("country") ?? "")) : 0;
    return () => { window.removeEventListener(SEAT_EVENT, onSeat); cancelAnimationFrame(raf); };
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    const v = validate(f);
    setErrors(v);
    if (Object.keys(v).length) { requestAnimationFrame(() => summary.current?.focus()); return; }
    if (bot) return;
    setStatus({ k: "sending" });
    const r = await callFn<{ ref: string; token: string }>("register", {
      ...f, age: Number(f.age),
      regType: f.regType, fullName: f.name, botcheck: bot,
    });
    if (r.ok) {
      router.push(`/pay/#ref=${encodeURIComponent(r.ref)}&t=${r.token}`);
      return;
    }
    if (r.code === "seat_taken") { await refreshSeats(); setF((p) => ({ ...p, seat: "" })); }
    setStatus({ k: "error", msg: r.error });
  };

  const err = (k: keyof Form) => errors[k] ? <span id={`reg-${k}-err`} className="mt-1.5 block text-sm text-[#c0392b]">{errors[k]}</span> : null;
  const a11y = (k: keyof Form) => ({ id: `reg-${k}`, "aria-invalid": !!errors[k], "aria-describedby": errors[k] ? `reg-${k}-err` : undefined });
  const count = Object.keys(errors).length;

  const pass = f;
  const passCommittee = committees.find((c) => c.id === pass.committee);
  const rateType = f.regType === "Private Delegate" ? "private" : "school";
  const baseFee = f.observer && f.regType
    ? settings.observerFees[rateType === "school" ? "maarif" : "nonMaarif"]
    : f.category && f.regType ? (settings.pricing.rates[f.category]?.[rateType] ?? settings.fees[f.category]) : undefined;
  const earlyBird = settings.pricing.earlyBird;
  const cutoff = earlyBird.cutoffAt ? Date.parse(earlyBird.cutoffAt) : Number.NaN;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const earlyBirdActive = earlyBird.enabled && Number.isFinite(cutoff) && now <= cutoff;
  const discount = earlyBirdActive && typeof baseFee === "number"
    ? earlyBird.discountType === "fixed"
      ? Math.max(0, earlyBird.discountValue)
      : Math.max(0, baseFee * Math.min(100, earlyBird.discountValue) / 100)
    : 0;
  const fee = typeof baseFee === "number" ? Math.max(0, Math.round((baseFee - discount) * 100) / 100) : undefined;
  if (!sections.register) return null;

  return (
    <section id="register" className="bg-white py-24 md:py-32" aria-labelledby="reg-title">
      <div className="wrap">
        <SectionHead id="reg-title" title={f.observer ? "Observer registration" : texts.registerTitle} lede={f.observer ? "Attend committee debates as an audience member. Observers do not represent a country, speak in debate or vote." : texts.registerLede} />

        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-teal-l p-5">
          <p className="text-teal-d"><strong>Each campus may send up to two delegations via WhatsApp only.</strong> Individual and private delegates register here without a campus quota. Observers can also use this form.</p>
          <a className="btn btn-teal" href={waLink(secretariat[0]?.wa ?? "", "Assalam o Alaikum. I would like to register for MAARIF MUN. Institution and campus: ___. Number of delegations (1 or 2): ___. Please share the liaison pack.")} target="_blank" rel="noopener noreferrer">
            <WhatsAppIcon /> Register a delegation on WhatsApp
          </a>
        </div>

        {settings.registrationOpen && (
          <fieldset className="mt-8">
            <legend className="mb-3 text-lg font-semibold">How would you like to attend?</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              {[false, true].map((observer) => (
                <label key={String(observer)} className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-5 ${f.observer === observer ? "border-teal bg-teal-l" : "border-line"}`}>
                  <input type="radio" name="participation" className="mt-1 accent-teal" checked={f.observer === observer}
                    onChange={() => {
                      update({ observer, committee: "", seat: "", category: "", experience: "" });
                      setNotice(""); setStatus({ k: "idle" });
                    }} />
                  <span><strong>{observer ? "Observer" : "Delegate"}</strong>
                    <span className="mt-1 block text-sm text-slate">{observer ? "Watch the debates without taking a committee seat." : "Choose a committee and represent a country or portfolio."}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        )}

        <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,0.65fr)] lg:gap-10">
          <div className="rounded-3xl border border-line p-6 md:p-10">
            {!settings.registrationOpen ? (
              <div className="py-10 text-center">
                <p className="text-2xl font-semibold tracking-tight">Online registration is currently closed</p>
                <p className="mt-2 text-slate">For delegate or observer enquiries, please contact the Secretariat.</p>
                {secretariat[0]?.wa && (
                  <a className="btn btn-teal mt-5" href={waLink(secretariat[0].wa, "Assalam o Alaikum. I would like to enquire about delegate or observer registration for MAARIF MUN.")} target="_blank" rel="noopener noreferrer">
                    <WhatsAppIcon /> Ask about registration
                  </a>
                )}
              </div>
            ) : (
              <form noValidate onSubmit={submit}>
                <div ref={summary} tabIndex={-1} className="outline-none" aria-live="assertive">
                  {tried && count > 0 && <p className="mb-6 rounded-xl bg-[#fdecea] px-4 py-3 text-sm text-[#a5281b]">Please complete {count === 1 ? "the highlighted field" : `the ${count} highlighted fields`}.</p>}
                </div>
                {notice && <p className="mb-6 rounded-xl bg-teal-l px-4 py-3 text-sm text-teal-d" aria-live="polite">{notice}</p>}

                <fieldset className="grid gap-5 sm:grid-cols-2">
                  <legend className="mb-5 text-lg font-semibold tracking-tight">Your details</legend>
                  <label><span className="text-sm font-medium">Full name</span>
                    <input {...a11y("name")} className="field mt-1.5" autoComplete="name" value={f.name} onChange={(e) => update({ name: e.target.value })} />{err("name")}</label>
                  <label><span className="text-sm font-medium">Age (years)</span>
                    <input {...a11y("age")} className="field mt-1.5" type="number" min={f.observer ? 1 : 12} max={f.observer ? 120 : 22} step="1" inputMode="numeric" required value={f.age} onChange={(e) => update({ age: e.target.value })} />{err("age")}</label>
                  <label><span className="text-sm font-medium">Email address</span>
                    <input {...a11y("email")} className="field mt-1.5" type="email" inputMode="email" autoComplete="email" value={f.email} onChange={(e) => update({ email: e.target.value })} />{err("email")}</label>
                  <label><span className="text-sm font-medium">WhatsApp number</span>
                    <input {...a11y("whatsapp")} className="field mt-1.5" type="tel" inputMode="tel" autoComplete="tel" placeholder="+92 3XX XXXXXXX" value={f.whatsapp} onChange={(e) => update({ whatsapp: e.target.value })} />{err("whatsapp")}</label>
                  <label className="sm:col-span-2"><span className="text-sm font-medium">{f.observer ? "Observer affiliation" : "Registration type"}</span>
                    <select {...a11y("regType")} className="field mt-1.5" value={f.regType} onChange={(e) => update({ regType: e.target.value })}>
                      <option value="">Select a registration type</option>
                      <option value="School Delegate">{f.observer ? "Maarif observer" : "Maarif school delegate"}</option>
                      <option value="Private Delegate">{f.observer ? "Non-Maarif observer" : "Private / independent delegate"}</option>
                    </select>{err("regType")}
                    {f.regType === "School Delegate" && <span className="mt-1.5 block text-sm text-mute">This rate is only for participants from a Maarif school.</span>}</label>
                  <label className="sm:col-span-2"><span className="text-sm font-medium">School, college or university</span>
                    <input {...a11y("institution")} className="field mt-1.5" autoComplete="organization" placeholder={f.regType === "Private Delegate" ? "Enter Independent if unaffiliated" : ""} value={f.institution} onChange={(e) => update({ institution: e.target.value })} />{err("institution")}</label>
                </fieldset>

                {!f.observer && <>
                <fieldset className="mt-10 grid gap-5 sm:grid-cols-2">
                  <legend className="mb-5 text-lg font-semibold tracking-tight">Placement</legend>
                  <div className="sm:col-span-2">
                    <span className="text-sm font-medium">Category by age</span>
                    <p className="mt-1.5 text-teal-d" aria-live="polite">
                      {categories.filter((c) => !f.category || c.id === f.category).map((c) => `${c.name} (${c.range})`).join(" · ")}
                    </p>
                  </div>
                  <label className="sm:col-span-2"><span className="text-sm font-medium">Committee</span>
                    <select {...a11y("committee")} className="field mt-1.5" value={f.committee} onChange={(e) => update({ committee: e.target.value })}>
                      <option value="">Select a committee</option>
                      {allowed(committees, f.category).map((c) => <option key={c.id} value={c.id}>{committeeLabel(c)}{c.category === "Open Category" ? " · Open" : ""}</option>)}
                    </select>
                    {err("committee") ?? (f.category && <span className="mt-1.5 block text-sm text-mute">Showing committees open to the {f.category.replace(" Category", "")} category.</span>)}</label>
                  <label className="sm:col-span-2"><span className="text-sm font-medium">Country or portfolio</span>
                    <select {...a11y("seat")} className="field mt-1.5" disabled={!committee} value={f.seat} onChange={(e) => update({ seat: e.target.value })}>
                      <option value="">{committee ? "Select an open seat" : "Select a committee first"}</option>
                      {openSeats.map((s) => <option key={s.name} value={s.name}>{s.name}{s.state ? ` — ${s.state}` : ""}</option>)}
                    </select>
                    {err("seat") ?? (committee && <span className="mt-1.5 block text-sm text-mute">{committee.id}: {openSeats.length} seats open{held ? ` · ${held} on hold` : ""}. Taken seats are hidden.</span>)}</label>
                </fieldset>

                <fieldset className="mt-10">
                  <legend className="mb-5 text-lg font-semibold tracking-tight">Experience <span className="text-sm font-normal text-mute">(optional)</span></legend>
                  <label className="block"><span className="text-sm font-medium">Past MUN experience</span>
                    <textarea maxLength={1984} className="field mt-1.5 min-h-28 resize-y" placeholder="Previous conferences, committees or awards." value={f.experience} onChange={(e) => update({ experience: e.target.value })} /></label>
                </fieldset>

                </>}
                <input type="text" name="botcheck" value={bot} onChange={(e) => setBot(e.target.value)} className="hidden" tabIndex={-1} autoComplete="off" aria-hidden="true" />
                {status.k === "error" && <p role="alert" className="mt-8 rounded-xl bg-[#fdecea] px-4 py-3 text-sm text-[#a5281b]">{status.msg}</p>}

                <div className="mt-10 flex flex-col gap-4 border-t border-line pt-8 sm:flex-row sm:items-center sm:justify-between">
                  <p className="max-w-sm text-sm leading-relaxed text-mute">{f.observer && f.regType && !baseFee ? "Observer pricing is unavailable. Contact the Secretariat. " : fee !== undefined ? <>Registration fee: {discount > 0 && <span className="mr-1 text-mute line-through">{settings.currency} {baseFee?.toLocaleString("en-US")}</span>}<span className="font-semibold text-ink">{settings.currency} {fee.toLocaleString("en-US")}</span>{discount > 0 && <span className="ml-1 text-teal-d">(early-bird discount applied)</span>}. </> : null}Next you&apos;ll see the payment page. Please pay within {settings.holdHours} hours.</p>
                  <button type="submit" disabled={status.k === "sending" || (f.observer && !!f.regType && !baseFee)} className="btn btn-teal min-w-52 disabled:opacity-70">
                    {status.k === "sending" && <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" aria-hidden="true" />}
                    {status.k === "sending" ? "Submitting…" : "Continue to payment"}
                  </button>
                </div>
              </form>
            )}
          </div>

          <aside className="space-y-6" aria-label="Pass preview and process">
            <div className="overflow-hidden rounded-3xl bg-navy text-white shadow-[0_30px_80px_-30px_rgba(11,30,71,0.6)]">
              <div className="flex items-center gap-3 border-b border-white/10 p-5">
                <Logo size={44} />
                <div>
                  <p className="font-semibold">MAARIF MUN</p>
                  <p className="text-xs text-white/60">{conference.edition} · {f.observer ? "Observer" : "Delegate"} pass</p>
                </div>
                <span className="ml-auto rounded-full bg-white/10 px-2.5 py-1 text-xs font-semibold text-white/70">Preview</span>
              </div>
              <div className="p-5">
                <p className={`text-2xl font-semibold tracking-tight ${pass.name ? "" : "text-white/40"}`}>{pass.name || "Your name"}</p>
                <p className={`mt-1 text-sm ${pass.institution ? "text-white/70" : "text-white/35"}`}>{pass.institution || "School, college or university"}</p>
                <dl className="mt-5 grid grid-cols-2 gap-4 text-sm">
                  {(f.observer ? [["Access", "Observer"], ["Affiliation", !f.regType ? "" : rateType === "school" ? "Maarif" : "Non-Maarif"]] : [["Committee", passCommittee?.id ?? ""], ["Seat", pass.seat], ["Category", pass.category.replace(" Category", "")], ["Ref ID", "On submission"]]).map(([k, v]) => (
                    <div key={k}><dt className="text-white/50">{k}</dt><dd className={`mt-0.5 font-medium ${v ? "" : "text-white/35"}`}>{v || "—"}</dd></div>
                  ))}
                </dl>
              </div>
              <div className="flex items-center justify-between bg-white/5 px-5 py-3 text-xs text-white/60">
                <span>{conference.dates}</span><span>Hayatabad Campus</span>
              </div>
            </div>

            {!f.observer && <ol className="rounded-3xl bg-mist p-6">
              {registrationSteps.map((s, i) => (
                <li key={s.title} className="flex gap-4 py-3">
                  <span className="tnum flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-sm font-semibold text-teal">{i + 1}</span>
                  <div><p className="font-semibold">{s.title}</p><p className="mt-0.5 text-sm leading-relaxed text-slate">{s.text}</p></div>
                </li>
              ))}
              <li className="mt-3 border-t border-line pt-4 text-sm leading-relaxed text-slate"><span className="font-semibold text-ink">Allocation policy.</span> {allocationPolicy}</li>
            </ol>}
          </aside>
        </div>
      </div>
    </section>
  );
}
