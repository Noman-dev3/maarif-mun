"use client";
import AttendanceDownload from "@/components/admin/AttendanceDownload";

import { download } from "@/lib/committee-report";
import { institutionName, reportedCampus } from "@/lib/institution";
/* eslint-disable @next/next/no-img-element */

import { useEffect, useMemo, useState } from "react";
import { normalisePhone } from "@/supabase/functions/_shared/validate";
import { callFn, supabase } from "@/lib/supabase";
import { Roster } from "@/components/site/Institutional";
import { useData,useSeatMap, type Registration } from "../data";
import { go } from "../nav";
import { Badge, Btn, Card, Drawer, Empty, fmtDate, Icon, Input, Modal, money, PageHead, Select, STATUS, Textarea, useToast } from "../ui";

function WhatsAppNumber({ value }: { value: string }) {
  const digits = (normalisePhone(value) || value).replace(/\D/g, "");
  if (!/^[1-9]\d{9,14}$/.test(digits)) return <span>{value || "—"}</span>;
  return <a href={`https://wa.me/${digits}`} target="_blank" rel="noopener noreferrer"
    className="whitespace-nowrap font-medium text-teal-d hover:underline"
    onClick={event => event.stopPropagation()}>{value}</a>;
}

const feeLabels={full:"Full payment",half:"50% discount",custom:"Custom discount",waiver:"Complimentary"};
function FeePanel({reg,payable,busy,mail,act,kind,setKind,review,setReview,setMail}:{kind:keyof typeof feeLabels;setKind:(k:keyof typeof feeLabels)=>void;review:boolean;setReview:(v:boolean)=>void;setMail:(v:boolean)=>void;reg:Registration;payable:boolean;busy:boolean;mail:boolean;act:(action:string,extra:Record<string,unknown>,ok:string)=>Promise<void>}) {
 const [reason,setReason]=useState(""),[remarks,setRemarks]=useState(""),[custom,setCustom]=useState("");
 if(!reg.fees)return <p>Fee history unavailable. Refresh before adjusting a fee.</p>;
 const last=reg.fees[0], base=Number(last?.original??reg.amount), waiver=kind==="waiver";
 const discount=Number(custom);
 const due=waiver?0:kind==="half"?Math.round(base*50)/100:kind==="custom"?Math.round((base-discount)*100)/100:base;
 const valid=!!reason.trim() && due!==Number(reg.amount) && (kind!=="custom" || (/^\d+(\.\d{1,2})?$/.test(custom)&&discount>0&&due>0));
 const fmt=(n:number)=>money(n,reg.currency??"PKR");
 if(!last && !payable)return null;
 return <section className="rounded-xl border border-line p-4 text-sm">
 <h3 className="font-semibold">Fee adjustment · Owner only</h3>
 <p className="my-2">Original {fmt(base)} · Current {fmt(Number(reg.amount))}</p>
 {reg.delegation&&<p>Changes apply to the entire seven-person delegation.</p>}
 {reg.fees.length>0&&<details className="my-3"><summary className="cursor-pointer text-teal-d">{feeLabels[last.kind]} · View history</summary>{reg.fees.map(f=><p key={f.created_at} className="mt-2 break-words">{fmtDate(f.created_at)} · {f.approved_by}<br/>{feeLabels[f.kind]} · {fmt(f.payable)} · {f.reason} {f.remarks}</p>)}</details>}
 {payable&&base>0&&<div className="mt-3 space-y-3">
 <label className="block">Fee category<Select value={kind} onChange={e=>setKind(e.target.value as keyof typeof feeLabels)}>{Object.entries(feeLabels).map(([k,v])=><option key={k} value={k}>{v}</option>)}</Select></label>
 {kind==="custom"&&<label className="block">Discount to subtract ({reg.currency})<Input inputMode="decimal" value={custom} onChange={e=>setCustom(e.target.value)}/></label>}
 {(kind!=="full"||base!==Number(reg.amount))&&<>
 {!waiver&&<>
 <label className="block">Reason (required)<Input maxLength={300} value={reason} onChange={e=>setReason(e.target.value)}/></label>
 <label className="block">Private remarks<Textarea maxLength={600} value={remarks} onChange={e=>setRemarks(e.target.value)}/></label>
 </>}
 <p className="font-semibold">New amount due · {due>=0&&due<=base?fmt(due):"Invalid discount"}</p>
 <Btn disabled={(!waiver&&!valid)||busy} onClick={()=>setReview(true)}>{waiver?"Review complimentary registration":"Review adjustment"}</Btn>
 <Modal open={review} title={waiver?"Confirm complimentary registration":"Review fee adjustment"} onClose={()=>{if(!busy){setReview(false);if(waiver)setKind("full")}}}>
 <p>{reg.full_name} · {reg.ref} · {feeLabels[kind]}</p>
 <p className="my-3">{waiver?"Confirm without payment or receipt. No revenue will be recorded.":("Save "+fmt(due)+" as the amount due. Check your bank account before using Confirm payment. The hold deadline stays the same.")}</p>
 {waiver&&<div className="mb-4 max-h-[40dvh] space-y-3 overflow-y-auto">
 <p className="font-semibold text-teal-d">{reg.delegation?"All seven delegates":reg.committee} · {fmt(0)} due</p>
 <label className="block">Reason (required)<Input maxLength={300} value={reason} onChange={e=>setReason(e.target.value)}/></label>
 <label className="block">Private remarks<Textarea maxLength={600} value={remarks} onChange={e=>setRemarks(e.target.value)}/></label>
 <label className="flex items-center gap-2"><input type="checkbox" checked={!!reg.delegation||mail} disabled={!!reg.delegation||busy} onChange={e=>setMail(e.target.checked)}/>Send confirmation email</label>
 </div>}
 <div className="flex flex-wrap gap-2"><Btn disabled={busy} onClick={()=>{setReview(false);if(waiver)setKind("full")}}>Cancel</Btn>
 <Btn variant="primary" disabled={!valid||busy} onClick={async()=>{await act("fee",{kind,reason:reason.trim(),remarks:remarks.trim(),payable:due,version:reg.updated_at,sendEmail:mail},waiver?"Complimentary registration confirmed":"Fee saved. Payment still requires verification.");setReview(false)}}>{waiver?"Confirm without payment":"Save fee"}</Btn></div></Modal></>}
 </div>}</section>
}
const sources = { waiver:"Complimentary", bank:"Bank transfer",cash: "Cash", whatsapp: "WhatsApp receipt", upload: "Website upload" } as const;
type Source = keyof typeof sources;

const csvCell = (v: unknown) => {
  const value = String(v ?? "").replace(/"/g, '""');
  return `"${/^\s*[=+@-]/.test(value) ? "'" : ""}${value}"`;
};

function exportCsv(rows: Registration[], status: (r: Registration) => string) {
  const head = ["Delegation name","Delegation type","Student","Student age","Student number","Member committee","Allocation","Reference", "Registered", "Status", "Full name", "Age", "Email", "WhatsApp", "Institution", "Policies accepted", "Type", "Committee", "Seat", "Amount", "Currency", "Paid on", "Confirmation source", "Experience", "Admin notes", "Institution group", "Maarif campus"];
  const lines = rows.flatMap((r) => (r.delegation?.members??[null]).map((m,i) => [r.delegation?.name,r.delegation ? r.delegation.kind ?? "institutional" : "",m?.name,m?.age,m?.number,m?.committee,m?.seat,r.ref, r.created_at, STATUS[status(r)]?.label ?? status(r), r.full_name, r.age, r.email, r.whatsapp, r.institution, r.policies_accepted_at ?? "", r.reg_type, r.committee, r.seat, i?"":r.amount ?? "", r.currency ?? "", r.verified_at ?? "", r.confirmation_source ? sources[r.confirmation_source] : "", r.experience ?? "", r.admin_notes ?? "", institutionName(r.institution, r.reg_type), reportedCampus(r.institution, r.reg_type)].map(csvCell).join(",")));
  const blob = new Blob(["﻿" + [head.map(csvCell).join(","), ...lines].join("\n")], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `maarif-mun-delegates-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

export default function Delegates({ param,teams=false }: { param?: string;teams?:boolean }) {
  const { regs:all, content, effectiveStatus, loading } = useData();
  const [exporting,setExporting]=useState(false);
  async function exportAll(){
    setExporting(true);
    try {
      const list:Registration[]=[];
      for(let offset=0;;offset+=400){
        const {data,error}=await supabase().from("registrations").select("id,ref,created_at,full_name,email,whatsapp,reg_type,committee,seat,status,hold_expires_at,institution,delegation").order("created_at").order("id").range(offset,offset+399);
        if(error) throw error;
        list.push(...(data as unknown as Registration[]));
        if(data.length<400) break;
      }
      download(list.flatMap(r=>(r.delegation?.members??[null]).map(m=>({
        committee:m?.committee??r.committee, seat:m?.seat??(r.committee==="Observer"?"General access":r.seat),
        name:m?.name??r.full_name, institution:r.institution,team:r.delegation?.name??"",type:r.reg_type,
        status:effectiveStatus(r)==="paid"?"Confirmed":(["pending_payment","proof_submitted"].includes(effectiveStatus(r))?"Pending":STATUS[effectiveStatus(r)]?.label??effectiveStatus(r)),
        ref:r.ref,date:r.created_at,email:r.email,phone:r.whatsapp
      }))),true);
    }catch{window.alert("Could not export all registrations. Refresh and try again.")}
    finally{setExporting(false)}
  }
  const regs=useMemo(()=>teams?all.filter(r=>r.delegation):all,[teams,all]);
  const initialStatus = param?.startsWith("status:") ? param.slice(7) : "";
  const [q, setQ] = useState("");
  const [status, setStatus] = useState(initialStatus);
  const [committee, setCommittee] = useState("");
  const [sort, setSort] = useState<"new" | "old" | "name">("new");
  const openRef = param && !param.startsWith("status:") ? param : undefined;
  const open = regs.find((r) => r.ref === openRef) ?? null;

  useEffect(() => {
    if (initialStatus) requestAnimationFrame(() => setStatus(initialStatus));
  }, [initialStatus]);

  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    const schoolQuery = institutionName(t).toLowerCase();
    const phone = /^[+\d ().-]+$/.test(t) ? (normalisePhone(t) || t).replace(/\D/g, "") : "";
    const list = regs.filter((r) =>
      (status ? effectiveStatus(r) === status : effectiveStatus(r) !== "rejected") && (!committee || r.committee === committee || r.delegation?.members.some(m=>m.committee===committee)) &&
      (!t || institutionName(r.institution, r.reg_type).toLowerCase().includes(schoolQuery) || (phone && (normalisePhone(r.whatsapp) || r.whatsapp).replace(/\D/g, "").includes(phone)) ||
        [r.full_name, r.email, r.ref, r.institution, r.whatsapp, r.seat, r.reg_type, r.committee,JSON.stringify(r.delegation??"")].some((v) => v.toLowerCase().includes(t))));
    return [...list].sort((a, b) => sort === "name" ? a.full_name.localeCompare(b.full_name) : sort === "old" ? a.created_at.localeCompare(b.created_at) : b.created_at.localeCompare(a.created_at));
  }, [regs, q, status, committee, sort, effectiveStatus]);

  return (
    <>
      <PageHead title={teams?"Delegations":"Delegates & observers"} sub={`${rows.length} registrations · ${rows.filter((r) => effectiveStatus(r) === "paid").length} confirmed`}
        actions={<div className="flex flex-wrap gap-2"><Btn variant="line" disabled={exporting} onClick={exportAll}>{exporting?"Preparing…":"Export all by committee (CSV)"}</Btn><Btn variant="line" onClick={() => exportCsv(rows, effectiveStatus)} disabled={!rows.length}><Icon name="down" className="h-4 w-4" />Export ({rows.length})</Btn></div>} />
      <AttendanceDownload/>
      <Card className="overflow-hidden">
        <div className="grid gap-3 border-b border-line p-4 md:grid-cols-[minmax(0,2fr)_repeat(4,minmax(0,1fr))]">
          <div className="relative"><Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-mute" /><Input placeholder="Search name, institution, WhatsApp, email, reference…" value={q} onChange={(e) => setQ(e.target.value)} className="pl-9" aria-label="Search delegates" /></div>
          <Select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status"><option value="">All except rejected</option>{Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</Select>
          <Select value={committee} onChange={(e) => setCommittee(e.target.value)} aria-label="Committee"><option value="">All committees</option><option value="Observer">Observers</option>{content.committees.map((c) => <option key={c.id}>{c.id}</option>)}</Select>
          <Select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} aria-label="Sort"><option value="new">Newest first</option><option value="old">Oldest first</option><option value="name">Name A–Z</option></Select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-left text-[14px]">
            <thead className="bg-mist/60 text-[12px] font-semibold uppercase tracking-wide text-mute">
              <tr><th className="px-4 py-3">Delegate</th><th className="px-4 py-3">Committee · Seat</th><th className="px-4 py-3">Institution</th><th className="px-4 py-3">Amount</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Registered</th></tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((r) => (
                <tr key={r.id} onClick={() => go(teams?"teams":"delegates", r.ref)} className="cursor-pointer hover:bg-mist/70">
                  <td className="px-4 py-3"><p className="font-semibold">{r.full_name}</p><p className="text-[12px] text-mute">{r.ref} · {r.email}</p>
                    <p className="mt-0.5 text-[13px]"><span className="text-mute">WhatsApp </span><WhatsAppNumber value={r.whatsapp} /></p>
                  </td>
                  <td className="px-4 py-3"><p className="font-medium">{r.committee}</p><p className="text-[12px] text-mute">{r.delegation?r.delegation.members[0].seat:r.seat}</p></td>
                  <td className="px-4 py-3"><p className="max-w-[220px] truncate" title={r.institution}>{institutionName(r.institution, r.reg_type)}</p>
                    {reportedCampus(r.institution, r.reg_type) && <p className="text-sm text-slate">{reportedCampus(r.institution, r.reg_type)} Campus</p>}<p className="text-[12px] text-mute">{r.reg_type}</p></td>
                  <td className="tnum px-4 py-3">{r.fees?.[0] && <p className="text-xs text-teal-d">{feeLabels[r.fees[0].kind]}</p>}{r.amount != null ? money(Number(r.amount), r.currency ?? "PKR") : "—"}</td>
                  <td className="px-4 py-3"><Badge status={effectiveStatus(r)} /></td>
                  <td className="whitespace-nowrap px-4 py-3 text-mute">{fmtDate(r.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!rows.length && <Empty title={loading ? "Loading…" : "No delegates match"} text={loading ? undefined : "Try clearing the filters."} />}
        </div>
      </Card>
      <Detail key={open?.id} reg={open} onClose={() => go(teams?"teams":"delegates", status ? `status:${status}` : undefined)} />
    </>
  );
}

type PrivateMember = {committee:string; member_name:string; cnic:string; email:string; whatsapp:string};
function PrivateDelegateDetails({id}:{id:string}){
 const [rows,setRows]=useState<PrivateMember[]|null>(null);
 const [busy,setBusy]=useState(false);
 const [notice,setNotice]=useState("");
 async function reveal(){
  setBusy(true);setNotice("");
  const {data,error}=await supabase().from("delegation_member_contacts").select("committee,member_name,cnic,email,whatsapp").eq("registration_id",id).order("committee");
  setBusy(false);
  if(error){setNotice("Private details could not be loaded. Check your administrator access.");return;}
  setRows(data??[]);
 }
 return <div className="space-y-3 rounded-xl border border-line p-3">
  <p className="text-sm font-semibold">Private delegate details</p>
  <p className="text-xs text-mute">For authorised administrators only. These are the details submitted by the delegation lead. Do not share or include them in ordinary reports.</p>
  {rows===null?<Btn disabled={busy} onClick={()=>void reveal()}>{busy?"Loading…":"View private details"}</Btn>:<>
    <Btn onClick={()=>setRows(null)}>Hide private details</Btn>
    {rows.length===0?<p className="text-sm text-mute">No private details were provided in this registration.</p>:rows.map(m=><div className="break-words border-t border-line pt-2 text-sm" key={m.committee}><strong>{m.committee} · {m.member_name}</strong><p>CNIC / B-Form: {m.cnic}</p><p>Email: {m.email}</p><p>WhatsApp: {m.whatsapp}</p></div>)}
  </>}
  {notice&&<p role="alert" className="text-sm text-red-700">{notice}</p>}
 </div>;
}
function Detail({ reg, onClose }: { reg: Registration | null; onClose: () => void }) {
  const { effectiveStatus, can, reload, settings } = useData();
  const toast = useToast();
  const {content}=useData();
  const seatMap=useSeatMap();
  const [draft,setDraft]=useState(reg?.delegation);
  const [editVersion,setEditVersion]=useState(reg?.updated_at);
  const [editing,setEditing]=useState(false);
  const [proof, setProof] = useState<{ url: string; pdf: boolean } | null>(null);
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState("");
  const [reject, setReject] = useState(false);
  const [reason, setReason] = useState("");
  const [kind,setKind]=useState<keyof typeof feeLabels>("full");
  const [review,setReview]=useState(false);
  const [confirm, setConfirm] = useState(false);
  const [source, setSource] = useState<Source | "">("");
  const [mail, setMail] = useState(true);

  useEffect(() => {
    let alive = true;
    const id = requestAnimationFrame(() => { setNotes(reg?.admin_notes ?? ""); setProof(null); });
    if (reg?.proof_path) {
      supabase().storage.from("payment-proofs").createSignedUrl(reg.proof_path, 600).then(({ data }) => {
        if (alive && data?.signedUrl) setProof({ url: data.signedUrl, pdf: reg.proof_path!.endsWith(".pdf") });
      });
    }
    return () => { alive = false; cancelAnimationFrame(id); };
  }, [reg?.id, reg?.proof_path, reg?.admin_notes]);

  if (!reg) return <Drawer open={false} onClose={onClose} title="">{null}</Drawer>;
  const st = effectiveStatus(reg);
  const payable = st === "pending_payment" || st === "proof_submitted";
  const canWaive = payable && can("owner") && !!reg.fees && Number(reg.amount)>0;
  const openWaiver = () => {
    setConfirm(false);
    setSource("");
    setKind("waiver");
    setReview(true);
  };
  const act = async (action: string, extra: Record<string, unknown> = {}, okText = "Done") => {
    setBusy(action);
    const r = await callFn<{ email?: { ok: boolean; error?: string; skipped?: boolean } }>("admin", { action, id: reg.id, ...extra }, { auth: true });
    setBusy("");
    if (r.ok && action==="fee") setKind("full");
    if (!r.ok) return toast(r.error, "err");
    if(action==="editTeam")setEditing(false);
    const e = r.email;
    toast(e && !e.ok && !e.skipped ? `${okText}. Email not sent: ${e.error}` : okText, e && !e.ok && !e.skipped ? "err" : "ok");
    await reload();
  };
  const saveNotes = async () => {
    setBusy("notes");
    const { error } = await supabase().from("registrations").update({ admin_notes: notes || null }).eq("id", reg.id);
    setBusy("");
    if (error) toast(error.message, "err"); else { toast("Notes saved"); await reload(); }
  };
  const row = (k: string, v: React.ReactNode) => <div className="grid grid-cols-[130px_minmax(0,1fr)] gap-3 py-2 text-[14px]"><dt className="text-mute">{k}</dt><dd className="font-medium">{v || "—"}</dd></div>;

  return (
    <Drawer open onClose={onClose} wide title={<div className="flex flex-wrap items-center gap-3"><span className="truncate text-lg font-semibold">{reg.full_name}</span><Badge status={st} /><span className="tnum text-sm text-mute">{reg.ref}</span></div>}>
      <div className="space-y-6 p-6">
        {can("admin") && (
          <div className="flex flex-wrap items-center gap-2 rounded-xl bg-mist p-3">
            {payable && kind!=="waiver" && <Btn variant="primary" disabled={!!busy} onClick={() => { setSource(""); setConfirm(true); }}><Icon name="check" className="h-4 w-4" />Confirm payment</Btn>}
            {st !== "rejected" && st !== "paid" && st !== "cancelled" && <Btn variant="danger" disabled={!!busy} onClick={() => setReject(true)}>Reject</Btn>}
            {(st === "expired" || st === "rejected") && <Btn variant="line" disabled={!!busy} onClick={() => act("reopen", { hours: settings.holdHours }, "Seat hold reopened")}><Icon name="refresh" className="h-4 w-4" />Reopen hold</Btn>}
            <Select className="!h-10 !w-auto" defaultValue="" aria-label="Resend email" onChange={(e) => { const t = e.target.value; e.target.value = ""; if (t) void act("resend", { template: t }, "Email sent"); }}>
              <option value="">Resend email…</option>{payable && <option value="received">Registration received</option>}{st==="paid" && <option value="confirmed">Seat confirmed</option>}{st==="rejected" && <option value="rejected">Payment not verified</option>}
            </Select>
            <label className="ml-auto flex items-center gap-2 text-[13px] text-slate"><input type="checkbox" checked={!!reg.delegation || mail} disabled={!!reg.delegation} onChange={(e) => setMail(e.target.checked)} className="accent-[#00897b]" />Email the delegate</label>
          </div>
        )}

        {reg.delegation && <section className="space-y-3">
          <h3 className="font-semibold">{reg.delegation.name||reg.institution} · {reg.delegation.kind==="private"?"Private":"Institutional"} · {reg.reg_type==="School Delegate"?"Maarif":"Non-Maarif"}</h3>
          <p>Delegation Lead · {reg.full_name} · {reg.email} · {reg.whatsapp}</p>
          <p>Common country · {reg.delegation.members[0].seat}</p>
          {editing&&draft?<><Roster team={draft} change={setDraft} school={reg.reg_type==="School Delegate"} committees={content.committees.map(c=>({...c,seats:c.seats.filter(s=>{const held=seatMap.get(c.id+":"+s.name);return !held||held.reg?.id===reg.id||held.status==="available"})}))}/>
          <Btn disabled={!!busy} onClick={()=>act("editTeam",{team:draft,version:editVersion},"Roster updated")}>Save all seven</Btn>
          <Btn onClick={()=>setEditing(false)}>Discard edits</Btn></>:<>
          {reg.delegation.members.map(m=><p className="break-words border-b border-line pb-2 text-sm" key={m.committee}><strong>{m.committee} · {m.seat}</strong><br/>{m.name} · Age {m.age} {m.number&&"· "+m.number}{m.secondChoice&&<><br/>Second Choice: {m.secondChoice} (backup only)</>}</p>)}
          {can("admin")&& (payable||st==="paid")&&<Btn disabled={!!busy} onClick={()=>{setDraft(reg.delegation);setEditVersion(reg.updated_at);setEditing(true)}}>Edit members & allocations</Btn>}
          {can("admin")&&<PrivateDelegateDetails key={reg.id} id={reg.id}/>}
          {can("admin")&&st!=="cancelled"&&<Btn variant="danger" disabled={!!busy} onClick={()=>{if(window.confirm("Cancel "+reg.ref+" and release all seven seats? No refund will be issued automatically."))void act("cancelTeam",{version:reg.updated_at},"Delegation cancelled")}}>Cancel delegation</Btn>}
          </>}
        </section>}
        {can("owner") && <FeePanel kind={kind} setKind={setKind} review={review} setReview={setReview} setMail={setMail} key={reg.id+reg.updated_at} reg={reg} payable={payable} busy={!!busy} mail={mail} act={act}/>}
        <section>
          <p className="mb-1 text-[13px] font-semibold uppercase tracking-wide text-mute">Payment</p>
          <dl className="divide-y divide-line">
            {row("Amount", reg.amount != null ? money(Number(reg.amount), reg.currency ?? "PKR") : "Not set")}
            {(st === "pending_payment" || (reg.delegation && payable)) && row("Seat held until", fmtDate(reg.hold_expires_at))}
            {row("Receipt uploaded", fmtDate(reg.proof_submitted_at))}
            {reg.payment_note && row("Delegate note", reg.payment_note)}
            {reg.confirmation_source && row("Confirmed via", sources[reg.confirmation_source])}
            {reg.verified_at && row("Verified", fmtDate(reg.verified_at))}
          </dl>
          {proof && (
            <div className="mt-3 overflow-hidden rounded-xl border border-line">
              {proof.pdf ? <a href={proof.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 p-4 font-semibold text-teal">Open PDF receipt <Icon name="ext" className="h-4 w-4" /></a>
                : <a href={proof.url} target="_blank" rel="noopener noreferrer"><img src={proof.url} alt="Payment receipt" className="max-h-[420px] w-full bg-mist object-contain" /></a>}
            </div>
          )}
        </section>

        <section>
          <p className="mb-1 text-[13px] font-semibold uppercase tracking-wide text-mute">Delegate</p>
          <dl className="divide-y divide-line">
            {row("Email", <a className="text-teal" href={`mailto:${reg.email}`}>{reg.email}</a>)}
            {row("WhatsApp", <WhatsAppNumber value={reg.whatsapp} />)}
            {row("Institution", reg.institution)}
            {row("Institution group", institutionName(reg.institution, reg.reg_type))}
            {reportedCampus(reg.institution, reg.reg_type) && row("Campus", reportedCampus(reg.institution, reg.reg_type))}
            {reg.maarif_student_number && row("Maarif student registration number", reg.maarif_student_number)}
            {row("Policies accepted", reg.policies_accepted_at ? new Date(reg.policies_accepted_at).toLocaleString("en-GB") : "No acknowledgement recorded")}
            {!reg.delegation && row("Age", reg.age)}
            {row("Type", reg.reg_type)}
            {row("Committee", reg.committee)}
            {!reg.delegation && row("First Choice / allocation", reg.seat)}
            {!reg.delegation && reg.second_choice && row("Second Choice (backup only)",reg.second_choice)}
            {row("Registered", fmtDate(reg.created_at))}
            {row("Experience", <span className="whitespace-pre-line font-normal">{reg.experience}</span>)}
          </dl>
        </section>

        <section>
          <p className="mb-2 text-[13px] font-semibold uppercase tracking-wide text-mute">Internal notes</p>
          <Textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} disabled={!can("admin")} placeholder="Visible to the Secretariat only" />
          {can("admin") && <Btn size="sm" className="mt-2" onClick={saveNotes} disabled={busy === "notes" || notes === (reg.admin_notes ?? "")}>Save notes</Btn>}
        </section>

        <section>
          <p className="mb-2 text-[13px] font-semibold uppercase tracking-wide text-mute">Email history</p>
          {reg.email_log?.length ? (
            <ul className="space-y-2">{[...reg.email_log].reverse().map((e, i) => (
              <li key={i} className="flex items-start gap-3 rounded-lg border border-line px-3 py-2 text-[13px]">
                <span className={`mt-1 h-2 w-2 shrink-0 rounded-full ${e.ok ? "bg-teal" : "bg-[#b42318]"}`} />
                <div className="min-w-0 flex-1"><p className="font-semibold">{e.template.replace("admin:", "Secretariat · ")}</p><p className="truncate text-mute">{e.to} · {fmtDate(e.at)}</p>{!e.ok && <p className="text-[#b42318]">{e.error}</p>}</div>
              </li>
            ))}</ul>
          ) : <p className="text-sm text-mute">No emails yet.</p>}
        </section>
      </div>

      <Modal open={confirm && kind!=="waiver" && payable && can("admin")} onClose={() => !busy && setConfirm(false)} title="Confirm payment">
        <p className="font-semibold">{reg.full_name} · {reg.ref}</p>
        <p className="mt-1 text-sm">{reg.delegation?"Seven delegates":reg.committee === "Observer" ? "Observer" : reg.committee + " · " + reg.seat} · {reg.amount != null ? money(Number(reg.amount), reg.currency ?? "PKR") : "Amount not set"}</p>
        <label className="mt-4 block text-sm font-medium">Payment confirmation source
          <Select value={source} disabled={!!busy} onChange={e => e.target.value==="waiver" && canWaive ? openWaiver() : setSource(e.target.value as Source | "")} className="mt-1 w-full">
            <option value="">Select a source</option>
            <option value="bank">Bank transfer</option>
            <option value="cash">Cash</option>
            <option value="whatsapp">WhatsApp receipt</option>
            {canWaive && <option value="waiver">Complimentary · No payment</option>}
            {reg.proof_path && <option value="upload">Website upload</option>}
          </Select>
        </label>
        <p className="mt-3 text-sm text-slate">{source === "cash" ? "Confirm only after collecting the full fee." : source ? "Check that the full amount reached the account before confirming." : "Cash and WhatsApp payments do not require a website upload."}</p>
        <label className="mt-3 flex items-center gap-2 text-sm"><input type="checkbox" checked={!!reg.delegation || mail} disabled={!!reg.delegation || !!busy} onChange={e => setMail(e.target.checked)} />Send confirmation email</label>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <Btn disabled={!!busy} onClick={() => setConfirm(false)}>Cancel</Btn>
          <Btn variant="primary" disabled={!source || !!busy} onClick={async () => {
            await act("verify", { source, sendEmail: mail, version: reg.updated_at }, "Payment recorded and registration confirmed");
            setConfirm(false);
          }}>{busy === "verify" ? "Confirming…" : "Mark paid & confirm"}</Btn>
        </div>
      </Modal>

      <Modal open={reject} onClose={() => setReject(false)} title="Reject this registration?">
        <p className="text-sm text-slate">The seat is released immediately. {mail ? "The delegate receives the “payment not verified” email with your reason." : ""}</p>
        <Textarea className="mt-3" rows={3} placeholder="Reason (included in the email)" value={reason} onChange={(e) => setReason(e.target.value)} />
        <div className="mt-4 flex justify-end gap-2"><Btn onClick={() => setReject(false)}>Cancel</Btn><Btn variant="danger" disabled={busy === "reject"} onClick={async () => { await act("reject", { reason, sendEmail: mail }, "Registration rejected"); setReject(false); setReason(""); }}>Reject</Btn></div>
      </Modal>
    </Drawer>
  );
}
