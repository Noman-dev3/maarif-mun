// Shared helpers for MAARIF MUN edge functions.
import { createClient, type SupabaseClient } from "jsr:@supabase/supabase-js@2";

export const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

export const fail = (message: string, status = 400, code?: string) => json({ ok: false, error: message, code }, status);

export const service = (): SupabaseClient =>
  createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

export async function sha256(s: string) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/* ───────────────────────── email (Resend) */

type Templates = Record<string, { subject: string; body: string }>;
export type PrivateSettings = {
  adminRecipients?: string[]; fromName?: string; fromEmail?: string; replyTo?: string; siteUrl?: string;
  notify?: { newRegistration?: boolean; proofSubmitted?: boolean }; templates?: Templates;
};

export async function loadEmailConfig(db: SupabaseClient) {
  const [{ data: priv }, { data: key }] = await Promise.all([
    db.from("private_settings").select("data").eq("id", "main").single(),
    db.from("secrets").select("value").eq("name", "RESEND_API_KEY").maybeSingle(),
  ]);
  return { settings: (priv?.data ?? {}) as PrivateSettings, apiKey: (key?.value as string | undefined) ?? "" };
}

export const render = (tpl: string, vars: Record<string, string>) =>
  tpl.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, k) => vars[k] ?? "");

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

export function emailHtml(text: string, heading: string) {
  const paras = esc(text)
    .replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" style="color:#00897b;font-weight:600;word-break:break-all">$1</a>')
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 16px;line-height:1.6">${p.replace(/\n/g, "<br>")}</p>`)
    .join("");
  return `<!doctype html><html><body style="margin:0;background:#f5f7fa;font-family:Helvetica,Arial,sans-serif;color:#10203d">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f5f7fa;padding:32px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden">
<tr><td style="background:#0b1e47;padding:24px 28px;color:#ffffff"><div style="font-size:18px;font-weight:700;letter-spacing:.02em">MAARIF MUN</div><div style="font-size:13px;color:#e2ae46;margin-top:4px">${esc(heading)}</div></td></tr>
<tr><td style="padding:28px;font-size:15px">${paras}</td></tr>
<tr><td style="padding:18px 28px;border-top:1px solid #e3e7ee;font-size:12px;color:#7a8499">MAARIF MUN · 2nd Edition · Hayatabad Campus, Peshawar</td></tr>
</table></td></tr></table></body></html>`;
}

export async function sendEmail(
  cfg: { settings: PrivateSettings; apiKey: string },
  msg: { to: string[]; subject: string; text: string; heading: string; replyTo?: string },
): Promise<{ ok: boolean; id?: string; error?: string }> {
  const { settings, apiKey } = cfg;
  if (!apiKey) return { ok: false, error: "Resend API key not set" };
  if (!settings.fromEmail) return { ok: false, error: "Sender address not set" };
  const to = msg.to.filter((x) => EMAIL_RE.test(x));
  if (!to.length) return { ok: false, error: "No recipients" };
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: `${settings.fromName || "MAARIF MUN"} <${settings.fromEmail}>`,
        to,
        subject: msg.subject,
        text: msg.text,
        html: emailHtml(msg.text, msg.heading),
        ...(msg.replyTo && EMAIL_RE.test(msg.replyTo) ? { reply_to: msg.replyTo } : {}),
      }),
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, error: (j as { message?: string }).message ?? `Resend error ${res.status}` };
    return { ok: true, id: (j as { id?: string }).id };
  } catch (e) {
    return { ok: false, error: String(e) };
  }
}

export type Reg = {
  id: string; ref: string; full_name: string; email: string; whatsapp: string; institution: string; category: string; reg_type: string;
  committee: string; seat: string; amount: number | null; currency: string | null; hold_expires_at: string | null; status: string;
};

export function regVars(r: Reg, extra: Record<string, string> = {}) {
  const fmt = (d?: string | null) => (d ? new Date(d).toLocaleString("en-GB", { timeZone: "Asia/Karachi", dateStyle: "medium", timeStyle: "short" }) + " PKT" : "");
  return {
    name: r.full_name, ref: r.ref, committee: r.committee, seat: r.seat, category: r.category, institution: r.institution,
    email: r.email, whatsapp: r.whatsapp, regType: r.reg_type,
    amount: r.amount ? `${r.currency ?? "PKR"} ${Number(r.amount).toLocaleString("en-US")}` : "the registration fee",
    holdUntil: fmt(r.hold_expires_at), ...extra,
  };
}

/** Sends a templated email to the delegate and records it on the registration. */
export async function sendTemplate(db: SupabaseClient, r: Reg, template: string, extra: Record<string, string> = {}) {
  const cfg = await loadEmailConfig(db);
  const t = cfg.settings.templates?.[template];
  if (!t) return { ok: false, error: `Template "${template}" missing` };
  const vars = regVars(r, extra);
  const res = await sendEmail(cfg, {
    to: [r.email], subject: render(t.subject, vars), text: render(t.body, vars), heading: render(t.subject, vars),
    replyTo: cfg.settings.replyTo || cfg.settings.adminRecipients?.[0],
  });
  await logEmail(db, r.id, { template, to: r.email, ok: res.ok, error: res.error });
  return res;
}

/** Notifies the Secretariat inbox(es). The delegate's email is the reply-to, so replies go straight to them. */
export async function notifyAdmins(db: SupabaseClient, r: Reg, kind: "newRegistration" | "proofSubmitted", extra = "") {
  const cfg = await loadEmailConfig(db);
  if (cfg.settings.notify?.[kind] === false) return { ok: true };
  const title = kind === "newRegistration" ? `New registration ${r.ref}` : `Payment proof received — ${r.ref}`;
  const lines = [
    `${kind === "newRegistration" ? "A new delegate has registered." : "A delegate has uploaded a payment receipt. Verify it in the dashboard."}`,
    "",
    `Reference: ${r.ref}`, `Name: ${r.full_name}`, `Email: ${r.email}`, `WhatsApp: ${r.whatsapp}`, `Institution: ${r.institution}`,
    `Category: ${r.category}`, `Type: ${r.reg_type}`, `Committee: ${r.committee}`, `Seat: ${r.seat}`,
    `Amount: ${regVars(r).amount}`, extra,
    cfg.settings.siteUrl ? `\nDashboard: ${cfg.settings.siteUrl.replace(/\/$/, "")}/admin/#/delegates/${r.ref}` : "",
  ].join("\n");
  const res = await sendEmail(cfg, { to: cfg.settings.adminRecipients ?? [], subject: `${title} · ${r.committee} · ${r.seat}`, text: lines, heading: title, replyTo: r.email });
  await logEmail(db, r.id, { template: `admin:${kind}`, to: (cfg.settings.adminRecipients ?? []).join(", "), ok: res.ok, error: res.error });
  return res;
}

export async function logEmail(db: SupabaseClient, id: string, entry: Record<string, unknown>) {
  const { data } = await db.from("registrations").select("email_log").eq("id", id).single();
  const log = Array.isArray(data?.email_log) ? data!.email_log : [];
  log.push({ at: new Date().toISOString(), ...entry });
  await db.from("registrations").update({ email_log: log.slice(-50) }).eq("id", id);
}

export const REG_COLUMNS = "id, ref, full_name, email, whatsapp, institution, category, reg_type, committee, seat, amount, currency, hold_expires_at, status";
