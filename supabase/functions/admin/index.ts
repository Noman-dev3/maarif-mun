import {teamProblem,cleanTeam} from "../_shared/validate.ts";
// Admin actions. Requires a signed-in admin with MFA (checked by is_admin(), which requires aal2).
import { createClient } from "jsr:@supabase/supabase-js@2";
import { CORS, EMAIL_RE, fail, json, loadEmailConfig, REG_COLUMNS, type Reg, sendEmail, sendTemplate, service, sha256 } from "../_shared/core.ts";

const NEED: Record<string, "admin" | "owner"> = {
  checkin:"admin",fee:"owner",editTeam:"admin",cancelTeam:"admin",verify: "admin", reject: "admin", resend: "admin", "test-email": "owner", reopen: "admin",
  "create-admin": "owner", "set-role": "owner", "remove-admin": "owner",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return fail("Method not allowed", 405);
  const auth = req.headers.get("Authorization") ?? "";
  const user = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: auth } }, auth: { persistSession: false },
  });
  const b = await req.json().catch(() => ({}));
  if (!b || typeof b !== "object") return fail("Invalid request.");
  const action = String(b.action ?? "");
  const need = NEED[action];
  if (!Object.hasOwn(NEED, action) || !need) return fail("Unknown action");
  const { data: allowed } = await user.rpc("is_admin", { min_role: need });
  if (!allowed) return fail(need === "owner" ? "Only the owner can do this." : "Not authorised.", 403);
  const { data: me, error: authError } = await user.auth.getUser();
  if (authError || !me.user) return fail("Please sign in again.", 401);
  const db = service();

  const loadReg = async () => {
    const { data } = await db.from("registrations").select(REG_COLUMNS).eq("id", String(b.id ?? "")).maybeSingle();
    return data as Reg | null;
  };

  switch (action) {
    case "checkin": {
      try {
        const {inspectPass}=await import("../_shared/passes.ts");
        const result=await inspectPass(db,String(b.code??""),me.user.id,b.admit===true);
        return result ? json({ok:true,...result}) : fail("Invalid, replaced or inactive pass.",404);
      } catch { return fail("Check-in unavailable. Refresh before admitting anyone.",503); }
    }
    case "fee": {
      const r=await loadReg();
      if(!r || typeof b.version!=="string" || typeof b.reason!=="string" || !b.reason.trim() ||
        !["full","half","waiver","custom"].includes(b.kind) || !Number.isFinite(b.payable))
        return fail("Check the fee, registration and reason.");
      const {error}=await user.from("fee_adjustments").insert({
        registration_id:r.id, expected_version:b.version,kind:b.kind,payable:b.payable,
        reason:b.reason.trim(),remarks:String(b.remarks??"").trim()
      });
      if(error)return fail("Fee not saved. Refresh and check the amount, status and hold deadline.",409);
      if(b.kind!=="waiver" || (b.sendEmail===false&&!r.delegation))return json({ok:true});
      const email=await sendTemplate(db,{...r,status:"paid",amount:0},"confirmed").catch(()=>({ok:false,error:"Retry confirmation email"}));
      return json({ok:true,email});
    }
    case "editTeam":
    case "cancelTeam":{
      const r=await loadReg();
      if(!r?.delegation || r.status==="cancelled")return fail("Delegation unavailable",409);
      const cancel=action==="cancelTeam";
      if(!cancel){
        const issue=teamProblem(b.team,r.reg_type==="School Delegate");
        if(issue)return fail(issue);
        if(!["pending_payment","proof_submitted","paid"].includes(r.status))return fail("Registration closed.");
      }
      const {data,error}=await user.from("registrations").update(cancel?{status:"cancelled"}:{delegation:cleanTeam(b.team)}).eq("id",r.id).eq("status",r.status).eq("updated_at",b.version).select("id").maybeSingle();
      if(error||!data)return fail("Refresh and check seats, student identities and status.",409);
      return json({ok:true});
    }
    case "verify": {
      const r = await loadReg();
      if (!r) return fail("Registration not found", 404);
      if (!["pending_payment", "proof_submitted"].includes(r.status) ||
          ((r.status === "pending_payment" || r.delegation) && r.hold_expires_at && Date.parse(r.hold_expires_at) <= Date.now())) {
        return fail("This registration is already confirmed or closed. Refresh and check the hold.", 409);
      }
      const source = b.source ?? (r.status === "proof_submitted" ? "upload" : "");
      if (source !== "bank" && source !== "cash" && source !== "whatsapp" && source !== "upload")
        return fail("Choose a payment confirmation source. Refresh if the option is missing.");
      // Use the signed-in admin for the audit trail. Only one confirmation may win.
      let update = user.from("registrations").update({
        status: "paid", verified_at: new Date().toISOString(), verified_by: me.user.id, confirmation_source: source,
      }).eq("id", r.id).eq("status", r.status);
      if (r.delegation || b.version !== undefined) {
        if(typeof b.version !== "string" || !b.version) return fail("Refresh the registration before confirming.",409);
        update = update.eq("updated_at", b.version);
      }
      if (b.version === undefined && r.amount!=null) update=update.eq("amount",r.amount);
      if (source === "upload") update = update.not("proof_path", "is", null);
      const { data: saved, error } = await update.select("id").maybeSingle();
      if (error || !saved) return fail("Could not confirm. Check the payment source and refresh the registration.", 409);
      const mail = b.sendEmail === false && !r.delegation ? { ok: true, skipped: true } : await sendTemplate(db, { ...r, status: "paid" }, "confirmed");
      return json({ ok: true, email: mail });
    }
    case "reject": {
      const r = await loadReg();
      if (!r) return fail("Registration not found", 404);
      if (r.status === "paid" || r.status === "cancelled") return fail("This registration is confirmed or cancelled.", 409);
      const reason = String(b.reason ?? "").slice(0, 500);
      const { error } = await user.from("registrations").update({ status: "rejected", admin_notes: reason || null }).eq("id", r.id).eq("status", r.status).select("id").single();
      if (error) return fail(error.message, 400);
      const mail = b.sendEmail === false && !r.delegation ? { ok: true, skipped: true } : await sendTemplate(db, r, "rejected", { reason });
      return json({ ok: true, email: mail });
    }
    case "reopen": {
      const r = await loadReg();
      if (!r) return fail("Registration not found", 404);
      if (r.status === "paid" || r.status === "cancelled") return fail("This registration is confirmed or cancelled.", 409);
      const hours = Math.min(Math.max(Number(b.hours ?? 48), 1), 720);
      const { error } = await user.from("registrations").update({ status: "pending_payment", hold_expires_at: new Date(Date.now() + hours * 3600_000).toISOString() }).eq("id", r.id).eq("status", r.status).select("id").single();
      if (error) return fail(error.code === "23505" ? error.message.includes("active_email") ? "This email already has another active registration." : "That seat has been claimed by someone else in the meantime." : error.message, 409);
      return json({ ok: true });
    }
    case "resend": {
      const r = await loadReg();
      if (!r) return fail("Registration not found", 404);
      const t = String(b.template ?? "");
      if(t==="rejected" && r.status!=="rejected")return fail("This payment has not been rejected.");
      if(t==="confirmed" && r.status!=="paid")return fail("Payment has not been confirmed.");
      if (!["received", "confirmed", "rejected"].includes(t)) return fail("Unknown template");
      let paymentLink = "";
      if (t === "received") {
        if (!["pending_payment", "proof_submitted"].includes(r.status) ||
            ((r.status === "pending_payment" || r.delegation) && r.hold_expires_at && Date.parse(r.hold_expires_at) <= Date.now())) {
          return fail("Only active registrations awaiting payment or verification can receive a payment link.", 409);
        }
        // Keep the original registration link valid. Only the latest resend is active.
        const token = Array.from(crypto.getRandomValues(new Uint8Array(32)), v => v.toString(16).padStart(2, "0")).join("");
        const { data: saved, error } = await db.from("registrations")
          .update({ resend_token_hash: await sha256(token) }).eq("id", r.id).eq("status", r.status).select("id").maybeSingle();
        if (error || !saved) return fail("Could not prepare a payment link. Refresh and try again.", 409);
        paymentLink = `https://maarifmun.org/pay#ref=${encodeURIComponent(r.ref)}&t=${token}`;
      }
      return json({ ok: true, email: await sendTemplate(db, r, t, { reason: String(b.reason ?? ""), paymentLink }) });
    }
    case "test-email": {
      const to = String(b.to ?? "");
      if (!EMAIL_RE.test(to)) return fail("Enter a valid email address");
      const cfg = await loadEmailConfig(db);
      const res = await sendEmail(cfg, { to: [to], subject: "MAARIF MUN — test email", heading: "Email settings test", text: "This is a test from your MAARIF MUN dashboard. Email delivery is working." });
      return res.ok ? json({ ok: true }) : fail(res.error ?? "Send failed", 400);
    }
    case "create-admin": {
      const email = String(b.email ?? "").trim().toLowerCase();
      const password = String(b.password ?? "");
      const role = b.role;
      if (!["owner", "admin"].includes(role)) return fail("Invalid role");
      if (!EMAIL_RE.test(email)) return fail("Enter a valid email");
      if (password.length < 12 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) return fail("Password must be 12+ characters with letters and numbers.");
      const { data, error } = await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { name: b.name ?? "" } });
      if (error || !data.user) return fail(error?.message ?? "Could not create user");
      const ins = await db.from("admins").insert({ user_id: data.user.id, email, name: String(b.name ?? "").slice(0, 80) || null, role });
      if (ins.error) { await db.auth.admin.deleteUser(data.user.id); return fail(ins.error.message); }
      await db.from("audit_log").insert({ actor: me.user?.id, actor_email: me.user?.email, action: "admin.created", entity: "admin", entity_id: email, details: { role } });
      return json({ ok: true });
    }
    case "set-role": {
      const role = String(b.role ?? "");
      if (!["owner", "admin"].includes(role)) return fail("Invalid role");
      if (b.user_id === me.user?.id) return fail("You cannot change your own role.");
      const { error } = await db.from("admins").update({ role }).eq("user_id", String(b.user_id));
      if (error) return fail(error.message);
      await db.from("audit_log").insert({ actor: me.user?.id, actor_email: me.user?.email, action: "admin.role", entity: "admin", entity_id: String(b.user_id), details: { role } });
      return json({ ok: true });
    }
    case "remove-admin": {
      if (b.user_id === me.user?.id) return fail("You cannot remove yourself.");
      const { data: target } = await db.from("admins").select("email").eq("user_id", String(b.user_id)).maybeSingle();
      if (!target) return fail("Admin not found", 404);
      const { error } = await db.auth.admin.deleteUser(String(b.user_id));
      if (error) return fail("Could not remove this account.", 409);
      await db.from("audit_log").insert({ actor: me.user?.id, actor_email: me.user?.email, action: "admin.removed", entity: "admin", entity_id: target.email });
      return json({ ok: true });
    }
  }
  return fail("Unknown action");
});
