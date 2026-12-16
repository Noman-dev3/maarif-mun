import { eligibleAge, discountedFee, policySnapshot, type Policies } from "../_shared/eligibility.ts";
// Public: prove the email address with a code, then create a registration, hold the seat, email delegate + Secretariat.
import { emailError, emailKey, mailDomainError, nameError, normalisePhone, phoneError, studentNumberError, schoolError, tidy } from "../_shared/validate.ts";
import { CORS, fail, loadEmailConfig, sendEmail, json, notifyAdmins, REG_COLUMNS, type Reg, sendTemplate, service, sha256 } from "../_shared/core.ts";

type Seat = { name: string };
type Committee = { id: string; title: string; seats: Seat[] };

const clean = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return fail("Method not allowed", 405);
  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return fail("Invalid request"); }

  if (!body || typeof body !== "object") return fail("Invalid request");
  const observer = body.observer === true;
  const f = {
    fullName: tidy(clean(body.fullName, 120)), email: clean(body.email, 254).toLowerCase(), whatsapp: clean(body.whatsapp, 32),
    institution: tidy(clean(body.institution, 160)), category: observer ? "Observer" : "Delegate", regType: clean(body.regType, 40),
    committee: clean(body.committee, 20), seat: clean(body.seat, 120), experience: clean(body.experience, 2000),
  };
  if (clean(body.botcheck, 10)) return fail("Rejected", 400);
  const invalid = nameError(f.fullName) || emailError(f.email) || phoneError(f.whatsapp) || schoolError(f.institution);
  if (invalid) return fail(invalid);
  if (!observer && !f.seat) return fail("Please select a country or portfolio.");
  f.whatsapp = normalisePhone(f.whatsapp);
  const key = emailKey(f.email);
  const delegateType = f.regType;
  const studentNumber = delegateType === "School Delegate" && typeof body.studentNumber === "string" ? body.studentNumber.trim() : "";
  if (delegateType === "School Delegate") {
    const problem = studentNumberError(studentNumber);
    if (problem) return fail(problem);
  }
  if (!["School Delegate", "Private Delegate"].includes(delegateType)) return fail("Choose School Delegate or Private Delegate.");
  const age = body.age;
  if (!eligibleAge(age)) return fail("Enter an age from 12 to 20 in whole years.");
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
  if (settings.registrationOpen === false) return fail("Registration is currently closed.", 403);

  const data = (content?.data ?? {}) as { committees?: Committee[]; policies?: Policies; conference?: { refPrefix?: string } };
  const policies = data.policies;
  if (!policies?.conduct || !policies.refund || body.policySnapshot !== policySnapshot(policies))
    return fail("The policies have changed. Refresh and review them before registering.", 409);
  const version = await sha256(policySnapshot(policies));
  if (observer) {
    f.committee = "Observer";
    f.category = "Observer";
    f.experience = "";
  } else {
    const committee = data.committees?.find((c) => c.id === f.committee);
    if (!committee || !committee.seats.some((s) => s.name === f.seat)) return fail("That committee or seat does not exist.");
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

  await db.rpc("expire_holds");
  if (!observer) {
    const { data: ov, error: seatError } = await db.from("seat_overrides").select("status").eq("committee", f.committee).eq("seat", f.seat).maybeSingle();
    if (seatError) return fail("Please retry later.", 503);
    if (ov && ov.status !== "available") return fail(`${f.seat} is no longer available. Please choose another seat.`, 409, "seat_taken");
  }

  // One active registration per inbox. Expired, rejected and cancelled ones do not count, so those delegates can try again.
  const duplicate = () => fail("This email is already registered. Use the private link in your registration email, or contact the Secretariat.", 409, "email_taken");
  const active = ["pending_payment", "proof_submitted", "paid"];
  const [byKey, byEmail] = await Promise.all([
    db.from("registrations").select("id").eq("email_key", key).in("status", active).limit(1),
    db.from("registrations").select("id").eq("email", f.email).in("status", active).limit(1),
  ]);
  if (byKey.error || byEmail.error) { console.error(byKey.error ?? byEmail.error); return fail("Please retry later.", 503); }
  if (byKey.data.length || byEmail.data.length) return duplicate();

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
      : verdict === "locked" ? "Too many wrong attempts. Request a new code." : "That code has expired. Request a new code.", 400, "verify_email");

  const tokenBytes = crypto.getRandomValues(new Uint8Array(32));
  const token = [...tokenBytes].map((b) => b.toString(16).padStart(2, "0")).join("");
  const holdHours = Math.min(Math.max(Number(settings.holdHours ?? 48), 1), 720);
  const rateType = delegateType === "Private Delegate" ? "private" : "school";
  const configuredRate = observer
    ? settings.observerFees?.[rateType === "school" ? "maarif" : "nonMaarif"]
    : settings.pricing?.rates?.[f.category]?.[rateType];
  if (typeof configuredRate !== "number" || !Number.isFinite(configuredRate) || configuredRate <= 0)
    return fail("Pricing is unavailable. Please contact the Secretariat.", 503);
  const amount = discountedFee(configuredRate, settings.pricing?.earlyBird, Date.now());
  const prefix = data.conference?.refPrefix ?? "MMUN-";

  let reg: Reg | null = null;
  for (let attempt = 0; attempt < 6 && !reg; attempt++) {
    const ref = `${prefix}${Math.floor(1000 + Math.random() * 9000)}${attempt > 3 ? Math.floor(Math.random() * 10) : ""}`;
    const { data: row, error } = await db.from("registrations").insert({
      maarif_student_number: studentNumber || null,
      policies_accepted_at: new Date().toISOString(), policy_version: version, accepted_policies: policies,
      ref, age, full_name: f.fullName, email: f.email, email_key: key, whatsapp: f.whatsapp, institution: f.institution, category: f.category,
      reg_type: observer ? (rateType === "school" ? "Maarif Observer" : "Non-Maarif Observer") : delegateType,
      committee: f.committee, seat: observer ? ref : f.seat, experience: f.experience || null,
      status: "pending_payment", hold_expires_at: new Date(Date.now() + holdHours * 3600_000).toISOString(),
      amount, currency: settings.currency ?? "PKR", access_token_hash: await sha256(token), ip_hash: ipHash,
    }).select(REG_COLUMNS).single();
    if (!error) { reg = row as Reg; break; }
    if (error.code === "23505" && error.message.includes("registrations_active_seat"))
      return fail(`${f.seat} was just taken by another delegate. Please choose another seat.`, 409, "seat_taken");
    if (error.code === "23505" && error.message.includes("registrations_active_email")) return duplicate();
    if (error.code !== "23505") { console.error(error); return fail("Could not save your registration. Please try again.", 500); }
  }
  if (!reg) return fail("Could not create a reference. Please try again.", 500);

  await db.from("email_codes").delete().eq("email_key", key);

  const base = Deno.env.get("PUBLIC_SITE_URL") || "https://maarif-mun.vercel.app";
  const paymentLink = `${base}/pay/#ref=${encodeURIComponent(reg.ref)}&t=${token}`;

  const emails = Promise.allSettled([sendTemplate(db, reg, "received", { paymentLink }), notifyAdmins(db, reg, "newRegistration")]);
  // deno-lint-ignore no-explicit-any
  const rt = (globalThis as any).EdgeRuntime;
  if (rt?.waitUntil) rt.waitUntil(emails); else await emails;

  return json({ ok: true, ref: reg.ref, token, amount: reg.amount, currency: reg.currency, holdUntil: reg.hold_expires_at });
});
