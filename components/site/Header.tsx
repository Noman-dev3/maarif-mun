"use client";

import { useEffect, useState } from "react";
import { Logo } from "./ui";

import { useSite } from "@/lib/site";
import { navigationLinks } from "@/lib/content";

/** Transparent over the cinematic intro, solid white once the website begins. */
export default function Header() {
  const {content}=useSite();
  const {navigation:n,sections,conference}=content;
  const name = conference.name.replace(/(?:\s*[·|–—-]?\s*(?:2\.0|2nd edition))+\s*$/i, "").trim();
  const NAV=navigationLinks(content);
  const [solid, setSolid] = useState(false);
  const [open, setOpen] = useState(false);

  const [dark, setDark] = useState(false);
  function toggleTheme() {
    const theme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = theme;
    setDark(theme === "dark");
    try { localStorage.setItem("mmun-theme", theme); } catch {}
  }

  useEffect(() => {
    const onScroll = () => {
      const intro = document.getElementById("intro");
      const end = intro ? intro.offsetTop + intro.offsetHeight - window.innerHeight * (intro.offsetHeight > window.innerHeight * 2 ? 1.19 : 0.35) : 0;
      setSolid(!intro || window.scrollY > end);
    };
    const raf = requestAnimationFrame(() => {
      onScroll();
      setDark(document.documentElement.dataset.theme === "dark");
    });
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
        <div className="wrap flex h-[68px] items-center justify-between gap-2">
          <a href="#top" className="flex min-w-0 items-center gap-2" aria-label="MAARIF MUN — back to top">
            <Logo size={38} className={solid ? "" : "ring-1 ring-white/20"} />
            <span className="text-xs font-semibold tracking-tight sm:text-sm">
              {name}
            </span>
          </a>
          <nav className="hidden items-center gap-6 xl:flex" aria-label="Primary">
            {NAV.map((n) => (
              <a key={n.href} href={n.href} className={`text-[15px] font-medium transition-opacity ${solid ? "text-slate hover:text-ink" : "opacity-80 hover:opacity-100"}`}>{n.label}</a>
            ))}
            {sections.register && <a href="#register" className="btn btn-teal !min-h-[40px] !px-5 !text-[14px]">{n.registerNow}</a>}
          </nav>
          {sections.register && <a href="#register" className="ml-auto rounded-full bg-teal px-3 py-2 text-sm text-white xl:hidden">{n.register}</a>}
          <button type="button" aria-label="Dark mode" aria-pressed={dark} title={dark ? "Use light mode" : "Use dark mode"} onClick={toggleTheme}
            className="grid size-10 shrink-0 place-items-center rounded-full border border-current/25 hover:bg-current/10">
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
              {dark ? <><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/></> : <path d="M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10Z"/>}
            </svg>
          </button>
          <button type="button" className="text-[15px] font-medium xl:hidden" onClick={() => setOpen(true)} aria-expanded={open} aria-controls="mobile-menu">{n.menu}</button>
        </div>
      </header>
      {open && (
        <div id="mobile-menu" className="fixed inset-0 z-[70] flex flex-col overflow-y-auto bg-white text-ink xl:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="wrap flex h-[68px] items-center justify-between gap-2 border-b border-line">
            <span className="flex items-center gap-3"><Logo size={34} /><span className="font-semibold">{name}</span></span>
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
