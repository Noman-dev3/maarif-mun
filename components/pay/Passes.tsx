"use client";
import {useEffect,useState} from "react";
import {callFn} from "@/lib/supabase";
import {contrast} from "@/supabase/functions/_shared/passStyle";

type Card={name:string;seat:string;committee:string;title:string;accent:string;serial:string;qr:string;pdf:string;filename:string;dates:string;venue:string;note:string};
export default function Passes({reference,token,institution}:{reference:string;token:string;institution:string}){
  const [cards,setCards]=useState<Card[]>([]);
  const [error,setError]=useState("");
  const [retry,setRetry]=useState(0);
  useEffect(()=>{
    let active=true;
    void callFn<{cards:Card[]}>("payment",{action:"passes",ref:reference,token}).then(r=>{
      if(active){if(r.ok)setCards(r.cards);else setError(r.error);}
    });
    return ()=>{active=false;};
  },[reference,token,retry]);
  return <section className="mx-auto max-w-lg space-y-6">
    <h2 className="text-xl font-semibold">Registration confirmed · {reference}</h2>
    {!cards.length && !error && <p role="status">Preparing your entry pass…</p>}
    {error&&<p role="alert">{error} <button className="underline" onClick={()=>{setError("");setRetry(x=>x+1);}}>Retry</button></p>}
    {cards.map(c=><article key={c.serial} className="overflow-hidden rounded-3xl border border-line bg-white shadow-lg">
      <div style={{backgroundColor:c.accent,color:contrast(c.accent)}} className="p-6">
        <p className="text-xs font-semibold uppercase tracking-widest">MAARIF MUN &nbsp; / &nbsp; {c.title}</p>
        <h3 className="mt-2 text-3xl font-bold">{c.committee}</h3>
      </div>
      <div className="break-words p-6">
        <p className="text-2xl font-bold">{c.name}</p><p className="text-slate">{institution}</p>
        <p className="my-4 text-lg font-semibold">{c.seat}</p><p>{c.dates}</p><p>{c.venue}</p>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img width={190} height={190} className="mx-auto mt-4" alt="Entry QR code" src={"data:image/png;base64,"+c.qr}/>
        <p className="text-center font-semibold">{reference} / {c.serial}</p>
      </div>
      <div className="bg-navy p-5 text-sm text-white"><p>{c.note}</p>
        <a className="btn mt-4 bg-gold text-[#10203d]" href={"data:application/pdf;base64,"+c.pdf} download={c.filename}>Download PDF pass</a>
      </div>
    </article>)}
  </section>;
}
