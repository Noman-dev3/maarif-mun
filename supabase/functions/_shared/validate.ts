// Field rules shared by the website and the edge functions, so both always agree.
// Each *Error function returns a message for the visitor, or "" when the value is fine.

const KEY_MASH = /asdf|qwer|zxcv|hjkl|qazwsx|123456/i;
const FAKE_WORDS = /^(test|testing|tester|fake|dummy|sample|example|unknown|anonymous|nobody|abc|abcd|xyz|xxx|none|null|undefined|name|user|admin|na|n\/a|nil)$/i;

/** Keyboard mashing, "aaaa", or a long Latin word without a single vowel. */
function looksFake(text: string) {
  if (KEY_MASH.test(text) || /(.)\1{3,}/iu.test(text)) return true;
  const words = text.split(/[\s.,'’()/&-]+/).filter(Boolean);
  return words.length > 0 && (words.every((w) => FAKE_WORDS.test(w)) || words.some((w) => /^[a-z]{6,}$/i.test(w) && w !== w.toUpperCase() && !/[aeiouy]/i.test(w)));
}

export const tidy = (s: string) => s.normalize("NFC").replace(/\s+/g, " ").trim();

export function nameError(raw: string, full = true): string {
  const name = tidy(raw);
  if (name.length < (full ? 3 : 2) || name.length > 120) return full ? "Enter your full name." : "Enter your name.";
  if (!/^[\p{L}\p{M}][\p{L}\p{M} .'’-]*$/u.test(name)) return "Use letters only in your name, without numbers or symbols.";
  const words = name.split(" ").filter((w) => /\p{L}/u.test(w));
  if (full && (words.length < 2 || !words.some((w) => (w.match(/\p{L}/gu)?.length ?? 0) >= 2))) return "Enter your first and last name, as on your school record.";
  if (looksFake(name) || words.some((w) => /^(test|testing|fake|dummy)$/i.test(w))) return "Enter your real name. It appears on your pass.";
  return "";
}

export function schoolError(raw: string): string {
  const school = tidy(raw);
  if (school.length < 2 || school.length > 160) return "Enter your school, college or university.";
  if (!/^[\p{L}\p{M}\p{N} .,'’&()/#:–-]+$/u.test(school) || (school.match(/\p{L}/gu)?.length ?? 0) < 2 || looksFake(school))
    return "Enter the real name of your school, college or university.";
  return "";
}

/** "0300 1234567", "923001234567" and "+92 300 1234567" all become "+923001234567". */
export function normalisePhone(raw: string): string {
  const compact = raw.replace(/[\s().-]/g, "");
  if (!/^\+?\d+$/.test(compact)) return "";
  if (/^03\d{9}$/.test(compact)) return "+92" + compact.slice(1);
  if (/^923\d{9}$/.test(compact)) return "+" + compact;
  if (compact.startsWith("00")) return "+" + compact.slice(2);
  return compact.startsWith("+") ? compact : "";
}

export function phoneError(raw: string): string {
  const phone = normalisePhone(raw);
  if (!phone) return "Enter your WhatsApp number, e.g. 0300 1234567. Outside Pakistan, start with + and the country code.";
  if (phone.startsWith("+92") ? !/^\+923\d{9}$/.test(phone) : !/^\+[1-9]\d{9,14}$/.test(phone))
    return phone.startsWith("+92") ? "Enter a Pakistani mobile number with 11 digits, e.g. 0300 1234567." : "Enter the complete number with its country code.";
  if (/(\d)\1{6,}/.test(phone)) return "Enter your real WhatsApp number.";
  return "";
}

const DOMAIN_TYPOS: Record<string, string> = {};
for (const [right, wrong] of Object.entries({
  "gmail.com": "gmial.com gmai.com gmal.com gmil.com gamil.com gnail.com gmaill.com gmail.co gmail.con gmail.cm gmail.om gmail.comm gmail.pk gmail.org gmail.net gemail.com gimail.com gmail.vom gmail.xom",
  "yahoo.com": "yaho.com yahooo.com yhoo.com yahoo.con yahoo.co yahoo.cm",
  "hotmail.com": "hotmial.com hotmai.com hotmal.com hotmil.com hotmail.con hotmail.co hotamil.com",
  "outlook.com": "outlok.com outloo.com outlook.con outlook.co outllok.com",
  "icloud.com": "iclod.com icloud.con icloud.co icoud.com",
})) for (const w of wrong.split(" ")) DOMAIN_TYPOS[w] = right;

const DISPOSABLE = new Set((
  "mailinator.com guerrillamail.com guerrillamail.net guerrillamail.org guerrillamailblock.com sharklasers.com grr.la 10minutemail.com 10minutemail.net 20minutemail.com " +
  "temp-mail.org temp-mail.io tempmail.com tempmail.net tempmail.plus tempmailo.com tempail.com tempr.email throwawaymail.com trashmail.com trashmail.de yopmail.com yopmail.fr yopmail.net " +
  "getnada.com nada.email dispostable.com maildrop.cc mailnesia.com mailcatch.com mintemail.com moakt.com emailondeck.com fakeinbox.com fakemail.net spamgourmet.com mytemp.email mohmal.com " +
  "discard.email discardmail.com mail-temp.com tmpmail.org tmpmail.net burnermail.io inboxkitten.com mailsac.com spam4.me mailpoof.com 33mail.com anonbox.net incognitomail.org " +
  "1secmail.com 1secmail.net 1secmail.org minuteinbox.com tmail.ws emailfake.com generator.email luxusmail.org crazymailing.com jetable.org harakirimail.com mail.tm dropmail.me gufum.com"
).split(" "));

const domainOf = (email: string) => email.slice(email.lastIndexOf("@") + 1);

export function emailError(raw: string): string {
  const email = raw.trim().toLowerCase();
  if (email.length > 254 || !/^[a-z0-9!#$%&'*+/=?^_`{|}~-]+(\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*@([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/.test(email))
    return "Enter a valid email address, e.g. name@gmail.com.";
  const local = email.slice(0, email.lastIndexOf("@")), domain = domainOf(email);
  if (local.length > 64) return "Enter a valid email address, e.g. name@gmail.com.";
  if (Object.hasOwn(DOMAIN_TYPOS, domain)) return `Check the spelling. Did you mean ${local}@${DOMAIN_TYPOS[domain]}?`;
  const labels = domain.split(".");
  if (labels.some((_, i) => DISPOSABLE.has(labels.slice(i).join(".")))) return "Temporary email addresses are not accepted. Use your own email.";
  if (/(^|\.)(example\.(com|org|net)|test|invalid|localhost|local)$/.test(domain) || /^(no-?reply|do-?not-?reply|postmaster|mailer-daemon|abuse)$/.test(local))
    return "Use your own email address.";
  if (domain === "gmail.com" || domain === "googlemail.com") {
    const name = local.split("+")[0].replace(/\./g, "");
    if (!/^[a-z0-9]{6,30}$/.test(name)) return "That Gmail address can’t exist. Check it and try again.";
  }
  return "";
}

/** One key per inbox: j.doe+mun@gmail.com and jdoe@gmail.com are the same person. */
export function emailKey(raw: string): string {
  const email = raw.trim().toLowerCase();
  let local = email.slice(0, email.lastIndexOf("@")), domain = domainOf(email);
  if (domain === "googlemail.com") domain = "gmail.com";
  if (/^(gmail|outlook|hotmail|live|icloud|me|proton|protonmail)\.(com|me)$/.test(domain)) local = local.split("+")[0];
  if (domain === "gmail.com") local = local.replace(/\./g, "");
  return `${local}@${domain}`;
}

/** Looks up the domain's mail servers over public DNS. Only the domain is sent, never the address. */
export async function mailDomainError(email: string): Promise<string> {
  const domain = domainOf(email.trim().toLowerCase());
  for (const resolver of ["https://cloudflare-dns.com/dns-query", "https://dns.google/resolve"]) {
    try {
      const res = await fetch(`${resolver}?name=${encodeURIComponent(domain)}&type=MX`, { headers: { accept: "application/dns-json" }, signal: AbortSignal.timeout(4000) });
      if (!res.ok) continue;
      const dns = await res.json() as { Status: number; Answer?: { type: number; data: string }[] };
      if (dns.Status !== 0 && dns.Status !== 3) continue;
      // "0 ." is how a domain declares that it accepts no mail.
      const servers = (dns.Answer ?? []).filter((a) => a.type === 15 && !/^\d+\s+\.$/.test(a.data.trim()));
      return servers.length ? "" : `${domain} can’t receive email. Check the part after the @.`;
    } catch { /* try the next resolver */ }
  }
  return ""; // DNS unreachable: the emailed code still proves the address
}

export function messageError(raw: string): string {
  const message = tidy(raw);
  if (message.length < 10) return "Write a short message (at least 10 characters).";
  if (message.split(" ").length < 3 || looksFake(message)) return "Write your question in a full sentence.";
  if ((message.match(/https?:\/\/|www\./gi)?.length ?? 0) > 2) return "Please remove some of the links from your message.";
  return "";
}

export function studentNumberError(value: string): string {
  const number = value.trim();
  if (!number) return "Enter your Maarif student registration number.";
  if (number.length > 64 || !/\p{Nd}/u.test(number) || !/^[\p{L}\p{M}\p{Nd} ./_-]+$/u.test(number))
    return "Use the registration number on your school record, including at least one digit.";
  return "";
}

export const sharedRooms = ["UNSC","UNHRC","WHO","UNW"];
export const rooms = [...sharedRooms,"FIFA","PNA","CC"];
export type Member = {committee:string;seat:string;name:string;age:number;number:string;secondChoice?:string;cnic?:string;email?:string;whatsapp?:string};
export type Team = {name:string; members:Member[]; kind?:"private"|"institutional"};

// Previously submitted delegations have no kind and retain their stored campus.
export function teamInstitution(kind:Team["kind"], school:boolean, institution:string, campus:string) {
  if (kind === "private") return "Private Delegation";
  if (kind === undefined) return tidy(institution);
  const name = school ? "Pak-Turk Maarif" : tidy(institution);
  const branch = tidy(campus).replace(/\bcampus$/i, "").trim();
  const label = name + " - " + branch + " Campus";
  if (schoolError(name) || schoolError(branch) || label.length > 160 || schoolError(label)) return "";
  return label;
}
export function teamProblem(team:Team,school:boolean){
 if(team?.kind !== undefined && team.kind !== "private" && team.kind !== "institutional") return "Choose Private or Institutional.";
 if(!team || typeof team.name!=="string" || team.name.length>100 || /[\r\n]/.test(team.name) || !Array.isArray(team.members)||team.members.length!==7)return "Enter a delegation of seven students.";
 const names=new Set(),numbers=new Set();
 for(const [i,m] of team.members.entries()){
 if(!m || m.committee!==rooms[i] || typeof m.seat!=="string" || !m.seat.trim() || (i<4 && m.seat!==team.members[0].seat))return "Check the allocation for "+rooms[i]+".";
 if(m.secondChoice!==undefined&&(typeof m.secondChoice!=="string"||m.secondChoice.length>120||!!m.secondChoice&&m.secondChoice===m.seat))return rooms[i]+": Choose a different second choice.";
 if(i<4&&(m.secondChoice??"")!==(team.members[0].secondChoice??""))return "Use the same second-choice country in all four UN committees.";
 if(typeof m.name!=="string"||m.name.length>120||nameError(m.name)||!Number.isInteger(m.age)||m.age<12||m.age>20)return rooms[i]+": Enter a full name and age from 12 to 20.";
 const key=tidy(m.name).toLowerCase()+"|"+m.age;
 if(names.has(key))return "Each delegate must be a different student.";
 names.add(key);
 if(typeof m.number!=="string"|| (school && (studentNumberError(m.number)||numbers.has(m.number.trim().toLowerCase()))) || (!school && m.number))return rooms[i]+": Check the student registration number.";
 numbers.add(m.number.trim().toLowerCase());
 }
 return "";
}
export function cleanTeam(team:Team):Team {
 return {...(team.kind ? {kind:team.kind} : {}),name:tidy(team.name),members:team.members.map(({name,age,committee,seat,number,secondChoice})=>({name:tidy(name),age,committee,seat,number:number.trim(),...(secondChoice?{secondChoice:secondChoice.trim()}:{})}))};
}

/** New registrations only; legacy rosters can still be reviewed and edited. */
export function memberContactsProblem(team:Team):string {
 const seen=new Set<string>();
 for(const m of team.members){
  const cnic=typeof m.cnic==="string"?m.cnic.trim().replace(/-/g,""):"";
  if(!/^[0-9]{13}$/.test(cnic)||!(/^[0-9]{13}$|^[0-9]{5}-[0-9]{7}-[0-9]$/.test(m.cnic?.trim()??"")))return m.committee+": Enter the 13-digit CNIC or B-Form number.";
  if(seen.has(cnic))return "Each delegate must have a different CNIC or B-Form number.";
  seen.add(cnic);
  if(typeof m.email!=="string"||emailError(m.email))return m.committee+": Enter a valid delegate or parent/guardian email.";
  if(typeof m.whatsapp!=="string"||phoneError(m.whatsapp))return m.committee+": Enter a valid delegate or parent/guardian WhatsApp number.";
 }
 return "";
}
export function cleanMemberContacts(team:Team){
 return team.members.map(m=>({committee:m.committee,cnic:m.cnic!.trim().replace(/-/g,""),email:m.email!.trim().toLowerCase(),whatsapp:normalisePhone(m.whatsapp!)}));
}
