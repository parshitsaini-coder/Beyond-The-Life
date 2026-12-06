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
import { createContext, useContext, useState, useEffect, useRef, useCallback, useMemo } from "react";
import { motion, useReducedMotion, animate, AnimatePresence } from "framer-motion";
import VanillaTilt from "vanilla-tilt";
import { Sun, Moon, Palette, Check } from "lucide-react";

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
  accent: "var(--an-accent, #fca311)",
  accent2: "var(--an-accent2, #ffc861)",
  glass: "var(--an-glass, linear-gradient(145deg, rgba(255,255,255,0.78), rgba(255,255,255,0.42)))",
  glassBorder: "var(--an-glass-border, rgba(255,255,255,0.75))",
  glassShadow: "var(--an-glass-shadow, 0 8px 30px rgba(37,36,34,0.08), inset 0 1px 0 rgba(255,255,255,0.85))",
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
  "--an-glass": "linear-gradient(145deg, rgba(255,255,255,0.11), rgba(255,255,255,0.03))",
  "--an-glass-border": "rgba(255,255,255,0.15)",
  "--an-glass-shadow": "0 12px 40px rgba(0,0,0,0.38), inset 0 1px 0 rgba(255,255,255,0.18)",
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

/* ---------- color palettes (accent manager) ---------- */
export const PALETTES = [
  { id: "amber", name: "Amber", a: "#fca311", b: "#ffc861" },
  { id: "ocean", name: "Ocean", a: "#38bdf8", b: "#6366f1" },
  { id: "aurora", name: "Aurora", a: "#34d399", b: "#22d3ee" },
  { id: "rose", name: "Rose", a: "#fb7185", b: "#f472b6" },
  { id: "violet", name: "Violet", a: "#a78bfa", b: "#6366f1" },
  { id: "mono", name: "Mono", a: "#cbd5e1", b: "#94a3b8" },
];
function mixHex(hex, withHex, t) {
  const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const a = p(hex), b = p(withHex);
  return "#" + a.map((v, i) => Math.round(v + (b[i] - v) * t).toString(16).padStart(2, "0")).join("");
}
const isHex = (v) => /^#[0-9a-fA-F]{6}$/.test(v || "");

/* ---------- context + persisted preference ---------- */
const Ctx = createContext({ dark: false, setDark: () => {}, accent: "#fca311", accent2: "#ffc861", paletteId: "amber", setPalette: () => {}, customHex: "", setCustom: () => {} });
export const useAnalyticsDark = () => useContext(Ctx).dark;
export const useAnalyticsTheme = () => useContext(Ctx);

const KEY = "btl_analytics_dark";
const PKEY = "btl_analytics_palette";
export function AnalyticsThemeProvider({ children }) {
  const [dark, setDarkState] = useState(true); // dark by default
  const [paletteId, setPaletteId] = useState("amber");
  const [customHex, setCustomHex] = useState("");
  useEffect(() => {
    try { const v = localStorage.getItem(KEY); if (v !== null) setDarkState(v === "1"); } catch { /* storage blocked */ }
    try {
      const raw = localStorage.getItem(PKEY);
      if (raw) { const o = JSON.parse(raw); if (o.id) setPaletteId(o.id); if (isHex(o.custom)) setCustomHex(o.custom); }
    } catch { /* ignore */ }
  }, []);
  const setDark = useCallback((v) => {
    setDarkState(v);
    try { localStorage.setItem(KEY, v ? "1" : "0"); } catch { /* ignore */ }
  }, []);
  const persist = (id, custom) => { try { localStorage.setItem(PKEY, JSON.stringify({ id, custom })); } catch { /* ignore */ } };
  const setPalette = useCallback((id) => { setPaletteId(id); persist(id, customHex); }, [customHex]);
  const setCustom = useCallback((hex) => { setCustomHex(hex); setPaletteId("custom"); persist("custom", hex); }, []);
  const value = useMemo(() => {
    let a, b;
    if (paletteId === "custom" && isHex(customHex)) { a = customHex; b = mixHex(customHex, "#ffffff", 0.35); }
    else { const pl = PALETTES.find((x) => x.id === paletteId) || PALETTES[0]; a = pl.a; b = pl.b; }
    return { dark, setDark, accent: a, accent2: b, paletteId, setPalette, customHex, setCustom };
  }, [dark, setDark, paletteId, setPalette, customHex, setCustom]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/* CSS vars for the active accent — spread onto the Analytics root (light + dark) */
export function useAnalyticsPaletteVars() {
  const { accent, accent2 } = useAnalyticsTheme();
  return { "--an-accent": accent, "--an-accent2": accent2 };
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
  const { accent, accent2 } = useAnalyticsTheme();
  const blobs = [
    { c: `${accent}38`, w: 440, x: "-8%", y: "-12%", dx: 60, dy: 40, d: 16 },
    { c: `${accent2}30`, w: 480, x: "60%", y: "-18%", dx: -70, dy: 50, d: 20 },
    { c: "rgba(74,200,150,0.14)", w: 380, x: "30%", y: "58%", dx: 50, dy: -40, d: 24 },
    { c: "rgba(99,126,230,0.16)", w: 340, x: "78%", y: "62%", dx: -40, dy: -50, d: 28 },
  ];
  const dots = useMemo(() => Array.from({ length: 16 }, (_, i) => ({
    x: (i * 37 + 11) % 100, y: (i * 53 + 7) % 100, s: 2 + (i % 3), d: 7 + (i % 5) * 2.2, dl: (i % 7) * 0.7,
  })), []);
  return (
    <>
      <style>{`
        @keyframes anRise{from{opacity:0;transform:translateY(18px) scale(.985)}to{opacity:1;transform:none}}
        @keyframes anSweep{to{transform:rotate(360deg)}}
        @keyframes anShimmer{from{background-position:200% 0}to{background-position:-200% 0}}
        @keyframes anBeam{to{--an-beam:360deg}}
        @property --an-beam{syntax:'<angle>';inherits:false;initial-value:0deg}
        @media (prefers-reduced-motion:reduce){.an-sweep{animation:none!important}}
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
      {/* slow conic sweep + floating particles */}
      <div aria-hidden className="an-sweep" style={{
        position: "absolute", left: "50%", top: "-30%", width: 900, height: 900, marginLeft: -450, zIndex: -2, pointerEvents: "none", opacity: 0.5,
        background: `conic-gradient(from 0deg, transparent 0 70%, ${accent}1f 82%, transparent 100%)`,
        animation: "anSweep 38s linear infinite", filter: "blur(30px)",
      }} />
      <div aria-hidden style={{ position: "absolute", inset: 0, zIndex: -1, pointerEvents: "none", overflow: "hidden" }}>
        {dots.map((d, i) => (
          <motion.span key={i}
            animate={reduce ? undefined : { y: [0, -26, 0], opacity: [0.15, 0.7, 0.15] }}
            transition={{ duration: d.d, repeat: Infinity, ease: "easeInOut", delay: d.dl }}
            style={{ position: "absolute", left: `${d.x}%`, top: `${d.y}%`, width: d.s, height: d.s, borderRadius: "50%", background: i % 2 ? accent : "#fff", boxShadow: `0 0 10px ${accent}` }} />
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
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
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

/* ============================================================
   NEW DESIGN LAYER — Apple-style liquid glass widgets
   GlassCard (blur + cursor spotlight + scroll reveal), StatTile,
   Sparkline, SectionHead, LifeScoreHero, PaletteMenu
   ============================================================ */
const SPRING = { type: "spring", stiffness: 240, damping: 26 };

/* ---------- GlassCard: frosted blur surface, spotlight follows cursor ---------- */
export function GlassCard({ children, accent, style, className, delay = 0, hover = true, beam = false, onClick, pad = 14, radius = 18, glow = true }) {
  const ref = useRef(null);
  const reduce = useReducedMotion();
  const { accent: themeAccent } = useAnalyticsTheme();
  const c = accent || themeAccent;
  const move = (e) => {
    const el = ref.current; if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--mx", `${e.clientX - r.left}px`);
    el.style.setProperty("--my", `${e.clientY - r.top}px`);
  };
  return (
    <motion.div
      ref={ref} className={className} onClick={onClick}
      initial={reduce ? false : { opacity: 0, y: 26, scale: 0.97, filter: "blur(6px)" }}
      whileInView={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
      viewport={{ once: true, margin: "0px 0px -30px 0px" }}
      transition={{ ...SPRING, delay }}
      whileHover={hover && !reduce ? { y: -3, scale: 1.006 } : undefined}
      whileTap={onClick ? { scale: 0.985 } : undefined}
      onPointerMove={move}
      onPointerEnter={() => ref.current?.style.setProperty("--so", "1")}
      onPointerLeave={() => ref.current?.style.setProperty("--so", "0")}
      style={{
        position: "relative", overflow: "hidden", boxSizing: "border-box", isolation: "isolate",
        borderRadius: radius, padding: pad, cursor: onClick ? "pointer" : undefined,
        background: AN.glass,
        backdropFilter: "blur(20px) saturate(170%)", WebkitBackdropFilter: "blur(20px) saturate(170%)",
        border: `1px solid ${AN.glassBorder}`,
        boxShadow: glow ? `${AN.glassShadow}, 0 0 0 0 ${c}` : AN.glassShadow,
        ...style,
      }}
    >
      {/* tinted wash */}
      <span aria-hidden style={{ position: "absolute", inset: 0, zIndex: -1, pointerEvents: "none", background: `linear-gradient(150deg, ${c}1c 0%, transparent 60%)` }} />
      {/* cursor spotlight */}
      <span aria-hidden style={{
        position: "absolute", inset: 0, zIndex: -1, pointerEvents: "none", opacity: "var(--so, 0)", transition: "opacity .35s",
        background: `radial-gradient(260px circle at var(--mx, 50%) var(--my, 0%), ${c}30, transparent 70%)`,
      }} />
      {/* top glass highlight */}
      <span aria-hidden style={{ position: "absolute", left: 14, right: 14, top: 0, height: 1, zIndex: 0, pointerEvents: "none", background: "linear-gradient(90deg, transparent, rgba(255,255,255,0.55), transparent)" }} />
      {beam && <BorderBeam color={c} />}
      {children}
    </motion.div>
  );
}

/* ---------- Sparkline (draws itself in) ---------- */
export function Sparkline({ data = [], color, height = 28, width = 100 }) {
  const { accent } = useAnalyticsTheme();
  const c = color || accent;
  const id = useRef(`sp${Math.random().toString(36).slice(2, 8)}`).current;
  const pts = data.length > 1 ? data : [0, 0];
  const max = Math.max(...pts, 1), min = Math.min(...pts, 0);
  const rng = max - min || 1;
  const xy = pts.map((v, i) => [(i / (pts.length - 1)) * width, height - 3 - ((v - min) / rng) * (height - 6)]);
  const line = xy.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${width} ${height}`} width="100%" height={height} preserveAspectRatio="none" aria-hidden style={{ display: "block", overflow: "visible" }}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={c} stopOpacity="0.4" /><stop offset="100%" stopColor={c} stopOpacity="0" />
        </linearGradient>
      </defs>
      <motion.path d={`${line} L${width},${height} L0,${height} Z`} fill={`url(#${id})`} initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }} transition={{ delay: 0.5, duration: 0.8 }} />
      <motion.path d={line} fill="none" stroke={c} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke"
        initial={{ pathLength: 0 }} whileInView={{ pathLength: 1 }} viewport={{ once: true }} transition={{ duration: 1.2, ease: "easeOut" }} />
    </svg>
  );
}

/* ---------- StatTile: icon chip + count-up value + label (+ sparkline) ---------- */
export function StatTile({ icon: Icon, color, value, suffix = "", text, label, sub, spark, delay = 0, labelColor, valueColor, style }) {
  const numeric = typeof value === "number" && Number.isFinite(value);
  return (
    <GlassCard accent={color} delay={delay} pad={14} style={{ flex: "1 1 150px", minWidth: 130, ...style }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
        <motion.span
          initial={{ scale: 0, rotate: -30 }} whileInView={{ scale: 1, rotate: 0 }} viewport={{ once: true }}
          transition={{ type: "spring", stiffness: 320, damping: 18, delay: delay + 0.15 }}
          style={{ width: 30, height: 30, borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center", background: `linear-gradient(135deg, ${color}40, ${color}14)`, border: `1px solid ${color}55`, boxShadow: `0 0 18px ${color}40` }}>
          <Icon size={15} color={color} />
        </motion.span>
        {sub && <span style={{ fontSize: 9.5, fontWeight: 800, color: color, background: `${color}1f`, padding: "2px 7px", borderRadius: 999, border: `1px solid ${color}33` }}>{sub}</span>}
      </div>
      <div style={{ fontSize: 24, fontWeight: 900, lineHeight: 1.1, color: valueColor || AN.text, letterSpacing: -0.5, textShadow: `0 0 22px ${color}55` }}>
        {numeric ? <AnCount value={value} suffix={suffix} /> : (text ?? "—")}
      </div>
      <div style={{ fontSize: 10.5, fontWeight: 700, color: labelColor || AN.muted2, marginTop: 3 }}>{label}</div>
      {spark && spark.length > 1 && <div style={{ marginTop: 8 }}><Sparkline data={spark} color={color} /></div>}
    </GlassCard>
  );
}

/* ---------- SectionHead: icon chip + title + a line that draws across ---------- */
export function SectionHead({ icon: Icon, title, color, textColor, right, style }) {
  const { accent } = useAnalyticsTheme();
  const c = color || accent;
  return (
    <motion.div
      initial={{ opacity: 0, x: -14 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true, margin: "0px 0px -20px 0px" }}
      transition={SPRING}
      style={{ display: "flex", alignItems: "center", gap: 9, margin: "26px 0 10px", ...style }}>
      {Icon && (
        <span style={{ width: 26, height: 26, borderRadius: 9, display: "flex", alignItems: "center", justifyContent: "center", background: `${c}26`, border: `1px solid ${c}4d`, boxShadow: `0 0 16px ${c}40` }}>
          <Icon size={13} color={c} />
        </span>
      )}
      <span style={{ fontSize: 13, fontWeight: 900, color: textColor || AN.text, letterSpacing: -0.2 }}>{title}</span>
      <motion.span
        initial={{ scaleX: 0 }} whileInView={{ scaleX: 1 }} viewport={{ once: true }} transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1], delay: 0.15 }}
        style={{ flex: 1, height: 1, transformOrigin: "left", background: `linear-gradient(90deg, ${c}88, transparent)` }} />
      {right}
    </motion.div>
  );
}

/* ---------- LifeScoreHero: gradient ring + orbit dot + score bar ---------- */
export function LifeScoreHero({ score, label, emoji, color, desc, titleColor, descColor, ringColor }) {
  const reduce = useReducedMotion();
  const { accent2 } = useAnalyticsTheme();
  const c = ringColor || color;
  const size = 104, r = 44, circ = 2 * Math.PI * r;
  const gid = useRef(`lsg${Math.random().toString(36).slice(2, 8)}`).current;
  const s = Math.max(0, Math.min(100, Number(score) || 0));
  return (
    <GlassCard accent={c} beam pad={18} radius={22} hover={false} style={{ display: "flex", alignItems: "center", gap: 18, flexWrap: "wrap", marginBottom: 14, boxShadow: `${AN.glassShadow}, 0 18px 50px ${c}26` }}>
      <div style={{ position: "relative", width: size, height: size, flexShrink: 0 }}>
        <motion.span aria-hidden animate={reduce ? undefined : { scale: [1, 1.18, 1], opacity: [0.45, 0.8, 0.45] }} transition={{ duration: 3.4, repeat: Infinity, ease: "easeInOut" }}
          style={{ position: "absolute", inset: -8, borderRadius: "50%", background: `radial-gradient(circle, ${c}55, transparent 68%)`, filter: "blur(6px)" }} />
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ position: "relative" }}>
          <defs>
            <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor={c} /><stop offset="100%" stopColor={accent2} /></linearGradient>
          </defs>
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={AN.track} strokeWidth="8" />
          <motion.circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={`url(#${gid})`} strokeWidth="8" strokeLinecap="round"
            strokeDasharray={circ} initial={{ strokeDashoffset: circ }} animate={{ strokeDashoffset: circ - (circ * s) / 100 }}
            transition={{ duration: 1.6, ease: [0.22, 1, 0.36, 1], delay: 0.2 }} transform={`rotate(-90 ${size / 2} ${size / 2})`}
            style={{ filter: `drop-shadow(0 0 6px ${c})` }} />
        </svg>
        {!reduce && (
          <motion.span aria-hidden animate={{ rotate: 360 }} transition={{ duration: 9, repeat: Infinity, ease: "linear" }}
            style={{ position: "absolute", inset: 0 }}>
            <span style={{ position: "absolute", top: 2, left: "50%", marginLeft: -3, width: 6, height: 6, borderRadius: "50%", background: "#fff", boxShadow: `0 0 10px 2px ${c}` }} />
          </motion.span>
        )}
        <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
          <span style={{ fontSize: 30, fontWeight: 900, lineHeight: 1, color: AN.text, textShadow: `0 0 18px ${c}88` }}><AnCount value={s} duration={1.4} /></span>
          <span style={{ fontSize: 9.5, fontWeight: 800, color: AN.muted2, marginTop: 2 }}>/ 100</span>
        </div>
      </div>
      <div style={{ flex: 1, minWidth: 170 }}>
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3, ...SPRING }}
          style={{ fontSize: 20, fontWeight: 900, letterSpacing: -0.4, color: titleColor || AN.text }}>
          <motion.span style={{ display: "inline-block" }} animate={reduce ? undefined : { rotate: [0, -10, 10, 0] }} transition={{ duration: 2.4, repeat: Infinity, repeatDelay: 2 }}>{emoji}</motion.span>{" "}
          <span style={{ background: `linear-gradient(90deg, ${titleColor || "currentColor"}, ${c}, ${titleColor || "currentColor"})`, backgroundSize: "200% 100%", WebkitBackgroundClip: "text", backgroundClip: "text", WebkitTextFillColor: "transparent", animation: "anShimmer 6s linear infinite" }}>{label}</span>
        </motion.div>
        <div style={{ fontSize: 11, color: descColor || AN.muted2, marginTop: 3, lineHeight: 1.45 }}>{desc}</div>
        <div style={{ marginTop: 11, height: 7, borderRadius: 999, background: AN.track, overflow: "hidden", position: "relative" }}>
          <motion.div initial={{ width: 0 }} animate={{ width: `${s}%` }} transition={{ duration: 1.5, ease: [0.22, 1, 0.36, 1], delay: 0.3 }}
            style={{ height: "100%", borderRadius: 999, background: `linear-gradient(90deg, ${c}, ${accent2})`, boxShadow: `0 0 12px ${c}` }} />
        </div>
      </div>
    </GlassCard>
  );
}

/* ---------- PaletteMenu: accent color manager popover ---------- */
export function PaletteMenu() {
  const { dark, accent, paletteId, setPalette, customHex, setCustom } = useAnalyticsTheme();
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  useEffect(() => {
    if (!open) return;
    const h = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    document.addEventListener("pointerdown", h);
    return () => document.removeEventListener("pointerdown", h);
  }, [open]);
  return (
    <div ref={box} style={{ position: "relative", marginRight: 6 }}>
      <motion.button whileHover={{ scale: 1.08 }} whileTap={{ scale: 0.92 }} onClick={() => setOpen((o) => !o)} aria-label="Accent colors" title="Accent colors"
        style={{ width: 28, height: 28, borderRadius: "50%", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", border: `1px solid ${AN.glassBorder}`, background: AN.glass, backdropFilter: "blur(10px)", boxShadow: `0 0 14px ${accent}55` }}>
        <Palette size={13} color={accent} />
      </motion.button>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ opacity: 0, y: -8, scale: 0.94 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -8, scale: 0.94 }} transition={{ type: "spring", stiffness: 380, damping: 28 }}
            style={{ position: "absolute", right: 0, top: 36, zIndex: 20, width: 210, padding: 12, borderRadius: 16, transformOrigin: "top right",
              background: dark ? "rgba(20,24,34,0.82)" : "rgba(255,255,255,0.86)", backdropFilter: "blur(26px) saturate(180%)", WebkitBackdropFilter: "blur(26px) saturate(180%)",
              border: `1px solid ${AN.glassBorder}`, boxShadow: "0 18px 48px rgba(0,0,0,0.35)" }}>
            <div style={{ fontSize: 10.5, fontWeight: 900, color: AN.text, marginBottom: 8 }}>Accent color</div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 7 }}>
              {PALETTES.map((pl) => {
                const on = paletteId === pl.id;
                return (
                  <motion.button key={pl.id} whileHover={{ y: -2 }} whileTap={{ scale: 0.94 }} onClick={() => setPalette(pl.id)}
                    style={{ cursor: "pointer", padding: 6, borderRadius: 11, display: "flex", flexDirection: "column", alignItems: "center", gap: 4, background: on ? `${pl.a}22` : "transparent", border: `1px solid ${on ? pl.a : AN.line}` }}>
                    <span style={{ width: 24, height: 24, borderRadius: "50%", background: `linear-gradient(135deg, ${pl.a}, ${pl.b})`, boxShadow: `0 0 12px ${pl.a}66`, display: "flex", alignItems: "center", justifyContent: "center" }}>
                      {on && <Check size={12} color="#111" strokeWidth={3} />}
                    </span>
                    <span style={{ fontSize: 9, fontWeight: 800, color: AN.text2 }}>{pl.name}</span>
                  </motion.button>
                );
              })}
            </div>
            <label style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 10, fontSize: 10, fontWeight: 800, color: AN.text2, cursor: "pointer" }}>
              <input type="color" value={isHex(customHex) ? customHex : accent} onChange={(e) => setCustom(e.target.value)}
                style={{ width: 28, height: 22, border: "none", background: "none", padding: 0, cursor: "pointer" }} />
              Custom color
            </label>
            <div style={{ fontSize: 8.5, color: AN.faint, marginTop: 6, lineHeight: 1.4 }}>Per-element colors still live in Settings → Theme → Analytics.</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* keyframes needed in BOTH light and dark (Decor only mounts in dark) */
export function AnalyticsStyles() {
  return (
    <style>{`
      @keyframes anShimmer{from{background-position:200% 0}to{background-position:-200% 0}}
      @keyframes anBeam{to{--an-beam:360deg}}
      @property --an-beam{syntax:'<angle>';inherits:false;initial-value:0deg}
      @keyframes anPulse{0%,100%{opacity:.55}50%{opacity:1}}
      @media (prefers-reduced-motion:reduce){*{animation-duration:.01ms!important}}
    `}</style>
  );
}
