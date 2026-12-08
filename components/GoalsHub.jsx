"use client";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence, LayoutGroup, animate, useReducedMotion } from "framer-motion";
import VanillaTilt from "vanilla-tilt";
import {
  ResponsiveContainer, BarChart, Bar, Cell, XAxis, YAxis, Tooltip, CartesianGrid,
  ComposedChart, Area, Line, RadarChart, PolarGrid, PolarAngleAxis, Radar,
} from "recharts";
import {
  Target, Flame, Trophy, TrendingUp, TrendingDown, Minus, CalendarCheck, Sparkles, ChevronRight,
  ListChecks, Zap, BarChart3, ShieldCheck, Layers, CalendarDays, LayoutGrid, Star, Flag, Activity, X,
} from "lucide-react";

/* GOALS TAB — full upgrade (desktop sidebar → Goals).
   Same data as before, nothing new in state: everything is derived from
   dailyGoals / extryGoals / completionHistory / widgetHistory / dailyLogs / streak.
   The Daily + Extry checklists are still the REAL live widgets (every tick, subtask,
   emoji, streak toggle keeps saving through the existing handlers) — they just sit in
   animated frames now. Big Goals + Life Rules get a new board UI.
   Motion: framer-motion (springs, layoutId pill, stagger), vanilla-tilt (3D card tilt),
   recharts (animated charts), SVG path-draw (lottie-style flame / rings). No new deps. */

export const ACC = "#fca311";
export const ACC2 = "#ffd166";
export const INK = "#252422";
export const GREEN = "#2fa36b";
export const BLUE = "#3b8fd1";
export const ROSE = "#e0556b";
export const TRACK = "rgba(37,36,34,0.12)";
export const EASE = [0.22, 1, 0.36, 1];

export const pad2 = (n) => String(n).padStart(2, "0");
export const isoOf = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
export const len = (l) => (Array.isArray(l) ? l.length : 0);
const countDone = (l) => (Array.isArray(l) ? l.filter((g) => g && g.done).length : 0);
export const clampPct = (v) => Math.max(0, Math.min(100, Number.isFinite(v) ? v : 0));
export const niceDate = (iso) => new Date(iso + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short" });
export const DOW = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
export const dowIdx = (d) => (d.getDay() + 6) % 7; // Monday = 0

/* ------------------------------------------------------------------ hooks */

export function useCountUp(value, { duration = 0.9, decimals = 0, reduce = false } = {}) {
  const [shown, setShown] = useState(reduce ? value : 0);
  const prev = useRef(reduce ? value : 0);
  useEffect(() => {
    if (reduce) { setShown(value); prev.current = value; return; }
    const ctl = animate(prev.current, value, {
      duration, ease: EASE,
      onUpdate: (v) => setShown(v),
      onComplete: () => { prev.current = value; },
    });
    return () => { prev.current = value; ctl.stop(); };
  }, [value, duration, reduce]);
  return decimals ? shown.toFixed(decimals) : Math.round(shown);
}

export function Count({ value, suffix = "", decimals = 0, reduce }) {
  const v = useCountUp(value, { decimals, reduce });
  return <>{v}{suffix}</>;
}

/* vanilla-tilt on an inner wrapper (never on the framer element — they'd fight over transform). */
export function Tilt({ children, style, max = 6, glare = true, disabled = false }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || disabled) return undefined;
    try { if (window.matchMedia("(pointer: coarse)").matches) return undefined; } catch (e) { /* assume mouse */ }
    try {
      VanillaTilt.init(el, { max, speed: 450, scale: 1.015, glare, "max-glare": 0.16, perspective: 900, gyroscope: false });
    } catch (e) { /* tilt is decoration only */ }
    return () => { try { el.vanillaTilt && el.vanillaTilt.destroy(); } catch (e) { /* ignore */ } };
  }, [max, glare, disabled]);
  return <div ref={ref} style={{ transformStyle: "preserve-3d", height: "100%", ...style }}>{children}</div>;
}

/* ------------------------------------------------------------ small visuals */

export function FlameIcon({ size = 18, live = true, reduce }) {
  const gid = "fl" + useId().replace(/:/g, "");
  return (
    <motion.svg
      width={size} height={size} viewBox="0 0 24 24" aria-hidden
      style={{ transformOrigin: "50% 90%", overflow: "visible" }}
      animate={live && !reduce ? { scaleY: [1, 1.1, 0.95, 1.07, 1], rotate: [-3, 2, -2, 3, -3] } : undefined}
      transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut" }}
    >
      <defs>
        <linearGradient id={gid} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#ff5a1f" /><stop offset="0.6" stopColor={ACC} /><stop offset="1" stopColor={ACC2} />
        </linearGradient>
      </defs>
      <path d="M12 2c.9 4 5 5.2 5 10.2a5 5 0 0 1-10 0c0-2.1 1-3.4 2.2-4.4.1 2 .9 3 2 3.2C10.6 7.6 10.8 4.6 12 2z" fill={`url(#${gid})`} />
    </motion.svg>
  );
}

export function Ring({ size = 150, stroke = 13, pct = 0, from = ACC, to = ACC2, delay = 0, children }) {
  const gid = "rg" + useId().replace(/:/g, "");
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div style={{ position: "relative", width: size, height: size, flexShrink: 0 }}>
      <svg width={size} height={size} style={{ transform: "rotate(-90deg)", overflow: "visible" }}>
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={from} /><stop offset="1" stopColor={to} /></linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={TRACK} strokeWidth={stroke} />
        <motion.circle
          cx={size / 2} cy={size / 2} r={r} fill="none" stroke={`url(#${gid})`} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c * (1 - clampPct(pct) / 100) }}
          transition={{ duration: 1.3, delay, ease: EASE }}
          style={{ filter: `drop-shadow(0 0 6px ${from}66)` }}
        />
      </svg>
      <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column", textAlign: "center" }}>{children}</div>
    </div>
  );
}

/* Lottie-style burst when today's ring hits 100%. */
function Burst({ fireKey }) {
  const bits = useMemo(() => Array.from({ length: 16 }, (_, i) => {
    const a = (i / 16) * Math.PI * 2;
    return { x: Math.cos(a) * (70 + (i % 3) * 14), y: Math.sin(a) * (70 + (i % 3) * 14), c: [ACC, ACC2, GREEN, BLUE][i % 4], s: 5 + (i % 3) * 2 };
  }), []);
  return (
    <AnimatePresence>
      {fireKey > 0 && (
        <motion.div key={fireKey} style={{ position: "absolute", inset: 0, pointerEvents: "none" }} initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ duration: 1.4, delay: 0.5 }}>
          {bits.map((b, i) => (
            <motion.i
              key={i}
              style={{ position: "absolute", left: "50%", top: "50%", width: b.s, height: b.s, borderRadius: i % 2 ? 2 : 99, background: b.c, marginLeft: -b.s / 2, marginTop: -b.s / 2 }}
              initial={{ x: 0, y: 0, scale: 0 }} animate={{ x: b.x, y: b.y, scale: [0, 1.4, 0.6], rotate: 180 }}
              transition={{ duration: 1.1, ease: "easeOut" }}
            />
          ))}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function Spark({ values = [], color = ACC, w = 96, h = 30 }) {
  if (values.length < 2) return null;
  const max = Math.max(100, ...values);
  const pts = values.map((v, i) => [(i / (values.length - 1)) * w, h - 3 - (clampPct(v) / max) * (h - 6)]);
  const d = pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(" ");
  const last = pts[pts.length - 1];
  return (
    <svg width={w} height={h} style={{ overflow: "visible", display: "block" }} aria-hidden>
      <motion.path d={d} fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.2, ease: EASE, delay: 0.3 }} />
      <motion.circle cx={last[0]} cy={last[1]} r={3} fill={color} initial={{ scale: 0 }} animate={{ scale: [0, 1.6, 1] }} transition={{ delay: 1.3, duration: 0.5 }} />
    </svg>
  );
}

/* ------------------------------------------------------------------- data */

function useGoalsModel(state) {
  return useMemo(() => {
    const now = new Date();
    const today = isoOf(now);
    const ch = state.completionHistory || {};
    const wh = state.widgetHistory || {};
    const logs = state.dailyLogs || {};

    const dAll = len(state.dailyGoals), eAll = len(state.extryGoals);
    const dDone = countDone(state.dailyGoals), eDone = countDone(state.extryGoals);
    const liveTotal = dAll + eAll ? ((dDone + eDone) / (dAll + eAll)) * 100 : 0;
    const liveD = dAll ? (dDone / dAll) * 100 : 0;
    const liveE = eAll ? (eDone / eAll) * 100 : 0;

    const days = [];
    for (let i = 111; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const iso = isoOf(d);
      const isToday = iso === today;
      days.push({
        iso, date: d, dow: dowIdx(d), label: `${d.getDate()}/${d.getMonth() + 1}`, isToday,
        total: clampPct(isToday ? liveTotal : ch[iso] || 0),
        daily: clampPct(isToday ? liveD : wh.dailyGoals?.[iso] || 0),
        extry: clampPct(isToday ? liveE : wh.extryGoals?.[iso] || 0),
        has: isToday ? dAll + eAll > 0 : ch[iso] !== undefined,
      });
    }
    const d14 = days.slice(-14);
    const d30 = days.slice(-30);
    const ma = d30.map((d, i) => {
      const win = d30.slice(Math.max(0, i - 6), i + 1);
      return Math.round(win.reduce((s, x) => s + x.total, 0) / win.length);
    });
    const trend = d30.map((d, i) => ({ label: d.label, daily: Math.round(d.daily), extry: Math.round(d.extry), avg: ma[i] }));

    const avg = (arr) => (arr.length ? arr.reduce((s, x) => s + x.total, 0) / arr.length : 0);
    const thisWeek = avg(days.slice(-7));
    const lastWeek = avg(days.slice(-14, -7));
    const delta = Math.round(thisWeek - lastWeek);
    const perfect = d30.filter((d) => d.total >= 100).length;
    const best = d30.reduce((b, d) => (d.total > (b?.total ?? -1) ? d : b), null);

    const firstIdx = days.findIndex((d) => d.has);
    const span = firstIdx < 0 ? [] : days.slice(Math.max(firstIdx, 112 - 84));
    const sums = Array(7).fill(0), cnt = Array(7).fill(0);
    span.forEach((d) => { sums[d.dow] += d.total; cnt[d.dow] += 1; });
    const weekday = DOW.map((name, i) => ({ day: name, score: cnt[i] ? Math.round(sums[i] / cnt[i]) : 0 }));
    const bestDow = weekday.reduce((b, w) => (w.score > b.score ? w : b), weekday[0]);

    const momentum = [];
    [["daily", state.dailyGoals], ["extry", state.extryGoals]].forEach(([k, list]) => {
      (list || []).forEach((g) => {
        if (!g) return;
        const hit = (iso, isToday) => (isToday ? !!g.done : (logs[iso]?.completedGoals?.[k] || []).some((x) => x.id === g.id));
        let streak = 0;
        for (let i = 0; i < 112; i++) {
          const dd = days[111 - i];
          if (hit(dd.iso, dd.isToday)) streak++; else if (i === 0) continue; else break;
        }
        const hits = d30.filter((dd) => hit(dd.iso, dd.isToday)).length;
        momentum.push({ id: g.id, text: g.text || g.title || "Untitled", kind: k, streak, hits, pct: Math.round((hits / 30) * 100), done: !!g.done });
      });
    });
    momentum.sort((a, b) => b.streak - a.streak || b.hits - a.hits);

    return {
      today, dAll, eAll, dDone, eDone, liveTotal, liveD, liveE, days, d14, d30, trend,
      thisWeek, lastWeek, delta, perfect, best, weekday, bestDow, momentum,
      avg30: Math.round(avg(d30)),
    };
  }, [state.dailyGoals, state.extryGoals, state.completionHistory, state.widgetHistory, state.dailyLogs]);
}

/* ---------------------------------------------------------- shared surfaces */

export function Surface({ panelStyle, children, style, delay = 0, accent = ACC, shine = true }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 18, scale: 0.985 }} animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.55, ease: EASE, delay }}
      style={{ ...panelStyle, color: INK, borderRadius: 24, position: "relative", overflow: "hidden", minWidth: 0, ...style }}
    >
      <span aria-hidden style={{ position: "absolute", left: 0, right: 0, top: 0, height: 3, background: `linear-gradient(90deg, transparent, ${accent}, transparent)`, opacity: 0.85 }} />
      {shine && (
        <motion.span
          aria-hidden
          style={{ position: "absolute", top: 0, bottom: 0, width: "30%", background: "linear-gradient(100deg, transparent, rgba(255,255,255,0.35), transparent)", pointerEvents: "none" }}
          initial={{ left: "-40%" }} animate={{ left: "130%" }} transition={{ duration: 1.6, ease: "easeInOut", delay: delay + 0.3 }}
        />
      )}
      {children}
    </motion.div>
  );
}

export function Switcher({ items, value, onChange, idPrefix }) {
  return (
    <LayoutGroup id={idPrefix}>
      <div role="tablist" style={{ display: "inline-flex", gap: 2, padding: 3, borderRadius: 999, background: "rgba(37,36,34,0.08)", flexWrap: "wrap" }}>
        {items.map((it) => {
          const on = it.id === value;
          const Ico = it.icon;
          return (
            <button
              key={it.id} role="tab" aria-selected={on} type="button" onClick={() => onChange(it.id)}
              style={{ position: "relative", border: 0, background: "transparent", cursor: "pointer", padding: "6px 11px", borderRadius: 999, fontSize: 11.5, fontWeight: 800, color: on ? "#fff" : INK, display: "inline-flex", alignItems: "center", gap: 5 }}
            >
              {on && <motion.span layoutId="pill" transition={{ type: "spring", stiffness: 420, damping: 32 }} style={{ position: "absolute", inset: 0, borderRadius: 999, background: INK, boxShadow: "0 4px 12px rgba(0,0,0,0.25)" }} />}
              <span style={{ position: "relative", zIndex: 1, display: "inline-flex", alignItems: "center", gap: 5, color: on ? "#fff" : INK }}>{Ico ? <Ico size={12} /> : null}{it.label}</span>
            </button>
          );
        })}
      </div>
    </LayoutGroup>
  );
}

/* ------------------------------------------------------------------- hero */

function Hero({ m, state, panelStyle, reduce }) {
  const pct = Math.round(m.liveTotal);
  const [burst, setBurst] = useState(0);
  const prev = useRef(pct);
  useEffect(() => {
    if (prev.current < 100 && pct >= 100 && m.dAll + m.eAll > 0) setBurst((b) => b + 1);
    prev.current = pct;
  }, [pct, m.dAll, m.eAll]);
  const done = m.dDone + m.eDone, all = m.dAll + m.eAll;
  const hour = new Date().getHours();
  const hello = hour < 5 ? "Late night grind" : hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : hour < 21 ? "Good evening" : "Wind down";
  const full = pct >= 100 && all > 0;
  const bar = (label, p, color, delay) => (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, fontWeight: 800, marginBottom: 4 }}>
        <span>{label}</span><span style={{ opacity: 0.7 }}><Count value={Math.round(p)} suffix="%" reduce={reduce} /></span>
      </div>
      <div style={{ height: 8, borderRadius: 99, background: TRACK, overflow: "hidden" }}>
        <motion.div initial={{ width: 0 }} animate={{ width: `${clampPct(p)}%` }} transition={{ duration: 1, ease: EASE, delay }} style={{ height: "100%", borderRadius: 99, background: `linear-gradient(90deg, ${color}, ${color}bb)` }} />
      </div>
    </div>
  );
  return (
    <Surface panelStyle={panelStyle} style={{ padding: 18, display: "flex", gap: 18, alignItems: "center", flexWrap: "wrap" }} accent={full ? GREEN : ACC}>
      <div style={{ position: "relative" }}>
        <Ring size={150} pct={pct} from={full ? GREEN : ACC} to={full ? "#7be0a8" : ACC2}>
          <div style={{ fontSize: 34, fontWeight: 900, letterSpacing: -1.2, lineHeight: 1 }}><Count value={pct} suffix="%" reduce={reduce} /></div>
          <div style={{ fontSize: 10.5, fontWeight: 800, opacity: 0.6, marginTop: 3 }}>today</div>
        </Ring>
        <Burst fireKey={burst} />
      </div>
      <div style={{ flex: 1, minWidth: 190, display: "flex", flexDirection: "column", gap: 10 }}>
        <div>
          <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: 0.6, textTransform: "uppercase", opacity: 0.55 }}>{hello}</div>
          <div style={{ fontSize: 21, fontWeight: 900, letterSpacing: -0.5, lineHeight: 1.2, marginTop: 2 }}>
            <Count value={done} reduce={reduce} /> of {all} goals done
          </div>
          <div style={{ fontSize: 12, opacity: 0.65, marginTop: 3 }}>
            {all === 0 ? "Add your first goal below." : full ? "Perfect day. Everything is checked off." : `${all - done} to go. Small steps, every day.`}
          </div>
        </div>
        {bar("Daily Goals", m.liveD, ACC, 0.2)}
        {bar("Extry Goals", m.liveE, BLUE, 0.35)}
        <div style={{ display: "inline-flex", alignItems: "center", gap: 7, alignSelf: "flex-start", padding: "5px 12px 5px 9px", borderRadius: 999, background: "rgba(252,163,17,0.16)", fontSize: 12, fontWeight: 900 }}>
          <FlameIcon size={18} live={(state.streak || 0) > 0} reduce={reduce} />
          <Count value={state.streak || 0} reduce={reduce} /> day streak
        </div>
      </div>
    </Surface>
  );
}

/* ------------------------------------------------------------- stat tiles */

export function StatTile({ label, value, hint, icon: Icon, color, spark, delay, panelStyle, reduce, suffix }) {
  return (
    <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: EASE, delay }} style={{ minWidth: 0 }}>
      <Tilt style={{ borderRadius: 20 }}>
        <div style={{ ...panelStyle, color: INK, borderRadius: 20, padding: "12px 14px", height: "100%", boxSizing: "border-box", position: "relative", overflow: "hidden" }}>
          <span aria-hidden style={{ position: "absolute", right: -18, top: -18, width: 70, height: 70, borderRadius: "50%", background: `${color}22`, filter: "blur(2px)" }} />
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", transform: "translateZ(20px)" }}>
            <span style={{ fontSize: 11, fontWeight: 800, opacity: 0.65 }}>{label}</span>
            <motion.span animate={reduce ? undefined : { y: [0, -2, 0] }} transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut", delay }} style={{ color, display: "inline-flex" }}><Icon size={15} /></motion.span>
          </div>
          <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 8, marginTop: 4, transform: "translateZ(30px)" }}>
            <div>
              <div style={{ fontSize: 26, fontWeight: 900, letterSpacing: -0.8, lineHeight: 1.1 }}>
                {typeof value === "number" ? <Count value={value} suffix={suffix} reduce={reduce} /> : value}
              </div>
              <div style={{ fontSize: 10.5, opacity: 0.6, marginTop: 2 }}>{hint}</div>
            </div>
            {spark ? <Spark values={spark} color={color} /> : null}
          </div>
        </div>
      </Tilt>
    </motion.div>
  );
}

/* --------------------------------------------------------------- insights */

export function Insight({ icon: Icon, label, value, sub, color, delay, panelStyle, reduce }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, ease: EASE, delay }}
      whileHover={{ y: -3 }}
      style={{ ...panelStyle, color: INK, borderRadius: 18, padding: "11px 13px", display: "flex", alignItems: "center", gap: 11, minWidth: 0 }}
    >
      <motion.span
        animate={reduce ? undefined : { rotate: [0, -8, 8, 0] }} transition={{ duration: 3.2, repeat: Infinity, repeatDelay: 2.5, delay }}
        style={{ width: 36, height: 36, borderRadius: 12, background: `${color}22`, color, display: "inline-flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}
      ><Icon size={18} /></motion.span>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: 10.5, fontWeight: 800, opacity: 0.6 }}>{label}</div>
        <div style={{ fontSize: 17, fontWeight: 900, letterSpacing: -0.4, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{value}</div>
        <div style={{ fontSize: 10.5, opacity: 0.6, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{sub}</div>
      </div>
    </motion.div>
  );
}

/* -------------------------------------------------------------- analytics */

const VIEWS = [
  { id: "bars", label: "14 days", icon: BarChart3 },
  { id: "trend", label: "Trends", icon: Activity },
  { id: "heat", label: "Heatmap", icon: LayoutGrid },
  { id: "week", label: "Weekdays", icon: CalendarDays },
  { id: "streaks", label: "Streaks", icon: Flame },
  { id: "balance", label: "Balance", icon: Layers },
];
const VIEW_META = {
  bars: ["Goal completion, last 14 days", "Share of daily + extry goals finished each day"],
  trend: ["30-day trend", "Daily vs Extry completion with a 7-day moving average"],
  heat: ["Consistency heatmap", "Last 16 weeks. Darker means more goals done"],
  week: ["Best weekdays", "Average completion by day of the week"],
  streaks: ["Goal streaks", "Which goals you keep alive, longest first"],
  balance: ["Balance", "Today and the weekly average, side by side"],
};

export const tipStyle = { fontSize: 11, borderRadius: 10, border: "none", boxShadow: "0 6px 18px rgba(0,0,0,0.2)" };

export function BarsView({ m }) {
  const data = m.d14.map((d) => ({ label: d.label, done: Math.round(d.total), left: 100 - Math.round(d.total), today: d.isToday }));
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} margin={{ top: 6, right: 4, bottom: 0, left: -18 }} barCategoryGap="20%">
        <defs>
          <linearGradient id="gh-bar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={ACC} /><stop offset="1" stopColor="#c97a00" /></linearGradient>
        </defs>
        <CartesianGrid stroke="rgba(128,128,128,0.18)" vertical={false} />
        <XAxis dataKey="label" tick={{ fontSize: 9 }} interval={1} axisLine={false} tickLine={false} />
        <YAxis tick={{ fontSize: 9 }} axisLine={false} tickLine={false} domain={[0, 100]} width={44} />
        <Tooltip cursor={{ fill: "rgba(128,128,128,0.12)" }} contentStyle={tipStyle} formatter={(v, n) => [`${v}%`, n]} />
        <Bar dataKey="done" name="Done" stackId="s" animationDuration={1100} animationBegin={150} animationEasing="ease-out">
          {data.map((d, i) => <Cell key={i} fill={d.today ? "url(#gh-bar)" : INK} fillOpacity={d.today ? 1 : 0.88} />)}
        </Bar>
        <Bar dataKey="left" name="Left" stackId="s" fill="#d7d3cc" radius={[6, 6, 0, 0]} animationDuration={900} animationBegin={500} animationEasing="ease-out" />
      </BarChart>
    </ResponsiveContainer>
  );
}

/* ------------------------------------------------------------------
   GOALS → "14 days" chart (this update)
   Custom chart (no recharts) so every bit of motion is transform/opacity only:
     • gridlines draw in left→right, bars rise from the baseline with a 45ms stagger
       (strong ease-out, 800ms — a once-per-view reveal, so it may be a little slower)
     • today's bar is the state indicator: orange, soft breathing glow + a slow sheen
     • bars are CSS *transitions*, so when today's % changes (you tick a goal) the bar
       slides from where it is instead of restarting
     • hover/focus: column band + bar widen, the others dim, tooltip springs up with
       the day's Done %, Daily % and Extry %; hover is gated to real pointers, tap/keyboard
       focus shows the same tooltip
     • the dashed average line draws in after the bars land
     • prefers-reduced-motion: final state immediately, only opacity fades remain
   ------------------------------------------------------------------ */
const GHB_CSS = `
.ghb{--ease-out:cubic-bezier(.23,1,.32,1);position:relative;height:100%;display:grid;grid-template-columns:34px 1fr;grid-template-rows:1fr 20px;padding-top:10px;box-sizing:border-box}
.ghb-y{grid-column:1;grid-row:1;position:relative;font-size:9px;font-weight:600;opacity:.6}
.ghb-y span{position:absolute;right:8px;transform:translateY(50%);font-variant-numeric:tabular-nums}
.ghb-plot{grid-column:2;grid-row:1;position:relative;min-width:0}
.ghb-grid{position:absolute;left:0;right:0;height:1px;background:rgba(128,128,128,.22);transform:scaleX(0);transform-origin:left center;transition:transform .8s var(--ease-out) var(--gd,0ms)}
.ghb.on .ghb-grid{transform:scaleX(1)}
.ghb-cols{position:absolute;inset:0;display:grid;grid-template-columns:repeat(14,1fr)}
.ghb-col{position:relative;display:flex;justify-content:center;outline:none;cursor:default;-webkit-tap-highlight-color:transparent}
.ghb-band{position:absolute;inset:0 2px;border-radius:9px;background:rgba(128,128,128,.13);opacity:0;transition:opacity .16s ease-out}
.ghb-bar{position:relative;width:64%;height:100%;border-radius:7px 7px 0 0;overflow:hidden;background:#d7d3cc;opacity:0;transform-origin:50% 100%;transition:opacity .45s ease-out var(--d,0ms),transform .2s var(--ease-out)}
.ghb.on .ghb-bar{opacity:1}
.ghb-fill{position:absolute;inset:0;border-radius:7px 7px 0 0;background:${INK};opacity:.9;transform:translateY(100%);transition:transform .8s var(--ease-out) var(--fd,0ms);will-change:transform}
.ghb-fill.today{background:linear-gradient(180deg,${ACC},#c97a00);opacity:1}
.ghb-fill.today::after{content:"";position:absolute;left:0;right:0;top:0;height:46%;background:linear-gradient(180deg,rgba(255,255,255,0),rgba(255,255,255,.5),rgba(255,255,255,0));transform:translateY(-130%);animation:ghbSheen 4.8s ease-in-out 2s infinite;will-change:transform}
.ghb-glow{position:absolute;left:-2px;right:-2px;bottom:0;height:70%;border-radius:10px 10px 0 0;background:radial-gradient(ellipse at 50% 100%,rgba(252,163,17,.55),rgba(252,163,17,0) 70%);opacity:0;pointer-events:none}
.ghb.on .ghb-glow{animation:ghbGlow 2.8s ease-in-out 1.1s infinite alternate}
.ghb-x{grid-column:2;grid-row:2;display:grid;grid-template-columns:repeat(14,1fr);font-size:9px;font-weight:600;opacity:.62}
.ghb-x span{text-align:center;white-space:nowrap;padding-top:6px;opacity:0;transition:opacity .4s ease-out var(--d,0ms)}
.ghb.on .ghb-x span{opacity:1}
.ghb-x span.today{color:#c97a00;font-weight:900;opacity:1}
.ghb-avg{position:absolute;left:0;right:0;height:0;border-top:1.5px dashed currentColor;opacity:.42;transform:scaleX(0);transform-origin:left center;transition:transform 1s var(--ease-out) 1s;pointer-events:none}
.ghb.on .ghb-avg{transform:scaleX(1)}
.ghb-chip{position:absolute;right:0;font-size:9px;font-weight:800;padding:2px 7px;border-radius:999px;background:rgba(128,128,128,.2);transform:translateY(calc(-100% - 4px));opacity:0;transition:opacity .4s ease-out 1.5s;pointer-events:none;white-space:nowrap}
.ghb.on .ghb-chip{opacity:1}
.ghb-tip{position:absolute;top:4px;left:50%;z-index:6;min-width:104px;padding:8px 10px;border-radius:11px;background:${INK};color:#fffcf2;box-shadow:0 10px 26px rgba(0,0,0,.28);pointer-events:none;opacity:0;transform:translate(-50%,6px) scale(.96);transform-origin:50% 100%;transition:opacity .14s ease-out,transform .2s var(--ease-out)}
.ghb-tip.l{left:0;transform:translate(0,6px) scale(.96);transform-origin:0 100%}
.ghb-tip.r{left:auto;right:0;transform:translate(0,6px) scale(.96);transform-origin:100% 100%}
.ghb-tip .d{font-size:9.5px;font-weight:700;opacity:.7;display:flex;align-items:center;gap:6px}
.ghb-tip .d i{font-style:normal;font-size:8px;font-weight:900;padding:1px 6px;border-radius:999px;background:${ACC};color:${INK}}
.ghb-tip .v{font-size:19px;font-weight:900;line-height:1.15;margin-top:2px;font-variant-numeric:tabular-nums}
.ghb-tip .s{font-size:9.5px;opacity:.72;margin-top:2px;white-space:nowrap}
.ghb-col:focus-visible .ghb-band,.ghb-col:focus .ghb-band{opacity:1}
.ghb-col:focus .ghb-tip,.ghb-col:focus-visible .ghb-tip{opacity:1;transform:translate(-50%,0) scale(1)}
.ghb-col:focus .ghb-tip.l,.ghb-col:focus-visible .ghb-tip.l,.ghb-col:focus .ghb-tip.r,.ghb-col:focus-visible .ghb-tip.r{transform:translate(0,0) scale(1)}
@media (hover:hover) and (pointer:fine){
  .ghb-cols:hover .ghb-col:not(:hover) .ghb-bar{opacity:.5}
  .ghb-col:hover .ghb-band{opacity:1}
  .ghb-col:hover .ghb-bar{transform:scaleX(1.12)}
  .ghb-col:hover .ghb-tip{opacity:1;transform:translate(-50%,0) scale(1)}
  .ghb-col:hover .ghb-tip.l,.ghb-col:hover .ghb-tip.r{transform:translate(0,0) scale(1)}
}
@keyframes ghbGlow{from{opacity:.25}to{opacity:.85}}
@keyframes ghbSheen{0%{transform:translateY(-130%)}34%,100%{transform:translateY(340%)}}
@media (prefers-reduced-motion:reduce){
  .ghb *{animation:none!important}
  .ghb-fill,.ghb-grid,.ghb-avg{transition:opacity .25s linear!important;transform:none!important}
  .ghb-glow{opacity:.45!important}
}
`;

export function GoalsBarsChart({ m, reduce }) {
  const days = m.d14;
  const [ready, setReady] = useState(!!reduce);
  const [intro, setIntro] = useState(!reduce);
  useEffect(() => {
    if (reduce) { setReady(true); setIntro(false); return; }
    let r2 = 0;
    const r1 = requestAnimationFrame(() => { r2 = requestAnimationFrame(() => setReady(true)); });
    const t = setTimeout(() => setIntro(false), 2000);
    return () => { cancelAnimationFrame(r1); cancelAnimationFrame(r2); clearTimeout(t); };
  }, [reduce]);

  const vals = days.map((d) => Math.round(clampPct(d.total)));
  const avg = Math.round(vals.reduce((a, b) => a + b, 0) / (vals.length || 1));
  const TICKS = [0, 25, 50, 75, 100];

  return (
    <div className={`ghb${ready ? " on" : ""}`} role="group" aria-label={`Goal completion over the last 14 days, average ${avg} percent`}>
      <style>{GHB_CSS}</style>
      <div className="ghb-y" aria-hidden="true">
        {TICKS.map((t) => <span key={t} style={{ bottom: `${t}%` }}>{t}</span>)}
      </div>
      <div className="ghb-plot">
        {TICKS.map((t, i) => (
          <div key={t} className="ghb-grid" aria-hidden="true" style={{ bottom: `${t}%`, "--gd": intro ? `${i * 70}ms` : "0ms" }} />
        ))}
        {avg >= 4 && (
          <div aria-hidden="true">
            <div className="ghb-avg" style={{ bottom: `${avg}%` }} />
            <div className="ghb-chip" style={{ bottom: `${avg}%` }}>avg {avg}%</div>
          </div>
        )}
        <div className="ghb-cols">
          {days.map((d, i) => {
            const v = vals[i];
            const edge = i <= 1 ? " l" : i >= 12 ? " r" : "";
            const note = d.has || d.isToday ? `Daily ${Math.round(d.daily)}% · Extry ${Math.round(d.extry)}%` : "No goals logged";
            return (
              <div
                key={d.iso} className="ghb-col" tabIndex={0} role="img"
                aria-label={`${niceDate(d.iso)}${d.isToday ? " (today)" : ""}: ${v} percent of goals done`}
                style={{ "--d": intro ? `${i * 30}ms` : "0ms", "--fd": intro ? `${180 + i * 45}ms` : "0ms" }}
              >
                <div className="ghb-band" />
                {d.isToday && <div className="ghb-glow" style={{ height: `${Math.min(100, v + 18)}%` }} />}
                <div className="ghb-bar">
                  <div className={`ghb-fill${d.isToday ? " today" : ""}`} style={{ transform: ready ? `translateY(${100 - v}%)` : "translateY(100%)" }} />
                </div>
                <div className={`ghb-tip${edge}`}>
                  <div className="d">{niceDate(d.iso)}{d.isToday && <i>Today</i>}</div>
                  <div className="v">{v}%<span style={{ fontSize: 10, fontWeight: 700, opacity: 0.65 }}> done</span></div>
                  <div className="s">{note}</div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <div className="ghb-x" aria-hidden="true">
        {days.map((d, i) => (
          <span key={d.iso} className={d.isToday ? "today" : ""} style={{ "--d": intro ? `${300 + i * 30}ms` : "0ms", visibility: (i % 2 === 0 && i !== 12) || d.isToday ? "visible" : "hidden" }}>{d.label}</span>
        ))}
      </div>
    </div>
  );
}

function TrendView({ m }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <ComposedChart data={m.trend} margin={{ top: 6, right: 6, bottom: 0, left: -18 }}>
        <defs>
          <linearGradient id="gh-a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={ACC} stopOpacity={0.55} /><stop offset="1" stopColor={ACC} stopOpacity={0.02} /></linearGradient>
          <linearGradient id="gh-b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={BLUE} stopOpacity={0.5} /><stop offset="1" stopColor={BLUE} stopOpacity={0.02} /></linearGradient>
        </defs>
        <CartesianGrid stroke="rgba(128,128,128,0.18)" vertical={false} />
        <XAxis dataKey="label" tick={{ fontSize: 9 }} interval={3} axisLine={false} tickLine={false} />
        <YAxis tick={{ fontSize: 9 }} axisLine={false} tickLine={false} domain={[0, 100]} width={44} />
        <Tooltip contentStyle={tipStyle} formatter={(v, n) => [`${v}%`, n]} />
        <Area type="monotone" dataKey="daily" name="Daily" stroke={ACC} strokeWidth={2.4} fill="url(#gh-a)" animationDuration={1400} animationBegin={100} />
        <Area type="monotone" dataKey="extry" name="Extry" stroke={BLUE} strokeWidth={2.4} fill="url(#gh-b)" animationDuration={1400} animationBegin={350} />
        <Line type="monotone" dataKey="avg" name="7-day avg" stroke={INK} strokeWidth={2} strokeDasharray="5 4" dot={false} animationDuration={1600} animationBegin={600} />
      </ComposedChart>
    </ResponsiveContainer>
  );
}

export function HeatView({ m }) {
  const weeks = 16;
  const last = m.days.slice(-weeks * 7);
  const pad = last.length ? last[0].dow : 0;
  const cells = [...Array(pad).fill(null), ...last];
  const cols = [];
  for (let i = 0; i < cells.length; i += 7) cols.push(cells.slice(i, i + 7));
  const color = (d) => {
    if (!d.has) return "rgba(37,36,34,0.08)";
    if (d.total >= 100) return GREEN;
    if (d.total <= 0) return "rgba(37,36,34,0.16)";
    return `rgba(252,163,17,${(0.25 + (d.total / 100) * 0.75).toFixed(2)})`;
  };
  return (
    <div style={{ height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", gap: 10 }}>
      <div style={{ display: "flex", gap: 4, alignItems: "flex-start", justifyContent: "center" }}>
        <div style={{ display: "grid", gridTemplateRows: "repeat(7, 1fr)", gap: 4, fontSize: 9, fontWeight: 700, opacity: 0.55, paddingTop: 0 }}>
          {DOW.map((d, i) => <span key={d} style={{ height: 22, lineHeight: "22px", visibility: i % 2 === 0 ? "visible" : "hidden" }}>{d}</span>)}
        </div>
        {cols.map((col, ci) => (
          <div key={ci} style={{ display: "grid", gridTemplateRows: "repeat(7, 22px)", gap: 4 }}>
            {col.map((d, ri) => d ? (
              <motion.div
                key={d.iso} title={`${niceDate(d.iso)}: ${Math.round(d.total)}%`}
                initial={{ scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} whileHover={{ scale: 1.35 }}
                transition={{ delay: 0.15 + ci * 0.035 + ri * 0.012, type: "spring", stiffness: 380, damping: 22 }}
                style={{ width: 22, height: 22, borderRadius: 6, background: color(d), outline: d.isToday ? `2px solid ${INK}` : "none", outlineOffset: 1, cursor: "default" }}
              />
            ) : <span key={"p" + ri} />)}
          </div>
        ))}
      </div>
      <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 6, fontSize: 10, fontWeight: 700, opacity: 0.7 }}>
        Less {[0.2, 0.45, 0.7, 1].map((a) => <i key={a} style={{ width: 12, height: 12, borderRadius: 4, background: `rgba(252,163,17,${a})`, display: "inline-block" }} />)} More
        <i style={{ width: 12, height: 12, borderRadius: 4, background: GREEN, display: "inline-block", marginLeft: 8 }} /> Perfect day
      </div>
    </div>
  );
}

export function WeekView({ m }) {
  return (
    <div style={{ height: "100%", display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
      <div style={{ flex: "1 1 240px", height: "100%", minWidth: 220 }}>
        <ResponsiveContainer width="100%" height="100%">
          <RadarChart data={m.weekday} outerRadius="72%">
            <PolarGrid stroke="rgba(128,128,128,0.3)" />
            <PolarAngleAxis dataKey="day" tick={{ fontSize: 10, fontWeight: 700, fill: INK }} />
            <Tooltip contentStyle={tipStyle} formatter={(v) => [`${v}%`, "Average"]} />
            <Radar dataKey="score" stroke={ACC} strokeWidth={2.4} fill={ACC} fillOpacity={0.35} animationDuration={1300} animationBegin={150} />
          </RadarChart>
        </ResponsiveContainer>
      </div>
      <div style={{ flex: "1 1 150px", display: "flex", flexDirection: "column", gap: 6 }}>
        {m.weekday.map((w, i) => (
          <div key={w.day} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 11, fontWeight: 800 }}>
            <span style={{ width: 28, opacity: 0.7 }}>{w.day}</span>
            <div style={{ flex: 1, height: 7, borderRadius: 99, background: TRACK, overflow: "hidden" }}>
              <motion.div initial={{ width: 0 }} animate={{ width: `${w.score}%` }} transition={{ duration: 0.9, ease: EASE, delay: 0.1 + i * 0.07 }} style={{ height: "100%", borderRadius: 99, background: w.day === m.bestDow.day && w.score > 0 ? GREEN : ACC }} />
            </div>
            <span style={{ width: 32, textAlign: "right", opacity: 0.75 }}>{w.score}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function StreakView({ m }) {
  const rows = m.momentum.slice(0, 7);
  const top = Math.max(7, ...rows.map((r) => r.streak));
  if (!rows.length) return <div style={{ height: "100%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, opacity: 0.6 }}>Add a daily or extry goal to start a streak.</div>;
  return (
    <div className="btl-scroll" style={{ height: "100%", boxSizing: "border-box", overflowY: "auto", display: "flex", flexDirection: "column", gap: 8, paddingRight: 4 }}>
      {rows.map((r, i) => (
        <motion.div key={r.id} initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.06 * i, duration: 0.4, ease: EASE }} style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ width: 22, height: 22, borderRadius: 8, background: i === 0 ? ACC : "rgba(37,36,34,0.1)", color: i === 0 ? "#fff" : INK, fontSize: 11, fontWeight: 900, display: "inline-flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
            {i === 0 ? <Trophy size={12} /> : i + 1}
          </span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 11.5, fontWeight: 800 }}>
              <span style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{r.text}</span>
              <span style={{ flexShrink: 0, opacity: 0.75 }}>{r.streak > 0 ? `${r.streak}d` : "none"} · {r.pct}% / 30d</span>
            </div>
            <div style={{ height: 7, borderRadius: 99, background: TRACK, overflow: "hidden", marginTop: 4 }}>
              <motion.div initial={{ width: 0 }} animate={{ width: `${(r.streak / top) * 100}%` }} transition={{ duration: 0.9, ease: EASE, delay: 0.1 + i * 0.06 }} style={{ height: "100%", borderRadius: 99, background: r.kind === "daily" ? `linear-gradient(90deg, ${ACC}, ${ACC2})` : `linear-gradient(90deg, ${BLUE}, #8cc4ee)` }} />
            </div>
          </div>
          {r.streak >= 7 && <FlameIcon size={16} reduce={false} />}
        </motion.div>
      ))}
    </div>
  );
}

function BalanceView({ m, reduce }) {
  const week = Math.round(m.thisWeek);
  const rings = [
    { label: "Daily today", pct: m.liveD, color: ACC, r: 82 },
    { label: "Extry today", pct: m.liveE, color: BLUE, r: 62 },
    { label: "7-day average", pct: week, color: GREEN, r: 42 },
  ];
  const S = 190;
  return (
    <div style={{ height: "100%", display: "flex", alignItems: "center", justifyContent: "space-around", gap: 16, flexWrap: "wrap" }}>
      <svg width={S} height={S} viewBox={`0 0 ${S} ${S}`} style={{ transform: "rotate(-90deg)", overflow: "visible" }}>
        {rings.map((r, i) => {
          const c = 2 * Math.PI * r.r;
          return (
            <g key={r.label}>
              <circle cx={S / 2} cy={S / 2} r={r.r} fill="none" stroke={TRACK} strokeWidth={14} />
              <motion.circle cx={S / 2} cy={S / 2} r={r.r} fill="none" stroke={r.color} strokeWidth={14} strokeLinecap="round" strokeDasharray={c} initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c * (1 - clampPct(r.pct) / 100) }} transition={{ duration: 1.3, ease: EASE, delay: 0.15 * i }} />
            </g>
          );
        })}
      </svg>
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {rings.map((r, i) => (
          <motion.div key={r.label} initial={{ opacity: 0, x: 14 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.2 + i * 0.1 }} style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <i style={{ width: 12, height: 12, borderRadius: 4, background: r.color, display: "inline-block" }} />
            <div>
              <div style={{ fontSize: 10.5, fontWeight: 800, opacity: 0.6 }}>{r.label}</div>
              <div style={{ fontSize: 20, fontWeight: 900, letterSpacing: -0.5 }}><Count value={Math.round(r.pct)} suffix="%" reduce={reduce} /></div>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

function AnalyticsPanel({ m, panelStyle, reduce, onOpenTab }) {
  const [view, setView] = useState("bars");
  const [title, sub] = VIEW_META[view];
  return (
    <Surface panelStyle={panelStyle} delay={0.1} style={{ padding: "16px 18px 14px", display: "flex", flexDirection: "column", minHeight: 440 }}>
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
        <div style={{ minWidth: 0 }}>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={view} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.18 }}>
              <div style={{ fontSize: 14, fontWeight: 900 }}>{title}</div>
              <div style={{ fontSize: 10.5, opacity: 0.6, marginTop: 2 }}>{sub}</div>
            </motion.div>
          </AnimatePresence>
        </div>
        <button type="button" onClick={() => onOpenTab("analytics")} style={{ border: 0, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 4, padding: "6px 12px", borderRadius: 999, background: "rgba(37,36,34,0.08)", color: INK, fontSize: 11, fontWeight: 800 }}>
          Full analytics <ChevronRight size={13} />
        </button>
      </div>
      <div style={{ marginTop: 10 }}><Switcher items={VIEWS} value={view} onChange={setView} idPrefix="gh-views" /></div>
      <div style={{ flex: 1, minHeight: 280, marginTop: 10, position: "relative" }}>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={view} style={{ position: "absolute", inset: 0 }} initial={{ opacity: 0, y: 12, filter: "blur(4px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.28, ease: EASE }}>
            {view === "bars" && <GoalsBarsChart m={m} reduce={reduce} />}
            {view === "trend" && <TrendView m={m} />}
            {view === "heat" && <HeatView m={m} />}
            {view === "week" && <WeekView m={m} />}
            {view === "streaks" && <StreakView m={m} />}
            {view === "balance" && <BalanceView m={m} reduce={reduce} />}
          </motion.div>
        </AnimatePresence>
      </div>
    </Surface>
  );
}

/* ----------------------------------------------- framed live widgets (real) */

export function WidgetFrame({ title, icon: Icon, accent, done, total, height, panelStyle, delay, children, reduce }) {
  const pct = total ? (done / total) * 100 : 0;
  return (
    <Surface panelStyle={panelStyle} delay={delay} accent={accent} style={{ height, display: "flex", flexDirection: "column", padding: "12px 10px 10px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "0 6px 8px" }}>
        <motion.span
          whileHover={{ rotate: 12, scale: 1.1 }}
          style={{ width: 34, height: 34, borderRadius: 12, background: `${accent}26`, color: accent, display: "inline-flex", alignItems: "center", justifyContent: "center" }}
        ><Icon size={18} /></motion.span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 14, fontWeight: 900 }}>{title}</div>
          <div style={{ fontSize: 10.5, opacity: 0.6 }}><Count value={done} reduce={reduce} /> of {total} done</div>
        </div>
        <div style={{ fontSize: 18, fontWeight: 900, color: pct >= 100 ? GREEN : INK }}><Count value={Math.round(pct)} suffix="%" reduce={reduce} /></div>
      </div>
      <div style={{ height: 5, borderRadius: 99, background: TRACK, overflow: "hidden", margin: "0 6px 8px" }}>
        <motion.div initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.9, ease: EASE }} style={{ height: "100%", borderRadius: 99, background: pct >= 100 ? GREEN : `linear-gradient(90deg, ${accent}, ${accent}aa)` }} />
      </div>
      <div style={{ flex: 1, minHeight: 0, minWidth: 0, borderRadius: 16, overflow: "hidden" }}>{children}</div>
    </Surface>
  );
}

/* --------------------------------- Big Goals + Life Rules boards (new UI) */

function BoardShell({ title, subtitle, icon: Icon, accent, count, panelStyle, delay, children, reduce }) {
  return (
    <Surface panelStyle={panelStyle} delay={delay} accent={accent} style={{ padding: "14px 14px 12px", display: "flex", flexDirection: "column", minHeight: 300 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "0 4px 10px" }}>
        <motion.span
          animate={reduce ? undefined : { y: [0, -3, 0] }} transition={{ duration: 2.8, repeat: Infinity, ease: "easeInOut" }}
          style={{ width: 36, height: 36, borderRadius: 12, background: `${accent}26`, color: accent, display: "inline-flex", alignItems: "center", justifyContent: "center" }}
        ><Icon size={19} /></motion.span>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 15, fontWeight: 900 }}>{title}</div>
          <div style={{ fontSize: 10.5, opacity: 0.6 }}>{subtitle}</div>
        </div>
        <span style={{ minWidth: 28, height: 28, padding: "0 8px", borderRadius: 99, background: INK, color: "#fff", fontSize: 12, fontWeight: 900, display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
          <Count value={count} reduce={reduce} />
        </span>
      </div>
      <div className="btl-scroll" style={{ flex: 1, minHeight: 0, maxHeight: 420, overflowY: "auto", display: "flex", flexDirection: "column", gap: 9, padding: "2px 4px 4px" }}>{children}</div>
    </Surface>
  );
}

function BigGoalCard({ text, index, reduce }) {
  return (
    <motion.div initial={{ opacity: 0, y: 16, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ delay: 0.12 + index * 0.08, duration: 0.5, ease: EASE }}>
      <Tilt max={5} style={{ borderRadius: 18 }}>
        <div style={{ position: "relative", overflow: "hidden", borderRadius: 18, padding: "14px 15px", background: `linear-gradient(135deg, ${INK} 0%, #3a3631 100%)`, color: "#fffcf2", display: "flex", alignItems: "center", gap: 13, boxShadow: "0 8px 20px rgba(0,0,0,0.22)" }}>
          <motion.span
            aria-hidden style={{ position: "absolute", inset: 0, background: `radial-gradient(circle at 85% 20%, ${ACC}44, transparent 55%)` }}
            animate={reduce ? undefined : { opacity: [0.5, 1, 0.5] }} transition={{ duration: 3.4, repeat: Infinity, delay: index * 0.4 }}
          />
          <span style={{ position: "relative", fontSize: 30, fontWeight: 900, letterSpacing: -1, lineHeight: 1, background: `linear-gradient(180deg, ${ACC2}, ${ACC})`, WebkitBackgroundClip: "text", color: "transparent", transform: "translateZ(30px)" }}>{pad2(index + 1)}</span>
          <span style={{ position: "relative", flex: 1, fontSize: 14, fontWeight: 800, lineHeight: 1.3, transform: "translateZ(20px)" }}>{text}</span>
          <motion.span style={{ position: "relative", color: ACC, display: "inline-flex" }} animate={reduce ? undefined : { rotate: [0, 18, 0], scale: [1, 1.2, 1] }} transition={{ duration: 3, repeat: Infinity, delay: index * 0.5 }}><Star size={17} fill={ACC} /></motion.span>
          <motion.i aria-hidden initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ delay: 0.4 + index * 0.08, duration: 0.9, ease: EASE }} style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 3, transformOrigin: "left", background: `linear-gradient(90deg, ${ACC}, transparent)` }} />
        </div>
      </Tilt>
    </motion.div>
  );
}

function RuleCard({ text, index, reduce }) {
  return (
    <motion.div
      initial={{ opacity: 0, x: 22 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.12 + index * 0.07, duration: 0.45, ease: EASE }}
      whileHover={{ x: 4 }}
      style={{ position: "relative", overflow: "hidden", borderRadius: 16, padding: "11px 13px 11px 16px", background: "rgba(37,36,34,0.07)", display: "flex", alignItems: "center", gap: 11 }}
    >
      <motion.i aria-hidden initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ delay: 0.2 + index * 0.07, duration: 0.6 }} style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 4, transformOrigin: "top", background: `linear-gradient(180deg, ${ACC}, ${ROSE})` }} />
      {!reduce && (
        <motion.span aria-hidden style={{ position: "absolute", top: 0, bottom: 0, width: "22%", background: "linear-gradient(100deg, transparent, rgba(252,163,17,0.22), transparent)" }} animate={{ left: ["-30%", "130%"] }} transition={{ duration: 2.4, repeat: Infinity, repeatDelay: 5 + index * 0.8, ease: "easeInOut" }} />
      )}
      <span style={{ position: "relative", width: 30, height: 30, borderRadius: 10, background: `${ACC}26`, color: ACC, display: "inline-flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><ShieldCheck size={16} /></span>
      <div style={{ position: "relative", minWidth: 0 }}>
        <div style={{ fontSize: 9.5, fontWeight: 900, letterSpacing: 0.8, textTransform: "uppercase", opacity: 0.5 }}>Rule {pad2(index + 1)}</div>
        <div style={{ fontSize: 13.5, fontWeight: 800, lineHeight: 1.3 }}>{text}</div>
      </div>
    </motion.div>
  );
}

const emptyNote = (txt) => <div style={{ padding: 18, textAlign: "center", fontSize: 12, opacity: 0.6 }}>{txt}</div>;


/* ------------------------- Big Goals + Life Rules popup (opened from header) */

function RulesLauncher({ onClick, bigCount, ruleCount, reduce }) {
  return (
    <motion.button
      type="button" onClick={onClick} aria-label="Open Life Big Goals and Life Rules"
      initial={{ opacity: 0, scale: 0.7, x: -12 }} animate={{ opacity: 1, scale: 1, x: 0 }}
      transition={{ type: "spring", stiffness: 300, damping: 18, delay: 0.35 }}
      whileHover={{ y: -3, scale: 1.05 }} whileTap={{ scale: 0.95 }}
      style={{ position: "relative", border: 0, padding: 2, borderRadius: 999, cursor: "pointer", overflow: "hidden", background: "transparent", color: "#fffcf2", boxShadow: "0 8px 22px rgba(252,163,17,0.38)" }}
    >
      <motion.span
        aria-hidden
        animate={reduce ? undefined : { rotate: 360 }} transition={{ duration: 3.6, repeat: Infinity, ease: "linear" }}
        style={{ position: "absolute", left: "50%", top: "50%", width: 420, height: 420, marginLeft: -210, marginTop: -210, background: `conic-gradient(from 0deg, ${ACC}, ${ROSE}, ${BLUE}, ${GREEN}, ${ACC})` }}
      />
      <span style={{ position: "relative", display: "inline-flex", alignItems: "center", gap: 8, padding: "7px 13px 7px 10px", borderRadius: 999, background: INK, color: "#fffcf2", fontSize: 12.5, fontWeight: 900, overflow: "hidden", whiteSpace: "nowrap" }}>
        <motion.span animate={reduce ? undefined : { rotate: [0, -12, 12, 0], scale: [1, 1.15, 1] }} transition={{ duration: 2.6, repeat: Infinity, repeatDelay: 1.6 }} style={{ display: "inline-flex", color: ACC }}><Flag size={15} /></motion.span>
        <span style={{ color: "#fffcf2" }}>Big Goals &amp; Rules</span>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 3, padding: "2px 7px", borderRadius: 99, background: "rgba(255,255,255,0.14)", fontSize: 11, color: "#fffcf2" }}>
          {bigCount}<ShieldCheck size={11} style={{ marginLeft: 3, color: ROSE }} />{ruleCount}
        </span>
        {!reduce && (
          <motion.i aria-hidden style={{ position: "absolute", top: 0, bottom: 0, width: "28%", background: "linear-gradient(100deg, transparent, rgba(255,255,255,0.35), transparent)" }} animate={{ left: ["-40%", "140%"] }} transition={{ duration: 1.8, repeat: Infinity, repeatDelay: 2.4, ease: "easeInOut" }} />
        )}
      </span>
    </motion.button>
  );
}

function GoalsRulesModal({ open, onClose, big, rules, panelStyle, reduce }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);
  useEffect(() => {
    if (!open) return undefined;
    const h = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [open, onClose]);
  const dots = useMemo(() => Array.from({ length: 14 }, (_, i) => ({ x: (i * 37) % 100, y: (i * 53) % 100, s: 4 + (i % 4) * 2, d: 3 + (i % 5), c: [ACC, ROSE, BLUE, GREEN][i % 4] })), []);
  if (!mounted) return null;
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          key="goals-rules-popup" role="dialog" aria-modal="true" aria-label="Life Big Goals and Life Rules" onClick={onClose}
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}
          style={{ position: "fixed", inset: 0, zIndex: 10000, display: "flex", alignItems: "center", justifyContent: "center", padding: 20, background: "radial-gradient(circle at 50% 25%, rgba(252,163,17,0.22), rgba(10,9,8,0.78))", backdropFilter: "blur(10px)", WebkitBackdropFilter: "blur(10px)", perspective: 1200 }}
        >
          {!reduce && dots.map((d, i) => (
            <motion.i
              key={i} aria-hidden
              style={{ position: "absolute", left: `${d.x}%`, top: `${d.y}%`, width: d.s, height: d.s, borderRadius: 99, background: d.c, opacity: 0.5, pointerEvents: "none" }}
              animate={{ y: [0, -26, 0], opacity: [0.15, 0.6, 0.15] }} transition={{ duration: d.d, repeat: Infinity, ease: "easeInOut", delay: i * 0.2 }}
            />
          ))}
          <motion.div
            onClick={(e) => e.stopPropagation()}
            initial={{ opacity: 0, scale: 0.86, y: 56, rotateX: 14 }} animate={{ opacity: 1, scale: 1, y: 0, rotateX: 0 }} exit={{ opacity: 0, scale: 0.92, y: 34 }}
            transition={{ type: "spring", stiffness: 250, damping: 24 }}
            className="btl-scroll"
            style={{ position: "relative", width: "min(1080px, 96vw)", maxHeight: "88vh", overflowY: "auto", borderRadius: 30, padding: 18, background: "linear-gradient(160deg, rgba(255,252,242,0.97), rgba(232,228,219,0.95))", color: INK, boxShadow: "0 30px 90px rgba(0,0,0,0.55), inset 0 0 0 1px rgba(255,255,255,0.6)" }}
          >
            <motion.span aria-hidden initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 0.9, ease: EASE, delay: 0.15 }} style={{ position: "absolute", left: 0, right: 0, top: 0, height: 4, transformOrigin: "left", background: `linear-gradient(90deg, ${ACC}, ${ROSE}, ${BLUE}, ${GREEN})` }} />
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, padding: "6px 6px 14px" }}>
              <motion.div initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.2, duration: 0.45, ease: EASE }}>
                <div style={{ fontSize: 11, fontWeight: 900, letterSpacing: 0.8, textTransform: "uppercase", opacity: 0.55 }}>Your north star</div>
                <div style={{ fontSize: 24, fontWeight: 900, letterSpacing: -0.7, background: `linear-gradient(90deg, ${INK}, #7a5a1c, ${INK})`, backgroundSize: "200% 100%", WebkitBackgroundClip: "text", color: "transparent" }}>Life Big Goals &amp; Rules</div>
              </motion.div>
              <motion.button
                type="button" onClick={onClose} aria-label="Close"
                initial={{ opacity: 0, rotate: -90, scale: 0.5 }} animate={{ opacity: 1, rotate: 0, scale: 1 }} whileHover={{ rotate: 90, scale: 1.1 }} whileTap={{ scale: 0.9 }}
                transition={{ type: "spring", stiffness: 320, damping: 18, delay: 0.25 }}
                style={{ width: 38, height: 38, borderRadius: 14, border: 0, cursor: "pointer", background: INK, color: "#fff", display: "inline-flex", alignItems: "center", justifyContent: "center", boxShadow: "0 6px 16px rgba(0,0,0,0.3)" }}
              ><X size={18} /></motion.button>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 12 }}>
              <BoardShell title="Life Big Goals" subtitle="The mountains you are climbing" icon={Flag} accent={ACC} count={big.length} panelStyle={panelStyle} delay={0.2} reduce={reduce}>
                {big.length ? big.map((t, i) => <BigGoalCard key={i + ":" + t} text={t} index={i} reduce={reduce} />) : emptyNote("No big goals yet. Add one from Settings, Add Big Goal.")}
              </BoardShell>
              <BoardShell title="Life Rules" subtitle="Non-negotiables, every single day" icon={ShieldCheck} accent={ROSE} count={rules.length} panelStyle={panelStyle} delay={0.3} reduce={reduce}>
                {rules.length ? rules.map((t, i) => <RuleCard key={i + ":" + t} text={t} index={i} reduce={reduce} />) : emptyNote("No rules yet. Add one from Settings, Add Life Rule.")}
              </BoardShell>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}

/* ------------------------------------------------------------------- main */

export default function GoalsHub({ state, widgets, panelStyle, onOpenTab }) {
  const reduce = !!useReducedMotion();
  const m = useGoalsModel(state);
  const [pane, setPane] = useState("both"); // both | daily | extry
  const [popup, setPopup] = useState(false); // Big Goals + Life Rules popup
  const big = Array.isArray(state.bigGoals) ? state.bigGoals : [];
  const rules = Array.isArray(state.lifeRules) ? state.lifeRules : [];

  const dSpark = m.d14.map((d) => d.daily);
  const eSpark = m.d14.map((d) => d.extry);
  const tSpark = m.d14.map((d) => d.total);
  const topStreak = m.momentum[0];
  const arrow = m.delta > 0 ? TrendingUp : m.delta < 0 ? TrendingDown : Minus;
  const deltaColor = m.delta > 0 ? GREEN : m.delta < 0 ? ROSE : BLUE;

  const summary = m.dAll + m.eAll === 0
    ? "No goals yet. Add one in Daily Goals below."
    : `${m.dDone + m.eDone} of ${m.dAll + m.eAll} goals done today. Keep the streak going.`;

  return (
    <motion.div
      className="btl-scroll"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.25 }}
      style={{ flex: 1, minHeight: 0, overflowY: "auto", overscrollBehavior: "contain", paddingRight: 4, paddingBottom: 16 }}
    >
      {/* header */}
      <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 12, flexWrap: "wrap", margin: "4px 0 14px" }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <motion.span initial={{ rotate: -90, scale: 0 }} animate={{ rotate: 0, scale: 1 }} transition={{ type: "spring", stiffness: 260, damping: 16 }} style={{ display: "inline-flex" }}><Target size={28} strokeWidth={2.2} /></motion.span>
            <motion.h1 initial={{ opacity: 0, x: -14 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.45, ease: EASE }} style={{ margin: 0, fontSize: 30, fontWeight: 900, letterSpacing: -0.8 }}>Goals</motion.h1>
            {(state.streak || 0) > 0 && (
              <motion.span initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.25, type: "spring" }} style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 13, fontWeight: 900 }}>
                <FlameIcon size={18} reduce={reduce} />{state.streak}
              </motion.span>
            )}
            <RulesLauncher onClick={() => setPopup(true)} bigCount={big.length} ruleCount={rules.length} reduce={reduce} />
          </div>
          <p style={{ margin: "6px 0 0", fontSize: 13, opacity: 0.7, maxWidth: 520 }}>{summary}</p>
        </div>
      </div>

      {/* hero + tiles | analytics */}
      <div style={{ display: "grid", gridTemplateColumns: "minmax(300px, 1fr) minmax(340px, 1.6fr)", gap: 12, marginBottom: 12, alignItems: "stretch" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 12, minWidth: 0 }}>
          <Hero m={m} state={state} panelStyle={panelStyle} reduce={reduce} />
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <StatTile label="Daily Goals" value={`${m.dDone}/${m.dAll}`} hint="done today" icon={ListChecks} color={ACC} spark={dSpark} delay={0.15} panelStyle={panelStyle} reduce={reduce} />
            <StatTile label="Extry Goals" value={`${m.eDone}/${m.eAll}`} hint="done today" icon={Zap} color={BLUE} spark={eSpark} delay={0.22} panelStyle={panelStyle} reduce={reduce} />
            <StatTile label="Day streak" value={state.streak || 0} hint="days in a row" icon={Flame} color={ROSE} spark={tSpark} delay={0.29} panelStyle={panelStyle} reduce={reduce} />
            <StatTile label="Life Big Goals" value={big.length} hint={`${rules.length} life rules`} icon={Flag} color={GREEN} delay={0.36} panelStyle={panelStyle} reduce={reduce} />
          </div>
        </div>
        <AnalyticsPanel m={m} panelStyle={panelStyle} reduce={reduce} onOpenTab={onOpenTab} />
      </div>

      {/* insights */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 12, marginBottom: 14 }}>
        <Insight icon={CalendarCheck} label="Perfect days" value={`${m.perfect} in 30 days`} sub={`Average ${m.avg30}% per day`} color={GREEN} delay={0.2} panelStyle={panelStyle} reduce={reduce} />
        <Insight icon={arrow} label="This week vs last" value={`${m.delta > 0 ? "+" : ""}${m.delta} pts`} sub={`${Math.round(m.thisWeek)}% now, ${Math.round(m.lastWeek)}% before`} color={deltaColor} delay={0.27} panelStyle={panelStyle} reduce={reduce} />
        <Insight icon={Trophy} label="Best day" value={m.best && m.best.total > 0 ? niceDate(m.best.iso) : "No data yet"} sub={m.best && m.best.total > 0 ? `${Math.round(m.best.total)}% completed` : "Finish some goals"} color={ACC} delay={0.34} panelStyle={panelStyle} reduce={reduce} />
        <Insight icon={Sparkles} label="Top streak" value={topStreak && topStreak.streak > 0 ? `${topStreak.streak} days` : "Start one today"} sub={topStreak && topStreak.streak > 0 ? topStreak.text : `Best weekday: ${m.bestDow.score > 0 ? m.bestDow.day : "none yet"}`} color={ROSE} delay={0.41} panelStyle={panelStyle} reduce={reduce} />
      </div>

      {/* live checklists, framed */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, margin: "4px 2px 10px", flexWrap: "wrap" }}>
        <div style={{ fontSize: 16, fontWeight: 900 }}>Today's checklists</div>
        <Switcher
          idPrefix="gh-pane" value={pane} onChange={setPane}
          items={[{ id: "both", label: "Both", icon: Layers }, { id: "daily", label: "Daily", icon: ListChecks }, { id: "extry", label: "Extry", icon: Zap }]}
        />
      </div>
      <motion.div layout style={{ display: "grid", gridTemplateColumns: pane === "both" ? "repeat(auto-fit, minmax(340px, 1fr))" : "1fr", gap: 12, marginBottom: 14 }}>
        <AnimatePresence initial={false} mode="popLayout">
          {pane !== "extry" && (
            <motion.div key="d" layout exit={{ opacity: 0, scale: 0.96 }} style={{ minWidth: 0 }}>
              <WidgetFrame title="Daily Goals" icon={ListChecks} accent={ACC} done={m.dDone} total={m.dAll} height={600} panelStyle={panelStyle} delay={0.1} reduce={reduce}>{widgets.dailyGoals}</WidgetFrame>
            </motion.div>
          )}
          {pane !== "daily" && (
            <motion.div key="e" layout exit={{ opacity: 0, scale: 0.96 }} style={{ minWidth: 0 }}>
              <WidgetFrame title="Extry Goals" icon={Zap} accent={BLUE} done={m.eDone} total={m.eAll} height={600} panelStyle={panelStyle} delay={0.18} reduce={reduce}>{widgets.extryGoals}</WidgetFrame>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

      <GoalsRulesModal open={popup} onClose={() => setPopup(false)} big={big} rules={rules} panelStyle={panelStyle} reduce={reduce} />
    </motion.div>
  );
}
