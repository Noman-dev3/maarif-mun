"use client";

import {useState} from "react";
import {callFn} from "@/lib/supabase";

type CheckIn={name:string;institution?:string;committee?:string;seat?:string;team?:string;ref?:string;time:string};
const today=()=>new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Karachi"}).format(new Date());

export function attendanceCSV(day:string,rows:CheckIn[]){
 const cell=(value?:string)=>{
  const s=(value??"").replace(/"/g,'""');
  return '"'+(/^\s*[=+@-]/.test(s)?"'":"")+s+'"';
 };
 return "\uFEFF"+[
  ["Date (PKT)","Check-in (PKT)","Committee","Allocation","Participant","Institution","Delegation","Reference"],
  ...rows.map(r=>[day,r.time,r.committee,r.seat,r.name,r.institution,r.team,r.ref])
 ].map(row=>row.map(cell).join(",")).join("\r\n");
}

export default function AttendanceDownload({token}:{token?:string}){
 const [selected,select]=useState(""),[message,notify]=useState(""),[busy,wait]=useState(false);
 async function download(){
  const day=selected||today();
  notify("");wait(true);
  try{
   const result=await callFn<{rows:CheckIn[]}>("attendance-report",{day,token},{auth:token===undefined});
   if(!result.ok)return notify(result.error);
   const {rows}=result;
   if(!rows.length)return notify("No recorded check-ins for "+day+".");
   const link=document.createElement("a");
   link.href=URL.createObjectURL(new Blob([attendanceCSV(day,rows)],{type:"text/csv;charset=utf-8"}));
   link.download="Maarif-MUN-Attendance-"+day+".csv";
   document.body.appendChild(link);
   link.click();link.remove();
   setTimeout(()=>URL.revokeObjectURL(link.href),30000);
   notify(day+" · "+rows.length+" check-in"+(rows.length===1?"":"s")+" in the report.");
  }catch{notify("Could not download attendance. Please retry.")}
  finally{wait(false)}
 }
 return <section className="rounded-2xl border border-line bg-white p-5 text-navy">
  <div className="flex flex-wrap items-center justify-between gap-3">
   <div><h2 className="text-lg font-semibold">Daily attendance</h2>
    <p className="text-sm">All recorded check-ins across committees and observers. Previous days remain available.</p></div>
   <div className="flex flex-wrap items-center gap-2">
    <label className="text-sm">Date (PKT) <input type="date" className="rounded-xl border border-line bg-white p-2" disabled={busy}
      value={selected||today()} max={today()} onChange={e=>{select(e.target.value);notify("")}}/></label>
    <button type="button" disabled={busy} onClick={download} className="rounded-xl bg-navy px-4 py-3 text-sm font-semibold text-white disabled:opacity-50">
     {busy?"Preparing…":"Download attendance (CSV)"}
    </button>
   </div>
  </div>
  {message&&<p role="status" className="mt-2 text-sm font-semibold">{message}</p>}
 </section>
}
