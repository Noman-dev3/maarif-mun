import {createClient} from "jsr:@supabase/supabase-js@2";
import {CORS,fail,json,service,sha256,loadEmailConfig,sendEmail} from "../_shared/core.ts";
import {emailError,phoneError,normalisePhone,schoolError,tidy} from "../_shared/validate.ts";
const clean=(v:unknown,n:number)=>typeof v==="string"?tidy(v).slice(0,n):"";
const key=(v:string)=>v.toUpperCase().replace(/[^A-Z0-9]/g,"").replace(/^AMB/,"");
const base=()=>Deno.env.get("PUBLIC_SITE_URL")||"https://maarifmun.org";
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:CORS});
 if(req.method!=="POST")return fail("Method not allowed",405);
 const b=await req.json().catch(()=>null);if(!b||typeof b!=="object")return fail("Invalid request");
 const db=service(), action=String(b.action??"");
 const ip=await sha256((req.headers.get("x-forwarded-for")??"unknown").split(",")[0].trim()+"|"+Deno.env.get("SUPABASE_URL"));
 const adminActions=["list","approve","decline","suspend","add","resend","refer","settings"];
 let actor:string|undefined;
 if(adminActions.includes(action)){
  const user=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_ANON_KEY")!,{global:{headers:{Authorization:req.headers.get("Authorization")??""}},auth:{persistSession:false}});
  const {data:allowed}=await user.rpc("is_admin",{min_role:"admin"});
  const {data:me}=await user.auth.getUser();
  if(allowed!==true||!me.user)return fail("Not authorised.",403);
  actor=me.user.id;
 }
 const audit=async(entity:string,id:string,details:unknown)=>db.from("audit_log").insert({actor,action:"ambassador_"+action,entity,entity_id:id,details});
 if(action==="apply"||action==="add"){
  const first=clean(b.firstName,60),last=clean(b.lastName,60),email=clean(b.email,254).toLowerCase(),whatsapp=clean(b.whatsapp,32),school=clean(b.school,160),grade=clean(b.grade,40);
  if(!first||!last||!/\p{L}/u.test(first)||!/\p{L}/u.test(last)||emailError(email)||phoneError(whatsapp)||schoolError(school)||!grade||typeof b.maarif!=="boolean"||b.accepted!==true)return fail("Complete all required fields and accept the rules.");
  if(action==="apply"){
   const {count,error}=await db.from("ambassadors").select("id",{head:true,count:"exact"}).eq("ip_hash",ip).gte("created_at",new Date(Date.now()-3600000).toISOString());
   if(error||(count??0)>=5)return fail("Please try again later.",429);
  }
  const estimate=b.estimate===""||b.estimate==null?null:Number(b.estimate);
  if(estimate!==null&&(!Number.isInteger(estimate)||estimate<0||estimate>1000))return fail("Check the estimated delegate count.");
  const {data,error}=await db.from("ambassadors").insert({first_name:first,last_name:last,email,whatsapp:normalisePhone(whatsapp),school,grade,maarif:b.maarif,instagram_consent:b.instagram===true,outreach:clean(b.outreach,500),estimate,ip_hash:ip}).select("id").single();
  if(error&&error.code!=="23505")return fail("Could not save application. Please retry.",503);
  if(actor&&data)await audit("ambassadors",data.id,{status:"pending"});
  return json({ok:true,message:"Application received. The Secretariat will review it."});
 }
 if(action==="programme"){const {data}=await db.from("ambassador_settings").select("cutoff_at,count_maarif").eq("id","main").single();return json({ok:true,settings:data});}
 if(action==="lookup"){
  const {data:allowed}=await db.rpc("ambassador_lookup_allowed",{p_ip:ip});if(allowed!==true)return fail("Too many code checks. Try again in a minute.",429);
  const normalized=key(clean(b.code,80));if(!normalized)return json({ok:true,found:false});
  // Query the normalized code with an indexed, parameterized expression via a service-only RPC.
  const {data,error}=await db.rpc("ambassador_lookup",{p_code:normalized});
  if(error)return fail("Could not check code. You may continue without verification.",503);
  return json({ok:true,found:!!data,name:data?.name??null});
 }
 if(action==="dashboard"){
  const token=clean(b.token,64);
  if(!/^[a-f0-9]{64}$/.test(token))return fail("Invalid private link.",404);
  const {data:a}=await db.from("ambassadors").select("id,first_name,last_name,code,status").eq("token_hash",await sha256(token)).maybeSingle();
  if(!a||!["approved","suspended"].includes(a.status))return fail("Invalid or expired private link.",404);
  const {data:progress,error}=await db.rpc("ambassador_progress",{p_id:a.id});
  if(error)return fail("Could not load progress.",503);
  return json({ok:true,name:a.first_name+" "+a.last_name,code:a.code,status:a.status,progress});
 }
 if(action==="list"){
  const {data:rows,error}=await db.from("ambassadors").select("id,first_name,last_name,email,whatsapp,school,grade,maarif,status,code,instagram_consent,created_at,approved_at");
  if(error)return fail("Could not load ambassadors.",503);
  const {data:pricing}=await db.from("public_settings").select("data").eq("id","main").single();
  const {data:allRegs}=await db.from("registrations").select("ref,full_name,email,reg_type,committee,status,amount,delegation");
  const results=await Promise.all((rows??[]).map(async a=>{const progress=(await db.rpc("ambassador_progress",{p_id:a.id})).data;const rate=Number(pricing?.data?.pricing?.rates?.Delegate?.[a.maarif?"school":"private"]);const tier=progress?.tier??0;const suggestedFee=Number.isFinite(rate)?Math.round(rate*(tier===1?0.5:tier===2?0.7:tier===3?0.85:1)*100)/100:null;const name=tidy(a.first_name+" "+a.last_name).toLowerCase();const own=(allRegs??[]).filter(r=>r.committee!=="Observer"&&((r.email?.toLowerCase()===a.email.toLowerCase()&&tidy(r.full_name).toLowerCase()===name)||r.delegation?.members?.some((m:{name:string})=>tidy(m.name).toLowerCase()===name))).map(r=>({ref:r.ref,status:r.status,amount:r.amount,team:!!r.delegation}));return {...a,progress,suggestedFee,own};}));
  const {data:settings}=await db.from("ambassador_settings").select("cutoff_at,count_maarif").eq("id","main").single();
  const {data:referrals}=await db.from("registrations").select("ref,full_name,status,ambassador_id,ambassador_code_input").not("ambassador_code_input","is",null);
  return json({ok:true,ambassadors:results,settings,referrals:referrals??[]});
 }
 if(action==="settings"){
  if(typeof b.countMaarif!=="boolean"||!/^\d{4}-\d{2}-\d{2}$/.test(String(b.cutoff)))return fail("Choose a valid deadline.");
  const cutoff=new Date(b.cutoff+"T23:59:59+05:00");if(!Number.isFinite(cutoff.getTime()))return fail("Invalid deadline.");
  const {error}=await db.from("ambassador_settings").update({cutoff_at:cutoff.toISOString(),count_maarif:b.countMaarif}).eq("id","main");if(error)return fail("Settings not saved.",503);
  await audit("ambassador_settings","main",{cutoff:b.cutoff,countMaarif:b.countMaarif});return json({ok:true});
 }
 if(action==="refer"){
  const ref=clean(b.ref,128), code=clean(b.code,80);let target=null;
  if(code){const {data}=await db.rpc("ambassador_lookup",{p_code:key(code)});if(!data)return fail("Approved ambassador code not found.");target=data.id;}
  const {data:r,error}=await db.from("registrations").select("id,ambassador_id,committee").eq("ref",ref).maybeSingle();
  if(error||!r||r.committee==="Observer")return fail("Delegate registration not found.");
  const {error:err}=await db.from("registrations").update({ambassador_id:target,ambassador_code_input:code||null}).eq("id",r.id);
  if(err)return fail("Referral was not saved.",503);
  await audit("registrations",r.id,{previous:r.ambassador_id,ambassador_id:target});return json({ok:true});
 }
 if(["approve","decline","suspend","resend"].includes(action)){
  const {data:a}=await db.from("ambassadors").select("*").eq("id",clean(b.id,36)).maybeSingle();
  if(!a)return fail("Ambassador not found.",404);
  if(action==="decline"||action==="suspend"){
   const status=action==="decline"?"declined":"suspended";const {error}=await db.from("ambassadors").update({status}).eq("id",a.id);if(error)return fail("Status was not saved.");
   await audit("ambassadors",a.id,{status});return json({ok:true});
  }
  if(action==="resend"&&a.status!=="approved")return fail("Approve the ambassador first.");
  const requested=clean(b.code,80);
  const root=(requested||("AMB-"+a.first_name+"-"+a.last_name)).toUpperCase().normalize("NFKD").replace(/[^A-Z0-9-]/g,"-").replace(/-+/g,"-").replace(/^-|-$/g,"").slice(0,65);
  const prefix=key(root)?(root.startsWith("AMB-")?root:"AMB-"+root):"AMB-"+a.id.slice(0,8).toUpperCase();
  const token=Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,"0")).join("");
  const digest=await sha256(token);let saved:string|null=null;
  for(let i=1;i<=50;i++){
   const code=action==="resend"?a.code:i===1?prefix:prefix+"-"+i;
   const {error}=await db.from("ambassadors").update({code,status:"approved",token_hash:digest,approved_at:a.approved_at??new Date().toISOString()}).eq("id",a.id);
   if(!error){saved=code;break;}if(error.code!=="23505")return fail("Could not approve ambassador.",503);
  }
  if(!saved)return fail("Choose another code.");
  const share=base()+"/register?code="+encodeURIComponent(saved),dashboard=base()+"/ambassador#token="+token;
  const mail=await sendEmail(await loadEmailConfig(db),{to:[a.email],subject:"MAARIF MUN ambassador approval",heading:"Your ambassador code",text:"Your code: "+saved+"\nShare: "+share+"\nPrivate dashboard: "+dashboard+"\nKeep your private link confidential. Only verified paid delegate referrals count; observers, own registration, complimentary and cancelled registrations are excluded."});
  await audit("ambassadors",a.id,{status:"approved",code:saved,emailSent:mail.ok});
  return json({ok:true,code:saved,emailSent:mail.ok});
 }
 return fail("Unknown action.");
});
