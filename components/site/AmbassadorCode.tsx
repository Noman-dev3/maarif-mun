"use client";
import {useEffect,useState} from "react";
import {callFn} from "@/lib/supabase";
export default function AmbassadorCode({value,change}:{value:string;change:(v:string)=>void}){
 const [notice,setNotice]=useState("");
 useEffect(()=>{if(!value.trim()){setNotice("");return;}let active=true;const timer=setTimeout(async()=>{const r=await callFn<{found:boolean;name:string}>("ambassador",{action:"lookup",code:value});if(active)setNotice(r.ok&&r.found?"Code found: "+r.name:r.ok?"Code not found. Check the spelling or leave it empty.":"Code check unavailable. You can still register.");},500);return()=>{active=false;clearTimeout(timer)}},[value]);
 return <label className="block text-sm font-medium">Ambassador code (optional)<input className="field mt-1" name="ambassadorCode" maxLength={80} value={value} onChange={e=>change(e.target.value)} placeholder="Did an ambassador invite you?"/><span role="status" className="mt-1 block text-sm text-slate">{notice}</span></label>;
}
