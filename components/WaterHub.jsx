"use client";
import { cloneElement, isValidElement, useEffect, useId, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence, useReducedMotion, useScroll, useTransform, useSpring } from "framer-motion";
import {
  ResponsiveContainer, BarChart, Bar, Cell, XAxis, YAxis, Tooltip, CartesianGrid, ComposedChart, Area, Line, ReferenceLine,
} from "recharts";
import {
  Droplets, GlassWater, TrendingUp, TrendingDown, Minus, Trophy, CalendarCheck, Layers, BarChart3, Activity, LayoutGrid,
  CalendarDays, Clock, Gauge, Medal, Lock, Sunrise, Sun, Sunset, Moon, Target, Waves, Timer, CheckCircle2, Flame, Zap,
} from "lucide-react";
import { normalizeWater, formatWaterTime } from "@/components/WaterReminder";
import {
  INK, GREEN, ROSE, TRACK, EASE, DOW, tipStyle, pad2, isoOf, clampPct, niceDate, dowIdx,
  Count, Tilt, Ring, Spark, Surface, Switcher, StatTile, Insight, WidgetFrame,
} from "@/components/GoalsHub";

/* WATER TAB — full upgrade (desktop sidebar → Water). Same layout language as Daily Works:
   Left  : the REAL Drink Water widget (bottle, reminders, time table) pinned in an animated frame.
   Right : live hydration hero, 4 tilt tiles, 5-view analytics, insight cards, then new pro widgets
           (pace tracker, day rail, hydration score, glass wall, this-week drops, time-of-day, top hours, badges).
   Everything is derived from state.water (goal, glass, schedule, log) — no schema change, no new dependency.
   Motion: framer-motion springs / layout pill / scroll-linked progress + parallax, recharts animation,
   SVG path draws and CSS wave loops (GPU, paused for reduced-motion). */

const WB = "#2f8fd1";      // water blue
const WB2 = "#7fd3ff";     // light water
const WB3 = "#1a6aa8";     // deep water
const TEAL = "#2bb5a0";
const AMBER = "#f4a261";
const BLOCKS = [
  { id: "morning", label: "Morning", range: "5 AM to 12 PM", from: 300, to: 720, icon: Sunrise, color: AMBER },
  { id: "afternoon", label: "Afternoon", range: "12 PM to 5 PM", from: 720, to: 1020, icon: Sun, color: "#f6c343" },
  { id: "evening", label: "Evening", range: "5 PM to 9 PM", from: 1020, to: 1260, icon: Sunset, color: ROSE },
  { id: "night", label: "Night", range: "9 PM to 5 AM", from: 1260, to: 1740, icon: Moon, color: "#5c6bc0" },
];
const MILESTONES = [2, 3, 5, 7, 14, 21, 30, 60];

const toMin = (t) => { const [h, m] = String(t || "0:0").split(":").map(Number); return (h || 0) * 60 + (m || 0); };
const fmtMl = (v) => `${Math.round(v).toLocaleString("en-IN")} ml`;
const fmtL = (v) => `${(v / 1000).toFixed(v >= 10000 ? 0 : 1)} L`;

const HUB_CSS = `
@keyframes whWave { from { transform: translateX(0); } to { transform: translateX(-60px); } }
@keyframes whWaveR { from { transform: translateX(-60px); } to { transform: translateX(0); } }
@keyframes whFloat { 0% { transform: translateY(0) scale(0.6); opacity: 0; } 15% { opacity: 0.7; } 100% { transform: translateY(-140px) scale(1); opacity: 0; } }
@keyframes whPulse { 0%, 100% { opacity: 0.35; transform: scale(1); } 50% { opacity: 0.7; transform: scale(1.15); } }
@keyframes whSheen { from { transform: translateX(-120%); } to { transform: translateX(320%); } }
.wh-wv { animation: whWave 2.4s linear infinite; }
.wh-wv2 { animation: whWaveR 3.6s linear infinite; }
.wh-float { animation: whFloat 6s ease-in infinite; }
.wh-pulse { animation: whPulse 3.2s ease-in-out infinite; }
.wh-sheen { animation: whSheen 2.2s linear infinite; }
@media (prefers-reduced-motion: reduce) { .wh-wv, .wh-wv2, .wh-float, .wh-pulse, .wh-sheen { animation: none !important; } }
`;
const WAVE = "M-60 0 Q-45 -5 -30 0 T0 0 T30 0 T60 0 T90 0 T120 0 T150 0 T180 0 T210 0 V140 H-60 Z";

function useNowMinute() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30000);
    const resync = () => { if (document.visibilityState === "visible") setNow(new Date()); };
    document.addEventListener("visibilitychange", resync);
    return () => { clearInterval(id); document.removeEventListener("visibilitychange", resync); };
  }, []);
  return now;
}

/* ------------------------------------------------------------------- data */

function useWaterModel(state, now) {
  const nowKey = `${now.getFullYear()}${now.getMonth()}${now.getDate()}${now.getHours()}${now.getMinutes()}`;
  return useMemo(() => {
    const w = normalizeWater(state.water);
    const goal = w.goalMl;
    const today = isoOf(now);
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const mlOf = (iso) => w.log[iso]?.ml || 0;

    const days = [];
    for (let i = 111; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const iso = isoOf(d);
      const ml = mlOf(iso);
      days.push({ iso, date: d, dow: dowIdx(d), label: `${d.getDate()}/${d.getMonth() + 1}`, isToday: iso === today, ml, total: clampPct((ml / goal) * 100), has: w.log[iso] !== undefined });
    }
    const d14 = days.slice(-14), d30 = days.slice(-30);
    const avgMl = (a) => (a.length ? a.reduce((s, x) => s + x.ml, 0) / a.length : 0);
    const ma = d30.map((d, i) => { const win = d30.slice(Math.max(0, i - 6), i + 1); return Math.round(win.reduce((s, x) => s + x.ml, 0) / win.length); });
    const trend = d30.map((d, i) => ({ label: d.label, ml: d.ml, avg: ma[i] }));
    const todayMl = mlOf(today);
    const pct = clampPct((todayMl / goal) * 100);
    const left = Math.max(0, goal - todayMl);
    const thisWeek = avgMl(days.slice(-7)), lastWeek = avgMl(days.slice(-14, -7));
    const avg7 = Math.round(thisWeek);
    const avg30 = Math.round(avgMl(d30));
    const perfect = d30.filter((d) => d.ml >= goal).length;
    const best = d30.reduce((b, d) => (d.ml > (b?.ml ?? -1) ? d : b), null);
    const total30 = d30.reduce((s, d) => s + d.ml, 0);

    let streak = 0;
    for (let i = days.length - 1; i >= 0; i--) { if (days[i].ml >= goal) streak++; else if (i === days.length - 1) continue; else break; }
    let run = 0, bestRun = 0;
    days.forEach((d) => { if (d.ml >= goal) { run++; bestRun = Math.max(bestRun, run); } else run = 0; });
    const bestStreak = Math.max(bestRun, streak);

    const firstIdx = days.findIndex((d) => d.has);
    const span = firstIdx < 0 ? [] : days.slice(firstIdx);
    const sums = Array(7).fill(0), cnt = Array(7).fill(0);
    span.forEach((d) => { sums[d.dow] += d.ml; cnt[d.dow] += 1; });
    const weekday = DOW.map((name, i) => ({ day: name, ml: cnt[i] ? Math.round(sums[i] / cnt[i]) : 0 }));
    const bestDow = weekday.reduce((b, x) => (x.ml > b.ml ? x : b), weekday[0]);

    // schedule → hours / blocks
    const byId = {};
    w.schedule.forEach((s) => { byId[s.id] = s; });
    const hours = Array.from({ length: 24 }, (_, h) => ({ hour: h, label: h === 0 ? "12a" : h < 12 ? `${h}a` : h === 12 ? "12p" : `${h - 12}p`, ml: 0, now: h === now.getHours() }));
    d30.forEach((d) => {
      const e = w.log[d.iso];
      if (!e || !e.done) return;
      Object.keys(e.done).forEach((id) => { const s = byId[id]; if (s) hours[Math.floor(toMin(s.time) / 60) % 24].ml += s.ml; });
    });
    const topHour = hours.reduce((b, h) => (h.ml > b.ml ? h : b), hours[0]);

    const doneToday = w.log[today]?.done || {};
    const slots = w.schedule.map((s) => {
      const mins = toMin(s.time);
      const done = !!doneToday[s.id];
      const state2 = done ? "done" : !s.on ? "off" : mins <= nowMin ? (nowMin - mins <= 5 ? "due" : "missed") : "later";
      return { ...s, mins, done, st: state2 };
    });
    const nextSlot = slots.find((s) => s.on && !s.done && s.mins > nowMin) || null;
    const slotsDone = slots.filter((s) => s.done).length;
    const missed = slots.filter((s) => s.st === "missed").length;
    const blocks = BLOCKS.map((b) => {
      const its = slots.filter((s) => { let m = s.mins; if (m < 300) m += 1440; return m >= b.from && m < b.to; });
      return { ...b, total: its.length, done: its.filter((s) => s.done).length, ml: its.reduce((a, s) => a + (s.done ? s.ml : 0), 0) };
    });

    // pace: where you should be right now vs where you are
    const start = slots.length ? Math.min(...slots.map((s) => s.mins)) : 480;
    let end = slots.length ? Math.max(...slots.map((s) => s.mins)) : 1260;
    if (end - start < 120) end = start + 120;
    const frac = Math.max(0, Math.min(1, (nowMin - start) / (end - start)));
    const expected = Math.round(goal * frac);
    const paceDiff = todayMl - expected;
    const projection = frac >= 1 ? todayMl : frac > 0.06 ? Math.min(Math.round(goal * 1.6), Math.round(todayMl / frac)) : null;

    const gl = w.glassMl;
    const goalGlasses = Math.max(1, Math.ceil(goal / gl));
    const glasses = todayMl / gl;

    const thisWeekDays = (() => {
      const dow = dowIdx(now);
      return Array.from({ length: 7 }, (_, i) => {
        const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - dow + i);
        const iso = isoOf(d);
        return { name: DOW[i], iso, ml: mlOf(iso), future: iso > today, isToday: iso === today };
      });
    })();

    const score = Math.round(0.5 * clampPct((avg30 / goal) * 100) + 0.3 * clampPct((avg7 / goal) * 100) + 0.2 * (Math.min(streak, 14) / 14) * 100);
    const spark = d14.map((d) => d.total);

    return {
      w, goal, today, nowMin, todayMl, pct, left, days, d14, d30, trend, thisWeek, lastWeek, avg7, avg30, delta: Math.round(thisWeek - lastWeek),
      perfect, best, total30, streak, bestStreak, weekday, bestDow, hours, topHour, slots, nextSlot, slotsDone, missed, blocks,
      start, end, frac, expected, paceDiff, projection, gl, goalGlasses, glasses, thisWeekDays, score, spark,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.water, nowKey]);
}

/* ------------------------------------------------------------ small pieces */

function Shell({ title, sub, icon: Icon, accent = WB, panelStyle, delay = 0, children, style, right }) {
  return (
    <Surface panelStyle={panelStyle} delay={delay} accent={accent} style={{ padding: "14px 14px 14px", display: "flex", flexDirection: "column", ...style }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "0 4px 10px" }}>
        <motion.span
          animate={{ y: [0, -3, 0] }} transition={{ duration: 2.8, repeat: Infinity, ease: "easeInOut" }}
          style={{ width: 34, height: 34, borderRadius: 12, background: `${accent}26`, color: accent, display: "inline-flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}
        ><Icon size={18} /></motion.span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 14, fontWeight: 900 }}>{title}</div>
          {sub ? <div style={{ fontSize: 10.5, opacity: 0.6 }}>{sub}</div> : null}
        </div>
        {right}
      </div>
      <div style={{ flex: 1, minHeight: 0 }}>{children}</div>
    </Surface>
  );
}

/* A pill-shaped tank: the fill carries two out-of-phase waves, a sheen and rising bubbles. */
function WaveTank({ pct, height = 46, delay = 0.2 }) {
  const id = "wt" + useId().replace(/[^a-zA-Z0-9]/g, "");
  return (
    <div style={{ position: "relative", height, borderRadius: height / 2, background: TRACK, overflow: "hidden", boxShadow: "inset 0 2px 6px rgba(0,0,0,0.12)" }}>
      <motion.div
        initial={{ width: 0 }} animate={{ width: `${Math.max(pct > 0 ? 4 : 0, clampPct(pct))}%` }} transition={{ type: "spring", stiffness: 60, damping: 16, delay }}
        style={{ position: "absolute", left: 0, top: 0, bottom: 0, overflow: "hidden", borderRadius: height / 2 }}
      >
        <svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 100 40" style={{ position: "absolute", inset: 0 }} aria-hidden>
          <defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor={WB2} /><stop offset="1" stopColor={WB3} /></linearGradient></defs>
          <rect width="100" height="40" fill={`url(#${id})`} />
        </svg>
        {/* vertical wave edge sweeping inside the fill */}
        <svg viewBox="0 0 120 40" preserveAspectRatio="none" style={{ position: "absolute", left: 0, right: 0, bottom: 0, width: "100%", height: "70%", opacity: 0.55 }} aria-hidden>
          <g transform="translate(0 14) scale(1 0.5)"><path d={WAVE} fill="rgba(255,255,255,0.55)" className="wh-wv" /></g>
        </svg>
        <span className="wh-sheen" style={{ position: "absolute", top: 0, bottom: 0, width: "30%", background: "linear-gradient(100deg, transparent, rgba(255,255,255,0.55), transparent)" }} />
        {[12, 38, 64, 82].map((x, i) => (
          <i key={i} className="wh-float" style={{ position: "absolute", left: `${x}%`, bottom: 4, width: 5 + (i % 2) * 3, height: 5 + (i % 2) * 3, borderRadius: "50%", background: "rgba(255,255,255,0.8)", animationDelay: `${i * 1.3}s`, animationDuration: `${3.4 + i * 0.6}s` }} />
        ))}
      </motion.div>
    </div>
  );
}

/* Lottie-style splash when today's goal is first hit. */
function Burst({ fireKey }) {
  const bits = useMemo(() => Array.from({ length: 18 }, (_, i) => {
    const a = (i / 18) * Math.PI * 2;
    return { x: Math.cos(a) * (70 + (i % 3) * 16), y: Math.sin(a) * (70 + (i % 3) * 16), c: [WB, WB2, TEAL, "#f6c343"][i % 4], s: 5 + (i % 3) * 2 };
  }), []);
  return (
    <AnimatePresence>
      {fireKey > 0 && (
        <motion.div key={fireKey} style={{ position: "absolute", inset: 0, pointerEvents: "none" }} initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ duration: 1.4, delay: 0.5 }}>
          {bits.map((b, i) => (
            <motion.i key={i} style={{ position: "absolute", left: "50%", top: "50%", width: b.s, height: b.s, borderRadius: i % 2 ? "50% 50% 50% 0" : 99, background: b.c, marginLeft: -b.s / 2, marginTop: -b.s / 2 }}
              initial={{ x: 0, y: 0, scale: 0 }} animate={{ x: b.x, y: b.y, scale: [0, 1.4, 0.6], rotate: 180 }} transition={{ duration: 1.1, ease: "easeOut" }} />
          ))}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* A drop that breathes. */
function DropIcon({ size = 18, color = WB, live = true }) {
  return (
    <motion.span style={{ display: "inline-flex", color, transformOrigin: "50% 80%" }}
      animate={live ? { scale: [1, 1.12, 0.96, 1], y: [0, -1.5, 0, 0] } : undefined} transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}>
      <Droplets size={size} />
    </motion.span>
  );
}

/* ------------------------------------------------------------------- hero */

function Hero({ m, panelStyle, reduce }) {
  const pct = Math.round(m.pct);
  const full = pct >= 100;
  const [burst, setBurst] = useState(0);
  const prev = useRef(pct);
  useEffect(() => {
    if (prev.current < 100 && pct >= 100) setBurst((b) => b + 1);
    prev.current = pct;
  }, [pct]);
  const hour = new Date().getHours();
  const hello = hour < 5 ? "Late night sip" : hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : hour < 21 ? "Good evening" : "Last glasses";
  const ahead = m.paceDiff >= 0;
  const paceLabel = full ? "Goal reached" : m.frac <= 0 ? "Day not started" : ahead ? `Ahead by ${Math.round(m.paceDiff)} ml` : `Behind by ${Math.abs(Math.round(m.paceDiff))} ml`;
  const paceColor = full || ahead || m.frac <= 0 ? GREEN : ROSE;
  return (
    <Surface panelStyle={panelStyle} style={{ padding: 18, display: "flex", gap: 18, alignItems: "center", flexWrap: "wrap" }} accent={full ? GREEN : WB}>
      <span aria-hidden className="wh-pulse" style={{ position: "absolute", right: -50, top: -60, width: 200, height: 200, borderRadius: "50%", background: `radial-gradient(circle, ${WB2}88, transparent 70%)`, pointerEvents: "none" }} />
      <div style={{ position: "relative" }}>
        <Ring size={150} pct={pct} from={full ? GREEN : WB2} to={full ? "#7be0a8" : WB3}>
          <DropIcon size={18} color={full ? GREEN : WB} live={!reduce} />
          <div style={{ fontSize: 30, fontWeight: 900, letterSpacing: -1, lineHeight: 1, marginTop: 2 }}><Count value={pct} suffix="%" reduce={reduce} /></div>
          <div style={{ fontSize: 10.5, fontWeight: 800, opacity: 0.6, marginTop: 3 }}>of goal</div>
        </Ring>
        <Burst fireKey={burst} />
      </div>
      <div style={{ flex: 1, minWidth: 200, display: "flex", flexDirection: "column", gap: 10, position: "relative" }}>
        <div>
          <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: 0.6, textTransform: "uppercase", opacity: 0.55 }}>{hello}</div>
          <div style={{ fontSize: 22, fontWeight: 900, letterSpacing: -0.5, lineHeight: 1.2, marginTop: 2 }}>
            <Count value={m.todayMl} reduce={reduce} /> <span style={{ fontSize: 13, opacity: 0.6 }}>/ {m.goal.toLocaleString("en-IN")} ml</span>
          </div>
          <div style={{ fontSize: 12, opacity: 0.65, marginTop: 3 }}>
            {full ? "Fully hydrated. Everything on track." : m.nextSlot ? `${fmtMl(m.left)} to go. Next sip at ${formatWaterTime(m.nextSlot.time)}.` : `${fmtMl(m.left)} to go for today.`}
          </div>
        </div>
        <WaveTank pct={m.pct} />
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "5px 12px 5px 9px", borderRadius: 999, background: `${paceColor}1f`, color: paceColor, fontSize: 12, fontWeight: 900 }}>
            {ahead || full ? <TrendingUp size={14} /> : <TrendingDown size={14} />}{paceLabel}
          </span>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "5px 12px 5px 9px", borderRadius: 999, background: "rgba(47,143,209,0.14)", fontSize: 12, fontWeight: 900 }}>
            <Flame size={14} color="#f08a24" /> <Count value={m.streak} reduce={reduce} /> day streak
          </span>
        </div>
      </div>
    </Surface>
  );
}

/* -------------------------------------------------------------- analytics */

const VIEWS = [
  { id: "bars", label: "14 days", icon: BarChart3 },
  { id: "trend", label: "Trends", icon: Activity },
  { id: "heat", label: "Heatmap", icon: LayoutGrid },
  { id: "week", label: "Weekdays", icon: CalendarDays },
  { id: "hours", label: "By hour", icon: Clock },
];
const VIEW_META = {
  bars: ["Water intake, last 14 days", "Bars fill to your daily goal, the dashed line marks the target"],
  trend: ["30-day trend", "Daily intake with a 7-day moving average"],
  heat: ["Hydration heatmap", "Last 16 weeks. Deeper blue means closer to goal"],
  week: ["Best weekdays", "Average intake by day of the week"],
  hours: ["When you drink", "Millilitres logged per hour over 30 days, from your ticked reminders"],
};

function BarsView({ m }) {
  const data = m.d14.map((d) => ({ label: d.label, drunk: d.ml, short: Math.max(0, m.goal - d.ml), today: d.isToday, hit: d.ml >= m.goal }));
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} margin={{ top: 6, right: 4, bottom: 0, left: -12 }} barCategoryGap="20%">
        <defs>
          <linearGradient id="wh-bar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={WB2} /><stop offset="1" stopColor={WB3} /></linearGradient>
          <linearGradient id="wh-bar-hit" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7be0a8" /><stop offset="1" stopColor={GREEN} /></linearGradient>
        </defs>
        <CartesianGrid stroke="rgba(128,128,128,0.18)" vertical={false} />
        <XAxis dataKey="label" tick={{ fontSize: 9 }} interval={1} axisLine={false} tickLine={false} />
        <YAxis tick={{ fontSize: 9 }} axisLine={false} tickLine={false} width={44} domain={[0, Math.max(m.goal, ...data.map((d) => d.drunk))]} />
        <Tooltip cursor={{ fill: "rgba(128,128,128,0.12)" }} contentStyle={tipStyle} formatter={(v, n) => [`${v} ml`, n]} />
        <Bar dataKey="drunk" name="Drunk" stackId="s" animationDuration={1200} animationBegin={150} animationEasing="ease-out">
          {data.map((d, i) => <Cell key={i} fill={d.hit ? "url(#wh-bar-hit)" : "url(#wh-bar)"} fillOpacity={d.today ? 1 : 0.9} />)}
        </Bar>
        <Bar dataKey="short" name="Short of goal" stackId="s" fill="#d7dde3" radius={[6, 6, 0, 0]} animationDuration={900} animationBegin={500} animationEasing="ease-out" />
        <ReferenceLine y={m.goal} stroke={WB3} strokeDasharray="5 4" strokeWidth={1.5} />
      </BarChart>
    </ResponsiveContainer>
  );
}

function TrendView({ m }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <ComposedChart data={m.trend} margin={{ top: 6, right: 6, bottom: 0, left: -12 }}>
        <defs>
          <linearGradient id="wh-area" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={WB} stopOpacity={0.55} /><stop offset="1" stopColor={WB} stopOpacity={0.02} /></linearGradient>
        </defs>
        <CartesianGrid stroke="rgba(128,128,128,0.18)" vertical={false} />
        <XAxis dataKey="label" tick={{ fontSize: 9 }} interval={3} axisLine={false} tickLine={false} />
        <YAxis tick={{ fontSize: 9 }} axisLine={false} tickLine={false} width={44} domain={[0, Math.max(m.goal, ...m.trend.map((d) => d.ml))]} />
        <Tooltip contentStyle={tipStyle} formatter={(v, n) => [`${v} ml`, n]} />
        <ReferenceLine y={m.goal} stroke={WB3} strokeDasharray="5 4" strokeWidth={1.5} />
        <Area type="monotone" dataKey="ml" name="Intake" stroke={WB} strokeWidth={2.4} fill="url(#wh-area)" animationDuration={1400} animationBegin={100} />
        <Line type="monotone" dataKey="avg" name="7-day avg" stroke={INK} strokeWidth={2} strokeDasharray="5 4" dot={false} animationDuration={1600} animationBegin={600} />
      </ComposedChart>
    </ResponsiveContainer>
  );
}

function HeatView({ m }) {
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
    return `rgba(47,143,209,${(0.22 + (d.total / 100) * 0.78).toFixed(2)})`;
  };
  return (
    <div style={{ height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", gap: 10 }}>
      <div style={{ display: "flex", gap: 4, alignItems: "flex-start", justifyContent: "center" }}>
        <div style={{ display: "grid", gridTemplateRows: "repeat(7, 1fr)", gap: 4, fontSize: 9, fontWeight: 700, opacity: 0.55 }}>
          {DOW.map((d, i) => <span key={d} style={{ height: 22, lineHeight: "22px", visibility: i % 2 === 0 ? "visible" : "hidden" }}>{d}</span>)}
        </div>
        {cols.map((col, ci) => (
          <div key={ci} style={{ display: "grid", gridTemplateRows: "repeat(7, 22px)", gap: 4 }}>
            {col.map((d, ri) => d ? (
              <motion.div key={d.iso} title={`${niceDate(d.iso)}: ${d.ml} ml`}
                initial={{ scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} whileHover={{ scale: 1.35 }}
                transition={{ delay: 0.15 + ci * 0.035 + ri * 0.012, type: "spring", stiffness: 380, damping: 22 }}
                style={{ width: 22, height: 22, borderRadius: 6, background: color(d), outline: d.isToday ? `2px solid ${INK}` : "none", outlineOffset: 1, cursor: "default" }} />
            ) : <span key={"p" + ri} />)}
          </div>
        ))}
      </div>
      <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 6, fontSize: 10, fontWeight: 700, opacity: 0.7 }}>
        Less {[0.25, 0.5, 0.75, 1].map((a) => <i key={a} style={{ width: 12, height: 12, borderRadius: 4, background: `rgba(47,143,209,${a})`, display: "inline-block" }} />)} More
        <i style={{ width: 12, height: 12, borderRadius: 4, background: GREEN, display: "inline-block", marginLeft: 8 }} /> Goal hit
      </div>
    </div>
  );
}

function WeekView({ m }) {
  const top = Math.max(1, ...m.weekday.map((x) => x.ml), m.goal * 0.5);
  return (
    <div style={{ height: "100%", display: "flex", gap: 14, alignItems: "stretch", flexWrap: "wrap" }}>
      <div style={{ flex: "1 1 260px", minWidth: 220, height: "100%" }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={m.weekday} margin={{ top: 6, right: 4, bottom: 0, left: -12 }} barCategoryGap="22%">
            <CartesianGrid stroke="rgba(128,128,128,0.18)" vertical={false} />
            <XAxis dataKey="day" tick={{ fontSize: 10, fontWeight: 700 }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize: 9 }} axisLine={false} tickLine={false} width={44} />
            <Tooltip cursor={{ fill: "rgba(128,128,128,0.12)" }} contentStyle={tipStyle} formatter={(v) => [`${v} ml`, "Average"]} />
            <Bar dataKey="ml" radius={[8, 8, 0, 0]} animationDuration={1200} animationBegin={150}>
              {m.weekday.map((x) => <Cell key={x.day} fill={x.day === m.bestDow.day && x.ml > 0 ? GREEN : WB} />)}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div style={{ flex: "1 1 150px", display: "flex", flexDirection: "column", gap: 6, justifyContent: "center" }}>
        {m.weekday.map((x, i) => (
          <div key={x.day} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 11, fontWeight: 800 }}>
            <span style={{ width: 28 }}>{x.day}</span>
            <div style={{ flex: 1, height: 7, borderRadius: 99, background: TRACK, overflow: "hidden" }}>
              <motion.div initial={{ width: 0 }} animate={{ width: `${(x.ml / top) * 100}%` }} transition={{ duration: 0.9, ease: EASE, delay: 0.2 + i * 0.06 }} style={{ height: "100%", borderRadius: 99, background: x.day === m.bestDow.day && x.ml > 0 ? GREEN : `linear-gradient(90deg, ${WB2}, ${WB})` }} />
            </div>
            <span style={{ width: 52, textAlign: "right", opacity: 0.7 }}>{x.ml} ml</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function HoursView({ m }) {
  const data = m.hours.filter((h) => h.hour >= 5 && h.hour <= 23);
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} margin={{ top: 6, right: 4, bottom: 0, left: -12 }} barCategoryGap="14%">
        <CartesianGrid stroke="rgba(128,128,128,0.18)" vertical={false} />
        <XAxis dataKey="label" tick={{ fontSize: 9 }} interval={0} axisLine={false} tickLine={false} />
        <YAxis tick={{ fontSize: 9 }} axisLine={false} tickLine={false} width={44} />
        <Tooltip cursor={{ fill: "rgba(128,128,128,0.12)" }} contentStyle={tipStyle} formatter={(v) => [`${v} ml`, "Logged"]} />
        <Bar dataKey="ml" radius={[6, 6, 0, 0]} animationDuration={1200} animationBegin={150}>
          {data.map((h) => <Cell key={h.hour} fill={h.hour === m.topHour.hour && h.ml > 0 ? GREEN : h.now ? "#f08a24" : WB} fillOpacity={h.ml ? 1 : 0.35} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

function AnalyticsPanel({ m, panelStyle, reduce, onOpenTab }) {
  const [view, setView] = useState("bars");
  const [t, s] = VIEW_META[view];
  return (
    <Surface panelStyle={panelStyle} accent={WB} delay={0.15} style={{ padding: "14px 16px 12px" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap", marginBottom: 8 }}>
        <div>
          <AnimatePresence mode="wait">
            <motion.div key={view + "t"} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.18 }}>
              <div style={{ fontSize: 14, fontWeight: 900 }}>{t}</div>
              <div style={{ fontSize: 10.5, opacity: 0.6 }}>{s}</div>
            </motion.div>
          </AnimatePresence>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <Switcher items={VIEWS} value={view} onChange={setView} idPrefix="water-views" />
          {onOpenTab && (
            <motion.button type="button" whileHover={{ y: -2 }} whileTap={{ scale: 0.95 }} onClick={() => onOpenTab("analytics")}
              style={{ border: "1px solid rgba(37,36,34,0.2)", background: "rgba(255,255,255,0.5)", color: INK, borderRadius: 999, padding: "6px 12px", fontSize: 11.5, fontWeight: 800, cursor: "pointer" }}>
              Full analytics
            </motion.button>
          )}
        </div>
      </div>
      <div style={{ height: 250 }}>
        <AnimatePresence mode="wait">
          <motion.div key={view} initial={{ opacity: 0, y: 10, filter: "blur(3px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.25, ease: EASE }} style={{ height: "100%" }}>
            {view === "bars" && <BarsView m={m} />}
            {view === "trend" && <TrendView m={m} />}
            {view === "heat" && <HeatView m={m} />}
            {view === "week" && <WeekView m={m} />}
            {view === "hours" && <HoursView m={m} />}
          </motion.div>
        </AnimatePresence>
      </div>
    </Surface>
  );
}

/* ----------------------------------------------------------- new widgets */

/* Where you should be by now vs where you are, with an end-of-day projection. */
function PaceTracker({ m, panelStyle, reduce }) {
  const exp = clampPct((m.expected / m.goal) * 100);
  const act = clampPct(m.pct);
  const ahead = m.paceDiff >= 0;
  const color = m.pct >= 100 || ahead ? GREEN : ROSE;
  const proj = m.projection;
  return (
    <Shell title="Pace tracker" sub={`Plan runs ${formatWaterTime(`${pad2(Math.floor(m.start / 60))}:${pad2(m.start % 60)}`)} to ${formatWaterTime(`${pad2(Math.floor(m.end / 60) % 24)}:${pad2(m.end % 60)}`)}`} icon={Timer} accent={color} panelStyle={panelStyle} delay={0.2}>
      <div style={{ position: "relative", height: 74, margin: "10px 6px 4px" }}>
        <div style={{ position: "absolute", left: 0, right: 0, top: 30, height: 14, borderRadius: 99, background: TRACK, overflow: "hidden" }}>
          <motion.div initial={{ width: 0 }} animate={{ width: `${act}%` }} transition={{ duration: 1.2, ease: EASE }}
            style={{ height: "100%", borderRadius: 99, background: `linear-gradient(90deg, ${WB2}, ${WB})`, position: "relative", overflow: "hidden" }}>
            <span className="wh-sheen" style={{ position: "absolute", top: 0, bottom: 0, width: "35%", background: "linear-gradient(100deg, transparent, rgba(255,255,255,0.7), transparent)" }} />
          </motion.div>
        </div>
        {/* expected-by-now marker */}
        <motion.div initial={{ left: 0, opacity: 0 }} animate={{ left: `${exp}%`, opacity: 1 }} transition={{ duration: 1.2, ease: EASE, delay: 0.2 }} style={{ position: "absolute", top: 0, bottom: 0, width: 0 }}>
          <span style={{ position: "absolute", left: -1.5, top: 22, height: 30, width: 3, borderRadius: 3, background: INK, opacity: 0.8 }} />
          <motion.span animate={reduce ? undefined : { y: [0, -3, 0] }} transition={{ duration: 1.8, repeat: Infinity }}
            style={{ position: "absolute", left: -26, top: -2, padding: "2px 8px", borderRadius: 99, background: INK, color: "#fff", fontSize: 9, fontWeight: 900, whiteSpace: "nowrap" }}>SHOULD BE</motion.span>
        </motion.div>
        <div style={{ position: "absolute", left: 0, right: 0, top: 56, display: "flex", justifyContent: "space-between", fontSize: 9.5, fontWeight: 800, opacity: 0.55 }}>
          <span>0</span><span>{m.goal.toLocaleString("en-IN")} ml</span>
        </div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8, marginTop: 6 }}>
        {[
          ["Drunk", fmtMl(m.todayMl), WB],
          ["Should be", fmtMl(m.expected), INK],
          [ahead ? "Ahead" : "Behind", `${ahead ? "+" : "-"}${Math.abs(Math.round(m.paceDiff))} ml`, color],
        ].map(([l, v, c], i) => (
          <motion.div key={l} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 + i * 0.08 }}
            style={{ borderRadius: 14, padding: "8px 10px", background: `${c}12`, minWidth: 0 }}>
            <div style={{ fontSize: 10, fontWeight: 800, opacity: 0.6 }}>{l}</div>
            <div style={{ fontSize: 14, fontWeight: 900, color: c, whiteSpace: "nowrap" }}>{v}</div>
          </motion.div>
        ))}
      </div>
      <div style={{ fontSize: 11.5, fontWeight: 700, opacity: 0.75, marginTop: 10, display: "flex", alignItems: "center", gap: 6 }}>
        <Zap size={13} color={WB} />
        {m.pct >= 100 ? "Goal done. Anything extra is a bonus." : proj == null ? "Projection appears once the day is under way." : proj >= m.goal ? `At this pace you land near ${fmtMl(proj)}. On target.` : `At this pace you land near ${fmtMl(proj)}. Sip a little faster.`}
      </div>
    </Shell>
  );
}

/* Today's reminders as a live rail: each slot is a drop, a NOW marker glides along. */
function DayRail({ m, panelStyle, reduce }) {
  const slots = m.slots;
  const span = Math.max(60, m.end - m.start);
  const pos = (x) => clampPct(((x - m.start) / span) * 100);
  const nowIn = m.nowMin >= m.start && m.nowMin <= m.end;
  const col = (st) => (st === "done" ? GREEN : st === "missed" ? ROSE : st === "due" ? "#f08a24" : st === "off" ? "#b3ac99" : WB);
  return (
    <Shell title="Reminder rail" sub={`${m.slotsDone} of ${slots.length} sips done${m.missed ? `, ${m.missed} missed` : ""}`} icon={Clock} accent={WB} panelStyle={panelStyle} delay={0.22}>
      {!slots.length ? <div style={{ padding: 22, textAlign: "center", fontSize: 12, opacity: 0.6 }}>No reminder times yet. Add one in the widget on the left.</div> : (
        <div style={{ position: "relative", height: 112, margin: "0 22px" }}>
          <div style={{ position: "absolute", left: 0, right: 0, top: 54, height: 6, borderRadius: 99, background: TRACK }} />
          <motion.div initial={{ width: 0 }} animate={{ width: `${nowIn ? pos(m.nowMin) : m.nowMin > m.end ? 100 : 0}%` }} transition={{ duration: 1.4, ease: EASE, delay: 0.3 }}
            style={{ position: "absolute", left: 0, top: 54, height: 6, borderRadius: 99, background: `linear-gradient(90deg, ${WB2}, ${WB})`, boxShadow: `0 0 12px ${WB}88` }} />
          {slots.map((s, i) => {
            const up = i % 2 === 0;
            const c = col(s.st);
            return (
              <motion.div key={s.id} initial={{ opacity: 0, scale: 0 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.3 + i * 0.05, type: "spring", stiffness: 380, damping: 20 }}
                style={{ position: "absolute", left: `${pos(s.mins)}%`, top: 57, width: 0, height: 0 }}>
                <i style={{ position: "absolute", left: -1, top: up ? -22 : 0, width: 2, height: 22, background: `${c}88` }} />
                <motion.div whileHover={{ scale: 1.3, zIndex: 5 }} title={`${formatWaterTime(s.time)} · ${s.ml} ml`}
                  style={{ position: "absolute", left: -13, top: up ? -48 : 22, width: 26, height: 26, borderRadius: "50%", background: "#fff", border: `2.5px solid ${c}`, display: "flex", alignItems: "center", justifyContent: "center", boxShadow: `0 4px 10px ${c}44` }}>
                  {(s.st === "later" || s.st === "due") && !reduce && <motion.i aria-hidden animate={{ scale: [1, 1.8], opacity: [0.5, 0] }} transition={{ duration: 1.8, repeat: Infinity, delay: i * 0.15 }} style={{ position: "absolute", inset: 0, borderRadius: "50%", border: `2px solid ${c}` }} />}
                  {s.done ? <CheckCircle2 size={14} color={GREEN} /> : <Droplets size={12} color={c} />}
                </motion.div>
                <div style={{ position: "absolute", left: -26, width: 52, top: up ? -64 : 50, textAlign: "center", fontSize: 8.5, fontWeight: 900, opacity: 0.6, whiteSpace: "nowrap" }}>
                  {formatWaterTime(s.time).replace(":00", "")}
                </div>
              </motion.div>
            );
          })}
          {nowIn && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1, left: `${pos(m.nowMin)}%` }} transition={{ left: { duration: 1.4, ease: EASE, delay: 0.3 }, opacity: { delay: 0.3 } }}
              style={{ position: "absolute", top: 0, bottom: 0, width: 0 }}>
              <span style={{ position: "absolute", left: -1.5, top: 10, bottom: 6, width: 3, borderRadius: 3, background: `linear-gradient(180deg, transparent, ${ROSE}, transparent)`, boxShadow: `0 0 12px ${ROSE}` }} />
              <motion.span animate={reduce ? undefined : { y: [0, -2, 0] }} transition={{ duration: 1.6, repeat: Infinity }}
                style={{ position: "absolute", left: -15, top: 0, padding: "1px 7px", borderRadius: 99, background: ROSE, color: "#fff", fontSize: 8.5, fontWeight: 900, letterSpacing: 0.5 }}>NOW</motion.span>
            </motion.div>
          )}
        </div>
      )}
    </Shell>
  );
}

function ScoreGauge({ m, panelStyle, reduce }) {
  const R = 86, CX = 110, CY = 108;
  const arc = `M ${CX - R} ${CY} A ${R} ${R} 0 0 1 ${CX + R} ${CY}`;
  const tier = m.score >= 85 ? "Fully hydrated" : m.score >= 65 ? "Strong" : m.score >= 40 ? "Steady" : m.score > 0 ? "Warming up" : "Not started";
  const color = m.score >= 85 ? GREEN : m.score >= 65 ? TEAL : m.score >= 40 ? WB : ROSE;
  const parts = [["30-day average", clampPct((m.avg30 / m.goal) * 100), WB], ["This week", clampPct((m.avg7 / m.goal) * 100), TEAL], ["Streak (14 max)", (Math.min(m.streak, 14) / 14) * 100, "#f08a24"]];
  return (
    <Shell title="Hydration score" sub="One number for how steady you are" icon={Gauge} accent={color} panelStyle={panelStyle} delay={0.25}>
      <div style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap", justifyContent: "center" }}>
        <div style={{ position: "relative", width: 220, height: 130 }}>
          <svg width={220} height={130} viewBox="0 0 220 130" style={{ overflow: "visible" }}>
            <defs><linearGradient id="wh-gauge" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor={ROSE} /><stop offset="0.5" stopColor={WB} /><stop offset="1" stopColor={GREEN} /></linearGradient></defs>
            <path d={arc} fill="none" stroke={TRACK} strokeWidth={14} strokeLinecap="round" />
            <motion.path d={arc} fill="none" stroke="url(#wh-gauge)" strokeWidth={14} strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: m.score / 100 }} transition={{ duration: 1.5, ease: EASE }} />
            <motion.g initial={{ rotate: -90 }} animate={{ rotate: -90 + (m.score / 100) * 180 }} transition={{ type: "spring", stiffness: 70, damping: 12, delay: 0.2 }} style={{ transformOrigin: `${CX}px ${CY}px` }}>
              <line x1={CX} y1={CY} x2={CX} y2={CY - R + 14} stroke={INK} strokeWidth={3} strokeLinecap="round" />
              <circle cx={CX} cy={CY} r={7} fill={INK} />
            </motion.g>
          </svg>
          <div style={{ position: "absolute", left: 0, right: 0, bottom: -6, textAlign: "center" }}>
            <div style={{ fontSize: 30, fontWeight: 900, letterSpacing: -1, lineHeight: 1, color }}><Count value={m.score} reduce={reduce} /></div>
            <div style={{ fontSize: 10.5, fontWeight: 900, opacity: 0.7 }}>{tier}</div>
          </div>
        </div>
        <div style={{ flex: "1 1 160px", display: "flex", flexDirection: "column", gap: 9, minWidth: 150 }}>
          {parts.map(([l, v, c], i) => (
            <div key={l}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10.5, fontWeight: 800, marginBottom: 3 }}><span>{l}</span><span style={{ opacity: 0.7 }}>{Math.round(v)}%</span></div>
              <div style={{ height: 6, borderRadius: 99, background: TRACK, overflow: "hidden" }}>
                <motion.div initial={{ width: 0 }} animate={{ width: `${v}%` }} transition={{ duration: 1, ease: EASE, delay: 0.2 + i * 0.12 }} style={{ height: "100%", borderRadius: 99, background: c }} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </Shell>
  );
}

/* One tiny glass per glass of the goal; each fills with a wave when you drink it. */
function MiniGlass({ fill, index, reduce }) {
  const id = "mg" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const GLASS = "M6 4 H34 L30 50 Q30 54 26 54 H14 Q10 54 10 50 Z";
  const y = 54 - 50 * clampPct(fill * 100) / 100;
  return (
    <motion.div initial={{ opacity: 0, y: 14, scale: 0.7 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ delay: 0.25 + index * 0.04, type: "spring", stiffness: 320, damping: 18 }}
      whileHover={{ y: -4, rotate: -4 }} style={{ width: 40 }}>
      <svg viewBox="0 0 40 58" width="40" height="58" aria-hidden style={{ overflow: "visible" }}>
        <defs>
          <clipPath id={id}><path d={GLASS} /></clipPath>
          <linearGradient id={id + "g"} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={WB2} /><stop offset="1" stopColor={WB3} /></linearGradient>
        </defs>
        <path d={GLASS} fill="rgba(255,255,255,0.4)" />
        <g clipPath={`url(#${id})`}>
          <motion.g initial={{ y: 54 }} animate={{ y }} transition={{ type: "spring", stiffness: 60, damping: 14, delay: 0.3 + index * 0.06 }} style={{ opacity: fill > 0 ? 1 : 0 }}>
            <path d={WAVE} fill={`url(#${id}g)`} className={reduce ? undefined : "wh-wv"} />
          </motion.g>
        </g>
        <path d={GLASS} fill="none" stroke="rgba(37,36,34,0.35)" strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M12 12 L13.5 44" stroke="rgba(255,255,255,0.8)" strokeWidth="2" strokeLinecap="round" />
      </svg>
    </motion.div>
  );
}

function GlassWall({ m, panelStyle, reduce }) {
  const n = Math.min(m.goalGlasses, 24);
  return (
    <Shell title="Glass wall" sub={`${m.gl} ml per glass. ${Math.min(n, Math.floor(m.glasses))} of ${m.goalGlasses} filled`} icon={GlassWater} accent={WB} panelStyle={panelStyle} delay={0.28} style={{ minHeight: 250 }}
      right={<span style={{ minWidth: 28, height: 28, padding: "0 8px", borderRadius: 99, background: INK, color: "#fff", fontSize: 12, fontWeight: 900, display: "inline-flex", alignItems: "center", justifyContent: "center" }}><Count value={Math.floor(m.glasses)} reduce={reduce} /></span>}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "10px 8px", justifyContent: "center", padding: "6px 2px" }}>
        {Array.from({ length: n }, (_, i) => <MiniGlass key={i} index={i} reduce={reduce} fill={Math.max(0, Math.min(1, m.glasses - i))} />)}
      </div>
    </Shell>
  );
}

/* Mon to Sun: each day is a little tank that fills toward the goal. */
function WeekDrops({ m, panelStyle, reduce }) {
  return (
    <Shell title="This week" sub={`${m.thisWeekDays.filter((d) => d.ml >= m.goal).length} of 7 days at goal`} icon={CalendarDays} accent={TEAL} panelStyle={panelStyle} delay={0.3} style={{ minHeight: 250 }}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 8, alignItems: "end", height: 170 }}>
        {m.thisWeekDays.map((d, i) => {
          const p = clampPct((d.ml / m.goal) * 100);
          const hit = d.ml >= m.goal;
          return (
            <div key={d.name} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6, height: "100%", justifyContent: "flex-end" }}>
              <div style={{ fontSize: 10, fontWeight: 900, opacity: d.future ? 0.3 : 0.75 }}>{d.ml ? `${(d.ml / 1000).toFixed(1)}L` : d.future ? "" : "0"}</div>
              <motion.div whileHover={{ y: -3 }} title={`${d.name}: ${d.ml} ml`}
                style={{ position: "relative", width: "100%", maxWidth: 40, flex: 1, minHeight: 80, borderRadius: 14, background: TRACK, overflow: "hidden", outline: d.isToday ? `2px solid ${INK}` : "none", outlineOffset: 2, opacity: d.future ? 0.5 : 1 }}>
                <motion.div initial={{ height: 0 }} animate={{ height: `${p}%` }} transition={{ type: "spring", stiffness: 60, damping: 15, delay: 0.3 + i * 0.07 }}
                  style={{ position: "absolute", left: 0, right: 0, bottom: 0, background: hit ? `linear-gradient(180deg, #7be0a8, ${GREEN})` : `linear-gradient(180deg, ${WB2}, ${WB})`, borderRadius: "10px 10px 0 0" }}>
                  <span className={reduce ? undefined : "wh-sheen"} style={{ position: "absolute", top: 0, bottom: 0, width: "40%", background: "linear-gradient(100deg, transparent, rgba(255,255,255,0.45), transparent)" }} />
                </motion.div>
                {hit && <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.9 + i * 0.07, type: "spring" }} style={{ position: "absolute", top: 5, left: 0, right: 0, display: "flex", justifyContent: "center", color: "#fff" }}><CheckCircle2 size={14} /></motion.span>}
              </motion.div>
              <div style={{ fontSize: 10.5, fontWeight: 900, opacity: d.isToday ? 1 : 0.6 }}>{d.name}</div>
            </div>
          );
        })}
      </div>
    </Shell>
  );
}

function TimeBlocks({ m, panelStyle, reduce }) {
  return (
    <Shell title="Time of day" sub="How each part of the day is going" icon={Sun} accent={AMBER} panelStyle={panelStyle} delay={0.3}>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        {m.blocks.map((b, i) => {
          const Ico = b.icon;
          const pct = b.total ? (b.done / b.total) * 100 : 0;
          return (
            <motion.div key={b.id} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 + i * 0.08, duration: 0.45, ease: EASE }} whileHover={{ y: -3 }}
              style={{ display: "flex", alignItems: "center", gap: 10, padding: "9px 10px", borderRadius: 16, background: `${b.color}14` }}>
              <Ring size={54} stroke={6} pct={pct} from={b.color} to={b.color} delay={0.3 + i * 0.1}>
                <motion.span animate={reduce ? undefined : { rotate: [0, 12, -12, 0] }} transition={{ duration: 3.4, repeat: Infinity, delay: i * 0.5 }} style={{ color: b.color, display: "inline-flex" }}><Ico size={17} /></motion.span>
              </Ring>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 12, fontWeight: 900 }}>{b.label}</div>
                <div style={{ fontSize: 10, opacity: 0.6 }}>{b.range}</div>
                <div style={{ fontSize: 11, fontWeight: 900, marginTop: 1 }}>{b.total ? `${b.done}/${b.total} · ${b.ml} ml` : "No reminders"}</div>
              </div>
            </motion.div>
          );
        })}
      </div>
    </Shell>
  );
}

function Milestones({ m, panelStyle, reduce }) {
  return (
    <Shell title="Streak badges" sub={`Best streak ${m.bestStreak} days at goal`} icon={Medal} accent={ROSE} panelStyle={panelStyle} delay={0.32} style={{ minHeight: 250 }}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(78px, 1fr))", gap: 10 }}>
        {MILESTONES.map((n, i) => {
          const on = m.bestStreak >= n;
          return (
            <motion.div key={n} initial={{ opacity: 0, scale: 0.6, rotate: -12 }} animate={{ opacity: on ? 1 : 0.5, scale: 1, rotate: 0 }} transition={{ delay: 0.25 + i * 0.07, type: "spring", stiffness: 320, damping: 16 }} whileHover={{ y: -4, scale: 1.06 }}
              style={{ position: "relative", overflow: "hidden", borderRadius: 18, padding: "12px 6px", textAlign: "center", background: on ? `linear-gradient(145deg, ${WB3}, ${WB})` : "rgba(37,36,34,0.08)", color: on ? "#fff" : INK }}>
              {on && !reduce && <motion.i aria-hidden style={{ position: "absolute", top: 0, bottom: 0, width: "30%", background: "linear-gradient(100deg, transparent, rgba(255,255,255,0.3), transparent)" }} animate={{ left: ["-40%", "140%"] }} transition={{ duration: 1.6, repeat: Infinity, repeatDelay: 3 + i * 0.5 }} />}
              <div style={{ position: "relative", display: "inline-flex", color: on ? "#bfe9ff" : "inherit" }}>{on ? <Medal size={22} /> : <Lock size={20} />}</div>
              <div style={{ position: "relative", fontSize: 19, fontWeight: 900, letterSpacing: -0.5, lineHeight: 1.1, marginTop: 3 }}>{n}</div>
              <div style={{ position: "relative", fontSize: 9.5, fontWeight: 800, opacity: 0.75 }}>days</div>
            </motion.div>
          );
        })}
      </div>
    </Shell>
  );
}

function TopHours({ m, panelStyle, reduce }) {
  const rows = [...m.hours].filter((h) => h.ml > 0).sort((a, b) => b.ml - a.ml).slice(0, 5);
  const top = Math.max(1, ...rows.map((r) => r.ml));
  return (
    <Shell title="Favourite hours" sub="Your five strongest drinking hours, last 30 days" icon={Waves} accent={TEAL} panelStyle={panelStyle} delay={0.34} style={{ minHeight: 250 }}>
      {!rows.length ? <div style={{ padding: 22, textAlign: "center", fontSize: 12, opacity: 0.6 }}>Tick a few reminders and your best hours show up here.</div> : (
        <div style={{ display: "flex", flexDirection: "column", gap: 11 }}>
          {rows.map((r, i) => (
            <div key={r.hour}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11.5, fontWeight: 800, marginBottom: 3 }}>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>{i === 0 && <Trophy size={13} color="#f6c343" />}{formatWaterTime(`${pad2(r.hour)}:00`)}</span>
                <span style={{ opacity: 0.65 }}><Count value={r.ml} reduce={reduce} /> ml</span>
              </div>
              <div style={{ height: 9, borderRadius: 99, background: TRACK, overflow: "hidden" }}>
                <motion.div initial={{ width: 0 }} animate={{ width: `${(r.ml / top) * 100}%` }} transition={{ duration: 1, ease: EASE, delay: 0.2 + i * 0.1 }}
                  style={{ height: "100%", borderRadius: 99, background: i === 0 ? `linear-gradient(90deg, ${TEAL}, #7be0c8)` : `linear-gradient(90deg, ${WB}, ${WB2})` }} />
              </div>
            </div>
          ))}
        </div>
      )}
    </Shell>
  );
}

/* ------------------------------------------------------------------- main */

export default function WaterHub({ state, widgets, panelStyle, onOpenTab }) {
  const reduce = !!useReducedMotion();
  const now = useNowMinute();
  const m = useWaterModel(state, now);
  const scrollRef = useRef(null);
  const { scrollYProgress, scrollY } = useScroll({ container: scrollRef });
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 24, mass: 0.4 });
  const parY1 = useTransform(scrollY, [0, 400], [0, -40]);
  const parY2 = useTransform(scrollY, [0, 400], [0, -90]);

  const arrow = m.delta > 0 ? TrendingUp : m.delta < 0 ? TrendingDown : Minus;
  const deltaColor = m.delta > 0 ? GREEN : m.delta < 0 ? ROSE : WB;
  const summary = m.left === 0 ? "Today's water goal is done. Nicely hydrated." : `${m.left} ml to go for today's goal of ${m.goal} ml.`;
  const waterWidget = isValidElement(widgets.water) ? cloneElement(widgets.water, { bottleSize: 112, quickMl: true }) : widgets.water;

  return (
    <motion.div
      ref={scrollRef} className="btl-scroll" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.25 }}
      style={{ flex: 1, minHeight: 0, overflowY: "auto", overscrollBehavior: "contain", paddingRight: 4, paddingBottom: 16, position: "relative" }}
    >
      <style>{HUB_CSS}</style>
      {/* scroll-linked progress line */}
      <div style={{ position: "sticky", top: 0, height: 0, zIndex: 20 }}>
        <motion.div style={{ scaleX: progress, transformOrigin: "0 50%", height: 3, borderRadius: 3, background: `linear-gradient(90deg, ${WB2}, ${WB}, ${TEAL})`, boxShadow: `0 0 10px ${WB}99` }} />
      </div>

      {/* header with parallax drops */}
      <div style={{ position: "relative", display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 12, flexWrap: "wrap", margin: "4px 0 14px" }}>
        {!reduce && (
          <>
            <motion.span aria-hidden style={{ y: parY1, position: "absolute", left: "46%", top: -4, color: WB2, opacity: 0.55, pointerEvents: "none" }}><Droplets size={22} /></motion.span>
            <motion.span aria-hidden style={{ y: parY2, position: "absolute", left: "58%", top: 8, color: WB, opacity: 0.4, pointerEvents: "none" }}><Droplets size={14} /></motion.span>
            <motion.span aria-hidden style={{ y: parY1, position: "absolute", left: "70%", top: -2, color: TEAL, opacity: 0.35, pointerEvents: "none" }}><Droplets size={18} /></motion.span>
          </>
        )}
        <div style={{ minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <motion.span initial={{ y: -24, opacity: 0, scale: 0.5 }} animate={{ y: 0, opacity: 1, scale: 1 }} transition={{ type: "spring", stiffness: 260, damping: 12 }} style={{ display: "inline-flex" }}><DropIcon size={28} live={!reduce} /></motion.span>
            <motion.h1 initial={{ opacity: 0, x: -14 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.45, ease: EASE }} style={{ margin: 0, fontSize: 30, fontWeight: 900, letterSpacing: -0.8 }}>Water</motion.h1>
            {m.streak > 0 && (
              <motion.span initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.25, type: "spring" }} style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 13, fontWeight: 900 }}>
                <Flame size={16} color="#f08a24" />{m.streak}
              </motion.span>
            )}
          </div>
          <p style={{ margin: "6px 0 0", fontSize: 13, opacity: 0.7, maxWidth: 520 }}>{summary}</p>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "minmax(340px, 0.9fr) minmax(400px, 1.7fr)", gap: 12, alignItems: "start", marginBottom: 12 }}>
        {/* left: the real Drink Water widget (bottle + reminders), pinned while the right side scrolls */}
        <div style={{ display: "flex", flexDirection: "column", gap: 12, minWidth: 0, position: "sticky", top: 0, alignSelf: "start" }}>
          <WidgetFrame title="Drink Water" icon={Droplets} accent={WB} done={m.slotsDone} total={m.slots.length} height="max(620px, calc(100vh - 170px))" panelStyle={panelStyle} delay={0.2} reduce={reduce}>
            {waterWidget}
          </WidgetFrame>
        </div>

        {/* right: live hero + tiles, then analytics + pro widgets */}
        <div style={{ display: "flex", flexDirection: "column", gap: 12, minWidth: 0 }}>
          <Hero m={m} panelStyle={panelStyle} reduce={reduce} />
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 12 }}>
            <StatTile label="Today" value={m.todayMl} suffix=" ml" hint={`${Math.round(m.pct)}% of goal`} icon={Droplets} color={WB} spark={m.spark} delay={0.15} panelStyle={panelStyle} reduce={reduce} />
            <StatTile label="Glasses" value={Math.floor(m.glasses)} hint={`${m.gl} ml each, ${m.goalGlasses} to goal`} icon={GlassWater} color={TEAL} delay={0.22} panelStyle={panelStyle} reduce={reduce} />
            <StatTile label="7-day average" value={m.avg7} suffix=" ml" hint="per day" icon={Activity} color="#5c6bc0" spark={m.d14.slice(-7).map((d) => d.total)} delay={0.29} panelStyle={panelStyle} reduce={reduce} />
            <StatTile label="Goal streak" value={m.streak} hint="days at goal" icon={Flame} color="#f08a24" delay={0.36} panelStyle={panelStyle} reduce={reduce} />
          </div>
          <AnalyticsPanel m={m} panelStyle={panelStyle} reduce={reduce} onOpenTab={onOpenTab} />
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 12 }}>
            <Insight icon={CalendarCheck} label="Goal days" value={`${m.perfect} in 30 days`} sub={`${fmtL(m.total30)} drunk in total`} color={GREEN} delay={0.2} panelStyle={panelStyle} reduce={reduce} />
            <Insight icon={arrow} label="This week vs last" value={`${m.delta > 0 ? "+" : ""}${m.delta} ml`} sub={`${m.avg7} ml now, ${Math.round(m.lastWeek)} before`} color={deltaColor} delay={0.27} panelStyle={panelStyle} reduce={reduce} />
            <Insight icon={Trophy} label="Best day" value={m.best && m.best.ml > 0 ? niceDate(m.best.iso) : "No data yet"} sub={m.best && m.best.ml > 0 ? fmtMl(m.best.ml) : "Log some water"} color="#f6c343" delay={0.34} panelStyle={panelStyle} reduce={reduce} />
            <Insight icon={Layers} label="Best weekday" value={m.bestDow.ml > 0 ? m.bestDow.day : "None yet"} sub={m.bestDow.ml > 0 ? `${m.bestDow.ml} ml on average` : "Needs a few days"} color={TEAL} delay={0.41} panelStyle={panelStyle} reduce={reduce} />
          </div>
          <PaceTracker m={m} panelStyle={panelStyle} reduce={reduce} />
          <DayRail m={m} panelStyle={panelStyle} reduce={reduce} />
          <ScoreGauge m={m} panelStyle={panelStyle} reduce={reduce} />
        </div>
      </div>

      {/* below: deeper analysis widgets */}
      <div style={{ fontSize: 16, fontWeight: 900, margin: "6px 2px 10px", display: "flex", alignItems: "center", gap: 8 }}><Target size={16} color={WB} />Deeper analysis</div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(330px, 1fr))", gap: 12 }}>
        <GlassWall m={m} panelStyle={panelStyle} reduce={reduce} />
        <WeekDrops m={m} panelStyle={panelStyle} reduce={reduce} />
        <TimeBlocks m={m} panelStyle={panelStyle} reduce={reduce} />
        <TopHours m={m} panelStyle={panelStyle} reduce={reduce} />
        <Milestones m={m} panelStyle={panelStyle} reduce={reduce} />
      </div>
    </motion.div>
  );
}
