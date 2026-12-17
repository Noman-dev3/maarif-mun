"use client";

import { useEffect, useState } from "react";
import { Logo } from "./ui";

import { useSite } from "@/lib/site";
import { navigationLinks } from "@/lib/content";

/** Transparent over the cinematic intro, solid white once the website begins. */
export default function Header() {
  const {content}=useSite();
  const {navigation:n,sections,conference}=content;
  const NAV=navigationLinks(content);
  const [solid, setSolid] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      const intro = document.getElementById("intro");
      const end = intro ? intro.offsetTop + intro.offsetHeight - window.innerHeight * 1.05 : 0;
      setSolid(!intro || window.scrollY > end);
    };
    const raf = requestAnimationFrame(onScroll);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [sections.intro]);
  if (!sections.header) return null;

  return (
    <>
      <header className={`fixed inset-x-0 top-0 z-50 transition-colors duration-300 ${solid ? "border-b border-line bg-white/95 text-ink backdrop-blur" : "text-white"}`}>
        <div className="wrap flex h-[68px] items-center justify-between">
          <a href="#top" className="flex items-center gap-3" aria-label="MAARIF MUN — back to top">
            <Logo size={38} className={solid ? "" : "ring-1 ring-white/20"} />
            <span className="text-sm font-semibold tracking-tight">
              {conference.name} <span className={solid ? "hidden xl:inline font-normal text-mute" : "hidden xl:inline font-normal text-white/60"}>· {conference.edition}</span>
            </span>
          </a>
          <nav className="hidden items-center gap-6 lg:flex" aria-label="Primary">
            {NAV.map((n) => (
              <a key={n.href} href={n.href} className={`text-[15px] font-medium transition-opacity ${solid ? "text-slate hover:text-ink" : "opacity-80 hover:opacity-100"}`}>{n.label}</a>
            ))}
            {sections.register && <a href="#register" className="btn btn-teal !min-h-[40px] !px-5 !text-[14px]">{n.registerNow}</a>}
          </nav>
          {sections.register && <a href="#register" className="ml-auto mr-3 rounded-full bg-teal px-3 py-2 text-sm text-white lg:hidden">{n.register}</a>}
          <button type="button" className="text-[15px] font-medium lg:hidden" onClick={() => setOpen(true)} aria-expanded={open} aria-controls="mobile-menu">{n.menu}</button>
        </div>
      </header>
      {open && (
        <div id="mobile-menu" className="fixed inset-0 z-[70] flex flex-col overflow-y-auto bg-white text-ink lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="wrap flex h-[68px] items-center justify-between border-b border-line">
            <span className="flex items-center gap-3"><Logo size={34} /><span className="font-semibold">{conference.name}</span></span>
            <button type="button" className="font-medium" onClick={() => setOpen(false)}>{n.close}</button>
          </div>
          <nav className="wrap mt-6 flex flex-col" aria-label="Mobile">
            {[...NAV, ...(sections.register?[{ href: "#register", label: n.registerNow }]:[])].map((n) => (
              <a key={n.href} href={n.href} onClick={() => setOpen(false)} className="border-b border-line py-5 text-2xl font-semibold tracking-tight">{n.label}</a>
            ))}
          </nav>
        </div>
      )}
    </>
  );
}
