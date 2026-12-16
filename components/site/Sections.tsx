"use client";

import { useSite } from "@/lib/site";
import { Countdown, Knot, Logo, SectionHead, waLink, WhatsAppIcon } from "./ui";

/* ───────────────────────── Overview (first screen after the intro) */
export function Overview() {
  const { content: { conference, committees, texts, sections } } = useSite();
  if (!sections.overview) return <div id="about" />;
  const facts: [string, string, string][] = [
    ["Dates", conference.datesShort, "2027 · three full days"],
    ["Venue", "Hayatabad Campus", "Peshawar"],
    ["Committees", String(committees.length).padStart(2, "0"), committees.map((c) => c.id).join(" · ")],
    ["Categories", "Ages 12–22", "Juniors 12–15 · Seniors 16–22"],
  ];
  return (
    <section id="about" className="bg-white pt-24 md:pt-32" aria-labelledby="about-title">
      <div className="wrap grid gap-12 md:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] md:gap-16">
        <div>
          <p className="text-[15px] font-medium text-teal">{conference.edition} · {conference.dates}</p>
          <h1 id="about-title" className="h1 mt-4 text-ink">{texts.overviewTitle}</h1>
          <p className="lede mt-6 max-w-xl">{texts.overviewLede}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a href="#register" className="btn btn-teal">{texts.overviewCta}</a>
            <a href="#committees" className="btn btn-line">{texts.overviewCta2}</a>
          </div>
        </div>
        <div className="rounded-2xl bg-navy p-6 text-white md:p-8">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm text-white/60">Opening gavel</p>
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
  const { content: { texts, disciplines, categories, committees, openCategoryNote, experiences, sections } } = useSite();
  if (!sections.about && !sections.eligibility && !sections.experiences) return null;
  return (
    <section className="bg-white py-24 md:py-32" aria-labelledby="host-title">
      {sections.about && <div className="wrap grid gap-12 md:grid-cols-2 md:gap-20">
        <div>
          <SectionHead id="host-title" title={texts.aboutTitle} />
          <div className="mt-6 space-y-5 text-[17px] leading-[1.75] text-slate">
            {texts.aboutBody.map((p, i) => <p key={i}>{p}</p>)}
          </div>
        </div>
        <div>
          <h3 className="h3 text-ink">{texts.disciplinesTitle}</h3>
          <ul className="mt-6 grid gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-2">
            {disciplines.map((d) => (
              <li key={d.title} className="bg-white p-6">
                <p className="font-semibold text-ink">{d.title}</p>
                <p className="mt-2 text-[15px] leading-relaxed text-slate">{d.text}</p>
              </li>
            ))}
          </ul>
        </div>
      </div>}

      {sections.eligibility && <div className="wrap mt-24 md:mt-32" id="eligibility">
        <SectionHead title={texts.eligibilityTitle} lede={texts.eligibilityLede} />
        <div className="mt-10 grid gap-5 md:grid-cols-2">
          {categories.map((c) => (
            <article key={c.id} className="rounded-2xl border border-line p-7 md:p-9">
              <div className="flex items-start justify-between gap-6">
                <div>
                  <h3 className="text-2xl font-semibold tracking-tight">{c.name}</h3>
                  <p className="mt-1 text-slate">Age in years</p>
                </div>
                <p className="tnum whitespace-nowrap text-4xl font-semibold tracking-tight text-teal md:text-5xl">{c.big}</p>
              </div>
              <p className="mt-5 text-[15px] leading-relaxed text-slate">{c.text}</p>
              <dl className="mt-6 space-y-3 border-t border-line pt-5 text-[15px]">
                <div className="grid grid-cols-[110px_minmax(0,1fr)] gap-3"><dt className="text-mute">Committees</dt><dd>{committees.filter((item) => item.category === c.id).map((item) => item.id === "CC" ? "Crisis Committee (CC)" : item.id).join(" · ")}</dd></div>
                <div className="grid grid-cols-[110px_minmax(0,1fr)] gap-3"><dt className="text-mute">Seat format</dt><dd>{c.delegation}</dd></div>
              </dl>
            </article>
          ))}
        </div>
        <p className="mt-5 rounded-xl bg-teal-l px-5 py-4 text-[15px] text-teal-d">{openCategoryNote}</p>
        <p className="mt-4 text-[15px] text-slate">Each campus may send up to two institutional delegations. This limit does not apply to individual or private delegates.</p>
      </div>}

      {sections.experiences && <div className="wrap mt-24 md:mt-32">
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

/* ───────────────────────── Faculty advisers */
export function Advisers() {
  const { content: { texts, secretariat, adviserSteps, sections } } = useSite();
  if (!sections.advisers) return null;
  const sg = secretariat[0];
  return (
    <section className="bg-navy py-24 text-white md:py-28" aria-labelledby="adv-title">
      <div className="wrap grid gap-12 md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] md:gap-20">
        <div>
          <SectionHead id="adv-title" light title={texts.advisersTitle} lede={texts.advisersLede} />
          <a className="btn btn-teal mt-8" href={waLink(sg?.wa ?? "", "Assalam o Alaikum. I am a faculty adviser and would like to request the MAARIF MUN liaison pack for my institution.")} target="_blank" rel="noopener noreferrer">
            <WhatsAppIcon /> {texts.advisersCta}
          </a>
        </div>
        <ol className="grid gap-px overflow-hidden rounded-2xl bg-white/10 sm:grid-cols-2">
          {adviserSteps.map((s, i) => (
            <li key={s.title} className="bg-navy p-6 md:p-7">
              <span className="tnum flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-sm font-semibold text-gold">{i + 1}</span>
              <p className="mt-4 font-semibold">{s.title}</p>
              <p className="mt-2 text-[15px] leading-relaxed text-white/70">{s.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* ───────────────────────── FAQ */
export function Faq() {
  const { content: { texts, faqs, sections } } = useSite();
  if (!sections.faq) return null;
  return (
    <section className="bg-white py-24 md:py-32" aria-labelledby="faq-title">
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
  const { content: { conference, texts, secretariat } } = useSite();
  return (
    <footer className="bg-navy text-white">
      <div className="wrap grid gap-12 py-16 md:grid-cols-[minmax(0,1.3fr)_repeat(2,minmax(0,1fr))]">
        <div>
          <div className="flex items-center gap-4">
            <Logo size={64} />
            <div>
              <p className="text-lg font-semibold">MAARIF MUN</p>
              <p className="text-sm text-white/60">{conference.edition} · {conference.dates}</p>
            </div>
          </div>
          <p className="mt-6 max-w-sm text-[15px] leading-relaxed text-white/70">{texts.footerNote}</p>
        </div>
        <div>
          <p className="text-sm text-white/50">Conference</p>
          <ul className="mt-4 space-y-3 text-[15px]">
            {[["#about", "About"], ["#committees", "Committees"], ["#schedule", "Schedule"], ["#register", "Register"], ["#contact", "Contact"]].map(([h, l]) => (
              <li key={h}><a href={h} className="text-white/80 hover:text-white">{l}</a></li>
            ))}
          </ul>
        </div>
        <div>
          <p className="text-sm text-white/50">Secretariat</p>
          <ul className="mt-4 space-y-3 text-[15px]">
            {secretariat.map((p) => (
              <li key={p.wa}>
                <a href={`https://wa.me/${p.wa}`} target="_blank" rel="noopener noreferrer" className="text-white/80 hover:text-white">{p.name}</a>
                <span className="block text-sm text-white/50">{p.role} · {p.phone}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="wrap flex flex-col gap-3 py-6 text-xs leading-relaxed text-white/45 md:flex-row md:justify-between">
          <div className="flex flex-col gap-1.5">
            <p>© {conference.year} MAARIF MUN · {conference.host}</p>
            <p className="text-white/60">
              Created by{" "}
              <a href="https://its.noman.site" target="_blank" rel="noopener" className="font-medium text-white underline decoration-white/30 underline-offset-4 transition-colors hover:decoration-gold">
                Numan Khan
              </a>
            </p>
          </div>
          <p className="max-w-2xl md:text-right">Imagery: NASA Blue Marble &amp; Black Marble; Sentinel-2 cloudless 2016 by EOX IT Services GmbH (contains modified Copernicus Sentinel data, CC BY 4.0); NASA SVS Deep Star Maps; AWS Terrain Tiles; Poly Haven (CC0); flags via Wikimedia Commons and flag-icons.</p>
        </div>
      </div>
    </footer>
  );
}
