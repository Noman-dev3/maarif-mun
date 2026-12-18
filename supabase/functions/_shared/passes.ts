import type { SupabaseClient } from "jsr:@supabase/supabase-js@2";
import { passLogo } from "./passLogo.ts";
import { encode } from "npm:uqr@0.1.2";
import { zlibSync } from "npm:fflate@0.8.2";
import { PDFDocument, StandardFonts, rgb } from "npm:pdf-lib@1.17.1";
import { passDefaults, passColour, contrast } from "./passStyle.ts";
import { type Reg, sha256, REG_COLUMNS, esc } from "./core.ts";

const people = (r:Reg) => r.delegation?.members.map(({name,committee,seat})=>({name,committee,seat})) ??
  [{name:r.full_name,committee:r.committee,seat:r.committee==="Observer"?"General access":r.seat}];
type Person = ReturnType<typeof people>[number];
const fingerprint = (r:Reg,p:Person) => sha256(JSON.stringify([r.id,r.ref,p.name,p.committee,p.seat]));
const base64 = (data:Uint8Array) => {
  let str="";
  for(let i=0;i<data.length;i+=16384) str+=String.fromCharCode(...data.subarray(i,i+16384));
  return btoa(str);
};

// Lossless grayscale PNG, with the QR quiet zone preserved for printing.
function qrPng(url:string) {
  const qr=encode(url,{border:4,ecc:"M"}), n=qr.size*5;
  const raw=new Uint8Array((n+1)*n);
  for(let y=0;y<n;y++) for(let x=0;x<n;x++) raw[y*(n+1)+1+x]=qr.data[Math.floor(y/5)][Math.floor(x/5)]?0:255;
  const int=(x:number)=>[x>>>24,(x>>>16)&255,(x>>>8)&255,x&255];
  function chunk(name:string,data:number[]){
    const bytes=[...new TextEncoder().encode(name),...data];
    let crc=-1;
    for(const byte of bytes){crc^=byte;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}
    return [...int(data.length),...bytes,...int(~crc)];
  }
  return new Uint8Array([137,80,78,71,13,10,26,10,...chunk("IHDR",[...int(n),...int(n),8,0,0,0,0]),...chunk("IDAT",[...zlibSync(raw)]),...chunk("IEND",[])]);
}

async function issue(db:SupabaseClient,r:Reg,p:Person) {
  const hash=await fingerprint(r,p);
  const find=async()=> (await db.from("event_passes").select("code").eq("fingerprint",hash).maybeSingle()).data?.code;
  const existing=await find();
  if(existing) return String(existing);
  const {data,error}=await db.from("event_passes").insert({registration_id:r.id,fingerprint:hash}).select("code").single();
  const code=data?.code || (error?.code==="23505" && await find());
  if(!code) throw Error("Pass issuance unavailable");
  return String(code);
}

export async function inspectPass(db:SupabaseClient,code:string,staff:string,admit:boolean) {
  if(!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(code)) return null;
  const {data:pass}=await db.from("event_passes").select("registration_id,fingerprint").eq("code",code).maybeSingle();
  if(!pass)return null;
  const {data}=await db.from("registrations").select(REG_COLUMNS).eq("id",pass.registration_id).eq("status","paid").maybeSingle();
  if(!data)return null;
  const r=data as Reg;
  for(const p of people(r)){
    if(await fingerprint(r,p)!==pass.fingerprint) continue;
    const person={...p,ref:r.ref,institution:r.institution};
    if(admit){
      const {error}=await db.from("event_entries").insert({code,staff_id:staff});
      if(!error)return {...person,state:"admitted"};
      if(error.code!=="23505")throw Error("Check-in failed");
    }
    const day=new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Karachi"}).format(new Date());
    const {data:entry,error}=await db.from("event_entries").select("scanned_at").eq("code",code).eq("event_day",day).maybeSingle();
    if(error || (admit && !entry))throw Error("Check-in unavailable");
    return {...person,state:entry?"used":"valid",time:entry?.scanned_at};
  }
  return null;
}

function color(hex:string){const c=(i:number)=>parseInt(hex.slice(i,i+2),16)/255;return rgb(c(1),c(3),c(5));}
export async function preparePasses(db:SupabaseClient,r:Reg) {
  if(r.status!=="paid") throw Error("Unconfirmed");
  const {data}=await db.from("site_content").select("data").eq("id","main").single();
  const conf=data?.data?.conference;
  if(!conf?.dates||!conf?.venue)throw Error("Conference details missing");
  const style={...passDefaults,...data?.data?.passDesign};
  const files=[{filename:"maarif.jpg",content:passLogo,cid:"logo@maarifmun.org"}] as {filename:string;content:string;cid?:string}[], cards=[];
  let html="";
  for(const person of people(r)){
    const code=await issue(db,r,person);
    const url="https://maarifmun.org/admin/#/checkin/"+code;
    const qr=qrPng(url), png=base64(qr);
    const {name,committee,seat}=person;
    const accent=passColour(committee,{...passDefaults.colours,...style.colours});
    const ink=contrast(accent), title=committee==="Observer"?style.observerTitle:style.delegateTitle;
    const serial=code.slice(0,8).toUpperCase();
    const cid="gate-"+serial+"@maarifmun.org";
    const ref=r.ref+"  /  "+serial;
    const fields=[name,r.institution,seat,ref,conf.dates,conf.venue,style.entryNote].map(String);
    const [holder,school,place,number,dates,venue,note]=fields.map(esc);
    html+=`<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:18px 0;border-radius:16px;overflow:hidden;border:1px solid #d8e1ea;word-break:break-word">
    <tr><td style="padding:18px 20px;background:${accent};color:${ink};font-size:13px;font-weight:bold;letter-spacing:1px"><img src="cid:logo@maarifmun.org" align="right" alt="" width="46" height="46" style="border-radius:50%">MAARIF MUN &nbsp; / &nbsp; ${esc(title.toUpperCase())}<br><span style="font-size:28px">${esc(committee)}</span></td></tr>
    <tr><td style="padding:20px;color:#10203d;background:#fff"><strong style="font-size:23px">${holder}</strong><br>${school}<p style="font-size:17px;font-weight:bold">${place}</p>
    <p>${dates}<br>${venue}</p><center><img width="152" height="152" alt="Entry QR code · also in attached PDF" src="cid:${cid}"><br><strong>${number}</strong></center></td></tr>
    <tr><td style="background:#0b1e47;color:white;padding:16px 20px;font-size:13px">${note}</td></tr></table>`;
    const doc=await PDFDocument.create(), page=doc.addPage([360,540]);
    const regular=await doc.embedFont(StandardFonts.Helvetica),bold=await doc.embedFont(StandardFonts.HelveticaBold);
    const navy="#0b1e47";
    const rect=(y:number,h:number,fill:string)=>page.drawRectangle({x:0,y,width:360,height:h,color:color(fill)});
    rect(454,86,accent);rect(0,58,navy);
    rect(451,3,"#d7aa56");
    rect(308,1,"#dde4ed");
    const logo=await doc.embedJpg(passLogo);
    page.drawImage(logo,{x:288,y:473,width:48,height:48});
    function line(value:string,top:number,size:number,strong=false,fill=navy,rows=1,center=false){
      const font=strong?bold:regular;
      const clean=Array.from(value.replace(/\s+/g," ")).map(ch=>{try{font.encodeText(ch);return ch;}catch{return ch.normalize("NFD").replace(/[^ -~]/g,"")||"?";}}).join("");
      const width=(s:string)=>font.widthOfTextAtSize(s,size);
      let lines:string[]=[];
      do {
        lines=[""];
        const max=top<86?252:316;
        for(const word of clean.split(" ")){
          const i=lines.length-1;
          if(lines[i] && width(lines[i]+" "+word)>max)lines.push("");
          else if(lines[i])lines[i]+=" ";
          for(const ch of word){
            if(width(lines[lines.length-1]+ch)>max)lines.push("");
            lines[lines.length-1]+=ch;
          }
        }
        if(lines.length<=rows||size<=5)break;
        size-=.5;
      }while(true);
      lines.forEach((s,i)=>page.drawText(s,{x:center?(360-width(s))/2:22,y:540-top-size-i*size*1.16,size,font,color:color(fill)}));
    }
    line("MAARIF MUN   /   "+title.toUpperCase(),16,11,true,ink);
    line(committee,36,29,true,ink);
    line(fields[0],102,22,true,navy,2);
    line(fields[1],157,12,false,"#425570",2);
    line(fields[2],190,16,true,navy,2);
    line(fields[4],241,13,true);line(fields[5],263,11,false,navy,2);
    const image=await doc.embedPng(qr);
    page.drawImage(image,{x:109,y:99,width:142,height:142});
    line(ref,449,12,true,navy,1,true);
    line(fields[6],492,10,false,"#ffffff",3);
    const pdf=base64(await doc.save());
    const filename="MAARIF-MUN-"+serial+".pdf";
    files.push({filename,content:pdf},{filename:serial+".png",content:png,cid});
    cards.push({...person,serial,accent,title,qr:png,pdf,filename,dates:conf.dates,venue:conf.venue,note:style.entryNote});
  }
  return {html,files,cards,footer:style.emailFooter};
}
