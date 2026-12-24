"use client";

import { defaultContent, navigationLinks, secureUrl } from "@/lib/content";
import { publicFile } from "@/lib/supabase";
import { useSite } from "@/lib/site";
import { Countdown, Knot, Logo, SectionHead, WhatsAppIcon } from "./ui";

/* ───────────────────────── Overview (first screen after the intro) */
export function Overview() {
  const { content: { highlights, conference, texts, sections, resources } } = useSite();
  if (!sections.overview) return <div id="about" />;
  return (
    <section id="about" className="bg-white pt-20 md:pt-24" aria-labelledby="about-title">
      <div className="wrap grid items-center gap-5 md:grid-cols-[1.25fr_1fr]">
        <div>
          <p className="text-sm font-semibold text-teal-d">{conference.edition} · {conference.dates}</p>
          <h1 id="about-title" className="mt-2 text-3xl font-semibold tracking-tight md:text-4xl">{texts.overviewTitle}</h1>
          <p className="mt-2 text-slate">{conference.venue.split(",")[0]}, {highlights.city} · Ages 12–20</p>
          {resources.announcement && <p className="mt-3 rounded-xl bg-gold-l p-3 text-navy">{resources.announcement}</p>}
          {sections.register && <a href="#register" className="btn btn-teal mt-4">{texts.overviewCta}</a>}
        </div>
        <div className="rounded-2xl bg-navy p-5 text-white">
          <p className="mb-3 text-sm"><strong className="text-gold">{highlights.opening}</strong> · {conference.openingLabel}</p>
          <Countdown />
        </div>
      </div>
    </section>
  );
}

export function Ambassador() {
  const { content: { sections } } = useSite();
  if (!sections.overview) return null;
  return (
    <section id="ambassador" className="wrap" aria-labelledby="ambassador-title">
      <div className="ambassador rounded-3xl p-5 text-white md:p-7">
        <h2 id="ambassador-title" className="flex items-center gap-3 font-display text-3xl md:text-4xl">
          <Knot size={28} className="shrink-0 text-gold" /> Become an Ambassador
        </h2>
        <p className="mt-2 text-sm">Every paid delegate counts towards your tier. All tiers include a Certificate of Appreciation.</p>
        <dl className="my-4 grid gap-2 md:grid-cols-3">
          {[
            ["Tier 3", "7–13", "1 delegation", "15% off registration", ""],
            ["Tier 2", "14–20", "2 delegations", "30% off registration", "1 observer pass"],
            ["Tier 1", "21+", "3+ delegations", "50% off registration", "2 observer passes and an Instagram shout-out on our page and stories"],
          ].map(([tier, count, groups, benefit, extra]) => (
            <div key={tier} className="reward rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-sm">
              <dt className="font-semibold text-gold">{tier} · {benefit}</dt>
              <dd className="mt-1">{count} paid delegates ({groups})</dd>
              {extra && <dd className="text-white/85">{extra}</dd>}
            </div>
          ))}
        </dl>
        <p className="text-sm">The Tier 1 ambassador with the most paid delegates receives the <strong className="text-gold">Special Shield of Appreciation</strong> on stage.</p>
        <a className="btn mt-5 bg-gold text-[#10203d]" href="/ambassador">Become an Ambassador</a>
        {sections.register && (
          <a className="btn btn-line mt-5 ml-2" href="#register"
            onClick={() => document.getElementById("participation-delegation")?.click()}>
            Register Your Delegation
          </a>
        )}
      </div>
    </section>
  );
}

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
  const original = defaultContent.highlights;
  return (
    <section id="about-us" aria-labelledby="about-us-title" className="bg-white mun-about">
      <div className="wrap">
        <div className="mun-feature">
          <div>
            <h2 id="about-us-title">{highlights.aboutTitle}</h2>
            <p className="mun-intro mt-4">{highlights.aboutIntro === original.aboutIntro
              ? "The International Qualifications Section at Pak-Turk Maarif, Hayatabad Campus, Peshawar, hosts three days of student-led diplomacy."
              : highlights.aboutIntro}</p>
            <p className="mun-intro mt-2">{highlights.aboutExperience === original.aboutExperience
              ? "Across seven committees, delegates debate global issues, build alliances and draft solutions together."
              : highlights.aboutExperience}</p>
            <ul className="mt-4 grid grid-cols-2 gap-2 text-sm font-semibold text-[#ffda8e] sm:flex sm:flex-wrap sm:gap-x-5">
              {["Research", "Public speaking", "Negotiation", "Leadership"].map(skill => <li key={skill}>{skill}</li>)}
            </ul>
            {sections.committees && <a className="mt-4 inline-block font-semibold underline underline-offset-4" href="#committees">Explore the committees →</a>}
          </div>
          <AssemblyGraphic />
        </div>
      </div>
    </section>
  );
}

export function EventHighlights() {
  const { content: { highlights, texts, experiences, sections, resources } } = useSite();
  const gallery = sections.about ? resources.galleryImages.filter(Boolean) : [];
  if (!sections.experiences && !gallery.length) return null;
  return (
    <section id="highlights" className="wrap pt-9">
      <SectionHead title={sections.experiences ? texts.experiencesTitle : highlights.galleryTitle} />
      {sections.experiences && (
        <div className="mt-5 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {experiences.map(e => (
            <details key={e.title} className="self-start rounded-xl bg-mist px-4 py-3">
              <summary className="cursor-pointer font-semibold">
                <span className="mr-2 text-sm text-teal-d">{e.when}</span>{e.title}
              </summary>
              <p className="mt-2 text-sm text-slate">{e.text}</p>
            </details>
          ))}
        </div>
      )}
      {gallery.length > 0 && (
        <div className="mt-5">
          {sections.experiences && <h3 className="font-semibold">{highlights.galleryTitle}</h3>}
          <div className="mt-3 flex gap-3 overflow-x-auto">
            {gallery.map((image,i) =>
              // eslint-disable-next-line @next/next/no-img-element
              <img key={i} src={publicFile(image)} loading="lazy" alt={"Maarif MUN gallery " + (i+1)} className="h-40 shrink-0 rounded-xl object-cover"/>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

export function Faq() {
  const { content: { texts, faqs, sections } } = useSite();
  if (!sections.faq) return null;
  return (
    <section className="bg-white py-9" aria-labelledby="faq-title">
      <div className="wrap grid gap-5 md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] md:gap-20">
        <SectionHead id="faq-title" title={texts.faqTitle} lede={texts.faqLede} />
        <div className="border-t border-line">
          {faqs.map((f) => (
            <details key={f.q} className="group border-b border-line">
              <summary className="flex items-center justify-between gap-6 py-4 text-base font-semibold tracking-tight">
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
