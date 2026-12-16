// Public: contact form → stored in contact_messages and emailed to the Secretariat (reply-to = sender).
import { emailError, mailDomainError, messageError, nameError, schoolError, tidy } from "../_shared/validate.ts";
import { CORS, fail, json, loadEmailConfig, sendEmail, service, sha256 } from "../_shared/core.ts";

const clean = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return fail("Method not allowed", 405);
  const b = await req.json().catch(() => ({}));
  if (!b || typeof b !== "object") return fail("Invalid request.");
  if (clean(b.botcheck, 10)) return fail("Rejected");
  const m = { name: tidy(clean(b.name, 120)), email: clean(b.email, 254).toLowerCase(), school: clean(b.school, 160), topic: clean(b.topic, 80), message: clean(b.message, 4000) };
  const invalid = nameError(m.name, false) || emailError(m.email) || (m.school ? schoolError(m.school) : "") || messageError(m.message);
  if (invalid) return fail(invalid);
  const db = service();
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";
  const ipHash = await sha256(`${ip}|${Deno.env.get("SUPABASE_URL")}`);
  const { count, error: limitError } = await db.from("contact_messages").select("id", { count: "exact", head: true }).eq("ip_hash", ipHash).gte("created_at", new Date(Date.now() - 600_000).toISOString());
  if (limitError) return fail("Please try again later.", 503);
  if ((count ?? 0) >= 3) return fail("Please wait a few minutes before sending another message.", 429);
  const domainProblem = await mailDomainError(m.email);
  if (domainProblem) return fail(domainProblem);
  const { error } = await db.from("contact_messages").insert({ ...m, school: m.school || null, topic: m.topic || null, ip_hash: ipHash });
  if (error) { console.error(error); return fail("Could not send your message. Please try again.", 500); }
  const cfg = await loadEmailConfig(db);
  const send = sendEmail(cfg, {
    to: cfg.settings.adminRecipients ?? [], replyTo: m.email, heading: `Website enquiry — ${m.topic || "General"}`,
    subject: `Website enquiry — ${m.topic || "General"} — ${m.name}`,
    text: `From: ${m.name} <${m.email}>\nSchool / University: ${m.school || "—"}\nTopic: ${m.topic || "—"}\n\n${m.message}`,
  });
  // deno-lint-ignore no-explicit-any
  const rt = (globalThis as any).EdgeRuntime;
  if (rt?.waitUntil) rt.waitUntil(send); else await send;
  return json({ ok: true });
});
