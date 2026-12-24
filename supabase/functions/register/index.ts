import { eligibleAge, discountedFee, policySnapshot, type Policies } from "../_shared/eligibility.ts";
// Public: prove the email address with a code, then create a registration, hold the seat, email delegate + Secretariat.
import { type Team,teamInstitution,teamProblem,cleanTeam,memberContactsProblem,cleanMemberContacts,emailError, emailKey, mailDomainError, nameError, normalisePhone, phoneError, studentNumberError, schoolError, tidy } from "../_shared/validate.ts";
import { CORS, fail, loadEmailConfig, sendEmail, json, notifyAdmins, ADMIN_DETAILS, REG_COLUMNS, type Reg, sendTemplate, service, sha256 } from "../_shared/core.ts";

type Seat = { name: string; delegationOnly?: boolean };
type Committee = { id: string; title: string; seats: Seat[] };

const clean = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return fail("Method not allowed", 405);
  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return fail("Invalid request"); }

  if (!body || typeof body !== "object") return fail("Invalid request");
  const observer = body.observer === true;
  const team = body.delegation as Team | undefined;
  if(team!==undefined){
    const problem=teamProblem(team,body.regType==="School Delegate") || memberContactsProblem(team);
    if(observer || problem)return fail(problem||"Invalid registration.");
  }
  const f = {
    fullName: tidy(clean(body.fullName, 120)), email: clean(body.email, 254).toLowerCase(), whatsapp: clean(body.whatsapp, 32),
    institution: team ? teamInstitution(team.kind, body.regType === "School Delegate", clean(body.institution,160), clean(body.campus,160)) : tidy(clean(body.institution, 160)), category: observer ? "Observer" : "Delegate", regType: clean(body.regType, 40),
    committee: clean(body.committee, 20), seat: clean(body.seat, 120), experience: clean(body.experience, 2000), secondChoice: team||observer?"":clean(body.secondChoice,120),
  };
  if (clean(body.botcheck, 10)) return fail("Rejected", 400);
  if (team && !f.institution) return fail("Enter the institution and campus for this delegation.");
  if(!team&&(body.firstName!==undefined||body.lastName!==undefined)){
    const first=clean(body.firstName,60),last=clean(body.lastName,60);
    if(!first||!last||! /\p{L}/u.test(first)||! /\p{L}/u.test(last)||tidy(first+" "+last)!==f.fullName)return fail("Enter your first and last name.");
  }
  const invalid = nameError(f.fullName) || emailError(f.email) || phoneError(f.whatsapp) || schoolError(f.institution);
  if (invalid) return fail(invalid);
  if (!team && !observer && !f.seat) return fail("Please select a country or portfolio.");
  f.whatsapp = normalisePhone(f.whatsapp);
  const key = emailKey(f.email);
  const delegateType = f.regType;
  const studentNumber = delegateType === "School Delegate" && typeof body.studentNumber === "string" ? body.studentNumber.trim() : "";
  if (!team && delegateType === "School Delegate") {
    const problem = studentNumberError(studentNumber);
    if (problem) return fail(problem);
  }
  if (!["School Delegate", "Private Delegate"].includes(delegateType)) return fail("Choose School Delegate or Private Delegate.");
  const age = team ? null : body.age;
  if (!team && !eligibleAge(age)) return fail("Enter an age from 12 to 20 in whole years.");
  if (body.conductAccepted !== true || body.refundAccepted !== true)
    return fail("Please refresh the page and accept both policies before registering.");

  // Remove the compatibility prefix when the dedicated age column is available.
  const prefixAge = `[MMUN-age=${age}]`;
  if (f.experience === prefixAge || f.experience.startsWith(prefixAge + "\n"))
    f.experience = f.experience.slice(prefixAge.length).trim();

  const db = service();
  const [{ data: content }, { data: pub }] = await Promise.all([
    db.from("site_content").select("data").eq("id", "main").single(),
    db.from("public_settings").select("data").eq("id", "main").single(),
  ]);
  if (!pub?.data || !content?.data) return fail("Registration settings unavailable. Please retry.", 503);
  const settings = pub.data as {
    observerFees?: { maarif?: number; nonMaarif?: number };
    registrationOpen?: boolean; holdHours?: number; fees?: Record<string, number>; currency?: string; turnstileSiteKey?: string;
    pricing?: { rates?: Record<string, { school?: number; private?: number }>; earlyBird?: { enabled?: boolean; discountType?: "percent" | "fixed"; discountValue?: number; cutoffAt?: string } };
  };
  if (settings.registrationOpen !== true) return fail("Registration is currently closed.", 403);

  const data = (content?.data ?? {}) as { committees?: Committee[]; policies?: Policies; conference?: { refPrefix?: string } };
  const policies = data.policies;
  if (!policies?.conduct || !policies.refund || body.policySnapshot !== policySnapshot(policies))
    return fail("The policies have changed. Refresh and review them before registering.", 409);
  const version = await sha256(policySnapshot(policies));
  if(team){
    f.committee="Delegation";
    f.seat=team.members[0].seat;
    f.experience="";
    for(const m of team.members) if(m.secondChoice && !data.committees?.find(c=>c.id===m.committee)?.seats.some(x=>x.name===m.secondChoice&&x.delegationOnly===true))return fail("Select a valid second-choice allocation.");
    for(const m of team.members) if(!data.committees?.find(c=>c.id===m.committee)?.seats.some(x=>x.name===m.seat && x.delegationOnly === true))return fail("A selected allocation is unavailable. Please review your selections.",409,"seat_taken");
  } else if (observer) {
    f.committee = "Observer";
    f.category = "Observer";
    f.experience = "";
  } else {
    const committee = data.committees?.find((c) => c.id === f.committee);
    const selected = committee?.seats.find((s) => s.name === f.seat);
    if (selected?.delegationOnly) return fail("This choice is unavailable. Choose another allocation.", 409, "seat_taken");
    if (!selected) return fail("That committee or seat does not exist.");
    if(f.secondChoice && (f.secondChoice===f.seat || !committee?.seats.some(s=>s.name===f.secondChoice&&!s.delegationOnly)))return fail("Choose a valid, different second choice.");
  }

  // optional Cloudflare Turnstile
  if (settings.turnstileSiteKey) {
    const { data: sec } = await db.from("secrets").select("value").eq("name", "TURNSTILE_SECRET").maybeSingle();
    if (!sec?.value) return fail("Verification is unavailable. Please retry.", 503);
    const form = new FormData();
    form.append("secret", sec.value);
    form.append("response", clean(body.turnstileToken, 4096));
    const v = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body: form }).then((r) => r.json()).catch(() => ({ success: false }));
    if (!v.success) return fail("Bot check failed. Please try again.", 403);
  }

  // rate limit: 5 registrations per IP per hour
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";
  const ipHash = await sha256(`${ip}|${Deno.env.get("SUPABASE_URL")}`);
  const since = new Date(Date.now() - 3600_000).toISOString();
  const { count, error: limitError } = await db.from("registrations").select("id", { count: "exact", head: true }).eq("ip_hash", ipHash).gte("created_at", since);
  if (limitError) return fail("Please retry later.", 503);
  if ((count ?? 0) >= 5) return fail("Too many registrations from this connection. Please try again later.", 429);

  const {error:expiryError}=await db.rpc("expire_holds");
  if(expiryError)return fail("Cannot check availability. Please retry.",503);
  if (team) {
    const {data:occupied,error}=await db.rpc("seat_status");
    if(error||!occupied)return fail("Cannot check availability.",503);
    if(team.members.some(m=>occupied.some((x:Seat & {committee:string;seat:string})=>x.committee===m.committee && x.seat===m.seat)))return fail("A seat is unavailable. Review the allocations.",409,"seat_taken");
  } else if (!observer) {
    const { data: ov, error: seatError } = await db.from("seat_overrides").select("status").eq("committee", f.committee).eq("seat", f.seat).maybeSingle();
    if (seatError) return fail("Please retry later.", 503);
    if (ov && ov.status !== "available") return fail(`${f.seat} is no longer available. Please choose another seat.`, 409, "seat_taken");
  }

  // Nothing is saved and no seat is held until the visitor enters the code sent to their inbox.
  const codeHash = (code: string) => sha256(`${key}|${code}|${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}`);
  const emailCode = clean(body.emailCode, 12).replace(/\s/g, "");
  if (!emailCode) {
    const domainProblem = await mailDomainError(f.email);
    if (domainProblem) return fail(domainProblem, 400, "email_invalid");
    const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000).padStart(6, "0");
    const { data: state, error } = await db.rpc("request_email_code", { p_key: key, p_ip: ipHash, p_hash: await codeHash(code) });
    if (error) { console.error(error); return fail("Please retry later.", 503); }
    if (state === "limit") return fail("Too many codes have been requested. Please try again later or contact the Secretariat.", 429);
    if (state === "cooldown") return fail(`We already sent a code to ${f.email}. Wait a minute before asking for another.`, 409, "verify_email");
    const sent = await sendEmail(await loadEmailConfig(db), {
      to: [f.email], subject: `${code} is your MAARIF MUN code`, heading: "Confirm your email",
      text: `Your verification code is ${code}\n\nEnter it on the registration page within 15 minutes. Your seat is not held until you do.\n\nIf you did not register for MAARIF MUN, ignore this email.`,
    });
    if (!sent.ok) {
      console.error("verification email", sent.error);
      await db.from("email_codes").delete().eq("email_key", key);
      return fail("We could not send an email to that address. Check it, or contact the Secretariat.", 503);
    }
    return fail(`We sent a 6-digit code to ${f.email}. Enter it below to continue.`, 409, "verify_email");
  }
  const { data: verdict, error: codeError } = await db.rpc("check_email_code", { p_key: key, p_hash: await codeHash(emailCode) });
  if (codeError) { console.error(codeError); return fail("Please retry later.", 503); }
  if (verdict !== "ok") return fail(
    verdict === "wrong" ? "That code is not correct. Check the latest email and try again."
      : verdict === "locked" ? "Too many wrong attempts. Request a new code." : "That code has expired or was already used. Request a new code.", 400, "verify_email");

  const tokenBytes = crypto.getRandomValues(new Uint8Array(32));
  const token = [...tokenBytes].map((b) => b.toString(16).padStart(2, "0")).join("");
  const holdHours = Math.min(Math.max(Number(settings.holdHours ?? 48), 1), 720);
  const rateType = delegateType === "Private Delegate" ? "private" : "school";
  const configuredRate = observer
    ? settings.observerFees?.[rateType === "school" ? "maarif" : "nonMaarif"]
    : settings.pricing?.rates?.[f.category]?.[rateType];
  if (typeof configuredRate !== "number" || !Number.isFinite(configuredRate) || configuredRate <= 0)
    return fail("Pricing is unavailable. Please contact the Secretariat.", 503);
  const amount = Math.round(discountedFee(configuredRate, settings.pricing?.earlyBird, Date.now())*(team?7:1)*100)/100;
  if(team && body.total!==amount)return fail("Fee changed. Refresh and review the total.",409);
  const prefix = data.conference?.refPrefix ?? "MMUN-";

  let reg: Reg | null = null;
  for (let attempt = 0; attempt < 6 && !reg; attempt++) {
    const ref = team ? prefix+"D-"+crypto.randomUUID().slice(0,8).toUpperCase() : `${prefix}${Math.floor(1000 + Math.random() * 9000)}${attempt > 3 ? Math.floor(Math.random() * 10) : ""}`;
    const registration = {
      ambassador_code_input: observer ? null : clean(body.ambassadorCode,80) || null,
      delegation:team?cleanTeam(team):null, second_choice:f.secondChoice||null, maarif_student_number:team?null:studentNumber || null,
      policies_accepted_at: new Date().toISOString(), policy_version: version, accepted_policies: policies,
      ref, age, full_name: f.fullName, email: f.email, email_key: key, whatsapp: f.whatsapp, institution: f.institution, category: f.category,
      reg_type: observer ? (rateType === "school" ? "Maarif Observer" : "Non-Maarif Observer") : delegateType,
      committee: f.committee, seat: observer || team ? ref : f.seat, experience: f.experience || null,
      status: "pending_payment", hold_expires_at: new Date(Date.now() + holdHours * 3600_000).toISOString(),
      amount, currency: settings.currency ?? "PKR", access_token_hash: await sha256(token), ip_hash: ipHash,
    };
    const { data: row, error } = team ? await db.rpc("register_delegation_with_contacts",{p_registration:registration,p_contacts:cleanMemberContacts(team)}) : await db.from("registrations").insert(registration).select(`${REG_COLUMNS}, ${ADMIN_DETAILS}`).single();
    if (!error) { reg = row as Reg; break; }
    if(error.message.includes("delegation_member_contacts") || error.message.includes("invalid delegation contacts"))return fail("Check all seven delegates’ identity and contact details.",400);
    if(error.message.includes("duplicate participant"))return fail("A participant is already registered. Contact the Secretariat.",409);
    if(error.message.includes("campus limit"))return fail("Two delegations are already registered for this campus.",409);
    if(error.message.includes("one_seat")||error.message.includes("seat unavailable"))return fail("A selected seat is no longer available.",409,"seat_taken");
    if (error.code === "23505" && error.message.includes("registrations_active_seat"))
      return fail(`${f.seat} is no longer available. Please choose another allocation.`, 409, "seat_taken");
    if (error.code !== "23505") { console.error(error); return fail("Could not save your registration. Please try again.", 500); }
  }
  if (!reg) return fail("Could not create a reference. Please try again.", 500);

  const base = Deno.env.get("PUBLIC_SITE_URL") || "https://maarifmun.org";
  const paymentLink = `${base}/pay/#ref=${encodeURIComponent(reg.ref)}&t=${token}`;

  const emails = Promise.allSettled([sendTemplate(db, reg, "received", { paymentLink }), notifyAdmins(db, reg, "newRegistration")]);
  // deno-lint-ignore no-explicit-any
  const rt = (globalThis as any).EdgeRuntime;
  if (rt?.waitUntil) rt.waitUntil(emails); else await emails;

  return json({ ok: true, ref: reg.ref, token, amount: reg.amount, currency: reg.currency, holdUntil: reg.hold_expires_at });
});
