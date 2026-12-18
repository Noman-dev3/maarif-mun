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
          <details className="group col-span-full md:order-last rounded-2xl bg-navy text-white">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-2xl px-5 py-4 font-semibold focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-teal">
              Become an Ambassador
              <span aria-hidden="true" className="text-2xl leading-none text-gold group-open:rotate-45">+</span>
            </summary>
            <div className="px-5 pb-6">
              <p>Represent Maarif MUN at your school, college or university. Introduce students to the committees and help them register.</p>
              <h2 className="mt-5 font-semibold text-gold">Ambassador Programme · Tiers and rewards</h2>
              <p className="mt-2 text-sm">Your tier depends on how many paid delegates you bring. The registration benefit applies to your own fee.</p>
              <dl className="my-5 grid gap-3 md:grid-cols-3">
                {[
                  ["Tier 3", "7–13", "1 delegation", "50% OFF"],
                  ["Tier 2", "14–20", "2 delegations", "FREE"],
                  ["Tier 1", "21+", "3+ delegations", "FREE"],
                ].map(([tier, count, groups, benefit]) => (
                  <div key={tier} className="rounded-2xl bg-mist p-4 text-ink lg:p-6">
                    <dt className="font-semibold text-slate">{tier}</dt>
                    <dd className="mt-2 text-3xl font-bold tracking-tight text-navy">{benefit}</dd>
                    <dd className="mt-1 text-sm font-medium text-teal">Ambassador registration</dd>
                    <dd className="mt-4 border-t border-line pt-3 text-sm">
                      <strong>{count} paid delegates</strong> ({groups})
                    </dd>
                    {tier !== "Tier 3" && (
                      <dd className="mt-2 text-sm font-semibold text-teal">{tier === "Tier 2" ? "1 observer pass" : "2 observer passes"}</dd>
                    )}
                    <dd className="mt-2 text-sm">Certificate of Appreciation</dd>
                    {tier === "Tier 1" && <dd className="mt-1 text-sm text-teal">Plus a shout-out on the Maarif MUN Instagram page and stories</dd>}
                  </div>
                ))}
              </dl>
              <p className="rounded-xl bg-white/10 p-4 text-sm"><strong className="text-gold">Top Ambassador Shield</strong><br />Only one shield is awarded on stage at the ceremony. It goes to the Tier 1 ambassador who brings the most paid delegates.</p>
              <p className="mt-4 text-sm">Fewer than 7 paid delegates? You haven’t reached a tier yet. Your count carries forward, and each new paid delegate adds to it.</p>
              {sections.contact && <a className="mt-3 inline-block font-semibold text-gold underline underline-offset-4" href="#contact">Ask the Secretariat about joining</a>}
            </div>
          </details>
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
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {experiences.map((e) => (
            <div key={e.title} className="rounded-2xl bg-mist p-6">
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
