import { delegateCategory } from "../_shared/eligibility.ts";
// Public: create a registration, hold the seat, email delegate + Secretariat.
import { CORS, EMAIL_RE, fail, json, notifyAdmins, REG_COLUMNS, type Reg, sendTemplate, service, sha256 } from "../_shared/core.ts";

type Seat = { name: string };
type Committee = { id: string; title: string; category: string; seats: Seat[] };

const clean = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return fail("Method not allowed", 405);
  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return fail("Invalid request"); }

  if (!body || typeof body !== "object") return fail("Invalid request");
  const observer = body.observer === true;
  const f = {
    fullName: clean(body.fullName, 120), email: clean(body.email, 254).toLowerCase(), whatsapp: clean(body.whatsapp, 32),
    institution: clean(body.institution, 160), category: clean(body.category, 60), regType: clean(body.regType, 40),
    committee: clean(body.committee, 20), seat: clean(body.seat, 120), experience: clean(body.experience, 2000),
  };
  if (clean(body.botcheck, 10)) return fail("Rejected", 400);
  const digits = f.whatsapp.replace(/\D/g, "");
  if (f.fullName.length < 3 || !EMAIL_RE.test(f.email) || digits.length < 10 || digits.length > 15 || f.institution.length < 2 || (!observer && !f.seat))
    return fail("Please complete every required field.");
  const delegateType = f.regType;
  if (!["School Delegate", "Private Delegate"].includes(delegateType)) return fail("Choose School Delegate or Private Delegate.");
  const age = body.age;
  if (typeof age !== "number" || !Number.isInteger(age) || age < 1 || age > 120)
    return fail("Enter your age in whole years (1–120).");

  if (!observer) {
    const category = delegateCategory(age);
    if (!category) return fail("Delegates must be aged 12 to 22.");
    if (category !== f.category) return fail("Your category must match your age. Refresh the page and try again.");
    f.category = category;
  }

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

  const data = (content?.data ?? {}) as { committees?: Committee[]; categories?: { id: string }[]; conference?: { refPrefix?: string } };
  if (observer) {
    f.committee = "Observer";
    f.category = "Observer";
    f.experience = "";
  } else {
    const committee = data.committees?.find((c) => c.id === f.committee);
    if (!committee || !committee.seats.some((s) => s.name === f.seat)) return fail("That committee or seat does not exist.");
    if (!data.categories?.some((c) => c.id === f.category)) return fail("Invalid category.");
    if (committee.category !== "Open Category" && committee.category !== f.category)
      return fail("Select a committee in your category.");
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

  const tokenBytes = crypto.getRandomValues(new Uint8Array(32));
  const token = [...tokenBytes].map((b) => b.toString(16).padStart(2, "0")).join("");
  const holdHours = Math.min(Math.max(Number(settings.holdHours ?? 48), 1), 720);
  const rateType = delegateType === "Private Delegate" ? "private" : "school";
  const configuredRate = observer
    ? settings.observerFees?.[rateType === "school" ? "maarif" : "nonMaarif"]
    : settings.pricing?.rates?.[f.category]?.[rateType];
  if (observer && (typeof configuredRate !== "number" || configuredRate <= 0))
    return fail("Please contact the Secretariat for observer registration.");
  const baseAmount = Math.max(0, Number(configuredRate ?? settings.fees?.[f.category] ?? 0) || 0);
  const earlyBird = settings.pricing?.earlyBird;
  const cutoff = earlyBird?.cutoffAt ? Date.parse(earlyBird.cutoffAt) : Number.NaN;
  const earlyBirdActive = !!earlyBird?.enabled && Number.isFinite(cutoff) && Date.now() <= cutoff;
  const discountValue = Math.max(0, Number(earlyBird?.discountValue ?? 0) || 0);
  const discountAmount = earlyBirdActive
    ? earlyBird?.discountType === "fixed"
      ? discountValue
      : baseAmount * Math.min(100, discountValue) / 100
    : 0;
  const calculatedAmount = Math.max(0, Math.round((baseAmount - discountAmount) * 100) / 100);
  const amount = baseAmount > 0 ? calculatedAmount : null;
  const prefix = data.conference?.refPrefix ?? "MMUN-";

  let reg: Reg | null = null;
  for (let attempt = 0; attempt < 6 && !reg; attempt++) {
    const ref = `${prefix}${Math.floor(1000 + Math.random() * 9000)}${attempt > 3 ? Math.floor(Math.random() * 10) : ""}`;
    const { data: row, error } = await db.from("registrations").insert({
      ref, age, full_name: f.fullName, email: f.email, whatsapp: f.whatsapp, institution: f.institution, category: f.category,
      reg_type: observer ? (rateType === "school" ? "Maarif Observer" : "Non-Maarif Observer") : delegateType,
      committee: f.committee, seat: observer ? ref : f.seat, experience: f.experience || null,
      status: "pending_payment", hold_expires_at: new Date(Date.now() + holdHours * 3600_000).toISOString(),
      amount, currency: settings.currency ?? "PKR", access_token_hash: await sha256(token), ip_hash: ipHash,
    }).select(REG_COLUMNS).single();
    if (!error) { reg = row as Reg; break; }
    if (error.code === "23505" && error.message.includes("registrations_active_seat"))
      return fail(`${f.seat} was just taken by another delegate. Please choose another seat.`, 409, "seat_taken");
    if (error.code !== "23505") { console.error(error); return fail("Could not save your registration. Please try again.", 500); }
  }
  if (!reg) return fail("Could not create a reference. Please try again.", 500);

  const base = Deno.env.get("PUBLIC_SITE_URL") || "https://maarif-mun.vercel.app";
  const paymentLink = `${base}/pay/#ref=${encodeURIComponent(reg.ref)}&t=${token}`;

  const emails = Promise.allSettled([sendTemplate(db, reg, "received", { paymentLink }), notifyAdmins(db, reg, "newRegistration")]);
  // deno-lint-ignore no-explicit-any
  const rt = (globalThis as any).EdgeRuntime;
  if (rt?.waitUntil) rt.waitUntil(emails); else await emails;

  return json({ ok: true, ref: reg.ref, token, amount: reg.amount, currency: reg.currency, holdUntil: reg.hold_expires_at });
});
