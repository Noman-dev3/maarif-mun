"use client";

import { affiliationError, registrationInstitution, institutionName } from "@/lib/institution";
import {passColour,contrast} from "@/supabase/functions/_shared/passStyle";
import Institutional from "./Institutional";
import AmbassadorCode from "./AmbassadorCode";
import { eligibleAge, discountedFee, policySnapshot } from "@/supabase/functions/_shared/eligibility";
import { emailError, mailDomainError, nameError, phoneError, studentNumberError, schoolError } from "@/supabase/functions/_shared/validate";
import { useEffectEvent, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { committeeLabel, individualSeat, seatDisplayName, compareSeatNames } from "@/lib/content";
import { useSite } from "@/lib/site";
import { callFn } from "@/lib/supabase";
import { SEAT_EVENT, type SeatEventDetail } from "./Committees";
import { PolicyLink } from "./Resources";
import { Logo, SectionHead, WhatsAppIcon, waLink } from "./ui";

type Form = { observer: boolean; name: string; email: string; whatsapp: string; institution: string; studentNumber: string; conductAccepted: boolean; refundAccepted: boolean; regType: string; age: string; committee: string; seat: string; secondChoice: string; experience: string };
const EMPTY: Form = { observer: false, name: "", email: "", whatsapp: "", institution: "", studentNumber: "", conductAccepted: false, refundAccepted: false, regType: "", age: "", committee: "", seat: "", secondChoice: "", experience: "" };
type Errors = Partial<Record<keyof Form, string>>;

function validate(f: Form): Errors {
  const e: Errors = {};
  const checks: [keyof Form, string][] = [["name", nameError(f.name)], ["email", emailError(f.email)], ["whatsapp", phoneError(f.whatsapp)], ["institution", affiliationError(f.institution, f.regType === "School Delegate", schoolError)]];
  if (f.regType === "School Delegate") checks.push(["studentNumber", studentNumberError(f.studentNumber)]);
  for (const [k, message] of checks) if (message) e[k] = message;
  if (!eligibleAge(Number(f.age))) e.age = "Enter your age in whole years from 12 to 20.";
  if (!f.conductAccepted) e.conductAccepted = "Please agree to the Code of Conduct.";
  if (!f.refundAccepted) e.refundAccepted = "Please accept the refund policy.";
  if (!["School Delegate", "Private Delegate"].includes(f.regType)) e.regType = "Please select a registration type.";
  if (!f.observer && !f.committee) e.committee = "Please select a committee.";
  if (!f.observer && !f.seat) e.seat = "Please select your first choice.";
  if(!f.observer && f.secondChoice && f.secondChoice===f.seat)e.secondChoice="Choose a different second choice.";
  return e;
}

type Status = { k: "idle" } | { k: "sending" } | { k: "error"; msg: string };

export default function Registration() {
  const { content: { committees, secretariat, policies, conference, passDesign, registrationSteps, allocationPolicy, texts, sections, institutional,participation:copy }, settings, live, loaded, seatReady,refreshSeats } = useSite();
  const [f, setF] = useState<Form>(EMPTY);
  const [firstName,setFirstName]=useState(""); const [lastName,setLastName]=useState("");
  const [ambassadorCode,setAmbassadorCode]=useState("");
  const [step,setStep]=useState(1);
  const [errors, setErrors] = useState<Errors>({});
  const [tried, setTried] = useState(false);
  const [status, setStatus] = useState<Status>({ k: "idle" });
  const [notice, setNotice] = useState("");
  const [bot, setBot] = useState("");
  // Set once the server has emailed a code to this address.
  const [verify, setVerify] = useState<{ email: string; note: string } | null>(null);
  const [code, setCode] = useState("");
  const codeField = useRef<HTMLInputElement>(null);
  const summary = useRef<HTMLDivElement>(null);
  const [group,setGroup]=useState(false);
  const router = useRouter();

  const committee = committees.find((c) => c.id === f.committee);
  const openSeats = useMemo(() => committee?.seats.filter(individualSeat).sort((a, b) => compareSeatNames(committee?.id ?? "", a.name, b.name)) ?? [], [committee]);

  const update = (patch: Partial<Form>) => {
    const next = { ...f, ...patch };
    if (patch.committee !== undefined) setNotice("");
    if (patch.committee !== undefined && patch.committee !== f.committee) {next.seat = patch.seat ?? "";next.secondChoice="";}
    if(next.seat===next.secondChoice||next.observer)next.secondChoice="";
    if (next.regType !== "School Delegate") next.studentNumber = "";
    if (patch.regType !== undefined && patch.regType !== f.regType && (f.regType || patch.regType === "School Delegate")) next.institution = "";
    setF(next);
    if (patch.email !== undefined) { setVerify(null); setCode(""); }
    if (tried) setErrors(validate(next));
  };

  // Seat chosen in the committee matrix, or arriving from ?committee=UNSC&country=Pakistan
  const apply = useEffectEvent((id: string, seatName: string) => {
    const c = committees.find((x) => x.id === id.toUpperCase());
    if (!c) return;
    const seat = c.seats.find((s) => s.name.toLowerCase() === seatName.toLowerCase());
    const available = seat && individualSeat(seat);
    setGroup(false);setStep(1);update({ observer: false, committee: c.id, seat: available ? seat.name : "" });
    if (seat) setNotice(available ? `${seat.name} selected in ${c.id}. Complete your details below to request it.` : seat.delegationOnly && seat.status === "available" ? `${seat.name} is reserved for delegations. Choose another seat or register a delegation.` : `${seat.name} is unavailable. Please pick another open seat.`);
  });
  useEffect(() => {
    const onSeat = (e: Event) => { const d = (e as CustomEvent<SeatEventDetail>).detail; apply(d.committee, d.seat); };
    window.addEventListener(SEAT_EVENT, onSeat);
    const p = new URLSearchParams(window.location.search);
    setAmbassadorCode(p.get("code")?.slice(0,80)??"");
    if(p.get("type")==="delegation")setGroup(true);
    const raf = p.get("committee") ? requestAnimationFrame(() => apply(p.get("committee") ?? "", p.get("country") ?? "")) : 0;
    return () => { window.removeEventListener(SEAT_EVENT, onSeat); cancelAnimationFrame(raf); };
  }, []);

  const submit = async (e?: React.FormEvent, newCode = false) => {
    e?.preventDefault();
    setTried(true);
    const v = validate(f);
    if(!firstName.trim()||!lastName.trim())v.name="Enter both first and last name.";
    if (!f.observer && f.seat && (!seatReady || !openSeats.some(s=>s.name===f.seat))) v.seat="Check availability and choose an open seat.";
    setErrors(v);
    if (Object.keys(v).length) { setStep(Object.keys(v).some(k=>["name","age","email","whatsapp","regType","institution","studentNumber"].includes(k))?1:Object.keys(v).some(k=>["committee","seat","secondChoice"].includes(k))?2:3); requestAnimationFrame(() => summary.current?.focus()); return; }
    if (bot || status.k === "sending" || !baseFee) return;
    const emailCode = newCode ? "" : code.trim();
    if (verify && !newCode && !/^\d{6}$/.test(emailCode)) {
      setStatus({ k: "error", msg: "Enter the 6-digit code from your email." });
      codeField.current?.focus();
      return;
    }
    setStatus({ k: "sending" });
    if (!verify) {
      const problem = await mailDomainError(f.email);
      if (problem) { setErrors({ email: problem }); setStatus({ k: "idle" }); requestAnimationFrame(() => summary.current?.focus()); return; }
    }
    const r = await callFn<{ ref: string; token: string }>("register", {
      ...f, firstName, lastName, ambassadorCode: f.observer ? "" : ambassadorCode, institution: registrationInstitution(f.institution, f.regType === "School Delegate"), age: Number(f.age), policySnapshot: policySnapshot(policies),
      regType: f.regType, fullName: f.name, botcheck: bot, emailCode,
    });
    if (r.ok) {
      router.push(`/pay/#ref=${encodeURIComponent(r.ref)}&t=${r.token}`);
      return;
    }
    if (r.code === "verify_email") {
      if (!emailCode) {
        setVerify({ email: f.email.trim(), note: r.error }); setCode(""); setStatus({ k: "idle" });
        requestAnimationFrame(() => codeField.current?.focus());
        return;
      }
    } else if (r.code === "email_invalid") {
      setVerify(null); setErrors({ email: r.error });
    }
    if (r.code === "seat_taken") { await refreshSeats(); setF((p) => ({ ...p, seat: "" })); setStep(2); }
    setStatus({ k: "error", msg: r.error });
  };

  const nextStep = () => {
    const v=validate(f);
    if(!firstName.trim()||!lastName.trim())v.name="Enter both first and last name.";
    const keys = step===1?["name","age","email","whatsapp","regType","institution","studentNumber"]:["committee","seat","secondChoice"];
    const relevant=Object.fromEntries(Object.entries(v).filter(([k])=>keys.includes(k))) as Errors;
    if(step===2&&(!seatReady||!openSeats.some(s=>s.name===f.seat)))relevant.seat="Choose an available seat.";
    setTried(true);setErrors(relevant);
    if(Object.keys(relevant).length){requestAnimationFrame(()=>document.getElementById("reg-"+Object.keys(relevant)[0])?.focus());return;}
    setStep(step===1&&f.observer?3:step+1);setTried(false);
  };
  const err = (k: keyof Form) => errors[k] ? <span id={`reg-${k}-err`} className="mt-1.5 block text-sm text-[#c0392b]">{errors[k]}</span> : null;
  const a11y = (k: keyof Form) => ({ id: `reg-${k}`, "aria-invalid": !!errors[k], "aria-describedby": errors[k] ? `reg-${k}-err` : undefined });
  const count = Object.keys(errors).length;

  const maarif = f.regType === "School Delegate";
  const groupName = institutionName(f.institution);
  const pass = { ...f, institution: registrationInstitution(f.institution, maarif) };
  const accent = passColour(f.observer ? "Observer" : f.committee, passDesign.colours);
  const rateType = f.regType === "Private Delegate" ? "private" : "school";
  const baseFee = f.observer && f.regType
    ? settings.observerFees[rateType === "school" ? "maarif" : "nonMaarif"]
    : f.regType ? settings.pricing.rates.Delegate?.[rateType] : undefined;
  const earlyBird = settings.pricing.earlyBird;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const fee = baseFee ? discountedFee(baseFee, earlyBird, now) : undefined;
  const discount = (baseFee ?? 0) - (fee ?? 0);
  if (!sections.register) return null;

  return (
    <section id="register" className="bg-white py-14" aria-labelledby="reg-title">
      <div className="wrap">
        <SectionHead id="reg-title" title={group?institutional.title:f.observer ? copy.observerTitle : texts.registerTitle} lede={group?"Seven delegates. The lead can be one of them or a separate person. One payment.":f.observer ? copy.observerLede : texts.registerLede} />

        {(sections.eligibility || sections.advisers) && <a href="/#eligibility" className="mt-3 inline-block font-semibold text-teal-d underline">{copy.feesLink}</a>}
        {settings.registrationOpen && (
          <fieldset className="mt-8">
            <legend className="mb-3 text-lg font-semibold">{copy.prompt}</legend>
            <div className="grid gap-3 md:grid-cols-3">
              {[false, true].map((observer) => (
                <label key={String(observer)} className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-5 ${!group && f.observer === observer ? "border-teal bg-teal-l" : "border-line"}`}>
                  <input type="radio" name="participation" className="mt-1 accent-teal" checked={!group && f.observer === observer}
                    onChange={() => {
                      setGroup(false);setStep(1);update({ observer, committee: "", seat: "", experience: "", conductAccepted: false, refundAccepted: false });
                      setNotice(""); setStatus({ k: "idle" });
                    }} />
                  <span><strong>{observer ? copy.observer : copy.delegate}</strong>
                    <span className="mt-1 block text-sm text-slate">{observer ? copy.observerHelp : copy.delegateHelp}</span>
                  </span>
                </label>
              ))}
              <label className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-5 ${group?"border-teal bg-teal-l":"border-line"}`}><input className="mt-1 accent-teal" type="radio" name="participation" id="participation-delegation" checked={group} onChange={()=>setGroup(true)}/><span><strong>{institutional.label}</strong><span className="mt-1 block text-sm text-slate">{institutional.help}</span></span></label>
            </div>
          </fieldset>
        )}

        {group && settings.registrationOpen && live ? <Institutional now={now} ambassadorCode={ambassadorCode} setAmbassadorCode={setAmbassadorCode}/> : <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,0.65fr)] lg:gap-10">
          <div className="rounded-3xl border border-line p-6 md:p-10">
            {!loaded ? (
              <p className="py-10 text-center text-slate" role="status">Loading registration…</p>
            ) : !live ? (
              <div className="py-10 text-center">
                <p className="text-2xl font-semibold tracking-tight">Registration could not load</p>
                <p className="mt-2 text-slate">Check your connection and refresh the page.</p>{secretariat[0]?.wa&&<a className="btn btn-teal mt-4" href={waLink(secretariat[0].wa,"Registration assistance")} target="_blank" rel="noreferrer">WhatsApp assistance</a>}
              </div>
            ) : !settings.registrationOpen ? (
              <div className="py-10 text-center">
                <p className="text-2xl font-semibold tracking-tight">{copy.closed}</p>
                <p className="mt-2 text-slate">For delegate or observer enquiries, please contact the Secretariat.</p>
                {secretariat[0]?.wa && (
                  <a className="btn btn-teal mt-5" href={waLink(secretariat[0].wa, "Assalam o Alaikum. I would like to enquire about delegate or observer registration for MAARIF MUN.")} target="_blank" rel="noopener noreferrer">
                    <WhatsAppIcon /> Ask about registration
                  </a>
                )}
              </div>
            ) : (
              <form noValidate onSubmit={e=>{if(step<3){e.preventDefault();nextStep();}else void submit(e);}}>
                <p className="mb-4 text-sm font-semibold text-teal-d">Step {step} of 3 · {step===1?"Your details":step===2?"Committee & allocation":"Review & payment"}</p><p className="mb-4 text-xs text-slate">* Required fields</p>
                <div ref={summary} tabIndex={-1} className="outline-none" aria-live="assertive">
                  {tried && count > 0 && <p className="mb-6 rounded-xl bg-[#fdecea] px-4 py-3 text-sm text-[#a5281b]">Please complete {count === 1 ? "the highlighted field" : `the ${count} highlighted fields`}.</p>}
                </div>
                {notice && <p className="mb-6 rounded-xl bg-teal-l px-4 py-3 text-sm text-teal-d" aria-live="polite">{notice}</p>}

                <fieldset hidden={step!==1} className={step===1?"grid gap-5 sm:grid-cols-2":"hidden"}>
                  <legend className="mb-5 text-lg font-semibold tracking-tight">Your details</legend>
                  <label><span className="text-sm font-medium">First name *</span><input {...a11y("name")} name="given-name" className="field mt-1.5" autoComplete="given-name" required value={firstName} onChange={e=>{setFirstName(e.target.value);update({name:(e.target.value+" "+lastName).trim()})}}/>{err("name")}</label>
                  <label><span className="text-sm font-medium">Last name *</span><input name="family-name" className="field mt-1.5" autoComplete="family-name" required value={lastName} onChange={e=>{setLastName(e.target.value);update({name:(firstName+" "+e.target.value).trim()})}}/><span className="text-xs text-slate">As written on your official ID.</span></label>
                  <label><span className="text-sm font-medium">Age (12–20 years) *</span>
                    <input {...a11y("age")} className="field mt-1.5" type="number" min={12} max={20} step="1" inputMode="numeric" required value={f.age} onChange={(e) => update({ age: e.target.value })} />{err("age")}</label>
                  <label><span className="text-sm font-medium">Email address *</span>
                    <input {...a11y("email")} className="field mt-1.5" type="email" inputMode="email" autoComplete="email" value={f.email} onChange={(e) => update({ email: e.target.value })} />{err("email") ?? <span className="mt-1.5 block text-sm text-mute">Parents can use the same email for each child. We will email a six-digit verification code when you review and submit.</span>}</label>
                  <label><span className="text-sm font-medium">WhatsApp number *</span>
                    <input {...a11y("whatsapp")} className="field mt-1.5" type="tel" inputMode="tel" autoComplete="tel" placeholder="0300 1234567" value={f.whatsapp} onChange={(e) => update({ whatsapp: e.target.value })} />{err("whatsapp")}</label>
                  <label className="sm:col-span-2"><span className="text-sm font-medium">Are you a Maarif student? *</span>
                    <select {...a11y("regType")} className="field mt-1.5" value={f.regType} onChange={(e) => update({ regType: e.target.value })}>
                      <option value="">Select</option>
                      <option value="School Delegate">{f.observer ? "Maarif observer" : "Maarif school delegate"}</option>
                      <option value="Private Delegate">{f.observer ? "Non-Maarif observer" : "Private / independent delegate"}</option>
                    </select>{err("regType")}
                    {f.regType === "School Delegate" && <span className="mt-1.5 block text-sm text-mute">This rate is only for participants from a Maarif school.</span>}</label>
                  {f.regType === "School Delegate" && (
                    <label className="sm:col-span-2">
                      <span className="text-sm font-medium">Maarif student registration number (required)</span>
                      <input {...a11y("studentNumber")} className="field mt-1.5" type="text" autoComplete="off" spellCheck={false} required maxLength={64}
                        value={f.studentNumber} onChange={(e) => update({ studentNumber: e.target.value })} />
                      {err("studentNumber") ?? <span className="mt-1.5 block text-sm text-mute">Enter the number shown on your school record, including any leading zeros.</span>}
                    </label>
                  )}
                  <label className="sm:col-span-2"><span className="text-sm font-medium">{maarif ? "Campus (optional)" : "School, college or university"}</span>
                    <input {...a11y("institution")} className="field mt-1.5" autoComplete={maarif ? "off" : "organization"} required={!maarif} placeholder={maarif ? "e.g. Hayatabad or Abdara" : f.regType === "Private Delegate" ? "Enter Independent if unaffiliated" : ""} value={f.institution} onChange={(e) => update({ institution: e.target.value })} />{err("institution")}
                    {!maarif && groupName !== f.institution.trim() && <span className="mt-1 block text-sm text-mute">Institution group: {groupName}</span>}
                  </label>
                </fieldset>

                {!f.observer && <>
                <fieldset hidden={step!==2} className={step===2?"grid gap-5 sm:grid-cols-2":"hidden"}>
                  <legend className="mb-5 text-lg font-semibold tracking-tight">Committee and allocation</legend>
                  <label className="sm:col-span-2"><span className="text-sm font-medium">Committee *</span>
                    <select {...a11y("committee")} className="field mt-1.5" value={f.committee} onChange={(e) => update({ committee: e.target.value })}>
                      <option value="">Select a committee</option>
                      {committees.map((c) => <option key={c.id} value={c.id}>{committeeLabel(c)}</option>)}
                    </select>
                    {err("committee")}</label>
                  {allocationPolicy && <p className="text-sm text-slate sm:col-span-2">{allocationPolicy}</p>}
                  <label className="min-w-0 sm:col-span-2"><span className="text-sm font-medium">First Choice — country, team or role *</span>
                    <select {...a11y("seat")} className="field mt-1.5" disabled={!committee || !seatReady} value={openSeats.some(s=>s.name===f.seat)?f.seat:""} onChange={(e) => update({ seat: e.target.value })}>
                      <option value="">{committee ? "Select an open seat" : "Select a committee first"}</option>
                      {seatReady && openSeats.map((s) => <option key={s.name} value={s.name}>{seatDisplayName(committee?.id ?? "", s.name)}{committee?.id !== "PNA" && s.state ? ` — ${s.state}` : ""}</option>)}
                    </select>
                    {committee?.id === "PNA" && f.seat && <span className="mt-1.5 block whitespace-normal break-words text-sm font-medium">{seatDisplayName("PNA", f.seat)}</span>}
                    {!seatReady ? <button type="button" onClick={refreshSeats}>Check seat availability</button> : err("seat") ?? (committee && <span className="mt-1.5 block text-sm text-mute">Choose from the listed options.</span>)}</label>
                  <label className="min-w-0 sm:col-span-2"><span className="text-sm font-medium">Second Choice — optional</span>
                    <select {...a11y("secondChoice")} className="field mt-1.5" disabled={!committee||!seatReady||!f.seat} value={f.secondChoice} onChange={e=>update({secondChoice:e.target.value})}>
                      <option value="">No second choice</option>
                      {f.secondChoice&&!openSeats.some(s=>s.name===f.secondChoice)&&<option value={f.secondChoice}>{seatDisplayName(committee?.id??"",f.secondChoice)} (preference)</option>}
                      {openSeats.filter(s=>s.name!==f.seat).map(s=><option key={s.name} value={s.name}>{seatDisplayName(committee?.id??"",s.name)}</option>)}
                    </select>
                    {err("secondChoice")}
                    <span className="mt-1.5 block text-sm text-mute">Only your first choice is held. The second choice is a backup preference, not a reservation.</span>
                  </label>
                </fieldset>

                <fieldset hidden={step!==2} className={step===2?"mt-5":"hidden"}>
                  <legend className="mb-5 text-lg font-semibold tracking-tight">Experience <span className="text-sm font-normal text-mute">(optional)</span></legend>
                  <label className="block"><span className="text-sm font-medium">Past MUN experience</span>
                    <textarea maxLength={1984} className="field mt-1.5 min-h-28 resize-y" placeholder="Previous conferences, committees or awards." value={f.experience} onChange={(e) => update({ experience: e.target.value })} /></label>
                </fieldset>

                </>}
                {step===3&&<><div className="mb-4 rounded-xl border border-line p-4 break-words"><p className="font-semibold">{f.name} · Age {f.age}</p><p>{f.email} · {f.whatsapp}</p><p>{f.institution||"Maarif"} · {f.observer?"Observer":f.committee+" · First Choice: "+f.seat}</p>{!f.observer&&f.secondChoice&&<p>Second Choice: {seatDisplayName(f.committee,f.secondChoice)} (backup only)</p>}<p className="mt-2">Payment deadline: {settings.holdHours} hours after registration.</p></div>{!f.observer&&<AmbassadorCode value={ambassadorCode} change={setAmbassadorCode}/>}</>}
                <fieldset hidden={step!==3} className={step===3?"mt-8 space-y-4 rounded-2xl bg-mist p-5 text-sm leading-relaxed":"hidden"}>
                  <legend className="sr-only">Required agreements</legend>
                  <div><input {...a11y("conductAccepted")} type="checkbox" required className="mr-2 size-4 align-middle accent-teal" checked={f.conductAccepted} onChange={e=>update({conductAccepted:e.target.checked})} aria-label="Agree to the Code of Conduct" aria-describedby="reg-age-declaration" />
                    <label htmlFor="reg-conductAccepted"><span id="reg-age-declaration">I confirm that my details are accurate. I must present valid proof of age (B-Form, Smart Card, CNIC or passport) at entry. I understand that false age or identity information will result in immediate cancellation without refund and denial of entry.</span> I have read and agree to abide by the </label><PolicyLink kind="conduct" />.{err("conductAccepted")}</div>
                  <div><input {...a11y("refundAccepted")} type="checkbox" required className="mr-2 size-4 align-middle accent-teal" checked={f.refundAccepted} onChange={e=>update({refundAccepted:e.target.checked})} aria-label="Accept the Refund and Cancellation Policy" />
                    <label htmlFor="reg-refundAccepted">I have read and accept the </label><PolicyLink kind="refund" />.{err("refundAccepted")}</div>
                  <p className="text-slate">{policies.refund}</p>
                </fieldset>
                <input type="text" name="botcheck" value={bot} onChange={(e) => setBot(e.target.value)} className="hidden" tabIndex={-1} autoComplete="off" aria-hidden="true" />
                {step===3 && verify && (
                  <div className="mt-8 rounded-2xl border border-teal bg-teal-l p-5">
                    <label className="block"><span className="font-semibold">Confirm your email</span>
                      <span className="mt-1 block text-sm leading-relaxed text-slate" aria-live="polite">{verify.note} Check your spam folder too.</span>
                      <input ref={codeField} className="field tnum mt-3 max-w-48 text-lg tracking-[0.3em]" inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="000000"
                        value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} /></label>
                    <button type="button" disabled={status.k === "sending"} onClick={() => submit(undefined, true)} className="mt-3 text-sm font-semibold text-teal-d underline underline-offset-4">Send a new code</button>
                  </div>
                )}
                {status.k === "error" && <p role="alert" className="mt-8 rounded-xl bg-[#fdecea] px-4 py-3 text-sm text-[#a5281b]">{status.msg}</p>}

                <div className="mt-10 flex flex-col gap-4 border-t border-line pt-8 sm:flex-row sm:items-center sm:justify-between">
                  <p className="max-w-sm text-sm leading-relaxed text-mute">{f.regType && !baseFee ? "Registration pricing is unavailable. Contact the Secretariat. " : fee !== undefined ? <>Registration fee: {discount > 0 && <span className="mr-1 text-mute line-through">{settings.currency} {baseFee?.toLocaleString("en-US")}</span>}<span className="font-semibold text-ink">{settings.currency} {fee.toLocaleString("en-US")}</span>{discount > 0 && <span className="ml-1 text-teal-d">(early-bird discount applied)</span>}. </> : null}Next you&apos;ll see the payment page. Please pay within {settings.holdHours} hours.</p>
                  {step>1&&<button type="button" disabled={status.k==="sending"} className="btn btn-line" onClick={()=>{setStep(step===3&&f.observer?1:step-1);setTried(false);}}>Back</button>}
                  <button type="submit" disabled={status.k === "sending" || (step===3 && !!f.regType && !baseFee)} className="btn btn-teal min-w-52 disabled:opacity-70">
                    {status.k === "sending" && <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" aria-hidden="true" />}
                    {status.k === "sending" ? "Submitting…" : step<3 ? "Continue" : verify ? "Confirm and continue" : "Send verification code"}
                  </button>
                </div>
              </form>
            )}
          </div>

          <aside className="space-y-6" aria-label="Registration details">
            <div className="overflow-hidden rounded-3xl border border-line bg-white shadow-sm">
              <div className="flex items-center gap-3 p-5 transition-colors" style={{backgroundColor:accent,color:contrast(accent)}}>
                <Logo size={44} />
                <div><p className="text-xs font-semibold uppercase tracking-widest">{conference.name}</p>
                  <p className="text-xl font-bold">{f.observer ? "Observer" : f.committee || "Delegate registration"}</p>
                </div>
              </div>
              <div className="space-y-2 break-words p-5">
                {pass.name && <p className="text-xl font-semibold">{pass.name}</p>}
                {pass.institution && <p className="text-sm text-slate">{pass.institution}</p>}
                {!f.observer && pass.seat && <p className="font-semibold">{pass.seat}</p>}
                <p className="text-sm">{conference.dates} · {conference.venue}</p>
              </div>
              <p className="bg-navy p-5 text-sm text-white">After confirmation, you’ll receive your personal QR pass by email with a PDF for printing or offline use.</p>
            </div>

            {!f.observer && <ol className="rounded-3xl bg-mist p-6">
              {registrationSteps.map((s, i) => (
                <li key={s.title} className="flex gap-4 py-3">
                  <span className="tnum flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-sm font-semibold text-teal">{i + 1}</span>
                  <div><p className="font-semibold">{s.title}</p><p className="mt-0.5 text-sm leading-relaxed text-slate">{s.text}</p></div>
                </li>
              ))}
            </ol>}
          </aside>
        </div>}
      </div>
    </section>
  );
}
