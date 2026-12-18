export type Entry = {committee:string; seat:string; name:string; institution:string; team:string; type:string; ref:string; status:string; date:string; email?:string; phone?:string; qr?:string[]};
export function grouped(rows:Entry[]){
 return [...rows].sort((a,b)=>a.committee.localeCompare(b.committee)||a.name.localeCompare(b.name)||a.ref.localeCompare(b.ref));
}
export function columns(r:Entry,contacts:boolean){
 return [r.committee,r.seat,r.name,r.institution,r.team,r.type,r.status,r.ref,r.date,...(contacts?[r.email,r.phone]:[])];
}
export function headings(contacts:boolean){
 return ["Committee","Allocation","Participant","Institution","Delegation","Registration type","Status","Reference","Registered (UTC)",...(contacts?["Contact email","WhatsApp"]:[])];
}
export function csv(rows:Entry[],contacts:boolean){
 const escape=(v:unknown)=>{
  const s=String(v??"").replace(/"/g,'""');
  return '"'+(/^\s*[=+@-]/.test(s)?"'":"")+s+'"';
 };
 return "\uFEFF"+[headings(contacts),...grouped(rows).map(r=>columns(r,contacts))].map(line=>line.map(escape).join(",")).join("\r\n");
}
export function download(rows:Entry[],contacts:boolean){
 const link=document.createElement("a");
 link.href=URL.createObjectURL(new Blob([csv(rows,contacts)],{type:"text/csv;charset=utf-8"}));
 link.download="Maarif-MUN-by-committee-"+new Date().toISOString().slice(0,10)+".csv";
 link.click();
 setTimeout(()=>URL.revokeObjectURL(link.href),5000);
}
