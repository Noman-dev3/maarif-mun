// Public (secret link): read a registration's payment status, upload a receipt.
import { CORS, fail, json, sendTemplate, notifyAdmins, ADMIN_DETAILS, REG_COLUMNS, type Reg, safeEqual, service, sha256 } from "../_shared/core.ts";

const TYPES: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "application/pdf": "pdf" };

async function authorise(ref: string, token: string) {
  if (!ref || ref.length > 128 || !/^[a-f0-9]{64}$/.test(token)) return null;
  const db = service();
  const { data } = await db.from("registrations").select(`${REG_COLUMNS}, access_token_hash, resend_token_hash, proof_submitted_at, created_at`).eq("ref", ref).maybeSingle();
  if (!data) return null;
  const digest = await sha256(token);
  if (!safeEqual(data.access_token_hash, digest) &&
      !(data.resend_token_hash && safeEqual(data.resend_token_hash, digest))) return null;
  return { db, reg: data as Reg & { access_token_hash: string; proof_submitted_at: string | null; created_at: string } };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return fail("Method not allowed", 405);
  const type = req.headers.get("content-type") ?? "";

  if (type.includes("application/json")) {
    const b = await req.json().catch(() => ({}));
    if (!b || typeof b !== "object") return fail("Invalid request.");
    const a = await authorise(String(b.ref ?? ""), String(b.token ?? ""));
    if (!a) return fail("This payment link is not valid.", 404);
    if(b.action==="passes"){
      if(a.reg.status!=="paid")return fail("Only confirmed registrations can access passes.",403);
      try {
        const {preparePasses}=await import("../_shared/passes.ts");
        return json({ok:true,cards:(await preparePasses(a.db,a.reg)).cards});
      }catch{return fail("Could not load passes. Please retry or contact the Secretariat.",503);}
    }
    await a.db.rpc("expire_holds");
    const { data: r } = await a.db.from("registrations").select("status").eq("id", a.reg.id).single();
    const g = a.reg;
    const status = r?.status ?? g.status;
    let paymentDetails = null;
    if (status === "pending_payment" || status === "proof_submitted") {
      const { data: settings } = await a.db.from("public_settings").select("data").eq("id", "main").single();
      const info = settings?.data;
      if (info) paymentDetails = {
        instructions: info.instructions ?? "", accounts: info.accounts ?? [], qrUrl: info.qrUrl ?? "",
      };
    }
    return json({
      paymentDetails, ok: true, ref: g.ref, name: g.full_name, committee: g.committee, seat: g.seat, category: g.category, regType: g.reg_type,
      team: g.delegation?.members.map(({committee,seat,name})=>({committee,seat,name})), institution: g.institution, status, amount: g.amount, currency: g.currency, holdUntil: g.hold_expires_at,
      proofSubmittedAt: g.proof_submitted_at, createdAt: g.created_at,
    });
  }

  if (type.includes("multipart/form-data")) {
    if (Number(req.headers.get("content-length")) > 6 * 1024 * 1024) return fail("Upload request too large.",413);
    const form = await req.formData().catch(() => null);
    if (!form) return fail("Invalid upload.");
    const a = await authorise(String(form.get("ref") ?? ""), String(form.get("token") ?? ""));
    if (!a) return fail("This payment link is not valid.", 404);
    const file = form.get("file");
    if (!(file instanceof File)) return fail("Please attach your payment receipt.");
    const ext = TYPES[file.type];
    if (!Object.hasOwn(TYPES, file.type) || !ext || !file.size) return fail("Upload a PNG, JPG, WebP image or a PDF.");
    if (file.size > 5 * 1024 * 1024) return fail("The file is larger than 5 MB.");
    const bytes = new Uint8Array(await file.slice(0, 16).arrayBuffer());
    const matches = (offset:number,...signature:number[]) => signature.every((byte,i)=>bytes[offset+i]===byte);
    const valid = bytes.length>=12 && (
      (ext==="jpg" && matches(0,255,216,255)) ||
      (ext==="png" && matches(0,137,80,78,71,13,10,26,10)) ||
      (ext==="webp" && matches(0,82,73,70,70) && matches(8,87,69,66,80)) ||
      (ext==="pdf" && matches(0,37,80,68,70,45))
    );
    if (!valid) return fail("This file does not match its format. Export the original receipt as JPG, PNG, WebP or PDF.");
    const { error: expiryError } = await a.db.rpc("expire_holds");
    if (expiryError) return fail("Cannot check the payment window. Please retry.",503);
    const { data: cur } = await a.db.from("registrations").select("status").eq("id", a.reg.id).single();
    if (!["pending_payment", "proof_submitted"].includes(cur?.status ?? "")) {
      return fail(cur?.status === "expired" ? "Your payment window has expired. Please register again or contact the Secretariat." : "This registration is no longer awaiting payment.", 409);
    }
    const path = `${a.reg.id}/${crypto.randomUUID()}.${ext}`;
    const up = await a.db.storage.from("payment-proofs").upload(path, file, { contentType: file.type, upsert: false });
    if (up.error) { console.error(up.error); return fail("Upload failed. Please try again.", 500); }
    const note = String(form.get("note") ?? "").trim().slice(0, 500) || null;
    const { data: saved, error } = await a.db.from("registrations").update({
      status: "proof_submitted", proof_path: path, proof_submitted_at: new Date().toISOString(), payment_note: note,
    }).eq("id", a.reg.id).in("status", ["pending_payment", "proof_submitted"]).select(`${REG_COLUMNS}, ${ADMIN_DETAILS}, proof_submitted_at`).maybeSingle();
    if (error || !saved) {
      await a.db.storage.from("payment-proofs").remove([path]);
      return fail("Please refresh to check your latest payment status.", error ? 500 : 409);
    }
    const notice = notifyAdmins(a.db, saved as Reg, "proofSubmitted", note ? `Delegate note: ${note}` : "");
    const p=Promise.allSettled([notice,...(saved.delegation?[sendTemplate(a.db,saved as Reg,"receipt")]:[])]);
    // deno-lint-ignore no-explicit-any
    const rt = (globalThis as any).EdgeRuntime;
    if (rt?.waitUntil) rt.waitUntil(p); else await p;
    return json({ ok: true });
  }
  return fail("Unsupported request.", 415);
});
