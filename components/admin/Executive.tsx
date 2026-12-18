"use client";
import AttendanceDownload from "@/components/admin/AttendanceDownload";
import ExecutiveGate from "./ExecutiveGate";
import {useEffect,useState} from "react";
import {callFn} from "@/lib/supabase";
import {columns,download,grouped,headings,type Entry} from "@/lib/committee-report";

type Report={canScan:boolean;rows:Entry[];name:string;role:string;seats:{committee:string;seat:string;status:string}[]};
type Session={token:string;until:string};
const button="rounded-xl bg-navy px-4 py-3 text-sm font-semibold text-white disabled:opacity-50";
const field="rounded-xl border border-line bg-white px-4 py-3 text-sm";
export default function Executive(){
 const [session,login]=useState<Session|null>(null),[report,set]=useState<Report|null>(null);
 const [email,address]=useState(""),[code,pin]=useState(""),[sent,stage]=useState(false),[error,warn]=useState(""),[busy,wait]=useState(false);
 const [room,choose]=useState(""),[term,search]=useState(""),[version,refresh]=useState(0);
 useEffect(()=>{
  if(!session)return;
  let active=true;
  const clear=()=>{active=false;login(null);set(null);warn("Session ended. Sign in again.")};
  const timer=setTimeout(clear,Math.max(0,Date.parse(session.until)-Date.now()));
  const load=async()=>{
   const res=await callFn<Report>("executive",{action:"report",token:session.token});
   if(!active)return;
   if(!res.ok){clear();warn(res.error);return}
   set(res);
  };
  void load();
  const interval=setInterval(load,60000);
  return ()=>{active=false;clearTimeout(timer);clearInterval(interval)};
 },[session,version]);
 async function submit(e:React.FormEvent){
  e.preventDefault();warn("");wait(true);
  const res=await callFn<Session>("executive",{action:sent?"verify":"request",email,code:code.trim().toLowerCase()});
  wait(false);
  if(!res.ok)return warn(res.error);
  if(!sent)return stage(true);
  login(res);stage(false);pin("");address("");choose("");search("");
 }
 if(!session)return <main className="grid min-h-svh place-items-center bg-mist p-5 text-navy">
  <form className="grid w-full max-w-md gap-5 rounded-2xl bg-white p-8 shadow-sm" onSubmit={submit}>
   <span className="text-xs font-bold tracking-widest text-teal">MAARIF MUN · SECRETARIAT</span>
   <h1 className="text-3xl font-semibold">Executive sign-in</h1>
   <label className="grid gap-2">School email<input className={field} required type="email" readOnly={sent} value={email} onChange={e=>address(e.target.value)}/></label>
   {sent&&<label className="grid gap-2 text-sm">If authorised, you’ll receive a 16-character code valid for 10 minutes. Check your spam folder too.<input className={field} required autoComplete="one-time-code" placeholder="Sign-in code" value={code} onChange={e=>pin(e.target.value)}/></label>}
   {error&&<p role="alert">{error}</p>}
   <button className={button} disabled={busy}>{busy?"Please wait…":sent?"View dashboard":"Email me a code"}</button>
   {sent&&<button type="button" disabled={busy} onClick={()=>{stage(false);pin("");warn("")}}>Start again · Allow 90 seconds between codes</button>}
   <a className="text-center text-sm text-teal" href="/admin/">Admin sign-in</a>
  </form></main>;
 if(!report)return <p className="p-10">Loading registrations…</p>;
 const {rows,seats,role,name}=report, dg=role==="Director-General";
 const rooms=Array.from(new Set([...seats,...rows].map(r=>r.committee)));
 const visible=grouped(rows.filter(r=>(!room||room===r.committee)&&columns(r,dg).join(" ").toLowerCase().includes(term.trim().toLowerCase())));
 return <main className="min-h-svh bg-mist p-4 text-navy md:p-10"><div className="mx-auto grid grid-cols-1 max-w-7xl gap-5">
  <header className="flex flex-wrap items-center justify-between gap-3">
   <div><p className="text-sm font-semibold text-teal">MAARIF MUN · EXECUTIVE</p><h1 className="text-3xl font-semibold">{name} · {role}</h1></div>
   <button onClick={()=>{void callFn("executive",{action:"logout",token:session.token});login(null);set(null)}}>Sign out</button>
  </header>
  {report.canScan&&<><ExecutiveGate token={session.token}/><AttendanceDownload token={session.token}/></>}
  <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white p-5">
   <div><h2 className="text-xl font-semibold">{new Set(rows.map(r=>r.ref)).size} registrations · {rows.length} participants</h2>
    <p className="text-sm">{rows.filter(r=>r.status==="Confirmed").length} confirmed · {rows.filter(r=>r.status==="Pending").length} pending · All statuses included in export</p></div>
   <button className={button} onClick={()=>download(rows,dg)}>Export all by committee (CSV)</button>
  </section>
  <div className="flex flex-wrap gap-2">{["",...rooms].map(c=><button key={c} className={room===c?button:field} onClick={()=>choose(c)}>{c||"All"} · {rows.filter(r=>!c||c===r.committee).length}</button>)}</div>
  <details className="rounded-xl bg-white p-4"><summary className="cursor-pointer">Seat availability · {room||"All committees"}</summary>
  <div className="mt-3 grid gap-2 text-sm sm:grid-cols-2 lg:grid-cols-3">{seats.filter(s=>!room||room===s.committee).map(s=><p key={s.committee+s.seat}>{s.committee} · {s.seat} — {s.status}</p>)}</div></details>
  <div className="flex flex-wrap items-center gap-4"><input className={field+" grow"} placeholder="Search participants, schools, status or seats" value={term} onChange={e=>search(e.target.value)}/>{visible.length} shown<button onClick={()=>refresh(v=>v+1)}>Refresh</button></div>
  <div className="max-h-[65vh] min-w-0 overflow-auto rounded-xl bg-white">
   <table className="w-full whitespace-nowrap text-left text-sm"><thead className="sticky top-0 bg-navy text-white"><tr>{[...headings(dg),...(dg?["Entry pass"]:[])].map(h=><th key={h} className="p-3">{h}</th>)}</tr></thead>
   <tbody>{visible.map((r,i)=><tr key={r.ref+r.committee+i} className="border-b border-line">{columns(r,dg).map((v,j)=><td className="p-3" key={j}>{v||"—"}</td>)}
   {dg&&<td className="p-3">{r.qr?<details><summary className="cursor-pointer">Show QR</summary><svg width="228" height="228" shapeRendering="crispEdges" viewBox={"0 0 "+r.qr.length+" "+r.qr.length} aria-label="Entry QR"><rect width="100%" height="100%" fill="white"/><path d={r.qr.map((line,y)=>line.split("").map((v,x)=>v==="1"?"M"+x+" "+y+"h1v1h-1z":"").join("")).join("")}/></svg></details>:"—"}</td>}</tr>)}</tbody></table>
  </div><p className="text-xs">Confidential · For conference use only. Refreshes every minute. Delegation contacts belong to the registration lead.</p>
 </div></main>;
}
