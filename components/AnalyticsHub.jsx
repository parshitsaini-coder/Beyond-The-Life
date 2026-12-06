"use client";
/* ============================================================
   ANALYTICS HUB — full visual upgrade of Analytics & Insights
   ------------------------------------------------------------
   One shared design layer for the whole tab:
     • Glass cards with REAL backdrop blur (scoped override of the app's
       global no-blur rule via [data-an-glass] / [data-an-blur]),
       cursor spotlight + edge glow, tiny 3D tilt, spring reveal on scroll.
     • Design tokens (ckmdesign-system style): primitive palette ->
       semantic CSS variables (--an-a / --an-b / --an-glass-bg ...) ->
       component classes. Every colour is overridable from
       Settings > Theme > Analytics, and live from the in-tab Style panel.
     • Motion: framer-motion springs (critically damped by default, apple-design),
       count-ups, animated rings/bars, GSAP ScrollTrigger (scroller = the
       tab's own scroll box) for the progress line, aurora parallax and the
       heatmap cell cascade.
     • Accessibility: prefers-reduced-motion, prefers-reduced-transparency,
       "Calm" mode (no looping motion), blur slider (0 = off) for weak GPUs.
   No new npm dependency (framer-motion, gsap, lucide-react already installed).
   ============================================================ */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence, useReducedMotion, useInView, useMotionValue, useSpring, animate } from "framer-motion";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { Palette, RotateCcw } from "lucide-react";
import { useAnimOff } from "@/lib/animPrefs";
import { AN, BorderBeam } from "@/components/AnalyticsPro";

if (typeof window !== "undefined") gsap.registerPlugin(ScrollTrigger);

const EASE = [0.22, 1, 0.36, 1];

/* ============================================================
   1. TOKENS — palettes + persisted style preferences
   ============================================================ */
export const AN_PALETTES = [
  { id: "aurora", label: "Aurora", a: "#fca311", b: "#637ee6", c: "#4ac896" },
  { id: "sunset", label: "Sunset", a: "#ff7a59", b: "#ffb347", c: "#e0548b" },
  { id: "ocean", label: "Ocean", a: "#35c2ff", b: "#5b7cfa", c: "#2dd4bf" },
  { id: "forest", label: "Forest", a: "#6fd09a", b: "#d7c35a", c: "#3aa6a0" },
  { id: "rose", label: "Rose", a: "#ff6f9f", b: "#b57cff", c: "#ffb3c7" },
  { id: "neon", label: "Neon", a: "#b26bff", b: "#35e0ff", c: "#ff5fd2" },
  { id: "mono", label: "Mono", a: "#e8ecf5", b: "#9aa6bd", c: "#c9d1e3" },
];

const STYLE_KEY = "btl_analytics_style";
const DEFAULT_STYLE = { palette: "aurora", blur: 14, glass: 50, motion: "full", spotlight: true };
const StyleCtx = createContext({ style: DEFAULT_STYLE, setStyle: () => {}, reset: () => {} });
export const useAnStyle = () => useContext(StyleCtx);

export function AnalyticsStyleProvider({ children }) {
  const [style, setS] = useState(DEFAULT_STYLE);
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STYLE_KEY);
      if (raw) setS({ ...DEFAULT_STYLE, ...JSON.parse(raw) });
    } catch { /* storage blocked */ }
  }, []);
  const persist = (n) => { try { localStorage.setItem(STYLE_KEY, JSON.stringify(n)); } catch { /* ignore */ } };
  const setStyle = useCallback((patch) => setS((p) => { const n = { ...p, ...patch }; persist(n); return n; }), []);
  const reset = useCallback(() => { setS(DEFAULT_STYLE); persist(DEFAULT_STYLE); }, []);
  const value = useMemo(() => ({ style, setStyle, reset }), [style, setStyle, reset]);
  return <StyleCtx.Provider value={value}>{children}</StyleCtx.Provider>;
}

/* true when the person (or the OS) wants less looping / large motion */
export function useCalm() {
  const reduce = useReducedMotion();
  const { style } = useAnStyle();
  const animOff = useAnimOff("analytics"); // Setting → Animations
  return !!reduce || animOff || style.motion === "calm";
}

const hexRgb = (h) => (/^#[0-9a-fA-F]{6}$/.test(h || "") ? [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) : null);

/* Root CSS variables. `acRaw` = raw custom colours (surface-type colours must
   never be blanked by the dark-safe filter), `ac` = dark-safe text colours. */
export function useAnVars(acRaw, ac, dark) {
  const { style } = useAnStyle();
  return useMemo(() => {
    const pal = AN_PALETTES.find((p) => p.id === style.palette) || AN_PALETTES[0];
    const a = acRaw.accent || pal.a;
    const b = acRaw.accent2 || pal.b;
    const g = Math.max(0, Math.min(100, style.glass)) / 100;
    const tint = hexRgb(acRaw.glassTint) || [255, 255, 255];
    const edge = hexRgb(acRaw.cardBorder) || [255, 255, 255];
    const alpha = dark ? 0.03 + g * 0.13 : 0.28 + g * 0.5;
    return {
      "--an-blur": `${style.blur}px`,
      "--an-blur-sm": `${Math.round(style.blur * 0.55)}px`,
      "--an-a": a,
      "--an-b": b,
      "--an-c": pal.c,
      "--an-glass-bg": `rgba(${tint.join(",")},${alpha.toFixed(3)})`,
      "--an-glass-solid": dark ? "rgba(18,22,32,0.94)" : "rgba(255,253,247,0.96)",
      "--an-glass-border": `rgba(${edge.join(",")},${dark ? 0.16 : 0.7})`,
      "--an-sheen": dark
        ? "linear-gradient(135deg, rgba(255,255,255,0.10), rgba(255,255,255,0) 46%)"
        : "linear-gradient(135deg, rgba(255,255,255,0.55), rgba(255,255,255,0) 52%)",
      "--an-rim": dark
        ? "inset 0 1px 0 rgba(255,255,255,0.26), inset 0 0 0 1px rgba(255,255,255,0.05)"
        : "inset 0 1px 0 rgba(255,255,255,0.95), inset 0 0 0 1px rgba(255,255,255,0.35)",
      "--an-lift": dark
        ? "0 14px 34px rgba(0,0,0,0.34), 0 2px 6px rgba(0,0,0,0.2)"
        : "0 12px 28px rgba(37,36,34,0.12), 0 2px 5px rgba(37,36,34,0.06)",
      "--an-spot": `color-mix(in srgb, ${a} ${dark ? 26 : 22}%, transparent)`,
      "--an-title": ac.cardTitle || (dark ? "#f3f5f9" : "#252422"),
    };
  }, [acRaw.accent, acRaw.accent2, acRaw.glassTint, acRaw.cardBorder, ac.cardTitle, dark, style.palette, style.blur, style.glass]);
}

/* ============================================================
   2. CSS — blur override, glass, keyframes, reduced-* media queries
   ============================================================ */
const HUB_CSS = `
/* The app ships a global "no backdrop blur" rule (liquidGlass LG_CSS, !important).
   These selectors are MORE specific, so only Analytics opts back in; blur radius
   is the --an-blur slider (0 = off). */
[data-an-glass], [data-an-blur] {
  -webkit-backdrop-filter: blur(var(--an-blur, 14px)) saturate(165%) !important;
  backdrop-filter: blur(var(--an-blur, 14px)) saturate(165%) !important;
}
/* PERF (fixes cards "disappearing" on GPUs that run out of layer memory): chips/rows never blur,
   and a card only blurs while it is within ~one screen of the viewport (data-far="0"). */
[data-an-glass][data-variant="chip"], [data-an-glass][data-variant="row"],
[data-an-glass][data-far="1"] {
  -webkit-backdrop-filter: none !important;
  backdrop-filter: none !important;
}
[data-an-glass][data-variant="chip"], [data-an-glass][data-variant="row"], [data-an-glass][data-far="1"] {
  background-color: color-mix(in srgb, var(--an-glass-solid, #fff) 38%, transparent);
}
[data-an-scrim] {
  -webkit-backdrop-filter: blur(calc(var(--an-blur, 14px) * 0.7)) saturate(130%) !important;
  backdrop-filter: blur(calc(var(--an-blur, 14px) * 0.7)) saturate(130%) !important;
}
[data-an-glass] {
  position: relative; box-sizing: border-box; border-radius: var(--an-r, 16px);
  border: 1px solid var(--an-glass-border);
  background:
    linear-gradient(160deg, color-mix(in srgb, var(--card-c, var(--an-a)) 13%, transparent), transparent 62%),
    var(--an-sheen), var(--an-glass-bg);
  box-shadow: var(--an-rim), var(--an-lift);
  transition: box-shadow .35s ease, border-color .35s ease;
}
[data-an-glass][data-variant="hero"] { --an-r: 20px; }
[data-an-glass][data-variant="chip"] { --an-r: 12px; }
[data-an-glass][data-variant="row"]  { --an-r: 12px; }
[data-an-glass]:hover {
  border-color: color-mix(in srgb, var(--card-c, var(--an-a)) 45%, var(--an-glass-border));
  box-shadow: var(--an-rim), var(--an-lift), 0 0 26px color-mix(in srgb, var(--card-c, var(--an-a)) 22%, transparent);
}
/* cursor spotlight (fill) + edge glow (1px ring that follows the cursor) */
[data-an-glass]::before, [data-an-glass]::after {
  content: ""; position: absolute; inset: 0; border-radius: inherit; pointer-events: none; opacity: 0;
  transition: opacity .35s ease;
}
[data-an-glass]::before { background: radial-gradient(280px circle at var(--mx, 50%) var(--my, 0%), var(--an-spot), transparent 70%); }
[data-an-glass]::after {
  padding: 1px;
  background: radial-gradient(200px circle at var(--mx, 50%) var(--my, 0%), var(--card-c, var(--an-a)), transparent 65%);
  -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
  -webkit-mask-composite: xor; mask-composite: exclude;
}
[data-an-glass][data-spot="1"]:hover::before { opacity: 1; }
[data-an-glass][data-spot="1"]:hover::after { opacity: .95; }

/* aurora / dust / orbit / shimmer */
@keyframes anHubFloat { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-9px); } }
@keyframes anHubBob { 0%,100% { transform: translateY(0) rotate(0); } 50% { transform: translateY(-2.5px) rotate(-6deg); } }
@keyframes anHubPulse { 0%,100% { opacity: .5; transform: scale(1); } 50% { opacity: 1; transform: scale(1.35); } }
@keyframes anOrbit { to { transform: rotate(360deg); } }
@keyframes anHubShimmer { from { background-position: 200% 0; } to { background-position: -200% 0; } }
@keyframes anHubSheen { from { transform: translateX(-130%) skewX(-18deg); } to { transform: translateX(480%) skewX(-18deg); } }
@keyframes anHubDust { 0% { transform: translateY(0); opacity: 0; } 15% { opacity: .75; } 100% { transform: translateY(-120px); opacity: 0; } }
@keyframes anHubNudge { 0%,100% { transform: translateX(0); } 50% { transform: translateX(4px); } }
.an-bob { display: inline-block; animation: anHubBob 3.4s ease-in-out infinite; }
.an-pulse { animation: anHubPulse 1.8s ease-in-out infinite; }
.an-nudge { display: inline-flex; animation: anHubNudge 1.8s ease-in-out infinite; }
.an-orbit { position: absolute; inset: 0; animation: anOrbit 7s linear infinite; pointer-events: none; }
.an-orbit i { position: absolute; top: -1px; left: 50%; width: 7px; height: 7px; margin-left: -3.5px; border-radius: 50%; background: var(--orb, #fca311); box-shadow: 0 0 10px var(--orb, #fca311); }
.an-shimmer-text {
  background: linear-gradient(100deg, var(--an-text, #252422) 30%, var(--an-a) 48%, var(--an-b) 54%, var(--an-text, #252422) 70%);
  background-size: 220% 100%; -webkit-background-clip: text; background-clip: text; color: transparent;
  animation: anHubShimmer 7s linear infinite;
}
.an-dust { position: absolute; width: 3px; height: 3px; border-radius: 50%; background: var(--an-a); animation: anHubDust var(--d, 9s) linear infinite; animation-delay: var(--dl, 0s); opacity: 0; }
.an-pill { position: relative; overflow: hidden; }
.an-pill::after { content: ""; position: absolute; top: 0; bottom: 0; width: 30%; background: linear-gradient(90deg, transparent, rgba(255,255,255,.45), transparent); transform: translateX(-130%) skewX(-18deg); pointer-events: none; }
.an-pill:hover::after { animation: anHubSheen .9s ease; }
.an-bar-fill { position: relative; overflow: hidden; }
.an-bar-fill::after { content: ""; position: absolute; inset: 0; width: 40%; background: linear-gradient(90deg, transparent, rgba(255,255,255,.4), transparent); animation: anHubSheen 3.2s ease-in-out infinite; }
.an-heat-cell { transition: transform .18s ease, box-shadow .18s ease; }
.an-heat-cell:hover { transform: scale(1.45); box-shadow: 0 0 10px var(--an-a); position: relative; z-index: 3; }
.an-range { -webkit-appearance: none; appearance: none; width: 100%; height: 5px; border-radius: 999px; outline: none; cursor: pointer; }
.an-range::-webkit-slider-thumb { -webkit-appearance: none; width: 15px; height: 15px; border-radius: 50%; background: #fff; border: 2px solid var(--an-a); box-shadow: 0 2px 8px rgba(0,0,0,.35); transition: transform .15s; }
.an-range::-webkit-slider-thumb:hover { transform: scale(1.18); }
.an-range::-moz-range-thumb { width: 12px; height: 12px; border-radius: 50%; background: #fff; border: 2px solid var(--an-a); }

@media (prefers-reduced-motion: reduce) {
  .an-bob, .an-pulse, .an-nudge, .an-orbit, .an-shimmer-text, .an-dust, .an-bar-fill::after { animation: none !important; }
  .an-shimmer-text { color: var(--an-text, #252422); background: none; -webkit-background-clip: initial; background-clip: initial; }
  .an-dust { display: none; }
}
@media (prefers-reduced-transparency: reduce) {
  [data-an-glass], [data-an-blur], [data-an-scrim] { -webkit-backdrop-filter: none !important; backdrop-filter: none !important; }
  [data-an-glass] { background: var(--an-glass-solid); }
}
`;
export function AnHubStyles() { return <style dangerouslySetInnerHTML={{ __html: HUB_CSS }} />; }

/* ============================================================
   3. PRIMITIVES
   ============================================================ */


/* Fail-safe "scrolled into view" detector. framer's useInView alone can stay false forever
   (nested scroll boxes, transformed ancestors, tab switches) which left whole chart cards at
   opacity 0. This combines the IntersectionObserver with a geometric check on every scroll
   (capture = any scroll container), on resize, once after mount, and a hard timeout so
   content can NEVER stay hidden. `once` semantics: stays true after first reveal. */
function useReveal(ref, bottomPct = 0) {
  const [shown, setShown] = useState(false);
  const io = useInView(ref, { once: true, margin: `0px 0px -${bottomPct}% 0px` });
  useEffect(() => {
    if (shown) return;
    if (io) { setShown(true); return; }
    const check = () => {
      const el = ref.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight || 800;
      if (r.bottom > 0 && r.top < vh * (1 - bottomPct / 100)) setShown(true);
    };
    const raf = requestAnimationFrame(check);
    const t1 = setTimeout(check, 350);
    const t2 = setTimeout(() => setShown(true), 2200);
    window.addEventListener("scroll", check, { capture: true, passive: true });
    window.addEventListener("resize", check);
    return () => {
      cancelAnimationFrame(raf); clearTimeout(t1); clearTimeout(t2);
      window.removeEventListener("scroll", check, { capture: true });
      window.removeEventListener("resize", check);
    };
  }, [io, shown, ref, bottomPct]);
  return shown || io;
}

/* The glass surface used by EVERYTHING in the tab. */
export function AnGlass({
  children, color, index = 0, variant = "card", tilt = 2.5, hover = true, pad = 12,
  beam, style, innerStyle, onClick, className, ...rest
}) {
  const ref = useRef(null);
  const { style: st } = useAnStyle();
  const calm = useCalm();
  const inView = useReveal(ref, 6);
  const near = useInView(ref, { margin: "600px 0px 600px 0px" });
  const [tilting, setTilting] = useState(false);
  const tiltOff = useRef(null);
  const rx = useMotionValue(0), ry = useMotionValue(0);
  const srx = useSpring(rx, { stiffness: 190, damping: 24 });
  const sry = useSpring(ry, { stiffness: 190, damping: 24 });

  const onMove = (e) => {
    const el = ref.current;
    if (!el || e.pointerType === "touch") return;
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / Math.max(1, r.width);
    const py = (e.clientY - r.top) / Math.max(1, r.height);
    if (st.spotlight) { el.style.setProperty("--mx", `${px * 100}%`); el.style.setProperty("--my", `${py * 100}%`); }
    if (!calm && tilt) {
      clearTimeout(tiltOff.current);
      setTilting(true);
      ry.set((px - 0.5) * 2 * tilt); rx.set(-(py - 0.5) * 2 * tilt);
    }
  };
  const onLeave = () => {
    rx.set(0); ry.set(0);
    clearTimeout(tiltOff.current);
    tiltOff.current = setTimeout(() => setTilting(false), 600); // let the spring settle, then drop the 3D layer
  };
  useEffect(() => () => clearTimeout(tiltOff.current), []);

  return (
    <motion.div
      ref={ref}
      data-an-glass=""
      data-variant={variant}
      data-spot={st.spotlight ? "1" : "0"}
      data-far={near ? "0" : "1"}
      className={className}
      initial={calm ? false : { opacity: 0, y: 22, scale: 0.985 }}
      animate={calm || inView ? { opacity: 1, y: 0, scale: 1 } : undefined}
      transition={{ type: "spring", stiffness: 210, damping: 27, mass: 0.9, delay: calm ? 0 : Math.min(index, 8) * 0.045 }}
      whileHover={hover && !calm ? { y: -3, transition: { type: "spring", stiffness: 320, damping: 28, delay: 0 } } : undefined}
      whileTap={onClick ? { scale: 0.99, transition: { duration: 0.1 } } : undefined}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      onClick={onClick}
      style={{
        "--card-c": color || "var(--an-a)",
        ...(tilting && !calm ? { rotateX: srx, rotateY: sry, transformPerspective: 900 } : null),
        cursor: onClick ? "pointer" : undefined,
        ...style,
      }}
      {...rest}
    >
      {beam && <BorderBeam color={beam} />}
      <div style={{ position: "relative", zIndex: 1, padding: pad, ...innerStyle }}>{children}</div>
    </motion.div>
  );
}

/* Fade/slide in when scrolled into view */
export function AnReveal({ children, delay = 0, y = 14, style }) {
  const ref = useRef(null);
  const calm = useCalm();
  const inView = useReveal(ref, 5);
  return (
    <motion.div
      ref={ref}
      initial={calm ? false : { opacity: 0, y }}
      animate={calm || inView ? { opacity: 1, y: 0 } : undefined}
      transition={{ type: "spring", stiffness: 200, damping: 26, delay }}
      style={style}
    >{children}</motion.div>
  );
}

/* Count-up number (starts when scrolled into view). */
export function AnNum({ value, prefix = "", suffix = "", duration = 1.1, locale = false, decimals = 0 }) {
  const ref = useRef(null);
  const prev = useRef(0);
  const reduce = useReducedMotion();
  const inView = useReveal(ref, 0);
  useEffect(() => {
    const n = ref.current;
    if (!n || !inView) return;
    const to = Number(value) || 0;
    const fmt = (v) => `${prefix}${locale ? Math.round(v).toLocaleString("en-IN") : v.toFixed(decimals)}${suffix}`;
    if (reduce) { n.textContent = fmt(to); prev.current = to; return; }
    const c = animate(prev.current, to, { duration, ease: EASE, onUpdate: (v) => { n.textContent = fmt(v); } });
    prev.current = to;
    return () => c.stop();
  }, [value, prefix, suffix, duration, locale, decimals, inView, reduce]);
  return <span ref={ref}>{`${prefix}0${suffix}`}</span>;
}

/* Section heading: icon chip + title + a line that draws itself in. */
export function AnSection({ icon: Icon, emoji, title, hint, color, titleColor, right, first, children, style }) {
  const ref = useRef(null);
  const calm = useCalm();
  const inView = useReveal(ref, 8);
  const c = color || "var(--an-a)";
  return (
    <section style={{ marginTop: first ? 0 : 24, ...style }}>
      <div ref={ref} style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
        <motion.span
          initial={calm ? false : { scale: 0.4, opacity: 0, rotate: -25 }}
          animate={calm || inView ? { scale: 1, opacity: 1, rotate: 0 } : undefined}
          transition={{ type: "spring", stiffness: 320, damping: 20 }}
          style={{
            width: 24, height: 24, borderRadius: 8, display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 13,
            background: `color-mix(in srgb, ${c} 20%, transparent)`, boxShadow: `0 0 16px color-mix(in srgb, ${c} 38%, transparent)`,
          }}
        >{Icon ? <Icon size={13} color={c} /> : emoji}</motion.span>
        <motion.span
          initial={calm ? false : { opacity: 0, x: -10 }}
          animate={calm || inView ? { opacity: 1, x: 0 } : undefined}
          transition={{ duration: 0.5, ease: EASE, delay: 0.05 }}
          style={{ fontSize: 12, fontWeight: 800, letterSpacing: 0.1, color: titleColor || AN.text }}
        >{title}</motion.span>
        {hint && <span style={{ fontSize: 9, color: AN.faint }}>{hint}</span>}
        <motion.span
          initial={calm ? false : { scaleX: 0 }}
          animate={calm || inView ? { scaleX: 1 } : undefined}
          transition={{ duration: 0.9, ease: EASE, delay: 0.1 }}
          style={{ flex: 1, height: 1, transformOrigin: "left", background: `linear-gradient(90deg, color-mix(in srgb, ${c} 55%, transparent), transparent)` }}
        />
        {right}
      </div>
      {children}
    </section>
  );
}

/* Titled glass widget — also the shell of every Deep Analytics card (ProCard). */
export function AnCard({ title, icon: Icon, color, index = 0, wide, right, children, style }) {
  const c = color || "var(--an-a)";
  return (
    <AnGlass
      color={c} index={index} tilt={wide ? 0 : 2.5}
      style={{ flex: wide ? "1 1 100%" : "1 1 260px", minWidth: wide ? undefined : 240, ...style }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
        <motion.span
          whileHover={{ rotate: [0, -14, 10, 0], scale: 1.12 }} transition={{ duration: 0.5 }}
          style={{
            width: 24, height: 24, borderRadius: 8, display: "inline-flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
            background: `color-mix(in srgb, ${c} 20%, transparent)`, boxShadow: `0 0 16px color-mix(in srgb, ${c} 36%, transparent)`,
          }}
        >{Icon && <Icon size={13} color={c} />}</motion.span>
        <span style={{ fontSize: 11.5, fontWeight: 800, color: `var(--an-title, ${AN.text})`, flex: 1, minWidth: 0 }}>{title}</span>
        {right}
      </div>
      {children}
    </AnGlass>
  );
}

/* Animated progress ring. */
export function AnRing({ pct = 0, size = 88, stroke = 7, color = "#fca311", gid = "anRingGrad", children }) {
  const ref = useRef(null);
  const inView = useReveal(ref, 0);
  const calm = useCalm();
  const r = (size - stroke) / 2 - 3, c = size / 2;
  const p = Math.max(0, Math.min(100, pct)) / 100;
  return (
    <div ref={ref} style={{ position: "relative", width: size, height: size, flexShrink: 0 }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={color} />
            <stop offset="100%" style={{ stopColor: "var(--an-b)" }} />
          </linearGradient>
        </defs>
        <g transform={`rotate(-90 ${c} ${c})`}>
          <circle cx={c} cy={c} r={r} fill="none" stroke="rgba(127,127,127,0.18)" strokeWidth={stroke} />
          <motion.circle cx={c} cy={c} r={r} fill="none" stroke={color} strokeOpacity={0.28} strokeWidth={stroke + 7} strokeLinecap="round"
            initial={calm ? false : { pathLength: 0 }} animate={{ pathLength: calm || inView ? p : 0 }}
            transition={{ duration: 1.5, ease: EASE }} style={{ opacity: p > 0 ? 1 : 0 }} />
          <motion.circle cx={c} cy={c} r={r} fill="none" stroke={`url(#${gid})`} strokeWidth={stroke} strokeLinecap="round"
            initial={calm ? false : { pathLength: 0 }} animate={{ pathLength: calm || inView ? p : 0 }}
            transition={{ duration: 1.5, ease: EASE }} style={{ opacity: p > 0 ? 1 : 0 }} />
        </g>
      </svg>
      {!calm && <div className="an-orbit" style={{ "--orb": color }}><i /></div>}
      <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>{children}</div>
    </div>
  );
}

/* Small tone-matched icon chip */
const chipStyle = (c) => ({
  width: 30, height: 30, borderRadius: 10, display: "inline-flex", alignItems: "center", justifyContent: "center",
  background: `color-mix(in srgb, ${c} 18%, transparent)`, boxShadow: `0 0 18px color-mix(in srgb, ${c} 34%, transparent)`,
});

/* ---- Life Score hero ---- */
export function AnHero({ lifeScore, ac, week, avg, streak }) {
  const col = lifeScore.color;
  const calm = useCalm();
  const gradientLabel = !ac.header;
  return (
    <AnGlass variant="hero" color={col} tilt={0} index={0} pad={0} beam={col} data-an-hero="" style={{ marginBottom: 14, borderColor: `${col}55` }}>
      <div style={{ display: "flex", alignItems: "center", gap: 18, flexWrap: "wrap", padding: "16px 18px" }}>
        <AnRing pct={lifeScore.score} size={92} color={col} gid="anHeroRing">
          <span style={{ fontSize: 24, fontWeight: 900, color: col, lineHeight: 1, letterSpacing: -0.5 }}><AnNum value={lifeScore.score} duration={1.4} /></span>
          <span style={{ fontSize: 8, color: AN.muted, fontWeight: 700, marginTop: 2 }}>/ 100</span>
        </AnRing>
        <div style={{ flex: "1 1 190px", minWidth: 170 }}>
          <div className={gradientLabel ? "an-shimmer-text" : undefined} style={{ fontSize: 19, fontWeight: 900, letterSpacing: -0.3, color: ac.header || undefined, lineHeight: 1.2 }}>
            <span className={calm ? undefined : "an-bob"} style={{ WebkitTextFillColor: "initial" }}>{lifeScore.emoji}</span> {lifeScore.label}
          </div>
          <div style={{ fontSize: 10, color: ac.lifeScoreDesc || AN.muted, marginTop: 4, lineHeight: 1.45 }}>
            Life Score — last 7 days completion, streak &amp; mood combined
          </div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 10 }}>
            {[
              { k: "🔥", t: `${streak || 0}-day streak` },
              { k: "📊", t: avg == null ? "No average yet" : `${Math.round(avg)}% avg` },
            ].map((c, i) => (
              <motion.span key={c.t}
                initial={calm ? false : { opacity: 0, scale: 0.7 }} animate={{ opacity: 1, scale: 1 }}
                transition={{ type: "spring", stiffness: 300, damping: 22, delay: 0.5 + i * 0.1 }}
                style={{ fontSize: 9.5, fontWeight: 800, padding: "3px 9px", borderRadius: 999, color: AN.text2, background: `color-mix(in srgb, ${col} 14%, transparent)`, border: `1px solid color-mix(in srgb, ${col} 30%, transparent)` }}
              >{c.k} {c.t}</motion.span>
            ))}
          </div>
        </div>
        {/* last 7 days mini bars */}
        <div style={{ flex: "0 0 auto", minWidth: 148 }}>
          <div style={{ fontSize: 8.5, fontWeight: 800, color: AN.faint, textTransform: "uppercase", letterSpacing: 0.6, marginBottom: 6 }}>Last 7 days</div>
          <div style={{ display: "flex", alignItems: "flex-end", gap: 5, height: 52 }}>
            {week.map((d, i) => (
              <div key={d.iso} title={`${d.d}: ${d.has ? `${d.pct}%` : "no data"}`} style={{ flex: 1, height: "100%", display: "flex", flexDirection: "column", justifyContent: "flex-end", alignItems: "center", gap: 3 }}>
                <motion.div
                  initial={calm ? false : { height: 3 }} animate={{ height: `${Math.max(6, d.pct)}%` }}
                  transition={{ type: "spring", stiffness: 110, damping: 18, delay: 0.25 + i * 0.06 }}
                  style={{ width: "100%", maxWidth: 14, borderRadius: 5, opacity: d.has ? 1 : 0.35, background: `linear-gradient(180deg, ${col}, color-mix(in srgb, ${col} 35%, transparent))`, boxShadow: d.pct >= 70 ? `0 0 10px ${col}77` : "none" }}
                />
              </div>
            ))}
          </div>
          <div style={{ display: "flex", gap: 5, marginTop: 3 }}>
            {week.map((d) => <span key={d.iso} style={{ flex: 1, textAlign: "center", fontSize: 7.5, color: AN.faint, fontWeight: 700 }}>{d.d.slice(0, 1)}</span>)}
          </div>
        </div>
      </div>
    </AnGlass>
  );
}

/* ---- Stat tile ---- */
export function AnStatTile({ icon: Icon, color, value, suffix = "", label, sub, bar, index = 0, valueColor }) {
  const calm = useCalm();
  const c = color || "var(--an-a)";
  return (
    <AnGlass color={c} index={index} tilt={3} style={{ flex: "1 1 130px", minWidth: 120 }} pad={13}>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", gap: 3 }}>
        <motion.span whileHover={{ rotate: [0, -14, 12, 0], scale: 1.14 }} transition={{ duration: 0.5 }} style={chipStyle(c)}>
          {Icon && <Icon size={15} color={c} />}
        </motion.span>
        <div style={{ fontSize: typeof value === "number" ? 22 : 17, fontWeight: 900, letterSpacing: -0.5, lineHeight: 1.2, marginTop: 3, color: valueColor || c, overflowWrap: "anywhere" }}>
          {typeof value === "number" ? <AnNum value={value} suffix={suffix} /> : (value ?? "—")}
        </div>
        <div style={{ fontSize: 9.5, fontWeight: 700, color: AN.muted2 }}>{label}</div>
        {sub && <div style={{ fontSize: 8.5, color: AN.faint }}>{sub}</div>}
        {bar != null && (
          <div style={{ width: "100%", height: 4, borderRadius: 999, background: "rgba(127,127,127,0.18)", overflow: "hidden", marginTop: 6 }}>
            <motion.div
              initial={calm ? false : { width: 0 }} animate={{ width: `${Math.max(0, Math.min(100, bar))}%` }}
              transition={{ type: "spring", stiffness: 70, damping: 18, delay: 0.3 + index * 0.08 }}
              className={calm ? undefined : "an-bar-fill"}
              style={{ height: "100%", borderRadius: 999, background: `linear-gradient(90deg, color-mix(in srgb, ${c} 55%, transparent), ${c})` }}
            />
          </div>
        )}
      </div>
    </AnGlass>
  );
}

/* ---- Smart insight row ---- */
export function AnInsight({ icon, color, text, index = 0 }) {
  const calm = useCalm();
  return (
    <AnGlass variant="row" color={color} index={index} tilt={0} pad={0} hover={false}>
      <motion.div whileHover={calm ? undefined : { x: 4 }} transition={{ type: "spring", stiffness: 300, damping: 24 }}
        style={{ display: "flex", alignItems: "center", gap: 10, padding: "9px 12px 9px 14px", position: "relative" }}>
        <span style={{ position: "absolute", left: 0, top: 8, bottom: 8, width: 3, borderRadius: 3, background: `linear-gradient(180deg, ${color}, color-mix(in srgb, ${color} 20%, transparent))`, boxShadow: `0 0 10px color-mix(in srgb, ${color} 55%, transparent)` }} />
        <span className={calm ? undefined : "an-bob"} style={{ fontSize: 16, flexShrink: 0, animationDelay: `${index * 0.4}s` }}>{icon}</span>
        <span style={{ fontSize: 11, color: AN.text2, lineHeight: 1.45 }}>{text}</span>
      </motion.div>
    </AnGlass>
  );
}

/* ---- small glass chip (focus categories etc.) ---- */
export function AnChip({ color, running, index = 0, style, children }) {
  return (
    <AnGlass variant="chip" color={color} index={index} tilt={0} pad="8px 10px"
      style={{ flex: "1 1 100px", minWidth: 100, borderColor: running ? color : undefined, ...style }}>
      {children}
    </AnGlass>
  );
}

/* ---- header pill button ---- */
export function AnPill({ children, onClick, primary, title, style }) {
  return (
    <motion.button
      type="button" title={title} onClick={onClick} className="an-pill" data-an-blur=""
      whileHover={{ y: -1.5, scale: 1.03 }} whileTap={{ scale: 0.95 }}
      transition={{ type: "spring", stiffness: 380, damping: 24 }}
      style={{
        border: primary ? "none" : "1px solid var(--an-glass-border)", borderRadius: 999, padding: "6px 12px",
        fontSize: 10, fontWeight: 800, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 5,
        background: primary ? "linear-gradient(135deg, var(--an-a), color-mix(in srgb, var(--an-a) 62%, #fff))" : "var(--an-glass-bg)",
        color: primary ? "#1a1306" : AN.text,
        boxShadow: primary ? "0 4px 16px color-mix(in srgb, var(--an-a) 42%, transparent)" : "var(--an-rim)",
        ...style,
      }}
    >{children}</motion.button>
  );
}

/* ============================================================
   4. STYLE PANEL (palette / blur / glass / motion / spotlight)
   ============================================================ */
function Slider({ label, value, min, max, onChange, unit = "" }) {
  const p = ((value - min) / (max - min)) * 100;
  return (
    <div style={{ marginBottom: 12 }}>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 9.5, fontWeight: 800, color: AN.text2, marginBottom: 6 }}>
        <span>{label}</span><span style={{ color: "var(--an-a)" }}>{value}{unit}</span>
      </div>
      <input type="range" className="an-range" min={min} max={max} value={value} onChange={(e) => onChange(Number(e.target.value))}
        style={{ background: `linear-gradient(90deg, var(--an-a) ${p}%, rgba(127,127,127,0.25) ${p}%)` }} />
    </div>
  );
}

function Seg({ options, value, onChange, id }) {
  return (
    <div style={{ display: "flex", position: "relative", padding: 2, borderRadius: 999, background: "rgba(127,127,127,0.16)" }}>
      {options.map((o) => {
        const on = value === o.v;
        return (
          <button key={String(o.v)} type="button" onClick={() => onChange(o.v)}
            style={{ position: "relative", flex: 1, border: "none", background: "transparent", cursor: "pointer", padding: "4px 8px", fontSize: 9.5, fontWeight: 800, color: on ? "#1a1306" : AN.text2 }}>
            {on && <motion.span layoutId={id} transition={{ type: "spring", stiffness: 420, damping: 32 }}
              style={{ position: "absolute", inset: 0, borderRadius: 999, background: "linear-gradient(135deg, var(--an-a), color-mix(in srgb, var(--an-a) 62%, #fff))", zIndex: -1 }} />}
            {o.t}
          </button>
        );
      })}
    </div>
  );
}

export function AnStyleButton() {
  const { style, setStyle, reset } = useAnStyle();
  const [open, setOpen] = useState(false);
  const wrap = useRef(null);
  useEffect(() => {
    if (!open) return;
    const down = (e) => { if (wrap.current && !wrap.current.contains(e.target)) setOpen(false); };
    const key = (e) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", down);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerdown", down); document.removeEventListener("keydown", key); };
  }, [open]);

  return (
    <div ref={wrap} style={{ position: "relative" }}>
      <AnPill title="Style: palette, blur, motion" onClick={() => setOpen((o) => !o)}><Palette size={11} /> Style</AnPill>
      <AnimatePresence>
        {open && (
          <motion.div
            data-an-glass="" data-variant="card" data-spot="0"
            initial={{ opacity: 0, scale: 0.92, y: -6 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.94, y: -4 }}
            transition={{ type: "spring", stiffness: 380, damping: 30 }}
            style={{ "--an-r": "16px", "--card-c": "var(--an-a)", position: "absolute", right: 0, top: "calc(100% + 8px)", width: 262, zIndex: 30, transformOrigin: "top right", background: "var(--an-glass-solid)" }}
          >
            <div style={{ padding: 14, position: "relative", zIndex: 1 }}>
              <div style={{ display: "flex", alignItems: "center", marginBottom: 12 }}>
                <span style={{ fontSize: 11.5, fontWeight: 900, color: AN.text, flex: 1 }}>✨ Analytics style</span>
                <button type="button" onClick={reset} title="Reset style"
                  style={{ border: "1px solid var(--an-glass-border)", background: "transparent", color: AN.muted2, borderRadius: 999, padding: "2px 8px", display: "flex", alignItems: "center", gap: 4, cursor: "pointer", fontSize: 9, fontWeight: 700 }}>
                  <RotateCcw size={9} /> Reset
                </button>
              </div>
              <div style={{ fontSize: 9, fontWeight: 800, color: AN.faint, textTransform: "uppercase", letterSpacing: 0.6, marginBottom: 7 }}>Palette</div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 14 }}>
                {AN_PALETTES.map((p) => {
                  const on = style.palette === p.id;
                  return (
                    <motion.button key={p.id} type="button" title={p.label} whileHover={{ scale: 1.14 }} whileTap={{ scale: 0.9 }}
                      onClick={() => setStyle({ palette: p.id })}
                      style={{ position: "relative", width: 26, height: 26, borderRadius: "50%", border: "none", padding: 0, cursor: "pointer", background: `conic-gradient(${p.a}, ${p.b}, ${p.c}, ${p.a})` }}>
                      {on && <motion.span layoutId="an-pal-ring" transition={{ type: "spring", stiffness: 420, damping: 30 }}
                        style={{ position: "absolute", inset: -4, borderRadius: "50%", border: `2px solid ${AN.text}` }} />}
                    </motion.button>
                  );
                })}
              </div>
              <Slider label="Glass blur" value={style.blur} min={0} max={32} unit="px" onChange={(v) => setStyle({ blur: v })} />
              <Slider label="Glass opacity" value={style.glass} min={0} max={100} unit="%" onChange={(v) => setStyle({ glass: v })} />
              <div style={{ fontSize: 9, fontWeight: 800, color: AN.faint, textTransform: "uppercase", letterSpacing: 0.6, margin: "2px 0 6px" }}>Motion</div>
              <Seg id="an-seg-motion" value={style.motion} onChange={(v) => setStyle({ motion: v })}
                options={[{ v: "full", t: "Full" }, { v: "calm", t: "Calm" }]} />
              <div style={{ fontSize: 9, fontWeight: 800, color: AN.faint, textTransform: "uppercase", letterSpacing: 0.6, margin: "12px 0 6px" }}>Cursor spotlight</div>
              <Seg id="an-seg-spot" value={style.spotlight} onChange={(v) => setStyle({ spotlight: v })}
                options={[{ v: true, t: "On" }, { v: false, t: "Off" }]} />
              <div style={{ fontSize: 8.5, color: AN.faint, marginTop: 12, lineHeight: 1.45 }}>
                Per-element colours: Settings ▸ Theme ▸ Analytics. Weak device? Lower the blur or pick Calm.
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ============================================================
   5. BACKGROUND — aurora + grid + dust (works in light AND dark so the
      glass has something to blur), with GSAP scroll parallax.
   ============================================================ */
export function AnHubDecor({ dark }) {
  const calm = useCalm();
  const mix = dark ? 30 : 24;
  const blobs = [
    { c: "var(--an-a)", w: 440, x: "-10%", y: "-14%", dx: 60, dy: 40, d: 18, k: 0.5 },
    { c: "var(--an-b)", w: 480, x: "60%", y: "-18%", dx: -70, dy: 50, d: 22, k: 0.8 },
    { c: "var(--an-c)", w: 400, x: "28%", y: "52%", dx: 50, dy: -40, d: 26, k: 1.1 },
    { c: "var(--an-a)", w: 340, x: "76%", y: "74%", dx: -40, dy: -30, d: 20, k: 0.65 },
  ];
  const dust = useMemo(() => Array.from({ length: 16 }, (_, i) => ({ l: `${(i * 37 + 11) % 100}%`, t: `${40 + ((i * 53) % 58)}%`, d: 8 + (i % 5) * 2, dl: -(i * 1.3) })), []);
  return (
    <>
      <AnHubStyles />
      <div aria-hidden style={{ position: "absolute", inset: 0, zIndex: -2, overflow: "hidden", pointerEvents: "none" }}>
        {blobs.map((b, i) => (
          <div key={i} data-an-parallax={b.k} style={{ position: "absolute", left: b.x, top: b.y, width: b.w, height: b.w, willChange: "transform" }}>
            <motion.div
              animate={calm ? undefined : { x: [0, b.dx, 0], y: [0, b.dy, 0], scale: [1, 1.1, 1] }}
              transition={{ duration: b.d, repeat: Infinity, ease: "easeInOut" }}
              style={{ width: "100%", height: "100%", borderRadius: "50%", background: `radial-gradient(circle, color-mix(in srgb, ${b.c} ${mix}%, transparent), transparent 68%)` }}
            />
          </div>
        ))}
        {!calm && dust.map((p, i) => <span key={i} className="an-dust" style={{ left: p.l, top: p.t, "--d": `${p.d}s`, "--dl": `${p.dl}s` }} />)}
      </div>
      <div aria-hidden style={{
        position: "absolute", inset: 0, zIndex: -1, pointerEvents: "none", opacity: dark ? 0.5 : 0.35,
        backgroundImage: `linear-gradient(${dark ? "rgba(255,255,255,0.05)" : "rgba(37,36,34,0.05)"} 1px, transparent 1px), linear-gradient(90deg, ${dark ? "rgba(255,255,255,0.05)" : "rgba(37,36,34,0.05)"} 1px, transparent 1px)`,
        backgroundSize: "34px 34px",
        WebkitMaskImage: "radial-gradient(ellipse 80% 70% at 50% 30%, #000 30%, transparent 100%)",
        maskImage: "radial-gradient(ellipse 80% 70% at 50% 30%, #000 30%, transparent 100%)",
      }} />
    </>
  );
}

/* ============================================================
   6. GSAP ScrollTrigger — scroller is the tab's own scroll box
   ============================================================ */
export function useAnScroll(scrollRef, rootRef) {
  const calm = useCalm();
  useEffect(() => {
    const sc = scrollRef.current, root = rootRef.current;
    if (!sc || !root || calm) return;
    const ctx = gsap.context(() => {
      const bar = root.querySelector("[data-an-progress]");
      if (bar) {
        gsap.fromTo(bar, { scaleX: 0 }, {
          scaleX: 1, ease: "none",
          scrollTrigger: { scroller: sc, start: 0, end: () => Math.max(1, sc.scrollHeight - sc.clientHeight), scrub: 0.3 },
        });
      }
      root.querySelectorAll("[data-an-parallax]").forEach((el) => {
        const k = parseFloat(el.dataset.anParallax) || 0.4;
        gsap.to(el, {
          y: () => -k * 0.22 * Math.max(0, sc.scrollHeight - sc.clientHeight), ease: "none",
          scrollTrigger: { scroller: sc, start: 0, end: () => Math.max(1, sc.scrollHeight - sc.clientHeight), scrub: 0.8 },
        });
      });
      const cells = sc.querySelectorAll(".an-heat-cell");
      if (cells.length) {
        gsap.set(cells, { opacity: 0, scale: 0.4 });
        ScrollTrigger.batch(cells, {
          scroller: sc, start: "top 96%", once: true,
          onEnter: (els) => gsap.to(els, { opacity: 1, scale: 1, duration: 0.45, ease: "back.out(2)", stagger: { each: 0.006, from: "start" }, overwrite: true, clearProps: "opacity,transform" }),
        });
      }
    }, root);
    const t = setTimeout(() => ScrollTrigger.refresh(), 700);
    /* safety net: if ScrollTrigger never revealed the heat cells (wrong scroller / hidden tab), show them */
    const safe = setTimeout(() => {
      sc.querySelectorAll(".an-heat-cell").forEach((c) => {
        if (parseFloat(getComputedStyle(c).opacity) < 0.05) gsap.to(c, { opacity: 1, scale: 1, duration: 0.4, clearProps: "opacity,transform", overwrite: true });
      });
    }, 4000);
    let ro;
    if (typeof ResizeObserver !== "undefined" && sc.firstElementChild) {
      let tm;
      ro = new ResizeObserver(() => { clearTimeout(tm); tm = setTimeout(() => ScrollTrigger.refresh(), 200); });
      ro.observe(sc.firstElementChild);
    }
    return () => { clearTimeout(t); clearTimeout(safe); ro?.disconnect(); ctx.revert(); };
  }, [calm, scrollRef, rootRef]);
}

/* shared recharts tooltip look */
export const AN_TIP = {
  backgroundColor: AN.surfaceSolid, color: AN.text, fontSize: 10, borderRadius: 10,
  border: "1px solid var(--an-glass-border, rgba(255,255,255,0.15))", boxShadow: "0 10px 30px rgba(0,0,0,0.3)",
};
