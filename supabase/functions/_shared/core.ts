// Shared helpers for MAARIF MUN edge functions.
import { createClient, type SupabaseClient } from "jsr:@supabase/supabase-js@2";

export const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Cache-Control": "no-store", "Content-Type": "application/json" } });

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
  smtpHost?: string; smtpPort?: number; smtpUsername?: string;
  notify?: { newRegistration?: boolean; proofSubmitted?: boolean }; templates?: Templates;
};

export async function loadEmailConfig(db: SupabaseClient) {
  const [{ data: priv }, { data: key }, { data: smtp }] = await Promise.all([
    db.from("private_settings").select("data").eq("id", "main").single(),
    db.from("secrets").select("value").eq("name", "RESEND_API_KEY").maybeSingle(),
    db.from("secrets").select("value").eq("name", "SMTP_PASSWORD").maybeSingle(),
  ]);
  return {
    settings: (priv?.data ?? {}) as PrivateSettings,
    apiKey: (key?.value as string | undefined) ?? "",
    smtpPassword: (smtp?.value as string | undefined) ?? "",
  };
}

export const render = (tpl: string, vars: Record<string, string>) =>
  tpl.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, k) => vars[k] ?? "");

export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

type Message = { to: string[]; cc?: string[]; subject: string; text: string; heading: string; replyTo?: string;
  passHtml?: string; footer?: string; files?: {filename:string; content:string; cid?:string}[] };
export function emailHtml(text: string, heading: string, msg?:Message) {
  const paras = esc(text)
    .replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" style="color:#00897b;font-weight:600;word-break:break-all">$1</a>')
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 16px;line-height:1.6">${p.replace(/\n/g, "<br>")}</p>`)
    .join("");
  return `<!doctype html><html><body style="margin:0;background:#f5f7fa;font-family:Helvetica,Arial,sans-serif;color:#10203d">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f5f7fa;padding:32px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden">
<tr><td style="background:#0b1e47;padding:24px 28px;color:#ffffff;border-bottom:4px solid #d7aa56"><strong style="font-size:18px;letter-spacing:2px">MAARIF MUN</strong><br><span style="font-size:11px;letter-spacing:2px;color:#e0c188">CONFERENCE SECRETARIAT</span></td></tr>
<tr><td style="padding:26px 24px 12px;font-size:15px;line-height:1.55;overflow-wrap:anywhere"><h1 style="margin:0 0 20px;font-size:22px;line-height:1.25;color:#10203d">${esc(heading)}</h1>${paras}${msg?.passHtml??""}</td></tr>
<tr><td style="padding:18px 24px;border-top:1px solid #e3e7ee;font-size:12px;color:#52647a">${esc(msg?.footer || "Conference Secretariat · Hayatabad Campus, Peshawar")}</td></tr>
</table></td></tr></table></body></html>`;
}

function base64Utf8(value: string) {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}
const wrapBase64 = (value: string) => value.match(/.{1,76}/g)?.join("\r\n") ?? value;
const safeHeader = (value: string) => value.replace(/[\r\n]+/g, " ").trim();
const encodedHeader = (value: string) => /^[\x20-\x7e]*$/.test(value) ? safeHeader(value) : "=?UTF-8?B?" + base64Utf8(safeHeader(value)) + "?=";

export function mimeBody(msg:Message,headers:string[],boundary:string) {
  const alt=boundary+"_alt",related=boundary+"_related";
  const part=(f:NonNullable<Message["files"]>[number],sep:string)=>[
    "--"+sep, "Content-Type: "+(f.cid?(f.filename.endsWith(".jpg")?"image/jpeg":"image/png"):"application/pdf"),
    "Content-Transfer-Encoding: base64",
    ...(f.cid?["Content-ID: <"+f.cid+">"]:[]),
    'Content-Disposition: '+(f.cid?"inline":"attachment")+'; filename="'+f.filename+'"',"",wrapBase64(f.content)
  ];
  return [...headers,"","--"+boundary,'Content-Type: multipart/alternative; boundary="'+alt+'"',"",
    "--"+alt,"Content-Type: text/plain; charset=UTF-8","Content-Transfer-Encoding: base64","",wrapBase64(base64Utf8(msg.text)),
    "--"+alt,'Content-Type: multipart/related; boundary="'+related+'"',"",
    "--"+related,"Content-Type: text/html; charset=UTF-8","Content-Transfer-Encoding: base64","",wrapBase64(base64Utf8(emailHtml(msg.text,msg.heading,msg))),
    ...(msg.files??[]).filter(f=>f.cid).flatMap(f=>part(f,related)),
    "--"+related+"--","--"+alt+"--",...(msg.files??[]).filter(f=>!f.cid).flatMap(f=>part(f,boundary)),
    "--"+boundary+"--",""].join("\r\n").replace(/(^|\r\n)\./g,"$1..");
}

async function sendSmtpEmail(
  settings: PrivateSettings,
  password: string,
  msg: Message,
): Promise<{ ok: boolean; id?: string; error?: string }> {
  const host = safeHeader(settings.smtpHost || "smtp.gmail.com");
  const port = Number(settings.smtpPort ?? 465);
  const username = safeHeader(settings.smtpUsername || "");
  const fromEmail = safeHeader(settings.fromEmail || username);
  // Only the configured Gmail transport may receive the stored Gmail password.
  if (host !== "smtp.gmail.com" || port !== 465)
    return { ok: false, error: "Gmail requires smtp.gmail.com on port 465." };
  if (!EMAIL_RE.test(username) || !EMAIL_RE.test(fromEmail))
    return { ok: false, error: "Enter a valid SMTP username and sender email address." };
  const recipients = msg.to.filter((x) => EMAIL_RE.test(x));
  if (!recipients.length) return { ok: false, error: "No valid recipients." };

  let conn: Deno.Conn | undefined;
  let reader: ReadableStreamDefaultReader<string> | undefined;
  let writer: WritableStreamDefaultWriter<Uint8Array> | undefined;
  try {
    conn = await Deno.connectTls({ hostname: host, port });
    reader = conn.readable.pipeThrough(new TextDecoderStream()).getReader();
    writer = conn.writable.getWriter();
    let buffer = "";
    const line = async () => {
      while (true) {
        const at = buffer.indexOf("\n");
        if (at >= 0) {
          const out = buffer.slice(0, at).replace(/\r$/, "");
          buffer = buffer.slice(at + 1);
          return out;
        }
        const next = await reader!.read();
        if (next.done) throw new Error("SMTP connection closed unexpectedly.");
        buffer += next.value;
      }
    };
    const reply = async () => {
      const lines: string[] = [];
      let code = 0;
      while (true) {
        const current = await line();
        lines.push(current);
        const match = current.match(/^(\d{3})([ -])/);
        if (!match) throw new Error("Invalid SMTP response: " + current.slice(0, 180));
        code = Number(match[1]);
        if (match[2] === " ") break;
      }
      return { code, message: lines.join(" | ") };
    };
    const command = async (value: string, accepted: number[]) => {
      await writer!.write(new TextEncoder().encode(value + "\r\n"));
      const response = await reply();
      if (!accepted.includes(response.code)) throw new Error("SMTP " + response.code + ": " + response.message.slice(0, 240));
      return response;
    };

    const greeting = await reply();
    if (greeting.code !== 220) throw new Error("SMTP " + greeting.code + ": " + greeting.message.slice(0, 240));
    await command("EHLO maarif-mun.local", [250]);
    await command("AUTH LOGIN", [334]);
    await command(base64Utf8(username), [334]);
    await command(base64Utf8(password.replace(/\s+/g, "")), [235]);
    await command("MAIL FROM:<" + fromEmail + ">", [250]);
    for (const recipient of [...recipients, ...(msg.cc ?? [])]) await command("RCPT TO:<" + recipient + ">", [250, 251]);
    await command("DATA", [354]);

    const boundary = "mmun_" + crypto.randomUUID().replace(/-/g, "");
    const from = encodedHeader(settings.fromName || "MAARIF MUN") + " <" + fromEmail + ">";
    const headers = [
      "From: " + from,
      "To: " + recipients.join(", "),
      ...(msg.cc?.length ? ["Cc: " + msg.cc.join(", ")] : []),
      ...(msg.replyTo && EMAIL_RE.test(msg.replyTo) ? ["Reply-To: " + safeHeader(msg.replyTo)] : []),
      "Subject: " + encodedHeader(msg.subject),
      "Date: " + new Date().toUTCString(),
      "Message-ID: <" + crypto.randomUUID() + "@" + host + ">",
      "MIME-Version: 1.0",
      "Content-Type: multipart/mixed; boundary=\"" + boundary + "\"",
    ];
    const body = mimeBody(msg,headers,boundary);
    await writer.write(new TextEncoder().encode(body + "\r\n.\r\n"));
    const sent = await reply();
    if (sent.code !== 250) throw new Error("SMTP " + sent.code + ": " + sent.message.slice(0, 240));
    try { await command("QUIT", [221]); } catch { /* message has already been accepted */ }
    return { ok: true, id: crypto.randomUUID() };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  } finally {
    try { await reader?.cancel(); } catch { /* ignore close errors */ }
    try { await writer?.close(); } catch { /* ignore close errors */ }
    try { conn?.close(); } catch { /* ignore close errors */ }
  }
}

export async function sendEmail(
  cfg: { settings: PrivateSettings; apiKey: string; smtpPassword?: string },
  msg: Message,
): Promise<{ ok: boolean; id?: string; error?: string }> {
  const { settings, apiKey, smtpPassword } = cfg;
  const to = msg.to.filter((x) => EMAIL_RE.test(x));
  if (!to.length) return { ok: false, error: "No recipients" };
  const seen = new Set(to.map(x => x.trim().toLowerCase()));
  const cc = (msg.cc ?? []).map(x => x.trim()).filter(x => {
    const key = x.toLowerCase();
    if (!EMAIL_RE.test(x) || /[,;<>]/.test(x) || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  if (smtpPassword && settings.smtpUsername)
    return await sendSmtpEmail(settings, smtpPassword, { ...msg, to, cc });
  if (!apiKey) return { ok: false, error: "Gmail SMTP is not configured and no Resend fallback key is set." };
  if (!settings.fromEmail) return { ok: false, error: "Sender address not set" };
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: "Bearer " + apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: (settings.fromName || "MAARIF MUN") + " <" + settings.fromEmail + ">",
        to,
        ...(cc.length ? { cc } : {}),
        subject: msg.subject,
        text: msg.text,
        html: emailHtml(msg.text, msg.heading,msg),
        attachments: msg.files?.map(f=>({filename:f.filename,content:f.content,...(f.cid?{content_id:f.cid,content_type:f.filename.endsWith(".jpg")?"image/jpeg":"image/png"}:{content_type:"application/pdf"})})),
        ...(msg.replyTo && EMAIL_RE.test(msg.replyTo) ? { reply_to: msg.replyTo } : {}),
      }),
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, error: (j as { message?: string }).message ?? "Resend error " + res.status };
    return { ok: true, id: (j as { id?: string }).id };
  } catch (e) {
    return { ok: false, error: String(e) };
  }
}

export type Reg = {
  delegation?: import("./validate.ts").Team | null;
  age?: number | null; maarif_student_number?: string | null; experience?: string | null;
  created_at?: string; policies_accepted_at?: string | null; proof_submitted_at?: string | null;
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
  const observerTemplates: Record<string, { subject: string; body: string }> = {
    received: { subject: "MAARIF MUN observer registration", body: "Dear {{name}},\n\nYour observer reference is {{ref}}. Please pay {{amount}} by {{holdUntil}} and upload your receipt using this private link.\n{{paymentLink}}\n\nObserver passes do not include a committee seat." },
    confirmed: { subject: "MAARIF MUN observer pass confirmed", body: "Dear {{name}},\n\nYour observer pass is confirmed. Please keep your reference {{ref}} for check-in." },
    rejected: { subject: "MAARIF MUN observer payment", body: "Dear {{name}},\n\nWe could not verify payment for observer registration {{ref}}. {{reason}} Please contact the Secretariat." },
  };
  const teamTemplates:Record<string,{subject:string;body:string}>={
    received:{subject:"Delegation {{ref}} — payment instructions",body:"Dear {{name}},\n\nYour seven places are held until {{holdUntil}}. Pay {{amount}} together. Open this private link for bank details and upload one receipt.\n{{paymentLink}}\n\n{{roster}}"},
    receipt:{subject:"Receipt received — {{ref}}",body:"Dear {{name}}, we received the receipt for your delegation. Expected total {{amount}}. The Secretariat must verify payment by {{holdUntil}} to confirm all seven seats. Please contact us promptly if the deadline is near."},
    confirmed:{subject:"Delegation confirmed — {{ref}}",body:"Dear {{name}}, payment of {{amount}} has been verified. All seven places are confirmed.\n\n{{roster}}"},
    rejected:{subject:"Delegation {{ref}} — payment issue",body:"We could not confirm the delegation. {{reason}} Please contact the Secretariat."}
  };
  const t = template==="confirmed" && r.amount===0 ? {subject:"Registration confirmed · {{ref}}",body:"Dear {{name}},\n\nYour registration {{ref}} is confirmed. No payment is required.\n\n{{roster}}"} : r.delegation ? teamTemplates[template] : r.committee === "Observer" ? observerTemplates[template] : cfg.settings.templates?.[template];
  if (!t) return { ok: false, error: `Template "${template}" missing` };
  const vars = regVars(r, {...extra,roster:r.delegation?.members.map(m=>[m.committee,m.seat,m.name].join(" · ")).join("\n")??""});
  let pack, cc: string[] | undefined;
  if(template==="confirmed"){
    if(r.status!=="paid")return {ok:false,error:"Pass requires confirmation"};
    try {
      const {preparePasses}=await import("./passes.ts");
      pack=await preparePasses(db,r);
      if (r.committee !== "Observer") {
        const { data, error } = await db.from("executive_access")
          .select("email,designation,display_name").not("scanner_id","is",null)
          .in("designation",["President","Secretary-General","Director-General"]);
        const approved = new Set(["President:Hammad","Secretary-General:Waleed","Director-General:Ibrahim"]);
        cc = (data ?? []).filter(x => approved.has(x.designation + ":" + x.display_name))
          .map(x => x.email).filter(x => /^[^@\s]+@pakturkmaarif\.edu\.pk$/i.test(x));
        if (error || cc.length !== approved.size) {
          console.warn("Executive confirmation CC list incomplete");
        }
      }
    } catch {
      const error="Pass generation failed. Retry the confirmation from Registrations.";
      await logEmail(db,r.id,{template,to:r.email,ok:false,error});
      return {ok:false,error};
    }
  }
  const res = await sendEmail(cfg, {
    cc, passHtml:pack?.html,files:pack?.files,footer:pack?.footer,
    to: [r.email], subject: render(t.subject, vars), text: render(t.body, vars)+(pack?"\n\nPlease bring the attached PDF pass and original proof of age. Each pass is personal and checked at entry.":""), heading: render(t.subject, vars),
    replyTo: cfg.settings.replyTo || cfg.settings.adminRecipients?.[0],
  });
  await logEmail(db, r.id, { template, to: r.email, ok: res.ok, error: res.error });
  return res;
}

/** Notifies the Secretariat inbox(es). The delegate's email is the reply-to, so replies go straight to them. */
export async function notifyAdmins(db: SupabaseClient, r: Reg, kind: "newRegistration" | "proofSubmitted", extra = "") {
  const cfg = await loadEmailConfig(db);
  if (cfg.settings.notify?.[kind] === false) return { ok: true };
  const proof = kind === "proofSubmitted";
  const observer = r.committee === "Observer";
  const amount = r.amount == null ? "Not recorded" : `${r.currency || "PKR"} ${Number(r.amount).toLocaleString("en-US")}`;
  const title = `${r.ref} · ${amount} · ${proof ? "Receipt to verify" : "New registration"}`;
  const time = (value?: string | null) => value && Number.isFinite(Date.parse(value))
    ? new Date(value).toLocaleString("en-GB", { timeZone: "Asia/Karachi", dateStyle: "medium", timeStyle: "short" }) + " PKT"
    : "Not recorded";
  const plain = (value: string) => value.replace(/\s+/g, " ").replace(/https?:\/\//gi, "").trim();
  const lines = [
    `Reference: ${r.ref}`, `Expected fee: ${amount}`,
    `Participant: ${r.full_name}`,
    proof ? "Receipt submitted. Check the credit in your account before confirming payment." : "Awaiting payment",
    proof ? `Receipt uploaded: ${time(r.proof_submitted_at)}` : `Payment deadline: ${time(r.hold_expires_at)}`,
    `Open registration: https://maarifmun.org/admin#/delegates/${encodeURIComponent(r.ref)}`,
    "",
    `Registered: ${time(r.created_at)}`,
    ...(r.delegation?[]:[`Age: ${r.age ?? "Not recorded"}`]), `Institution: ${r.institution}`,
    `Registration type: ${r.reg_type}`,
    ...(r.maarif_student_number ? [`Maarif student registration number: ${r.maarif_student_number}`] : []),
    `Email: ${r.email}`, `WhatsApp: ${r.whatsapp}`,
    ...(r.delegation ? ["Delegation: "+(r.delegation.name||r.institution), "Delegation Lead: "+r.full_name,"Seven delegates · "+(r.reg_type==="School Delegate"?"Maarif":"Non-Maarif"),...r.delegation.members.map(m=>[m.committee,m.seat,m.name,"Age "+m.age,m.number].filter(Boolean).join(" · "))] : observer ? ["Observer pass (no committee seat)"] : [
      `Committee: ${r.committee}`, `Country or portfolio: ${r.seat}`,
      `MUN experience: ${r.experience ? plain(r.experience) : "Not provided"}`,
    ]),
    `Code of Conduct and refund policy accepted: ${time(r.policies_accepted_at)}`,
    ...(extra ? ["", plain(extra)] : []),
  ].join("\n");
  const res = await sendEmail(cfg, { to: cfg.settings.adminRecipients ?? [], subject: title, text: lines, heading: title, replyTo: r.email });
  await logEmail(db, r.id, { template: `admin:${kind}`, to: (cfg.settings.adminRecipients ?? []).join(", "), ok: res.ok, error: res.error });
  return res;
}

export async function logEmail(db: SupabaseClient, id: string, entry: Record<string, unknown>) {
  const { data } = await db.from("registrations").select("email_log").eq("id", id).single();
  const log = Array.isArray(data?.email_log) ? data!.email_log : [];
  log.push({ at: new Date().toISOString(), ...entry });
  await db.from("registrations").update({ email_log: log.slice(-50) }).eq("id", id);
}

export const ADMIN_DETAILS = "age, maarif_student_number, experience, created_at, policies_accepted_at";
export const REG_COLUMNS = "delegation, id, ref, full_name, email, whatsapp, institution, category, reg_type, committee, seat, amount, currency, hold_expires_at, status";
