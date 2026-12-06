"use client";
/* ============================================================
   ANALYTICS PRO — dark theme + motion layer for Analytics & Insights
   ------------------------------------------------------------
   Light mode is untouched: every neutral color in the Analytics code
   is now `AN.x` = var(--an-x, <original light hex>), so outside the dark
   shell (or with the toggle set to Light) nothing changes.

   Libraries (per the three skills requested)
     - animated-component-libraries : Magic UI-style grid pattern + aurora
       background, border-beam on the Life Score card, shimmer heading
     - lightweight-3d-effects       : Vanilla-Tilt parallax tilt + glare on
       every Deep Analytics card (disabled on touch / reduced motion)
     - motion-animator              : spring layoutId toggle indicator,
       CountUp, staggered section rise, animated bars (framer-motion API —
       identical to motion/react)
   ============================================================ */
import { lgGlow, LG } from "@/components/liquidGlass";
import { createContext, useContext, useState, useEffect, useRef, useCallback } from "react";
import { motion, useReducedMotion, animate } from "framer-motion";
import VanillaTilt from "vanilla-tilt";
import { Sun, Moon } from "lucide-react";

/* ---------- tokens ---------- */
export const AN = {
  text: "var(--an-text, #252422)",
  text2: "var(--an-text2, #403d39)",
  muted: "var(--an-muted, #a39c86)",
  muted2: "var(--an-muted2, #8a8579)",
  faint: "var(--an-faint, #b3ac99)",
  line: "var(--an-line, #ece7d8)",
  track: "var(--an-track, #f0ece0)",
  surface: `var(--an-surface, ${LG.sheenLight}, rgba(255,255,255,0.7))`,
  surfaceSolid: "var(--an-surface-solid, rgba(255,255,255,0.9))",
  soft: `var(--an-soft, ${LG.sheenLight}, rgba(255,255,255,0.28))`,
  good: "var(--an-good, #4a7c59)",
  warn: "var(--an-warn, #e07a5f)",
  bad: "var(--an-bad, #c0392b)",
};

const DARK_VARS = {
  "--an-text": "#f3f5f9",
  "--an-text2": "#cdd3df",
  "--an-muted": "#9ba6b9",
  "--an-muted2": "#aeb7c8",
  "--an-faint": "#8893a8",
  "--an-line": "rgba(255,255,255,0.11)",
  "--an-track": "rgba(255,255,255,0.10)",
  "--an-surface": `${LG.sheenDark}, rgba(255,255,255,0.07)`,
  "--an-surface-solid": "rgba(23,28,39,0.88)",
  "--an-soft": `${LG.sheenDark}, rgba(255,255,255,0.04)`,
  "--an-good": "#6fd09a",
  "--an-warn": "#ff9179",
  "--an-bad": "#ff7b6e",
};

export const DARK_ROOT_STYLE = {
  ...DARK_VARS,
  position: "relative", isolation: "isolate", overflow: "hidden",
  background: `${LG.sheenDark}, rgba(13,16,22,0.78)`, color: "#f3f5f9",
  border: `1px solid ${LG.borderDark}`,
  boxShadow: `${LG.rimDark}, ${LG.liftDark}`,
  colorScheme: "dark",
};
export const DARK_BG_HEX = "#0d1016";

/* ---------- context + persisted preference ---------- */
const Ctx = createContext({ dark: false, setDark: () => {} });
export const useAnalyticsDark = () => useContext(Ctx).dark;
export const useAnalyticsTheme = () => useContext(Ctx);

const KEY = "btl_analytics_dark";
export function AnalyticsThemeProvider({ children }) {
  const [dark, setDarkState] = useState(true); // dark by default
  useEffect(() => {
    try { const v = localStorage.getItem(KEY); if (v !== null) setDarkState(v === "1"); } catch { /* storage blocked */ }
  }, []);
  const setDark = useCallback((v) => {
    setDarkState(v);
    try { localStorage.setItem(KEY, v ? "1" : "0"); } catch { /* ignore */ }
  }, []);
  return <Ctx.Provider value={{ dark, setDark }}>{children}</Ctx.Provider>;
}

/* ---------- keep user color overrides only if readable on dark ---------- */
function lum(hex) {
  const m = /^#([0-9a-fA-F]{6})$/.exec(hex || "");
  if (!m) return 0;
  const c = [0, 2, 4].map((i) => {
    const v = parseInt(m[1].slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
export function darkSafeColors(ac, dark) {
  if (!dark) return ac;
  const out = { ...ac };
  Object.keys(out).forEach((k) => {
    const v = out[k];
    if (!v) return;
    // grid/axis lines always use the dark-tuned token; others stay if readable
    if (k === "chartAxis" || lum(v) < 0.18) out[k] = "";
  });
  return out;
}

/* ---------- decorative background (Magic UI grid + React Bits aurora) ---------- */
export function AnalyticsDecor() {
  const reduce = useReducedMotion();
  const blobs = [
    { c: "rgba(252,163,17,0.20)", w: 420, x: "-8%", y: "-12%", dx: 60, dy: 40, d: 16 },
    { c: "rgba(99,126,230,0.20)", w: 460, x: "62%", y: "-18%", dx: -70, dy: 50, d: 20 },
    { c: "rgba(74,200,150,0.13)", w: 380, x: "30%", y: "58%", dx: 50, dy: -40, d: 24 },
  ];
  return (
    <>
      <style>{`
        @keyframes anRise{from{opacity:0;transform:translateY(18px) scale(.985)}to{opacity:1;transform:none}}
        .an-scroll>*{animation:anRise .65s cubic-bezier(.22,1,.36,1) both}
        .an-scroll>*:nth-child(1){animation-delay:.03s}.an-scroll>*:nth-child(2){animation-delay:.09s}
        .an-scroll>*:nth-child(3){animation-delay:.15s}.an-scroll>*:nth-child(4){animation-delay:.21s}
        .an-scroll>*:nth-child(5){animation-delay:.27s}.an-scroll>*:nth-child(6){animation-delay:.33s}
        .an-scroll>*:nth-child(7){animation-delay:.39s}.an-scroll>*:nth-child(8){animation-delay:.45s}
        .an-scroll>*:nth-child(n+9){animation-delay:.5s}
        @keyframes anShimmer{from{background-position:200% 0}to{background-position:-200% 0}}
        @keyframes anBeam{to{--an-beam:360deg}}
        @property --an-beam{syntax:'<angle>';inherits:false;initial-value:0deg}
        @media (prefers-reduced-motion:reduce){.an-scroll>*{animation:none}}
      `}</style>
      {/* aurora */}
      <div aria-hidden style={{ position: "absolute", inset: 0, zIndex: -2, overflow: "hidden", pointerEvents: "none" }}>
        {blobs.map((b, i) => (
          <motion.div
            key={i}
            animate={reduce ? undefined : { x: [0, b.dx, 0], y: [0, b.dy, 0], scale: [1, 1.12, 1] }}
            transition={{ duration: b.d, repeat: Infinity, ease: "easeInOut" }}
            style={{ position: "absolute", left: b.x, top: b.y, width: b.w, height: b.w, borderRadius: "50%", background: `radial-gradient(circle, ${b.c}, transparent 68%)`, }}
          />
        ))}
      </div>
      {/* grid pattern, faded toward the edges */}
      <div aria-hidden style={{
        position: "absolute", inset: 0, zIndex: -1, pointerEvents: "none", opacity: 0.55,
        backgroundImage: "linear-gradient(rgba(255,255,255,0.045) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.045) 1px, transparent 1px)",
        backgroundSize: "34px 34px",
        WebkitMaskImage: "radial-gradient(ellipse 80% 70% at 50% 30%, #000 30%, transparent 100%)",
        maskImage: "radial-gradient(ellipse 80% 70% at 50% 30%, #000 30%, transparent 100%)",
      }} />
    </>
  );
}

/* ---------- Light / Dark toggle (spring layoutId indicator) ---------- */
export function AnalyticsThemeToggle() {
  const { dark, setDark } = useAnalyticsTheme();
  const opts = [{ v: false, Icon: Sun, label: "Light" }, { v: true, Icon: Moon, label: "Dark" }];
  return (
    <div role="group" aria-label="Analytics theme" style={{
      display: "flex", position: "relative", padding: 2, borderRadius: 999, marginRight: 6,
      background: dark ? "rgba(255,255,255,0.08)" : "rgba(64,61,57,0.08)",
      border: `1px solid ${dark ? "rgba(255,255,255,0.12)" : "rgba(64,61,57,0.12)"}`,
    }}>
      {opts.map(({ v, Icon, label }) => {
        const active = dark === v;
        return (
          <button key={label} onClick={() => setDark(v)} aria-pressed={active} title={`${label} theme`}
            style={{ position: "relative", border: "none", background: "transparent", cursor: "pointer", padding: "4px 8px", display: "flex", alignItems: "center", gap: 4, fontSize: 9.5, fontWeight: 800, color: active ? "#1a1306" : (dark ? "#aeb7c8" : "#6b6459"), zIndex: 1 }}>
            {active && (
              <motion.span layoutId="an-theme-pill" transition={{ type: "spring", stiffness: 420, damping: 32 }}
                style={{ position: "absolute", inset: 0, borderRadius: 999, background: "linear-gradient(135deg,#ffc861,#fca311)", boxShadow: "0 4px 14px rgba(252,163,17,0.4)", zIndex: -1 }} />
            )}
            <Icon size={11} /> {label}
          </button>
        );
      })}
    </div>
  );
}

/* ---------- lightweight-3d-effects: Vanilla-Tilt wrapper ---------- */
export function TiltBox({ children, style, max = 5, className }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const coarse = window.matchMedia?.("(pointer: coarse)").matches;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches || document.documentElement.getAttribute("data-btl-anim") === "off";
    if (coarse || reduced) return;
    VanillaTilt.init(el, { max, speed: 450, perspective: 900, scale: 1.015, glare: true, "max-glare": 0.14 });
    return () => { try { el.vanillaTilt?.destroy(); } catch { /* ignore */ } };
  }, [max]);
  return <div ref={ref} className={className} style={{ transformStyle: "preserve-3d", ...style }}>{children}</div>;
}

/* ---------- motion-animator: count-up number ---------- */
export function AnCount({ value, suffix = "", duration = 1.0 }) {
  const ref = useRef(null);
  const prev = useRef(0);
  useEffect(() => {
    const n = ref.current;
    if (!n) return;
    const to = Number(value) || 0;
    const ctrl = animate(prev.current, to, {
      duration, ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => { n.textContent = `${Math.round(v)}${suffix}`; },
    });
    prev.current = to;
    return () => ctrl.stop();
  }, [value, suffix, duration]);
  return <span ref={ref}>{`0${suffix}`}</span>;
}

/* ---------- Magic UI "BorderBeam" for hero cards ---------- */
export function BorderBeam({ color = "#fca311", duration = 7 }) {
  const reduce = useReducedMotion();
  if (reduce) return null;
  return (
    <span aria-hidden style={{
      position: "absolute", inset: 0, borderRadius: "inherit", padding: 1.5, pointerEvents: "none",
      background: `conic-gradient(from var(--an-beam, 0deg), transparent 0 76%, ${color} 92%, transparent 100%)`,
      WebkitMask: "linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)",
      WebkitMaskComposite: "xor", maskComposite: "exclude",
      animation: `anBeam ${duration}s linear infinite`,
    }} />
  );
}
