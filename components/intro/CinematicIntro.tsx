"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Countdown, Knot } from "@/components/site/ui";
import { TITLE, TITLE_ASPECT, TONES } from "@/lib/titleLayout";
import { useSite } from "@/lib/site";
import type { Engine } from "./engine/Engine";
import { CAPTION_WINDOWS, NEEDS_SECONDARY, RAIL, T } from "./engine/timeline";

const RM = "(prefers-reduced-motion: reduce)";
const subscribeRM = (cb: () => void) => {
  const m = window.matchMedia(RM);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};

function windowed(t: number, from: number, to: number, ramp = 1.6) {
  return Math.max(0, Math.min(1, (t - from) / ramp, (to - t) / ramp));
}

type Phase = "loading" | "ready" | "fallback";

export default function CinematicIntro() {
  const {content}=useSite();
  return content.sections.intro ? <IntroScene/> : null;
}
function IntroScene() {
  const { content: { conference, intro, introControls } } = useSite();
  const captions = CAPTION_WINDOWS.map((w, i) => ({ ...w, ...(intro.captions[i] ?? { kicker: "", title: "", line: "" }) }));
  const section = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<Engine | null>(null);
  const capRefs = useRef<(HTMLDivElement | null)[]>([]);
  const railRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const hint = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<Phase>("loading");
  const [progress, setProgress] = useState(0);
  const [secondaryReady, setSecondaryReady] = useState(false);
  const [sound, setSound] = useState(true);
  const reduced = useSyncExternalStore(subscribeRM, () => window.matchMedia(RM).matches, () => false);
  const [needsLoad, setNeedsLoad] = useState(false);

  useEffect(() => {
    let disposed = false;
    const reducedMotion = window.matchMedia(RM).matches;
    let io: IntersectionObserver | null = null;
    let ro: ResizeObserver | null = null;
    let visible = false;

    const unlock = () => engineRef.current?.audio.unlock();
    window.addEventListener("pointerdown", unlock, { passive: true });
    window.addEventListener("keydown", unlock);
    window.addEventListener("touchend", unlock, { passive: true });

    (async () => {
      const { webglAvailable, detectQuality } = await import("./engine/quality");
      if (!webglAvailable()) { setPhase("fallback"); return; }
      const { Engine } = await import("./engine/Engine");
      if (disposed || !canvas.current || !section.current) return;
      let engine: Engine;
      try {
        engine = new Engine(canvas.current, detectQuality(), {
          onLoadProgress: (p) => setProgress(p),
          onReady: () => { if (visible && !reducedMotion) engine.start(); setPhase("ready"); document.documentElement.dataset.intro = "ready"; },
          onSecondaryReady: () => { setSecondaryReady(true); document.documentElement.dataset.introScene = "complete"; },
          onError: (e) => { console.error(e); setPhase((p) => (p === "loading" ? "fallback" : p)); },
          onProgress: (t) => {
            CAPTION_WINDOWS.forEach((c, i) => {
              const el = capRefs.current[i];
              if (!el) return;
              const o = windowed(t, c.from, c.to);
              el.style.opacity = String(o);
              el.style.transform = `translateY(${(1 - o) * 10}px)`;
              el.style.visibility = o > 0 ? "visible" : "hidden";
            });
            let active = 0;
            RAIL.forEach((r, i) => { if (t >= r) active = i; });
            railRefs.current.forEach((el, i) => { if (el) el.dataset.active = String(i === active); });
            if (hint.current) hint.current.style.opacity = String(Math.max(0, 1 - t / 2.2));
            const exit = Math.max(0, Math.min(1, (t - T.exit) / (T.end - T.exit)));
            if (title.current) {
              title.current.style.opacity = String(exit * exit * (3 - 2 * exit));
              title.current.style.transform = `scale(${1.025 - 0.025 * exit})`;
            }
            setNeedsLoad(t > NEEDS_SECONDARY);
          },
        }, reducedMotion);
      } catch (e) {
        console.error(e);
        setPhase("fallback");
        return;
      }
      engineRef.current = engine;
      if (new URLSearchParams(window.location.search).has("debug")) (window as unknown as { __mmun: Engine }).__mmun = engine;
      engine.bindScroll(section.current);
      void engine.load();

      ro = new ResizeObserver(() => engine.resize());
      ro.observe(canvas.current);
      // only render while the intro is on screen
      io = new IntersectionObserver(([e]) => {
        visible = e.isIntersecting;
        if (visible) engine.start();
        else engine.stop();
      });
      io.observe(section.current);
    })();

    return () => {
      disposed = true;
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
      window.removeEventListener("touchend", unlock);
      io?.disconnect();
      ro?.disconnect();
      engineRef.current?.dispose();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (engineRef.current) engineRef.current.audio.enabled = sound;
  }, [sound]);

  const skip = () => {
    const el = document.getElementById("about");
    if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY, behavior: reduced ? "auto" : "smooth" });
  };

  const still = reduced || phase === "fallback";

  return (
    <section
      ref={section}
      id="intro"
      aria-label="Cinematic introduction"
      className="relative bg-black"
      style={{ height: still ? "100svh" : "var(--intro-h)" }}
    >
      <div className="sticky top-0 h-[100svh] w-full overflow-hidden bg-black">
        <canvas ref={canvas} className="absolute inset-0 block h-full w-full" aria-hidden="true" style={{ opacity: phase === "fallback" ? 0 : 1, transition: "opacity 1.2s ease" }} />

        {phase === "fallback" && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={`${process.env.NEXT_PUBLIC_ASSET_BASE ?? process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/assets/poster.jpg`} alt="" className="absolute inset-0 h-full w-full object-cover opacity-90" />
        )}

        {/* loader */}
        <div
          className="pointer-events-none absolute inset-0 flex items-center justify-center transition-opacity duration-300"
          style={{ opacity: phase === "loading" ? 1 : 0 }}
          role="status"
          aria-live="polite"
        >
          <div className="w-56 text-center">
            <p className="text-sm text-white/60">Loading MAARIF MUN</p>
            <div className="mt-5 h-px w-full bg-white/10">
              <div className="h-px bg-white/80 transition-[width] duration-300" style={{ width: `${Math.round(progress * 100)}%` }} />
            </div>
            <p className="mt-3 text-xs tabular-nums text-white/40">{Math.round(progress * 100)}%</p>
          </div>
        </div>

        {/* prologue / scroll cue */}
        <div ref={hint} className="pointer-events-none absolute inset-x-0 bottom-16 md:bottom-10 flex flex-col items-center gap-4 text-center transition-opacity duration-700" style={{ opacity: phase === "loading" ? 0 : 1 }}>
          <p className="text-sm text-white/60">{intro.prologue}</p>
          <p className="text-lg font-semibold tracking-tight text-white">MAARIF MUN · {conference.edition}</p>
          {!still && (
            <div className="mt-2 flex flex-col items-center gap-2 text-white/60">
              <span className="text-[13px]">Scroll to explore</span>
              <span className="scroll-cue block h-8 w-px bg-white/50" />
            </div>
          )}
        </div>

        {/* captions */}
        {!still &&
          captions.map((c, i) => (
            <div
              key={i}
              ref={(el) => { capRefs.current[i] = el; }}
              className="pointer-events-none absolute bottom-[13svh] left-5 right-5 max-w-[560px] md:bottom-auto md:left-14 md:top-28"
              style={{ opacity: 0, visibility: "hidden", textShadow: "0 1px 2px rgba(0,0,0,.35), 0 2px 24px rgba(0,0,0,.55)" }}
            >
              <p className="text-sm font-medium text-gold">{c.kicker}</p>
              <h2 className="mt-2 text-[clamp(1.8rem,3.4vw,2.9rem)] font-semibold leading-[1.06] tracking-[-0.025em] text-white">{c.title}</h2>
              <p className="mt-3 text-[15px] text-white/70 md:text-base">{c.line}</p>
              {c.countdown && <div className="mt-5 max-w-sm text-white"><Countdown /></div>}
            </div>
          ))}

        {/* chapter rail */}
        {!still && phase === "ready" && (
          <div className="pointer-events-none absolute right-6 top-1/2 hidden -translate-y-1/2 flex-col gap-3 md:flex" aria-hidden="true">
            {RAIL.map((r, i) => (
              <span
                key={r}
                ref={(el) => { railRefs.current[i] = el; }}
                data-active={i === 0}
                className="block h-px w-4 bg-white/25 transition-all duration-500 data-[active=true]:w-8 data-[active=true]:bg-white"
              />
            ))}
          </div>
        )}

        {/* controls */}
        <div className="absolute bottom-4 right-16 flex items-center gap-5 md:bottom-10 md:right-20">
          {!still && (
            <button type="button" onClick={() => setSound((s) => !s)} className="text-sm font-medium text-white/60 transition-colors hover:text-white" aria-pressed={sound}>
              Sound {sound ? "on" : "off"}
            </button>
          )}
          <button type="button" onClick={skip} className="rounded-full border border-white/25 px-4 py-2 text-sm font-medium text-white/80 transition-colors hover:border-white hover:text-white">
            {still ? introControls.enter : introControls.skip}
          </button>
        </div>

        {needsLoad && !secondaryReady && phase === "ready" && (
          <p className="pointer-events-none absolute left-1/2 top-20 -translate-x-1/2 text-sm text-white/50" role="status">Loading scene…</p>
        )}

        {/* Scene 07: the book's title page becomes the first page of the website */}
        <div ref={title} className="paper absolute inset-0 flex items-center justify-center" style={{ opacity: 0, pointerEvents: "none" }} aria-hidden="true">
          <TitlePage />
          <div aria-hidden="true" className="intro-blend absolute inset-x-0 bottom-0 h-[25%]" />
        </div>
      </div>
    </section>
  );
}

/**
 * HTML twin of the book's title page (engine/book.ts → titlePage). Both read lib/titleLayout.ts,
 * so the hand-off from the 3D page to the website is pixel-aligned.
 */
export function TitlePage() {
  const u = (n: number) => `calc(var(--u) * ${n})`;
  const fam = { display: "var(--font-display)", sans: "var(--font-sans)", italic: "var(--font-serif)" };
  const k = { display: 0.775, sans: 0.76, italic: 0.7 };
  return (
    <div
      className="relative shrink-0"
      style={{ ["--w" as string]: `min(100vw, calc(100svh * ${TITLE_ASPECT}))`, ["--u" as string]: "calc(var(--w) / 1000)", width: "var(--w)", height: `calc(var(--w) / ${TITLE_ASPECT})` } as React.CSSProperties}
      role="group"
      aria-label="MAARIF MUN 2nd Edition — title page"
    >
      {TITLE.frames.map((f) => <div key={f.inset} className="absolute" style={{ inset: u(f.inset), border: `${u(f.width)} solid ${TONES.bronze}` }} />)}
      <div className="absolute" style={{ left: `calc(50% - ${u(TITLE.knot.size / 2)})`, top: u(TITLE.knot.cy - TITLE.knot.size / 2), color: TONES.bronze }}>
        <Knot size={u(TITLE.knot.size)} />
      </div>
      <div className="absolute flex items-center justify-center" style={{ left: 0, right: 0, top: u(TITLE.rule.y - 7), height: u(14), gap: u(14), color: TONES.bronze }} aria-hidden="true">
        <span className="bg-current" style={{ width: u(TITLE.rule.half - 14), height: u(1.2) }} />
        <span className="bg-current" style={{ width: u(10), height: u(10), transform: "rotate(45deg)" }} />
        <span className="bg-current" style={{ width: u(TITLE.rule.half - 14), height: u(1.2) }} />
      </div>
      {TITLE.lines.map((l, i) => {
        const Tag = i === 1 ? "h1" : "p";
        return (
          <Tag
            key={l.text}
            className="absolute inset-x-0 m-0 text-center"
            style={{
              top: u(l.y - l.size * k[l.font]), fontSize: u(l.size), lineHeight: 1, color: TONES[l.tone], fontFamily: fam[l.font],
              fontWeight: l.font === "sans" ? 600 : 400, fontStyle: l.font === "italic" ? "italic" : "normal",
              ...(l.track ? { letterSpacing: u(l.track), marginRight: u(-l.track) } : {}),
            }}
          >
            {l.text}
          </Tag>
        );
      })}
    </div>
  );
}
