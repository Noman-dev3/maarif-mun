"use client";
import { campusName } from "@/lib/institution";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { type Committee, seatDisplayName, compareSeatNames } from "@/lib/content";
import { useSite } from "@/lib/site";
import { callFn } from "@/lib/supabase";
import {
  type Team,
  rooms,
  sharedRooms,
  nameError,
  emailError,
  phoneError,
  teamInstitution,
  teamProblem,
  memberContactsProblem,
} from "@/supabase/functions/_shared/validate";
import {
  discountedFee,
  policySnapshot,
} from "@/supabase/functions/_shared/eligibility";
import { PolicyLink } from "./Resources";
import AmbassadorCode from "./AmbassadorCode";

export function choices(committees: Committee[], room: string) {
  const free = (id: string) =>
    committees
      .find((c) => c.id === id)
      ?.seats.filter((s) => s.delegationOnly && (!s.status || s.status === "available"))
      .map((s) => s.name).sort((a, b) => compareSeatNames(id, a, b)) ?? [];
  return sharedRooms.includes(room)
    ? free("UNSC").filter((country) =>
        sharedRooms.every((id) => free(id).includes(country)),
      )
    : free(room);
}
export function Roster({
  team,
  school,
  committees,
  change,
  collectContacts = false,
}: {
  team: Team;
  school: boolean;
  committees: Committee[];
  change: (v: Team) => void;
  collectContacts?: boolean;
}) {
  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        {["UNSC", "FIFA", "PNA", "CC"].map((room, i) => {
          const options = choices(committees, room), member=team.members.find(m=>m.committee===room),
            seat = member?.seat || "", second = member?.secondChoice || "";
          const changeChoice=(value:string,backup:boolean)=>change({...team,members:team.members.map(m=>(i?m.committee===room:sharedRooms.includes(m.committee))?(backup?{...m,secondChoice:value}:{...m,seat:value,secondChoice:m.secondChoice===value?"":m.secondChoice}):m)});
          return (
            <div key={room} className="min-w-0 space-y-3 rounded-xl border border-line p-3">
              <p className="font-semibold">{i?room:"Country for UNSC, UNHRC, WHO & UN Women"}</p>
              <label className="block text-sm font-semibold">First Choice *
                <select className="field mt-2 w-full" required value={options.includes(seat)?seat:""} onChange={e=>changeChoice(e.target.value,false)}>
                  <option value="">{options.length?"Choose…":"No availability"}</option>
                  {options.map(x=><option key={x} value={x}>{seatDisplayName(room,x)}</option>)}
                </select>
              </label>
              {room==="PNA"&&seat&&<p className="break-words text-sm">{seatDisplayName(room,seat)}</p>}
              <label className="block text-sm font-semibold">Second Choice (optional)
                <select className="field mt-2 w-full" value={second} disabled={!seat} onChange={e=>changeChoice(e.target.value,true)}>
                  <option value="">No second choice</option>
                  {second&&!options.includes(second)&&<option value={second}>{seatDisplayName(room,second)} (preference)</option>}
                  {options.filter(x=>x!==seat).map(x=><option key={x} value={x}>{seatDisplayName(room,x)}</option>)}
                </select>
              </label>
            </div>
          );
        })}
      </div>
      <p className="text-sm text-mute">Only the first choices are held. Second choices are backup preferences and do not reserve extra allocations.</p>
      {collectContacts && <p className="text-sm text-slate">Enter the CNIC or B-Form number for every delegate. A parent or guardian's email and WhatsApp can be used if needed. Identity details are restricted to authorised administrators and are not printed on passes or emailed.</p>}
      {team.members.map((m, i) => {
        const update = (patch: Partial<typeof m>) =>
          change({
            ...team,
            members: team.members.map((v, j) =>
              j === i ? { ...v, ...patch } : v,
            ),
          });
        return (
          <fieldset
            key={m.committee}
            className="grid min-w-0 gap-3 border-t border-line pt-3 sm:grid-cols-4"
          >
            <legend className="pr-3 font-semibold text-teal-d">
              {m.committee} · {m.seat || "Select above"}
            </legend>
            <label className="text-sm sm:col-span-2">
              Full name
              <input
                className="field mt-1"
                required
                maxLength={120}
                value={m.name}
                onChange={(e) => update({ name: e.target.value })}
              />
            </label>
            <label className="text-sm">
              Age
              <input
                className="field mt-1"
                type="number"
                min={12}
                max={20}
                required
                value={m.age || ""}
                onChange={(e) => update({ age: Number(e.target.value) })}
              />
            </label>
            {collectContacts && <>
              <label className="min-w-0 text-sm sm:col-span-2">
                CNIC / B-Form number *
                <input className="field mt-1 w-full" required type="text" inputMode="numeric" autoComplete="off" maxLength={15}
                  placeholder="13 digits" value={m.cnic??""} onChange={e=>update({cnic:e.target.value})}/>
              </label>
              <label className="min-w-0 text-sm sm:col-span-2">
                Email address *
                <input className="field mt-1 w-full" required type="email" autoComplete="off" maxLength={254}
                  value={m.email??""} onChange={e=>update({email:e.target.value})}/>
              </label>
              <label className="min-w-0 text-sm sm:col-span-2">
                WhatsApp number *
                <input className="field mt-1 w-full" required type="tel" autoComplete="off" maxLength={32} placeholder="03xx xxxxxxx"
                  value={m.whatsapp??""} onChange={e=>update({whatsapp:e.target.value})}/>
              </label>
            </>}
            {school && (
              <label className="text-sm">
                Student no.
                <input
                  className="field mt-1"
                  maxLength={64}
                  required
                  value={m.number}
                  onChange={(e) => update({ number: e.target.value })}
                />
              </label>
            )}
          </fieldset>
        );
      })}
    </div>
  );
}
export default function Institutional({ now, ambassadorCode="", setAmbassadorCode=()=>{} }: { now: number; ambassadorCode?:string; setAmbassadorCode?:(v:string)=>void }) {
  const { content, settings, refreshSeats, live, seatReady } = useSite(),
    router = useRouter();
  const [step, setStep] = useState(1),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [otp, setOtp] = useState(false),
    [code, setCode] = useState("");
  const [info, setInfo] = useState({
    institution: "",
    campus: "",
    fullName: "",
    email: "",
    whatsapp: "",
    regType: "",
  });
  const [team, setTeam] = useState<Team>({
    name: "",
    members: rooms.map((committee) => ({
      committee,
      name: "",
      seat: "",
      number: "",
      age: 0,
    })),
  });
  const [conduct, setConduct] = useState(false),
    [refund, setRefund] = useState(false);
  const school = info.regType === "School Delegate",
    base = settings.pricing.rates.Delegate?.[school ? "school" : "private"];
  const campus = school ? campusName(info.campus) : info.campus;
  const institution = teamInstitution(team.kind, school, info.institution, campus);
  const fee = base ? discountedFee(base, settings.pricing.earlyBird, now) : 0,
    total = Math.round(fee * 700) / 100;
  const advance = async (resend = false) => {
    setError("");
    if (!live || !settings.registrationOpen || busy) return;
    if (step === 1) {
      if (!info.regType || !team.kind) return setError("Choose your affiliation and delegation type.");
      if (!institution) return setError(school ? "Enter your Maarif campus." : "Check your institution and campus names.");
      const msg =
        nameError(info.fullName) ||
        emailError(info.email) ||
        phoneError(info.whatsapp);
      if (msg || !info.regType || !base)
        return setError(msg || "Select a category with available pricing.");
      await refreshSeats();
      setStep(2);
      return;
    }
    if (!seatReady) {
      await refreshSeats();
      return setError("Check seat availability and try again.");
    }
    const problem = teamProblem(team, school) || memberContactsProblem(team);
    if (
      problem ||
      team.members.some(
        (m) => !choices(content.committees, m.committee).includes(m.seat),
      )
    ) {
      setStep(2);
      return setError(problem || "An allocation is no longer available. Review your selections.");
    }
    if (step === 2) {
      setStep(3);
      return;
    }
    if (!conduct || !refund) return setError("Accept both policies first.");
    setBusy(true);
    const result = await callFn<{ ref: string; token: string }>("register", {
      ...info,
      ambassadorCode,
      campus,
      delegation: team,
      total,
      conductAccepted: conduct,
      refundAccepted: refund,
      policySnapshot: policySnapshot(content.policies),
      emailCode: resend ? "" : code,
    });
    if (result.ok) {
      router.push(
        "/pay#" + new URLSearchParams({ ref: result.ref, t: result.token }),
      );
      return;
    }
    setBusy(false);
    setError(result.error);
    if (result.code === "verify_email") {
      setOtp(true);
      setCode("");
    }
    if (result.code === "seat_taken") {
      await refreshSeats();
      setStep(2);
    }
  };
  return (
    <form
      className="mx-auto mt-7 max-w-4xl space-y-6 rounded-3xl border border-line p-5 sm:p-8"
      onSubmit={(e) => {
        e.preventDefault();
        void advance();
      }}
    >
      <h3 key={step} className="step-title text-xl font-semibold">
        Step {step} of 3 ·{" "}
        {
          [
            "Delegation Details & Lead",
            "Allocations & delegates",
            "Review & payment",
          ][step - 1]
        }
      </h3>
      {step === 1 ? (
        <>
          <p>
            Register seven delegates, one per committee. The Delegation Lead may be
            one of the seven or a separate student or faculty representative.
            Each campus may register up to two institutional delegations.
            Private delegations have no campus quota. You can reuse an email address.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <label>
              Are you a Maarif student? *
              <select
                required
                className="field mt-1"
                value={info.regType}
                onChange={(e) => {
                  setInfo({ ...info, regType: e.target.value, institution: "", campus: "" });
                  setTeam({
                    ...team,
                    members: team.members.map((m) => ({ ...m, number: "" })),
                  });
                }}
              >
                <option value="">Choose…</option>
                <option value="School Delegate">Maarif</option>
                <option value="Private Delegate">Non-Maarif</option>
              </select>
            </label>
            <label>
              Is your school sending the team? *
              <select required className="field mt-1" value={team.kind ?? ""}
                onChange={(e) => {
                  setTeam({ ...team, kind: (e.target.value || undefined) as Team["kind"] });
                  setInfo({ ...info, institution: "", campus: "" });
                }}>
                <option value="">Choose…</option>
                <option value="private">Private</option>
                <option value="institutional">Institutional</option>
              </select>
            </label>
            {team.kind === "institutional" && <>
              <label>
                Institution
                <input required className="field mt-1" maxLength={100} readOnly={school}
                  value={school ? "Pak-Turk Maarif" : info.institution}
                  onChange={(e) => setInfo({ ...info, institution: e.target.value })} />
              </label>
              <label>
                Campus
                <input required className="field mt-1" maxLength={55} placeholder="e.g. Hayatabad"
                  value={info.campus} onChange={(e) => setInfo({ ...info, campus: e.target.value })} />
              </label>
            </>}
            <label>
              Delegation name (optional)
              <input
                className="field mt-1"
                maxLength={100}
                value={team.name}
                onChange={(e) => setTeam({ ...team, name: e.target.value })}
              />
            </label>
            {(["fullName", "email", "whatsapp"] as const).map(
              (key, i) => (
                <label key={key}>
                  {
                    [
                      "Delegation Lead’s full name",
                      "Delegation Lead’s email",
                      "Delegation Lead’s WhatsApp",
                    ][i]
                  }
                  <input
                    required name={key} id={"lead-"+key} autoComplete={i===1?"email":i===2?"tel":"name"}
                    className="field mt-1"
                    type={i === 1 ? "email" : i === 2 ? "tel" : "text"}
                    maxLength={[120, 254, 32][i]}
                    value={info[key]}
                    onChange={(e) =>
                      setInfo({ ...info, [key]: e.target.value })
                    }
                  />
                </label>
              ),
            )}
          </div>
        </>
      ) : !seatReady ? (
        <button type="button" onClick={refreshSeats}>
          Seats unavailable. Retry
        </button>
      ) : step === 2 ? (
        <Roster
          team={team}
          school={school}
          committees={content.committees}
          change={setTeam}
          collectContacts
        />
      ) : (
        <>
          <p className="break-words">
            {[school ? "Maarif" : "Non-Maarif", team.kind === "institutional" ? "Institutional Delegation" : "", institution, team.name].filter(Boolean).join(" · ")}
            <br />
            Delegation Lead · {info.fullName} · {info.email} · {info.whatsapp}
          </p>
          {team.members.map((m) => (
            <p
              className="break-words border-b border-line pb-2"
              key={m.committee}
            >
              <strong>
                {m.committee} · {m.seat}
              </strong>
              <br />
              {m.name} · Age {m.age} {m.number && "· " + m.number}{m.secondChoice&&<><br/>Second Choice: {seatDisplayName(m.committee,m.secondChoice)} (backup only)</>}
            </p>
          ))}
          <AmbassadorCode value={ambassadorCode} change={setAmbassadorCode}/>
          <p>
            Pay once for all seven. Upload one receipt. The Secretariat checks
            payment before confirming the seats. The hold lasts{" "}
            {settings.holdHours} hours, including receipt review.
          </p>
          <label className="block">
            <input
              type="checkbox"
              required
              checked={conduct}
              onChange={(e) => setConduct(e.target.checked)}
            />{" "}
            I confirm that all seven delegates’ details are accurate and that I have permission to provide their identity and contact information, including parent or guardian consent where required. Each delegate must present valid proof of age (B-Form, Smart Card, CNIC or passport) at entry. I understand that any delegate who provides false age or identity information will be denied entry and have their registration cancelled immediately without refund. Our delegation agrees to abide by the{" "}
          </label>
          <PolicyLink kind="conduct" />
          <label className="block">
            <input
              type="checkbox"
              required
              checked={refund}
              onChange={(e) => setRefund(e.target.checked)}
            />{" "}
            I accept the refund terms for the delegation.
          </label>
          <PolicyLink kind="refund" />
          {otp && (
            <label className="block">
              Email verification code
              <input
                required
                inputMode="numeric"
                pattern="[0-9]{6}"
                autoComplete="one-time-code"
                className="field"
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
            </label>
          )}
        </>
      )}
      {info.regType && base && (
        <p className="rounded-xl bg-mist p-4 font-semibold">
          {settings.currency} {fee.toLocaleString("en-US")} × 7 ={" "}
          {settings.currency} {total.toLocaleString("en-US")}
          {fee < base ? " · Early bird" : ""}
        </p>
      )}
      {error && (
        <p role="status" className="break-words">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        {step > 1 && (
          <button
            type="button"
            disabled={busy}
            className="btn btn-line"
            onClick={() => {
              setStep(step - 1);
              setError("");
              setCode("");
              setOtp(false);
            }}
          >
            Back
          </button>
        )}
        <button type="submit" className="btn btn-teal" disabled={busy}>
          {busy
            ? "Please wait…"
            : step < 3
              ? "Continue"
              : otp
                ? "Verify & proceed to payment"
                : "Send verification code"}
        </button>
        {step === 3 && otp && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void advance(true)}
          >
            Resend code
          </button>
        )}
      </div>
    </form>
  );
}
