"use client";

import { useMemo, useState } from "react";
import { supabase, publicFile } from "@/lib/supabase";
import { secureUrl, defaultContent, type SiteContent } from "@/lib/content";
import { Flag } from "@/components/site/ui";
import { emailError } from "@/supabase/functions/_shared/validate";
import { mergeContent } from "@/lib/site";
import { useData } from "../data";
import { Btn, Card, Icon, ImageField, Input, PageHead, SaveBar, Textarea, Toggle, uploadSiteFile, useToast } from "../ui";

type J = string | number | boolean | null | J[] | { [k: string]: J };

const GROUPS: { id: string; label: string; keys: (keyof SiteContent)[]; note?: string }[] = [
  { id: "general", label: "Conference details", keys: ["conference"], note: "Name, dates, venue and the opening time that drives every countdown." },
  {id:"navigation",label:"Header & navigation",keys:["navigation"]},
  {id:"overview",label:"Overview & gallery headings",keys:["highlights"]},
  {id:"fees",label:"Eligibility & fee labels",keys:["fees"],note:"Set amounts and early-bird dates in Payments."},
  {id:"passes",label:"Passes & confirmation emails",keys:["passDesign"],note:"Committee colours and pass details appear on confirmed passes, PDFs and confirmation emails. Set dates and venue under Conference details. Edit email wording in Email & API."},
  {id:"registration",label:"Registration & observers",keys:["participation","registrationSteps","allocationPolicy"]},
  {id:"institutions",label:"Institutional delegations",keys:["institutional"]},
  {id:"payment",label:"Payment page",keys:["paymentCopy"],note:"Bank accounts, instructions and receipt settings are managed in Payments."},
  {id:"footer",label:"Footer & creator",keys:["footer"]},
  { id: "texts", label: "Page headings & text", keys: ["texts"] },
  { id: "intro", label: "3D intro captions", keys: ["intro","introControls"] },
  { id: "committees", label: "Committees & seats", keys: ["agendaNotice","committees"], note: "While the notice is filled in, the two topics appear as themes. Clear it when publishing the full agendas. Keep seat names unique within each committee." },
  { id: "schedule", label: "Schedule", keys: ["schedule", "scheduleNote","programme"] },
  { id: "people", label: "Secretariat & contact", keys: ["secretariat", "replyTime","contactCopy"] },
  { id: "resources", label: "Resources & policies", keys: ["policies", "resources","documents"], note: "Edit both policies here. Add PDFs up to 5 MB. Upload individual study guides under Committees & seats. Photos and documents are public." },
  { id: "lists", label: "Highlights & judging", keys: ["experiences", "disciplines"] },
  { id: "faq", label: "FAQs", keys: ["faqs"] },
  { id: "brand", label: "Brand, colours & sections", keys: ["theme", "sections"], note: "Colours apply across the website. Switch off any section to hide it." },
];

const LABELS: Record<string, string> = {
  about:"Conference gallery",advisers:"Institutional delegation information", creatorUrl:"Creator website (HTTPS)",creator:"Creator name", conduct: "Code of Conduct", refund: "Refund & Cancellation Policy", rulesPdf: "Rules of Procedure", consentPdf: "Parental Consent Form", handbookPdf: "Delegate Handbook", guidePdf: "Study guide PDF",
  email: "Public email (optional)",
  wa: "WhatsApp number (digits, with country code)", q: "Question", a: "Answer", refPrefix: "Reference ID prefix", opening: "Opening date & time (ISO, with timezone)",
  mapsUrl: "Google Maps link", guideUrl: "Study guide link", agendaNotice: "Agenda announcement", topicA: "Theme or agenda A", topicB: "Theme or agenda B", big: "Large number", custom: "Icon style (pna / cc / blank)",
  flag: "Flag code (ISO, e.g. pk)", state: "State / delegation", aboutBody: "About paragraphs", navy: "Navy", teal: "Teal (buttons)", gold: "Gold (accents)", ink: "Text colour",
};
const human = (k: string) => LABELS[k] ?? k.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase()).trim();
const isLong = (k: string, v: string) => v.length > 70 || /body|text|overview|lede|note|blurb|profile|^a$|policy|line|description/i.test(k);
const titleOf = (o: Record<string, J>) => String(o.title ?? o.name ?? o.q ?? o.label ?? o.id ?? o.kicker ?? o.time ?? "Item");

function blank(v: J): J {
  if (typeof v === "string") return "";
  if (typeof v === "number") return 0;
  if (typeof v === "boolean") return false;
  if (Array.isArray(v)) return [];
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, blank(x)]));
  return null;
}

function PdfUpload({label,value,change}:{label:string;value:string;change:(path:string)=>void}) {
  const toast = useToast();
  const [busy,setBusy] = useState(false);
  return <div className="space-y-2 text-sm">
    <label className="block font-semibold">{label}
      <input className="mt-2 block w-full" type="file" disabled={busy} accept="application/pdf" onChange={async e=>{
        const file=e.target.files?.[0];
        e.target.value="";
        if (!file) return;
        if (file.type!=="application/pdf" || !/\.pdf$/i.test(file.name) || !(await file.slice(0,5).text()).startsWith("%PDF-")) return toast("Select a valid PDF.","err");
        setBusy(true);
        try {
          const uploaded = await uploadSiteFile(file,"resources");
          if (uploaded.path) change(uploaded.path);
          else toast(uploaded.error || "Upload failed","err");
        } catch { toast("Upload failed. Please retry.","err"); }
        finally { setBusy(false); }
      }}/>
    </label>
    {busy && <p>Uploading…</p>}
    {value && <p><a target="_blank" rel="noopener noreferrer" className="underline" href={publicFile(value)}>View PDF</a> <button type="button" className="ml-3" onClick={()=>change("")}>Unlink</button></p>}
  </div>;
}

function Node({ k, v, onChange, depth }: { k: string; v: J; onChange: (v: J) => void; depth: number }) {
  if (typeof v === "boolean") return <div className="flex items-center justify-between gap-4 py-1"><span className="text-[14px] font-medium">{human(k)}</span><Toggle checked={v} onChange={onChange} label={human(k)} /></div>;
  if (typeof v === "number") return <Labeled k={k}><Input type="number" value={v} onChange={(e) => onChange(Number(e.target.value))} /></Labeled>;
  if (typeof v === "string") {
    if (k === "email") return <Labeled k={k}><Input type="email" autoComplete="off" maxLength={254} value={v} onChange={(e) => onChange(e.target.value.trim())} /></Labeled>;
    if (k.endsWith("Pdf")) return <PdfUpload label={human(k)} value={v} change={onChange} />;
    if (/^#[0-9a-f]{6}$/i.test(v)) return <Labeled k={k}><div className="flex gap-2"><input type="color" value={v} onChange={(e) => onChange(e.target.value)} className="h-10 w-14 cursor-pointer rounded-lg border border-line" aria-label={human(k)} /><Input value={v} onChange={(e) => onChange(e.target.value)} /></div></Labeled>;
    if (/logo|image|photo|qr/i.test(k)) return <Labeled k={k}><ImageField value={v} onChange={onChange} folder="content" label={human(k)} /></Labeled>;
    if (k === "flag") return <Labeled k={k}><div className="flex items-center gap-2"><Flag code={v || "un"} label={v} /><Input value={v} onChange={(e) => onChange(e.target.value.toLowerCase())} /></div></Labeled>;
    return <Labeled k={k}>{isLong(k, v) ? <Textarea rows={Math.min(8, Math.max(2, Math.ceil(v.length / 70)))} value={v} onChange={(e) => onChange(e.target.value)} /> : <Input value={v} onChange={(e) => onChange(e.target.value)} />}</Labeled>;
  }
  if (Array.isArray(v)) return <ListEditor k={k} list={v} onChange={onChange} depth={depth} />;
  if (v && typeof v === "object") {
    return (
      <div className={depth ? "grid gap-4 sm:grid-cols-2" : "space-y-5"}>
        {Object.entries(v).map(([ck, cv]) => (
          <div key={ck} className={Array.isArray(cv) || (typeof cv === "string" && isLong(ck, cv)) || (cv && typeof cv === "object") ? "sm:col-span-2" : ""}>
            <Node k={ck} v={cv} onChange={(nv) => onChange({ ...v, [ck]: nv })} depth={depth + 1} />
          </div>
        ))}
      </div>
    );
  }
  return null;
}

function Labeled({ k, children }: { k: string; children: React.ReactNode }) {
  return <label className="block"><span className="mb-1.5 block text-[13px] font-semibold">{human(k)}</span>{children}</label>;
}

function ListEditor({ k, list, onChange, depth }: { k: string; list: J[]; onChange: (v: J) => void; depth: number }) {
  const [open, setOpen] = useState<number | null>(null);
  const objects = list.length > 0 && list.every((x) => x && typeof x === "object" && !Array.isArray(x));
  const move = (i: number, d: number) => { const l = [...list]; const j = i + d; if (j < 0 || j >= l.length) return; [l[i], l[j]] = [l[j], l[i]]; onChange(l); };
  const add = () => { const model = k==="captions" ? defaultContent.intro.captions[0] : k==="items" ? defaultContent.schedule[0]?.items[0] : k==="seats" ? defaultContent.committees[0]?.seats[0] : defaultContent[k as keyof SiteContent];
    const sample = list.at(-1) ?? (Array.isArray(model) ? model[0] : model);
    const tpl = blank((sample ?? "") as J); onChange([...list, tpl]); setOpen(list.length); };
  return (
    <div>
      <div className="mb-2 flex items-center justify-between"><span className="text-[13px] font-semibold">{human(k)} <span className="font-normal text-mute">({list.length})</span></span>{(k!=="captions" || list.length<defaultContent.intro.captions.length) && <Btn size="sm" onClick={add}><Icon name="plus" className="h-4 w-4" />Add</Btn>}</div>
      <ul className="space-y-2">
        {list.map((item, i) => (
          <li key={i} className="rounded-xl border border-line bg-white">
            {objects ? (
              <>
                <div className="flex items-center gap-2 px-3 py-2">
                  <button type="button" onClick={() => setOpen(open === i ? null : i)} className="flex min-w-0 flex-1 items-center gap-2 text-left" aria-expanded={open === i}>
                    <Icon name={open === i ? "dn" : "up"} className={`h-4 w-4 shrink-0 text-mute ${open === i ? "" : "rotate-90"}`} />
                    {typeof (item as Record<string, J>).flag === "string" && <Flag code={String((item as Record<string, J>).flag || "un")} label="" />}
                    <span className="truncate text-[14px] font-semibold">{titleOf(item as Record<string, J>) || <span className="text-mute">Untitled</span>}</span>
                  </button>
                  <Controls i={i} n={list.length} move={move} remove={() => onChange(list.filter((_, j) => j !== i))} duplicate={() => onChange([...list.slice(0, i + 1), structuredClone(item), ...list.slice(i + 1)])} />
                </div>
                {open === i && <div className="border-t border-line p-4"><Node k="" v={k === "secretariat" ? {email: "", ...item as Record<string, J>} : item} onChange={(nv) => onChange(list.map((x, j) => (j === i ? nv : x)))} depth={depth + 1} /></div>}
              </>
            ) : (
              <div className="flex items-start gap-2 p-2">
                <div className="flex-1">{k === "galleryImages" ? <ImageField folder="gallery" label="Gallery photo" value={String(item || "")} onChange={path=>onChange(list.map((x,j)=>i===j?path:x))} /> : typeof item === "string" && item.length > 60 ? <Textarea rows={3} value={item} onChange={(e) => onChange(list.map((x, j) => (j === i ? e.target.value : x)))} /> : <Input value={String(item ?? "")} onChange={(e) => onChange(list.map((x, j) => (j === i ? e.target.value : x)))} />}</div>
                <Controls i={i} n={list.length} move={move} remove={() => onChange(list.filter((_, j) => j !== i))} />
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Controls({ i, n, move, remove, duplicate }: { i: number; n: number; move: (i: number, d: number) => void; remove: () => void; duplicate?: () => void }) {
  return (
    <div className="flex shrink-0 items-center gap-0.5">
      <Btn size="sm" variant="ghost" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up"><Icon name="up" className="h-4 w-4" /></Btn>
      <Btn size="sm" variant="ghost" disabled={i === n - 1} onClick={() => move(i, 1)} aria-label="Move down"><Icon name="dn" className="h-4 w-4" /></Btn>
      {duplicate && <Btn size="sm" variant="ghost" onClick={duplicate} aria-label="Duplicate"><Icon name="plus" className="h-4 w-4" /></Btn>}
      <Btn size="sm" variant="ghost" onClick={() => { if (window.confirm("Remove this item?")) remove(); }} aria-label="Remove"><Icon name="trash" className="h-4 w-4 text-[#b42318]" /></Btn>
    </div>
  );
}

export default function ContentEditor() {
  const { content, reload } = useData();
  const toast = useToast();
  const [draft, setDraft] = useState<SiteContent>(content);
  const [base, setBase] = useState(content);
  const [group, setGroup] = useState(GROUPS[0].id);
  const [saving, setSaving] = useState(false);
  if (base !== content && JSON.stringify(draft) === JSON.stringify(base)) { setBase(content); setDraft(content); }
  const dirty = useMemo(() => JSON.stringify(draft) !== JSON.stringify(content), [draft, content]);
  const g = GROUPS.find((x) => x.id === group)!;

  const validate = () => {
    if(Object.values(draft.passDesign.colours).some(c=>!/^#[a-f0-9]{6}$/i.test(c)))return "Use six-digit hex colours for passes.";
    if([draft.passDesign.delegateTitle,draft.passDesign.observerTitle].some(t=>!t.trim()||t.length>32)||!draft.passDesign.entryNote.trim()||draft.passDesign.entryNote.length>155)return "Enter pass titles up to 32 characters and an entry note up to 155 characters.";
    if (!draft.policies.conduct.trim() || !draft.policies.refund.trim()) return "Both policies are required.";
    if (draft.intro.captions.length !== defaultContent.intro.captions.length) return "Keep one caption for each intro scene. Clear its text to leave a scene blank.";
    if (!secureUrl(draft.footer.creatorUrl) || !secureUrl(draft.conference.mapsUrl)) return "Use full HTTPS addresses for the creator and venue links.";
    if (!draft.footer.creator.trim()) return "Enter the creator name.";
    if (draft.sections.register && !draft.committees.length) return "Registration requires at least one committee.";
    for (const p of draft.secretariat) {
      const problem = p.email && emailError(p.email);
      if (problem) return `${p.name || "Secretariat"} — ${problem}`;
    }
    if (draft.secretariat.some(p=>p.wa && !/^[1-9]\d{8,14}$/.test(p.wa))) return "Enter WhatsApp numbers with country code, digits only.";
    if (new Set(draft.committees.map(c=>c.id.trim().toUpperCase())).size!==draft.committees.length) return "Use a unique ID for each committee.";
    for (const c of draft.committees) {
      if(c.guideUrl && !secureUrl(c.guideUrl)) return "Use HTTPS for external study guides.";
      if(c.id!==c.id.trim() || c.seats.some(s=>s.name!==s.name.trim())) return "Remove spaces at the beginning or end of committee IDs and seat names.";
      const names = c.seats.map((s) => s.name.trim());
      if (!c.id.trim()) return "Every committee needs an ID.";
      if (names.some((n) => !n)) return `${c.id}: every seat needs a name.`;
      if (new Set(names.map(n=>n.toLowerCase())).size !== names.length) return `${c.id}: seat names must be unique.`;
    }
    if (Number.isNaN(Date.parse(draft.conference.opening))) return "The opening date isn't a valid date (use e.g. 2027-01-29T09:00:00+05:00).";
    return "";
  };

  const save = async () => {
    if (base !== content) return toast("Another edit was published. Reload and reapply your changes.", "err");
    const err = validate();
    if (err) return toast(err, "err");
    setSaving(true);
    try {
    const {data:claims,error:checkError}=await supabase().rpc("seat_status");
    if(checkError || !Array.isArray(claims)) return toast("Could not check occupied seats. Retry before publishing.","err");
    for(const claim of claims){
      const has=(site:SiteContent)=>site.committees.some(c=>c.id===claim.committee && c.seats.some(s=>s.name===claim.seat));
      if(has(base) && !has(draft)) return toast("Cannot remove or rename an occupied seat in "+claim.committee+".","err");
    }
    const {data: current} = await supabase().from("site_content").select("data,updated_at").eq("id","main").single();
    if (!current || JSON.stringify(mergeContent(defaultContent,current.data)) !== JSON.stringify(base)) {
      setSaving(false);
      return toast("The site has changed. Reload before saving to avoid overwriting another edit.", "err");
    }
    const { data: saved, error } = await supabase().from("site_content").update({ data: draft }).eq("id", "main").eq("updated_at",current.updated_at).select("id");
    setSaving(false);
    if (error || !saved?.length) return toast(error?.message ?? "Not saved — your session may have expired. Sign in again.", "err");
    toast("Published — changes are live on the website");
    await reload();
    setBase(draft);
    } catch {toast("Publication failed. Reload to check the saved version.","err");} finally {setSaving(false);}
  };

  return (
    <>
      <PageHead title="Website content" sub="Edit the public website. Save to publish. Fees and bank details are in Payments." actions={<a href={`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/`} target="_blank" rel="noopener noreferrer" className="inline-flex h-10 items-center gap-2 rounded-lg border border-line bg-white px-4 text-sm font-semibold">Preview site <Icon name="ext" className="h-4 w-4" /></a>} />
      <div className="grid gap-5 lg:grid-cols-[230px_minmax(0,1fr)]">
        <nav className="flex gap-1 overflow-x-auto lg:flex-col" aria-label="Content sections">
          {GROUPS.map((x) => <button key={x.id} onClick={() => setGroup(x.id)} className={`shrink-0 rounded-lg px-3 py-2 text-left text-[14px] font-medium ${group === x.id ? "bg-white text-ink shadow-sm ring-1 ring-line" : "text-slate hover:text-ink"}`}>{x.label}</button>)}
        </nav>
        <Card className="p-6">
          <div className="mb-6 flex flex-wrap items-start justify-between gap-3 border-b border-line pb-5">
            <div><p className="text-lg font-semibold">{g.label}</p>{g.note && <p className="mt-1 text-sm text-mute">{g.note}</p>}</div>
            <Btn size="sm" variant="ghost" onClick={() => { if (window.confirm(`Restore "${g.label}" to the original content? (Not saved until you press Save.)`)) setDraft({ ...draft, ...Object.fromEntries(g.keys.map((k) => [k, structuredClone(defaultContent[k])])) }); }}><Icon name="refresh" className="h-4 w-4" />Restore original</Btn>
          </div>
          <div className="space-y-8">
            {g.keys.map((k) => (
              <div key={k}>
                {g.keys.length > 1 && <p className="mb-3 text-[13px] font-semibold uppercase tracking-wide text-mute">{human(k)}</p>}
                <Node k={k} v={draft[k] as unknown as J} onChange={(nv) => setDraft({ ...draft, [k]: nv })} depth={0} />
              </div>
            ))}
          </div>
        </Card>
      </div>
      <SaveBar dirty={dirty} saving={saving} onSave={save} onReset={() => { setDraft(content); setBase(content); }} />
    </>
  );
}
