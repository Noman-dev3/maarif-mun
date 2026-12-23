"use client";

import { navigationLinks, secureUrl } from "@/lib/content";
import { publicFile } from "@/lib/supabase";
import { useSite } from "@/lib/site";
import { Countdown, Knot, Logo, SectionHead, WhatsAppIcon } from "./ui";

/* ───────────────────────── Overview (first screen after the intro) */
export function Overview() {
  const { content: { highlights:h, conference, committees, texts, sections, resources } } = useSite();
  if (!sections.overview) return <div id="about" />;
  const facts: [string, string, string][] = [
    [h.datesLabel, conference.datesShort, conference.year+" · "+h.duration],
    [h.venueLabel, conference.venue.split(",")[0], h.city],
    [h.committeeLabel, String(committees.length).padStart(2, "0"), committees.map((c) => c.id).join(" · ")],
    [h.eligibilityLabel, "Ages 12–20", h.eligibilityNote],
  ];
  return (
    <section id="about" className="bg-white pt-24 md:pt-32" aria-labelledby="about-title">
      <div className="wrap grid gap-y-5 md:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] md:gap-x-16">
        <div>
          <p className="text-[15px] font-medium text-teal">{conference.edition} · {conference.dates}</p>
          {resources.announcement && <p className="mt-3 rounded-xl bg-gold-l p-3 text-navy">{resources.announcement}</p>}
          <h1 id="about-title" className="h1 mt-4 text-ink">{texts.overviewTitle}</h1>
          <p className="lede mt-6 max-w-xl">{texts.overviewLede}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            {sections.register && <a href="#register" className="btn btn-teal">{texts.overviewCta}</a>}
            {sections.committees && <a href="#committees" className="btn btn-line">{texts.overviewCta2}</a>}
          </div>
        </div>
        <aside aria-labelledby="ambassador-title" className="ambassador relative col-span-full mt-4 overflow-hidden rounded-3xl text-white md:order-last">
          <Knot className="pointer-events-none absolute -right-10 -top-16 rotate-12 text-white/10" size={300} />
          <div className="relative p-6 md:p-9">
            <p className="flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.18em] text-gold"><Knot size={24} /> Ambassador Programme</p>
            <h2 id="ambassador-title" className="mt-4 font-display text-4xl leading-tight md:text-5xl">Become an Ambassador</h2>
            <p className="mt-2 max-w-2xl text-white/85">Bring delegates from your school, college or university. Your paid delegate count determines your registration discount and rewards.</p>
              <dl className="my-5 grid gap-3 md:grid-cols-3">
                {[
                  ["Tier 3", "7–13", "1 delegation", "50% OFF"],
                  ["Tier 2", "14–20", "2 delegations", "FREE"],
                  ["Tier 1", "21+", "3+ delegations", "FREE"],
                ].map(([tier, count, groups, benefit]) => (
                  <div key={tier} className="reward rounded-2xl border border-white/20 bg-white/10 p-5 lg:p-6">
                    <dt className="text-sm font-semibold uppercase tracking-widest text-gold">{tier}</dt>
                    <dd className="mt-2 text-4xl font-bold tracking-tight text-white">{benefit}</dd>
                    <dd className="mt-1 text-sm font-medium text-white/80">Ambassador registration</dd>
                    <dd className="mt-4 border-t border-white/20 pt-3 text-sm">
                      <strong>{count} paid delegates</strong> ({groups})
                    </dd>
                    {tier !== "Tier 3" && (
                      <dd className="mt-2 text-sm font-semibold text-gold">{tier === "Tier 2" ? "1 observer pass" : "2 observer passes"}</dd>
                    )}
                    <dd className="mt-2 text-sm">Certificate of Appreciation</dd>
                    {tier === "Tier 1" && <dd className="mt-1 text-sm text-white/85">Plus a shout-out on the Maarif MUN Instagram page and stories</dd>}
                  </div>
                ))}
              </dl>
              <p className="rounded-xl bg-white/10 p-4 text-sm"><strong className="text-gold">Special Shield of Appreciation</strong><br />Lead Tier 1 with the most paid delegate registrations and take the stage as our Top Ambassador!</p>
              <p className="mt-4 text-sm">Fewer than 7 paid delegates? You haven’t reached a tier yet. Your count carries forward, and each new paid delegate adds to it.</p>
              {sections.register && (
                <a className="btn mt-5 bg-gold text-[#10203d]" href="#register"
                  onClick={() => document.getElementById("participation-delegation")?.click()}>
                  Register Your Delegation
                </a>
              )}
          </div>
        </aside>
        <div className="rounded-2xl bg-navy p-6 text-white md:p-8">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm text-white/60">{h.opening}</p>
              <p className="mt-1 font-semibold">{conference.openingLabel}</p>
            </div>
            <Knot size={44} className="text-gold" />
          </div>
          <div className="mt-6"><Countdown /></div>
          <p className="mt-6 border-t border-white/10 pt-5 text-sm leading-relaxed text-white/70">{texts.countdownNote}</p>
        </div>
      </div>
      <div className="wrap mt-16 md:mt-24">
        <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line md:grid-cols-4">
          {facts.map(([k, v, n]) => (
            <div key={k} className="bg-white p-5 md:p-7">
              <dt className="text-sm text-mute">{k}</dt>
              <dd className="mt-2 text-xl font-semibold tracking-tight text-ink md:text-2xl">{v}</dd>
              <dd className="mt-1 text-sm text-slate">{n}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

/* ───────────────────────── About: host, academic standard, eligibility, experiences */
function AssemblyGraphic() {
  return (
    <svg className="mun-assembly" viewBox="0 0 400 300" aria-hidden="true" fill="none">
      <circle cx="200" cy="145" r="131" stroke="#69d7c3" strokeDasharray="1 7" strokeWidth="2"/>
      <g stroke="#85dfcb" strokeWidth="1.2" opacity=".72" transform="rotate(-16 200 145)">
        <circle cx="200" cy="145" r="111" fill="#0b4956"/>
        {[38,76].map(rx=><ellipse key={rx} cx="200" cy="145" rx={rx} ry="111"/>)}
        <path d="M200 34v222M89 145h222M98 101q102 29 204 0M98 189q102-29 204 0M126 62q74 25 148 0M126 228q74-25 148 0"/>
      </g>
      <path d="M61 176C-20 270 417 128 340 77" stroke="#f5cb79" strokeWidth="1.8"/>
      <g fill="#f5cb79"><circle cx="93" cy="211" r="4"/><circle cx="323" cy="133" r="4"/><path d="m295 35 3 10 10 3-10 3-3 10-3-10-10-3 10-3Z"/></g>
      <g stroke="#f6d48a" strokeWidth="2.5" strokeLinecap="round">
        <path d="M174 198v-21l-20-29M226 198v-21l20-29"/>
        <path d="m150 143 8 11m92-11-8 11" strokeWidth="7"/>
        <path d="M131 204h138l-12 98H143Z" fill="#09253e"/>
        <path d="M120 192h160v16H120Z" fill="#106b69"/>
      </g>
      <g transform="translate(200 253)" stroke="#f6d48a" strokeWidth="1.6">
        <circle r="15"/><ellipse rx="7" ry="15"/><path d="M-15 0h30M-13-8h26M-13 8h26"/>
        {[-1,1].map(side=><g key={side} transform={`scale(${side} 1)`}><path d="M-2 26Q29 19 22-15"/>{[0,1,2,3,4].map(i=><path key={i} transform={`rotate(${i*18-22})`} d="M23 0q-4-6 2-10q3 6-2 10" fill="#f6d48a"/>)}</g>)}
      </g>
    </svg>
  );
}

export function AboutUs() {
  const { content: { highlights, sections } } = useSite();
  if (!sections.about) return null;
  const benefits = [
    ["Public speaking", "Deliver an opening speech, answer questions and learn to speak up even when the room disagrees.", "M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0z M5 10v1a7 7 0 0 0 14 0v-1 M12 18v4 M8 22h8"],
    ["Research & judgement", "Compare sources, challenge assumptions and choose the evidence that best supports your position.", "M15 15l6 6 M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0 M7 11l2 2 4-5"],
    ["Negotiation", "Find common ground with another delegation and draft a proposal you can both defend.", "M3 3h13v10H9l-4 4v-4H3z M19 8h2v10h-2v3l-4-3h-5 M7 8h5"]
  ];
  return (
    <section id="about-us" aria-labelledby="about-us-title" className="bg-white mun-about">
      <div className="wrap">
        <div className="mun-feature">
          <div>
            <h2 id="about-us-title">{highlights.aboutTitle}</h2>
            <p className="mun-headline">Find your voice at <em>Maarif MUN.</em></p>
            <p className="mun-intro">{highlights.aboutIntro}</p>
          </div>
          <AssemblyGraphic />
        </div>
        <h3>What you gain as a delegate</h3>
        <ul className="mun-benefits">
          {benefits.map(([title,copy,path])=><li key={title}>
            <svg aria-hidden="true" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round"><path d={path}/></svg>
            <h4>{title}</h4><p>{copy}</p>
          </li>)}
        </ul>
        <div className="mun-iq">
          <h3>What the International Qualifications Section brings to MUN</h3>
          <div><p>{highlights.aboutExperience}</p>
          {sections.committees && <a href="#committees">Explore the committees <span aria-hidden="true">→</span></a>}</div>
        </div>
      </div>
    </section>
  );
}

export function About() {
  const { content: { highlights, texts, experiences, sections, resources } } = useSite();
  const gallery = resources.galleryImages.filter(Boolean);
  return (
    <section className="pb-14">
      {sections.about && gallery.length > 0 && <div className="wrap pt-10"><h2 className="text-xl font-semibold">{highlights.galleryTitle}</h2>
        <div className="mt-4 flex gap-4 overflow-x-auto">{gallery.map((image,i)=>
          // eslint-disable-next-line @next/next/no-img-element
          <img key={i} src={publicFile(image)} loading="lazy" alt={"MAARIF MUN gallery " + (i+1)} className="h-52 rounded-xl object-cover"/>
        )}</div></div>}
      {sections.experiences && <div className="wrap mt-12">
        <SectionHead title={texts.experiencesTitle} />
        <div className="mt-10 flex flex-wrap justify-center gap-5">
          {experiences.map((e) => (
            <div key={e.title} className="w-full rounded-2xl bg-mist p-5 sm:w-[calc((100%-1.25rem)/2)] md:w-[calc((100%-2.5rem)/3)] min-[68.75rem]:w-[calc((100%-5rem)/5)]">
              <p className="text-sm font-medium text-teal">{e.when}</p>
              <p className="mt-3 text-lg font-semibold tracking-tight">{e.title}</p>
              <p className="mt-2 text-[15px] leading-relaxed text-slate">{e.text}</p>
            </div>
          ))}
        </div>
      </div>}
    </section>
  );
}

export function Faq() {
  const { content: { texts, faqs, sections } } = useSite();
  if (!sections.faq) return null;
  return (
    <section className="bg-white py-14" aria-labelledby="faq-title">
      <div className="wrap grid gap-10 md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] md:gap-20">
        <SectionHead id="faq-title" title={texts.faqTitle} lede={texts.faqLede} />
        <div className="border-t border-line">
          {faqs.map((f) => (
            <details key={f.q} className="group border-b border-line">
              <summary className="flex items-center justify-between gap-6 py-5 text-lg font-semibold tracking-tight">
                {f.q}
                <span className="relative h-3 w-3 shrink-0" aria-hidden="true">
                  <span className="absolute left-0 top-1/2 h-[1.5px] w-3 bg-ink" />
                  <span className="absolute left-1/2 top-0 h-3 w-[1.5px] bg-ink transition-transform group-open:scale-y-0" />
                </span>
              </summary>
              <p className="max-w-2xl pb-6 text-[16px] leading-relaxed text-slate">{f.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ───────────────────────── Footer */
export function Footer() {
  const {content}=useSite();
  const {conference,texts,secretariat,footer,sections}=content;
  if (!sections.footer) return null;
  return (
    <footer className="bg-navy text-white">
      <div className="wrap grid gap-12 py-16 md:grid-cols-[minmax(0,1.3fr)_repeat(2,minmax(0,1fr))]">
        <div>
          <div className="flex items-center gap-4">
            <Logo size={64} />
            <div>
              <p className="text-lg font-semibold">{conference.name}</p>
              <p className="text-sm text-white/60">{conference.edition} · {conference.dates}</p>
            </div>
          </div>
          <p className="mt-6 max-w-sm text-[15px] leading-relaxed text-white/70">{texts.footerNote}</p>
          <p className="mt-5">
            <span className="block font-semibold">Muhammad Arham ul Hassan Hashmi</span>
            <span className="mt-1 block text-sm text-white/70">Head Boy | Overall Student Body İn-Charge</span>
          </p>
        </div>
        <div>
          <p className="text-sm text-white/50">{footer.linksTitle}</p>
          <ul className="mt-4 space-y-3 text-[15px]">
            {navigationLinks(content,true).map(({href:h,label:l}) => (
              <li key={h}><a href={h} className="text-white/80 hover:text-white">{l}</a></li>
            ))}
          </ul>
        </div>
        <div>
          {sections.resources && sections.tracking && <><p className="text-sm text-white/50">{footer.registered}</p>
          <p className="mt-3 text-sm"><a href="#resources" className="underline">{footer.track}</a> {footer.trackNote}</p></>}
          {sections.floatingWhatsApp && secretariat[0]?.wa && <a href={`https://wa.me/${secretariat[0].wa}`} target="_blank" rel="noopener noreferrer" aria-label="WhatsApp the Secretariat" className="fixed bottom-4 right-4 z-40 rounded-full bg-teal p-3 text-white shadow-lg"><WhatsAppIcon /></a>}
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="wrap flex flex-col gap-3 py-6 text-xs leading-relaxed text-white/45 md:flex-row md:justify-between">
          <div className="flex flex-col gap-1.5">
            <p>© {conference.year} {conference.name} · {conference.host}</p>
            <p className="text-white/60">
              {footer.credit}{" "}
              <a href={secureUrl(footer.creatorUrl)||undefined} target="_blank" rel="noopener noreferrer" className="font-medium text-white underline decoration-white/30 underline-offset-4 transition-colors hover:decoration-gold">
                {footer.creator}
              </a>
            </p>
          </div>
          <p className="max-w-2xl md:text-right">Imagery: NASA Blue Marble &amp; Black Marble; Sentinel-2 cloudless 2016 by EOX IT Services GmbH (contains modified Copernicus Sentinel data, CC BY 4.0); NASA SVS Deep Star Maps; AWS Terrain Tiles; Poly Haven (CC0); flags via Wikimedia Commons and flag-icons.</p>
        </div>
      </div>
    </footer>
  );
}
