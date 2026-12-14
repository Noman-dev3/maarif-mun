// One-time: creates the first (owner) account. Refuses once any admin exists.
import { CORS, EMAIL_RE, fail, json, service } from "../_shared/core.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return fail("Method not allowed", 405);
  const db = service();
  const { count } = await db.from("admins").select("user_id", { count: "exact", head: true });
  if ((count ?? 0) > 0) return fail("Setup is already complete.", 403);
  const b = await req.json().catch(() => ({}));
  const email = String(b.email ?? "").trim().toLowerCase();
  const password = String(b.password ?? "");
  const name = String(b.name ?? "").trim().slice(0, 80);
  if (!EMAIL_RE.test(email)) return fail("Enter a valid email.");
  if (password.length < 12 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) return fail("Password must be 12+ characters with letters and numbers.");
  const { data, error } = await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { name } });
  if (error || !data.user) return fail(error?.message ?? "Could not create the account.");
  const ins = await db.from("admins").insert({ user_id: data.user.id, email, name: name || null, role: "owner" });
  if (ins.error) { await db.auth.admin.deleteUser(data.user.id); return fail("Setup was completed by someone else.", 409); }
  await db.from("audit_log").insert({ actor: data.user.id, actor_email: email, action: "admin.setup", entity: "admin", entity_id: email });
  return json({ ok: true });
});
