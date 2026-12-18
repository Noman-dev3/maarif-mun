"use client";
import AttendanceDownload from "@/components/admin/AttendanceDownload";
import { useEffect, useState } from "react";
import { callFn } from "@/lib/supabase";
import { go } from "../nav";
import { Btn, Card, Input, PageHead } from "../ui";

type Entry = {name:string; committee:string; seat:string; institution:string; ref:string; state:"valid"|"used"|"admitted"; time?:string};
export default function CheckIn({code}:{code?:string}) {
  const [result,setResult]=useState<Entry|null>(null);
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  const [value,setValue]=useState("");
  useEffect(()=>{
    if(!code)return;
    let active=true;
    void callFn<Entry>("admin",{action:"checkin",code},{auth:true}).then(r=>{
      if(!active)return;
      if(r.ok)setResult(r);else setError(r.error);
    });
    return ()=>{active=false;};
  },[code]);
  async function admit(){
    if(busy||result?.state!=="valid")return;
    setBusy(true);
    const r=await callFn<Entry>("admin",{action:"checkin",code,admit:true},{auth:true});
    if(r.ok)setResult(r);else {setError(r.error);setResult(null);}
    setBusy(false);
  }
  return <>
    <PageHead title="Pass check-in" sub="Scan the QR with your phone camera or paste the scanned link. Check the original ID before admitting the holder."/>
    <AttendanceDownload/>
    <Card className="max-w-xl space-y-4 p-6">
      {error && <p role="alert" className="font-semibold text-red-800">{error}</p>}
      {code&&!error&&!result&&<p role="status">Checking pass…</p>}
      {result&&<div role="status" className="space-y-3">
        <p className={result.state==="used"?"font-semibold text-red-800":"font-semibold text-teal-d"}>
          {result.state==="valid"?"Valid pass · check identity":result.state==="admitted"?"Checked in":"Already checked in today · do not admit again"}
        </p>
        {result.time&&<p>{new Date(result.time).toLocaleString("en-GB",{timeZone:"Asia/Karachi"})} PKT</p>}
        <h2 className="text-2xl font-semibold">{result.name}</h2><p>{result.institution}</p>
        <p>{result.committee} · {result.seat}</p><p>{result.ref} · {code?.slice(0,8).toUpperCase()}</p>
        {result.state==="valid"&&<Btn variant="primary" disabled={busy} onClick={admit}>ID checked · admit</Btn>}
      </div>}
      <form className="flex gap-2" onSubmit={e=>{e.preventDefault();const next=value.trim().split("/").pop();if(next)go("checkin",next);}}>
        <Input aria-label="Scanned pass link" value={value} onChange={e=>setValue(e.target.value)} placeholder="Paste scanned link" required/>
        <button className="btn btn-line" disabled={busy}>Check</button>
      </form>
    </Card>
  </>;
}
