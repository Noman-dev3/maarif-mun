import { CORS, fail, json, loadEmailConfig, sendEmail, service, sha256 } from "../_shared/core.ts";
import { encode } from "npm:uqr@0.1.2";

const denied = () => fail("Code or session invalid. Please sign in again.",401);
Deno.serve(async req => {
 if(req.method==="OPTIONS") return new Response("ok",{headers:CORS});
 if(req.method!=="POST") return fail("POST required",405);
 try {
  const {action,email,code,token}=await req.json();
  const db=service(), access=()=>db.from("executive_access");
  const time=(offset=0)=>new Date(Date.now()+offset).toISOString();
  if(action==="request" || action==="verify"){
   if(typeof email!=="string") return denied();
   const address=email.trim().toLowerCase();
   if(action==="request"){
    const pin=crypto.randomUUID().replaceAll("-","").slice(-16);
    const {data,error}=await access().update({sent_at:time(),code_digest:await sha256(pin)})
     .eq("email",address).lt("sent_at",time(-90000)).select("email").maybeSingle();
    if(error) throw error;
    if(data){
     const sent=await sendEmail(await loadEmailConfig(db),{to:[data.email],subject:"Maarif MUN executive sign-in",heading:"Executive dashboard",text:"Your one-time sign-in code is "+pin+"\n\nIt expires in 10 minutes. Keep it private. If you did not request this code, ignore this email."});
     if(!sent.ok) return fail("Unable to deliver the code. Try again in two minutes.",503);
    }
    return json({ok:true});
   }
   if(typeof code!=="string" || !/^[a-f0-9]{16}$/.test(code)) return denied();
   const session=crypto.randomUUID(), until=time(3600000);
   const {data}=await access().update({code_digest:null,session_digest:await sha256(session),valid_until:until})
    .eq("email",address).eq("code_digest",await sha256(code)).gt("sent_at",time(-600000)).select("email").maybeSingle();
   return data?json({ok:true,token:session,until}):denied();
  }
  if(typeof token!=="string" || token.length!==36) return denied();
  const digest=await sha256(token);
  if(action==="logout"){
   await access().update({session_digest:null,valid_until:null}).eq("session_digest",digest);
   return json({ok:true});
  }
  if(!["report","inspect","admit"].includes(action)) return denied();
  const {data:user}=await access().select("display_name,designation,scanner_id").eq("session_digest",digest).gt("valid_until",time()).maybeSingle();
  if(!user) return denied();
  if(action!=="report"){
   if(!user.scanner_id) return denied();
   const invalid=()=>json({ok:true,state:"invalid"});
   if(typeof code!=="string" || !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(code)) return invalid();
   const pass=await db.from("event_passes").select("registration_id,fingerprint").eq("code",code).maybeSingle();
   if(pass.error) throw pass.error;
   if(!pass.data) return invalid();
   const {data:r,error}=await db.from("registrations").select("id,ref,institution,delegation,full_name,committee,seat")
    .eq("id",pass.data.registration_id).eq("status","paid").maybeSingle();
   if(error) throw error;
   if(!r) return invalid();
   for(const {name,committee,seat} of r.delegation?.members ?? [{name:r.full_name,committee:r.committee,seat:r.committee==="Observer"?"General access":r.seat}]){
    if(await sha256(JSON.stringify([r.id,r.ref,name,committee,seat]))!==pass.data.fingerprint) continue;
    const person={ok:true,name,committee,seat,institution:r.institution,ref:r.ref};
    if(action==="admit"){
     const ins=await db.from("event_entries").insert({code,staff_id:user.scanner_id});
     if(!ins.error) return json({...person,state:"admitted"});
     if(ins.error.code!=="23505") throw ins.error;
    }
    const today=new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Karachi"}).format(new Date());
    const entry=await db.from("event_entries").select("scanned_at").eq("code",code).eq("event_day",today).maybeSingle();
    if(entry.error || (action==="admit"&&!entry.data)) throw Error();
    return json({...person,state:entry.data?"used":"valid",time:entry.data?.scanned_at});
   }
   return invalid();
  }
  const dg=user.designation==="Director-General";
  const [{data:content,error:ce},{data:holds,error:he}]=await Promise.all([
   db.from("site_content").select("data").single(),db.rpc("seat_status")]);
  if(ce||he) throw Error();
  const seats=content.data.committees.flatMap((c:{id:string,seats:{name:string}[]})=>c.seats.map(s=>({
   committee:c.id,seat:s.name,status:holds.find((h:{committee:string,seat:string})=>h.committee===c.id&&h.seat===s.name)?.status||"available"
  })));
  const rows=[];
  for(let start=0;;start+=400){
   const {data,error}=await db.from("registrations").select("id,ref,created_at,full_name,institution,reg_type,committee,seat,status,hold_expires_at,delegation"+(dg?",whatsapp,email":""))
    .order("created_at").order("id").range(start,start+399);
   if(error||!data) throw Error();
   const batch=data as unknown as Record<string,any>[];
   const passes=new Map<string,string>();
   if(dg && batch.length){
    for(let j=0;;j+=400){
     const result=await db.from("event_passes").select("code,fingerprint").in("registration_id",batch.map(r=>r.id)).order("code").range(j,j+399);
     if(result.error) throw result.error;
     for(const p of result.data) passes.set(p.fingerprint,p.code);
     if(result.data.length<400) break;
    }
   }
   for(const r of batch){
    const expired=(r.status==="pending_payment" || (r.delegation && r.status==="proof_submitted")) && Date.parse(r.hold_expires_at)<Date.now();
    const status=expired?"Expired":r.status==="paid"?"Confirmed":r.status==="rejected"?"Rejected":r.status==="expired"?"Expired":"Pending";
    for(const {name,committee,seat} of r.delegation?.members ?? [{name:r.full_name,committee:r.committee,seat:r.committee==="Observer"?"General access":r.seat}]){
     let qr;
     if(dg && status==="Confirmed"){
      const hash=await sha256(JSON.stringify([r.id,r.ref,name,committee,seat]));
      const pass=passes.get(hash);
      if(pass) qr=encode("https://maarifmun.org/admin/#/checkin/"+pass,{border:4,ecc:"M"}).data.map(line=>Array.from(line,Number).join(""));
     }
     rows.push({committee,seat,name,status,ref:r.ref,date:r.created_at,institution:r.institution,type:r.reg_type,team:r.delegation?.name||"",
      ...(dg?{email:r.email,phone:r.whatsapp,qr}:{} )});
    }
   }
   if(data.length<400) break;
  }
  return json({ok:true,canScan:!!user.scanner_id,rows,seats,name:user.display_name,role:user.designation});
 }catch{return fail("Unable to load the dashboard. Please retry.",503)}
});