import {createClient} from "jsr:@supabase/supabase-js@2";
import {CORS,fail,json,service,sha256} from "../_shared/core.ts";

Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:CORS});
 if(req.method!=="POST")return fail("POST required",405);
 try{
  const {token,day}=await req.json();
  const db=service();
  let allowed=false;
  if(typeof token==="string" && token.length===36){
   const {data}=await db.from("executive_access").select("scanner_id")
    .eq("session_digest",await sha256(token)).gt("valid_until",new Date().toISOString()).maybeSingle();
   allowed=!!data?.scanner_id;
  }else if(req.headers.has("Authorization")){
   const admin=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_ANON_KEY")!,{
    global:{headers:{Authorization:req.headers.get("Authorization")!}},auth:{persistSession:false}
   });
   const {data,error}=await admin.rpc("is_admin",{min_role:"admin"});
   allowed=!error&&data===true;
  }
  if(!allowed)return fail("Please sign in again with an authorised account.",403);
  const today=new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Karachi"}).format(new Date());
  if(typeof day!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(day)||day>today||
    !Number.isFinite(Date.parse(day))||new Date(day).toISOString().slice(0,10)!==day)return fail("Select today or a past date.");
  const {data,error}=await db.rpc("mun_daily_attendance",{report_day:day});
  if(error||!Array.isArray(data))throw Error();
  return json({ok:true,rows:data});
 }catch{return fail("Attendance could not be loaded. Please retry.",503)}
});
