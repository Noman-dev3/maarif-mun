"use client";
import {useEffect,useRef,useState} from "react";
import {callFn} from "@/lib/supabase";

type Pass={state:"invalid"|"valid"|"used"|"admitted";name?:string;committee?:string;seat?:string;institution?:string;ref?:string;time?:string};
const title={invalid:"Invalid or inactive pass",valid:"Valid · Confirmed",used:"Already checked in today",admitted:"Checked in successfully"};
const colour={invalid:"bg-red-50 text-red-900",valid:"bg-emerald-50 text-emerald-900",used:"bg-amber-100 text-amber-950",admitted:"bg-emerald-50 text-emerald-900"};
const button="rounded-xl bg-navy px-4 py-3 text-sm font-semibold text-white disabled:opacity-50";
function readPass(value:string){
 return /^(?:https:\/\/maarifmun\.org\/admin\/#\/checkin\/)?([0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12})$/i.exec(value.trim())?.[1];
}

export default function ExecutiveGate({token}:{token:string}){
 const video=useRef<HTMLVideoElement>(null);
 const [camera,start]=useState(false),[busy,wait]=useState(false);
 const [value,write]=useState(""),[error,warn]=useState("");
 const [pass,show]=useState<Pass|null>(null);
 const current=useRef("");
 async function verify(raw:string,admit=false){
  const code=readPass(raw);
  warn("");show(null);write("");
  if(!code){show({state:"invalid"});return}
  current.current=code;
  wait(true);
  const res=await callFn<Pass>("executive",{action:admit?"admit":"inspect",code,token});
  wait(false);
  if(res.ok)show(res);
  else warn((admit?"Check-in unconfirmed. Scan again before allowing entry. ":"")+res.error);
 }
 useEffect(()=>{
  if(!camera)return;
  let stopped=false,stream:MediaStream|undefined,timer:number|undefined;
  function stop(){
   stopped=true;
   window.clearTimeout(timer);
   stream?.getTracks().forEach(t=>t.stop());
  }
  function cancel(){stop();start(false)}
  function failed(){if(!stopped){cancel();warn("Camera unavailable. Allow camera access or paste the pass link below.")}}
  async function open(){
   const decode=(await import("jsqr")).default;
   if(stopped)return;
   stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"}},audio:false});
   const v=video.current;
   if(stopped||!v){stop();return}
   v.srcObject=stream;
   await v.play();
   const canvas=document.createElement("canvas"),ctx=canvas.getContext("2d",{willReadFrequently:true});
   if(!ctx)throw Error();
   function frame(){
    if(stopped||!v||!ctx)return;
    try{
     if(v.readyState>=2&&v.videoWidth){
      const scale=Math.min(1,800/Math.max(v.videoWidth,v.videoHeight));
      const w=canvas.width=Math.round(v.videoWidth*scale),h=canvas.height=Math.round(v.videoHeight*scale);
      ctx.drawImage(v,0,0,w,h);
      const qr=decode(ctx.getImageData(0,0,w,h).data,w,h,{inversionAttempts:"dontInvert"});
      if(qr){cancel();void verify(qr.data);return}
     }
     timer=window.setTimeout(frame,180);
    }catch{failed()}
   }
   frame();
  }
  void open().catch(failed);
  document.addEventListener("visibilitychange",cancel);
  return ()=>{stop();document.removeEventListener("visibilitychange",cancel)};
 },[camera,token]);
 return <section className="grid gap-3 rounded-2xl bg-white p-5">
  <div className="flex flex-wrap items-center justify-between gap-3">
   <div><h2 className="text-xl font-semibold">QR verification</h2>
    <p className="text-sm">Match the participant’s ID before marking attendance. One entry per day (Pakistan time).</p></div>
   <button className={button} disabled={busy} onClick={()=>{show(null);warn("");write("");start(!camera)}}>{camera?"Stop camera":pass?"Scan next pass":"Scan QR code"}</button>
  </div>
  {camera?<video className="mx-auto max-h-[48vh] w-full rounded-xl bg-black object-contain" ref={video} muted playsInline autoPlay/>:
   <form className="flex flex-wrap gap-2" onSubmit={e=>{e.preventDefault();if(!busy)void verify(value)}}>
    <input aria-label="Pass link or code" placeholder="Or paste pass link or code" className="min-w-0 flex-1 rounded-xl border border-line px-3 py-2" autoComplete="off" disabled={busy} value={value} onChange={e=>{write(e.target.value);show(null);warn("")}}/>
    <button className={button} disabled={busy||!value.trim()}>Verify</button>
   </form>}
  <div aria-live="polite">
   {busy&&"Checking…"}{error&&<p className="text-red-800">{error}</p>}
   {pass&&<div className={"rounded-xl p-4 "+colour[pass.state]}>
    <strong>{title[pass.state]}</strong>
    {pass.time&&<span> · {new Date(pass.time).toLocaleTimeString("en-GB",{timeZone:"Asia/Karachi"})} PKT</span>}
    {pass.state!=="invalid"&&<><p className="mt-2 text-lg font-semibold">{pass.name}</p><p>{pass.institution}</p><p>{pass.committee} · {pass.seat} · {pass.ref}</p></>}
    {pass.state==="valid"&&<button className={button+" mt-3"} onClick={()=>void verify(current.current,true)}>Mark attendance</button>}
   </div>}
  </div>
 </section>
}
