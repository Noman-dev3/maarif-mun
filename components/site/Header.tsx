"use client";

import { useEffect, useState } from "react";
import { Logo } from "./ui";

const NAV = [
  { href: "#about", label: "Home" },
  { href: "#committees", label: "Committees" },
  { href: "#schedule", label: "Schedule" },
  { href: "#resources", label: "Resources" },
  { href: "#contact", label: "Contact" },
];

/** Transparent over the cinematic intro, solid white once the website begins. */
export default function Header() {
  const [solid, setSolid] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      const intro = document.getElementById("intro");
      const end = intro ? intro.offsetTop + intro.offsetHeight - window.innerHeight * 1.05 : 0;
      setSolid(window.scrollY > end);
    };
    const raf = requestAnimationFrame(onScroll);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  return (
    <>
      <header className={`fixed inset-x-0 top-0 z-50 transition-colors duration-300 ${solid ? "border-b border-line bg-white/95 text-ink backdrop-blur" : "text-white"}`}>
        <div className="wrap flex h-[68px] items-center justify-between">
          <a href="#top" className="flex items-center gap-3" aria-label="MAARIF MUN — back to top">
            <Logo size={38} className={solid ? "" : "ring-1 ring-white/20"} />
            <span className="text-sm font-semibold tracking-tight">
              MAARIF MUN <span className={solid ? "hidden xl:inline font-normal text-mute" : "hidden xl:inline font-normal text-white/60"}>· 2nd Edition</span>
            </span>
          </a>
          <nav className="hidden items-center gap-6 lg:flex" aria-label="Primary">
            {NAV.map((n) => (
              <a key={n.href} href={n.href} className={`text-[15px] font-medium transition-opacity ${solid ? "text-slate hover:text-ink" : "opacity-80 hover:opacity-100"}`}>{n.label}</a>
            ))}
            <a href="#register" className="btn btn-teal !min-h-[40px] !px-5 !text-[14px]">Register now</a>
          </nav>
          <a href="#register" className="ml-auto mr-3 rounded-full bg-teal px-3 py-2 text-sm text-white lg:hidden">Register</a>
          <button type="button" className="text-[15px] font-medium lg:hidden" onClick={() => setOpen(true)} aria-expanded={open} aria-controls="mobile-menu">Menu</button>
        </div>
      </header>
      {open && (
        <div id="mobile-menu" className="fixed inset-0 z-[70] flex flex-col overflow-y-auto bg-white text-ink lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="wrap flex h-[68px] items-center justify-between border-b border-line">
            <span className="flex items-center gap-3"><Logo size={34} /><span className="font-semibold">MAARIF MUN</span></span>
            <button type="button" className="font-medium" onClick={() => setOpen(false)}>Close</button>
          </div>
          <nav className="wrap mt-6 flex flex-col" aria-label="Mobile">
            {[...NAV, { href: "#register", label: "Register now" }].map((n) => (
              <a key={n.href} href={n.href} onClick={() => setOpen(false)} className="border-b border-line py-5 text-2xl font-semibold tracking-tight">{n.label}</a>
            ))}
          </nav>
        </div>
      )}
    </>
  );
}
