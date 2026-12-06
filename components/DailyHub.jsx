"use client";
import { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import {
  ResponsiveContainer, BarChart, Bar, Cell, XAxis, YAxis, Tooltip, CartesianGrid, ComposedChart, Area, Line,
} from "recharts";
import {
  CalendarClock, Trophy, TrendingUp, TrendingDown, Minus, CalendarCheck, ChevronRight, ListChecks, AlertTriangle,
  BarChart3, Activity, LayoutGrid, CalendarDays, Timer, Hourglass, Sunrise, Sun, Sunset, Moon, Gauge, PieChart,
  Layers, Medal, Zap, CheckCircle2, Lock,
} from "lucide-react";
import {
  ACC, ACC2, INK, GREEN, BLUE, ROSE, TRACK, EASE, DOW, tipStyle, pad2, isoOf, clampPct, niceDate, dowIdx,
  Count, Tilt, FlameIcon, Ring, Spark, Surface, Switcher, StatTile, Insight, WidgetFrame, BarsView, HeatView, WeekView,
} from "@/components/GoalsHub";

/* DAILY WORKS TAB — full upgrade (desktop sidebar → Daily Works).
   Left: live hero (ring, ticking clock, next-up countdown) + stat tiles + the REAL Time Table
   widget in an animated frame (all editing / drag / recurring / reminders unchanged).
   Right + below: pro analysis — 7-view analytics panel, insight cards, 24h day timeline,
   consistency gauge, time-of-day blocks, category donut, focus-time, streak milestones.
   Calendar / Clock / Focus Timer widgets are no longer on this tab (still on Overview).
   Everything is derived from existing state (timeTable, widgetHistory.timeTable, widgetStreaks,
   focusTimer) — no schema change, no new dependency. */

const CATS = {
  study: ["Study", "📚", "#98c1d9"], work: ["Work", "💼", "#fca311"], health: ["Health", "💪", "#4a7c59"],
  rest: ["Rest", "🛌", "#b083f0"], personal: ["Personal", "🧑", "#f4d35e"], sleep: ["Sleep", "😴", "#5c6bc0"],
  meals: ["Meals", "🍽️", "#e07a5f"], commute: ["Commute", "🚗", "#457b9d"], exercise: ["Exercise", "🏋️", "#e63946"],
  family: ["Family", "👨‍👩‍👧", "#f77f00"], social: ["Social", "🎉", "#ff6f91"], chores: ["Chores", "🧹", "#8d99ae"],
  finance: ["Finance", "💰", "#2a9d8f"], hobby: ["Hobby", "🎨", "#9d4edd"], meeting: ["Meeting", "🗓️", "#219ebc"],
  other: ["Other", "🔖", "#b3ac99"],
};
const catOf = (k) => { const c = CATS[k] || CATS.other; return { label: c[0], emoji: c[1], color: c[2] }; };
const FOCUS_DEFAULT = [
  { id: "screenTime", label: "Screen time", color: "#e07a5f" }, { id: "socialMedia", label: "Social media", color: "#9d4edd" },
  { id: "deepWork", label: "Deep work", color: "#4a7c59" }, { id: "study", label: "Study", color: "#98c1d9" },
];
const BLOCKS = [
  { id: "morning", label: "Morning", range: "5 AM to 12 PM", from: 300, to: 720, icon: Sunrise, color: ACC },
  { id: "afternoon", label: "Afternoon", range: "12 PM to 5 PM", from: 720, to: 1020, icon: Sun, color: "#f4a261" },
  { id: "evening", label: "Evening", range: "5 PM to 9 PM", from: 1020, to: 1260, icon: Sunset, color: ROSE },
  { id: "night", label: "Night", range: "9 PM to 5 AM", from: 1260, to: 1740, icon: Moon, color: "#5c6bc0" },
];
const MILESTONES = [3, 7, 14, 21, 30, 60, 100];

const toMin = (t) => { const [h, m] = String(t || "0:0").split(":").map(Number); return (h || 0) * 60 + (m || 0); };
const fmt12 = (t) => { const mm = toMin(t); const h24 = Math.floor(mm / 60) % 24; return `${h24 % 12 || 12}:${pad2(mm % 60)} ${h24 >= 12 ? "PM" : "AM"}`; };
const fmtMins = (n) => { const v = Math.max(0, Math.round(n)); return v < 60 ? `${v}m` : `${Math.floor(v / 60)}h ${v % 60 ? (v % 60) + "m" : ""}`.trim(); };
const fmtSecs = (s) => { const v = Math.max(0, Math.floor(s)); const h = Math.floor(v / 3600), m = Math.floor((v % 3600) / 60), x = v % 60; return h ? `${h}h ${pad2(m)}m ${pad2(x)}s` : m ? `${m}m ${pad2(x)}s` : `${x}s`; };

function useNowMinute() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const id = setInterval(() => setNow(new Date()), 30000); return () => clearInterval(id); }, []);
  return now;
}

/* ------------------------------------------------------------------- data */

function useDailyModel(state, now) {
  const nowKey = `${now.getFullYear()}${now.getMonth()}${now.getDate()}${now.getHours()}${now.getMinutes()}`;
  return useMemo(() => {
    const tt = Array.isArray(state.timeTable) ? state.timeTable.filter(Boolean) : [];
    const wh = state.widgetHistory?.timeTable || {};
    const today = isoOf(now);
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const total = tt.length;
    const done = tt.filter((t) => t.done).length;
    const live = total ? (done / total) * 100 : 0;
    const sorted = [...tt].sort((a, b) => toMin(a.time) - toMin(b.time));
    const upcoming = sorted.filter((t) => !t.done && toMin(t.time) >= nowMin);
    const overdue = sorted.filter((t) => !t.done && toMin(t.time) < nowMin);
    const next = upcoming[0] || null;
    const prevMin = next ? (sorted.filter((t) => toMin(t.time) < toMin(next.time)).map((t) => toMin(t.time)).pop() ?? 0) : 0;

    const days = [];
    for (let i = 111; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const iso = isoOf(d);
      const isToday = iso === today;
      days.push({
        iso, date: d, dow: dowIdx(d), label: `${d.getDate()}/${d.getMonth() + 1}`, isToday,
        total: clampPct(isToday ? live : wh[iso] || 0),
        has: isToday ? total > 0 : wh[iso] !== undefined,
      });
    }
    const d14 = days.slice(-14), d30 = days.slice(-30);
    const ma = d30.map((d, i) => { const w = d30.slice(Math.max(0, i - 6), i + 1); return Math.round(w.reduce((s, x) => s + x.total, 0) / w.length); });
    const trend = d30.map((d, i) => ({ label: d.label, pct: Math.round(d.total), avg: ma[i] }));
    const avg = (a) => (a.length ? a.reduce((s, x) => s + x.total, 0) / a.length : 0);
    const thisWeek = avg(days.slice(-7)), lastWeek = avg(days.slice(-14, -7));
    const perfect = d30.filter((d) => d.total >= 100).length;
    const best = d30.reduce((b, d) => (d.total > (b?.total ?? -1) ? d : b), null);

    let run = 0, bestRun = 0;
    const chain = [];
    days.forEach((d) => { if (d.total >= 100) { run++; bestRun = Math.max(bestRun, run); } else run = 0; });
    d30.forEach((d) => chain.push(d.total >= 100 ? 2 : d.total > 0 ? 1 : 0));
    const streak = state.widgetStreaks?.timeTable || 0;
    const bestStreak = Math.max(bestRun, streak);

    const firstIdx = days.findIndex((d) => d.has);
    const span = firstIdx < 0 ? [] : days.slice(Math.max(firstIdx, 28));
    const sums = Array(7).fill(0), cnt = Array(7).fill(0);
    span.forEach((d) => { sums[d.dow] += d.total; cnt[d.dow] += 1; });
    const weekday = DOW.map((name, i) => ({ day: name, score: cnt[i] ? Math.round(sums[i] / cnt[i]) : 0 }));
    const bestDow = weekday.reduce((b, w) => (w.score > b.score ? w : b), weekday[0]);

    const hours = Array.from({ length: 24 }, (_, h) => ({ hour: h, label: h === 0 ? "12a" : h < 12 ? `${h}a` : h === 12 ? "12p" : `${h - 12}p`, done: 0, pending: 0, now: h === now.getHours() }));
    tt.forEach((t) => { const h = Math.floor(toMin(t.time) / 60) % 24; if (t.done) hours[h].done++; else hours[h].pending++; });

    const blocks = BLOCKS.map((b) => {
      const its = tt.filter((t) => { let m = toMin(t.time); if (m < 300) m += 1440; return m >= b.from && m < b.to; });
      return { ...b, total: its.length, done: its.filter((t) => t.done).length };
    });
    const catMap = {};
    tt.forEach((t) => { const k = CATS[t.category] ? t.category : "other"; (catMap[k] = catMap[k] || { key: k, count: 0, done: 0 }); catMap[k].count++; if (t.done) catMap[k].done++; });
    const cats = Object.values(catMap).map((c) => ({ ...c, ...catOf(c.key) })).sort((a, b) => b.count - a.count);

    const ft = state.focusTimer && typeof state.focusTimer === "object" ? state.focusTimer : {};
    const fcats = Array.isArray(ft.categories) && ft.categories.length ? ft.categories.filter((c) => c && c.id && c.label).map((c) => ({ id: String(c.id), label: String(c.label), color: /^#[0-9a-fA-F]{6}$/.test(c.color) ? c.color : ACC })) : FOCUS_DEFAULT;
    const fh = ft.history && typeof ft.history === "object" ? ft.history : {};
    const activeSecs = ft.active && Number.isFinite(ft.active.startTs) ? Math.max(0, (Date.now() - ft.active.startTs) / 1000) : 0;
    const focus14 = d14.map((d) => {
      const row = { label: d.label };
      fcats.forEach((c) => { let sec = fh[d.iso]?.[c.id] || 0; if (d.isToday && ft.active && ft.active.categoryId === c.id) sec += activeSecs; row[c.id] = Math.round(sec / 60); });
      return row;
    });
    const focusToday = fcats.map((c) => ({ ...c, min: focus14[focus14.length - 1][c.id] || 0 })).sort((a, b) => b.min - a.min);
    const focusTotal = focusToday.reduce((s, c) => s + c.min, 0);
    const focusSpark = focus14.map((r) => Math.min(100, fcats.reduce((s, c) => s + (r[c.id] || 0), 0) / 3));
    const focusAny = focus14.some((r) => fcats.some((c) => r[c.id] > 0));

    const avg30 = avg(d30);
    const score = Math.round(0.5 * avg30 + 0.3 * thisWeek + 0.2 * (Math.min(streak, 30) / 30) * 100);

    return {
      today, nowMin, total, done, live, sorted, upcoming, overdue, next, prevMin, days, d14, d30, trend, thisWeek, lastWeek,
      delta: Math.round(thisWeek - lastWeek), perfect, best, chain, streak, bestStreak, weekday, bestDow, hours, blocks, cats,
      fcats, focus14, focusToday, focusTotal, focusSpark, focusAny, avg30: Math.round(avg30), score,
    };
  }, [state.timeTable, state.widgetHistory, state.widgetStreaks, state.focusTimer, nowKey]); // eslint-disable-line react-hooks/exhaustive-deps
}

/* ------------------------------------------------------------- live hero */

function LiveClock() {
  const [t, setT] = useState(null);
  useEffect(() => { setT(new Date()); const id = setInterval(() => setT(new Date()), 1000); return () => clearInterval(id); }, []);
  const str = t ? t.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true }) : "--:--:-- --";
  return (
    <div style={{ display: "inline-flex", alignItems: "baseline", fontSize: 26, fontWeight: 900, letterSpacing: -0.5, fontVariantNumeric: "tabular-nums", lineHeight: 1 }} aria-label={str}>
      {str.split("").map((ch, i) => (
        <span key={i} style={{ display: "inline-block", minWidth: /\d/.test(ch) ? "0.58em" : undefined, textAlign: "center", position: "relative", overflow: "hidden", height: "1.1em" }}>
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span key={ch + i} initial={{ y: "70%", opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: "-70%", opacity: 0 }} transition={{ duration: 0.28, ease: EASE }} style={{ display: "inline-block", fontSize: ch === " " ? 8 : /[AP]|M/.test(ch) ? 13 : undefined, opacity: 1 }}>{ch === " " ? "\u00A0" : ch}</motion.span>
          </AnimatePresence>
        </span>
      ))}
    </div>
  );
}

function UpNext({ m, reduce }) {
  const [t, setT] = useState(() => Date.now());
  useEffect(() => { const id = setInterval(() => setT(Date.now()), 1000); return () => clearInterval(id); }, []);
  const now = new Date(t);
  const nowSec = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
  if (!m.next) {
    return (
      <div style={{ display: "flex", alignItems: "center", gap: 9, padding: "9px 12px", borderRadius: 16, background: m.total ? "rgba(47,163,107,0.14)" : "rgba(37,36,34,0.07)" }}>
        <motion.span initial={{ scale: 0, rotate: -90 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 300, damping: 14 }} style={{ color: GREEN, display: "inline-flex" }}><CheckCircle2 size={20} /></motion.span>
        <div>
          <div style={{ fontSize: 12.5, fontWeight: 900 }}>{m.total ? "Nothing left today" : "Time table is empty"}</div>
          <div style={{ fontSize: 10.5, opacity: 0.6 }}>{m.total ? "Every upcoming slot is done." : "Add a time slot below."}</div>
        </div>
      </div>
    );
  }
  const target = toMin(m.next.time) * 60;
  const left = Math.max(0, target - nowSec);
  const startSec = m.prevMin * 60;
  const prog = target > startSec ? clampPct(((nowSec - startSec) / (target - startSec)) * 100) : 0;
  const cat = catOf(m.next.category);
  return (
    <div style={{ padding: "9px 12px", borderRadius: 16, background: "rgba(252,163,17,0.14)", position: "relative", overflow: "hidden" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
        <motion.span animate={reduce ? undefined : { scale: [1, 1.18, 1] }} transition={{ duration: 1.6, repeat: Infinity }} style={{ width: 32, height: 32, borderRadius: 11, background: `${cat.color}33`, display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 17 }}>{m.next.icon || cat.emoji}</motion.span>
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ fontSize: 10, fontWeight: 900, letterSpacing: 0.7, textTransform: "uppercase", opacity: 0.55 }}>Up next · {fmt12(m.next.time)}</div>
          <div style={{ fontSize: 13, fontWeight: 900, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{m.next.text || "Untitled"}</div>
        </div>
        <div style={{ fontSize: 13, fontWeight: 900, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>in {fmtSecs(left)}</div>
      </div>
      <div style={{ height: 5, borderRadius: 99, background: TRACK, overflow: "hidden", marginTop: 8 }}>
        <motion.div animate={{ width: `${prog}%` }} transition={{ duration: 0.9, ease: "linear" }} style={{ height: "100%", borderRadius: 99, background: `linear-gradient(90deg, ${ACC}, ${ACC2})` }} />
      </div>
    </div>
  );
}

function Hero({ m, panelStyle, reduce }) {
  const pct = Math.round(m.live);
  const full = m.total > 0 && pct >= 100;
  return (
    <Surface panelStyle={panelStyle} accent={full ? GREEN : ACC} style={{ padding: "14px 18px", display: "flex", alignItems: "center", gap: 20, flexWrap: "wrap" }}>
      <Ring size={118} stroke={11} pct={pct} from={full ? GREEN : ACC} to={full ? "#7be0a8" : ACC2}>
        <div style={{ fontSize: 27, fontWeight: 900, letterSpacing: -1, lineHeight: 1 }}><Count value={pct} suffix="%" reduce={reduce} /></div>
        <div style={{ fontSize: 10, fontWeight: 800, opacity: 0.6, marginTop: 3 }}>{m.done}/{m.total} done</div>
      </Ring>
      <div style={{ display: "flex", flexDirection: "column", gap: 8, flex: "0 0 auto" }}>
        <div>
          <div style={{ fontSize: 10.5, fontWeight: 900, letterSpacing: 0.7, textTransform: "uppercase", opacity: 0.55, marginBottom: 3 }}>Right now</div>
          <LiveClock />
          <div style={{ fontSize: 11, opacity: 0.6, marginTop: 5 }}>{new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}</div>
        </div>
        <div style={{ display: "flex", gap: 7, flexWrap: "wrap" }}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "4px 11px 4px 8px", borderRadius: 999, background: "rgba(252,163,17,0.16)", fontSize: 11.5, fontWeight: 900 }}>
            <FlameIcon size={16} live={m.streak > 0} reduce={reduce} /><Count value={m.streak} reduce={reduce} /> day streak
          </span>
          {m.overdue.length > 0 && (
            <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "4px 10px", borderRadius: 999, background: "rgba(224,85,107,0.16)", color: ROSE, fontSize: 11.5, fontWeight: 900 }}>
              <AlertTriangle size={12} />{m.overdue.length} overdue
            </motion.span>
          )}
        </div>
      </div>
      <div style={{ flex: "1 1 240px", minWidth: 220 }}><UpNext m={m} reduce={reduce} /></div>
    </Surface>
  );
}

/* ------------------------------------------------------- analytics panel */

function TimeTrendView({ m }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <ComposedChart data={m.trend} margin={{ top: 6, right: 6, bottom: 0, left: -18 }}>
        <defs><linearGradient id="dh-a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={ACC} stopOpacity={0.55} /><stop offset="1" stopColor={ACC} stopOpacity={0.02} /></linearGradient></defs>
        <CartesianGrid stroke="rgba(128,128,128,0.18)" vertical={false} />
        <XAxis dataKey="label" tick={{ fontSize: 9 }} interval={3} axisLine={false} tickLine={false} />
        <YAxis tick={{ fontSize: 9 }} axisLine={false} tickLine={false} domain={[0, 100]} width={44} />
        <Tooltip contentStyle={tipStyle} formatter={(v, n) => [`${v}%`, n]} />
        <Area type="monotone" dataKey="pct" name="Completed" stroke={ACC} strokeWidth={2.4} fill="url(#dh-a)" animationDuration={1400} animationBegin={100} />
        <Line type="monotone" dataKey="avg" name="7-day avg" stroke={INK} strokeWidth={2} strokeDasharray="5 4" dot={false} animationDuration={1600} animationBegin={500} />
      </ComposedChart>
    </ResponsiveContainer>
  );
}

function ScheduleView({ m }) {
  const lo = Math.max(0, Math.min(...m.hours.filter((h) => h.done + h.pending > 0).map((h) => h.hour), m.nowMin / 60 | 0) - 1);
  const hi = Math.min(23, Math.max(...m.hours.filter((h) => h.done + h.pending > 0).map((h) => h.hour), m.nowMin / 60 | 0) + 1);
  const data = m.total ? m.hours.filter((h) => h.hour >= lo && h.hour <= hi) : [];
  if (!data.length) return <div style={{ height: "100%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, opacity: 0.6 }}>Add time slots to see your day by hour.</div>;
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} margin={{ top: 6, right: 4, bottom: 0, left: -22 }} barCategoryGap="22%">
        <CartesianGrid stroke="rgba(128,128,128,0.18)" vertical={false} />
        <XAxis dataKey="label" tick={{ fontSize: 9 }} axisLine={false} tickLine={false} />
        <YAxis tick={{ fontSize: 9 }} axisLine={false} tickLine={false} allowDecimals={false} width={44} />
        <Tooltip cursor={{ fill: "rgba(128,128,128,0.12)" }} contentStyle={tipStyle} formatter={(v, n) => [v, n]} />
        <Bar dataKey="done" name="Done" stackId="h" fill={GREEN} animationDuration={1000} animationBegin={100} />
        <Bar dataKey="pending" name="Pending" stackId="h" radius={[6, 6, 0, 0]} animationDuration={1000} animationBegin={400}>
          {data.map((d, i) => <Cell key={i} fill={d.now ? ACC : "#cfc9bd"} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

function FocusView({ m }) {
  if (!m.focusAny) return <div style={{ height: "100%", boxSizing: "border-box", display: "flex", alignItems: "center", justifyContent: "center", textAlign: "center", fontSize: 12, opacity: 0.6, padding: 20 }}>No focus time logged in the last 14 days. Start the Focus Timer from Overview and it shows up here.</div>;
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={m.focus14} margin={{ top: 6, right: 4, bottom: 0, left: -18 }} barCategoryGap="20%">
        <CartesianGrid stroke="rgba(128,128,128,0.18)" vertical={false} />
        <XAxis dataKey="label" tick={{ fontSize: 9 }} interval={1} axisLine={false} tickLine={false} />
        <YAxis tick={{ fontSize: 9 }} axisLine={false} tickLine={false} width={44} />
        <Tooltip cursor={{ fill: "rgba(128,128,128,0.12)" }} contentStyle={tipStyle} formatter={(v, n) => [`${v} min`, n]} />
        {m.fcats.map((c, i) => <Bar key={c.id} dataKey={c.id} name={c.label} stackId="f" fill={c.color} radius={i === m.fcats.length - 1 ? [6, 6, 0, 0] : 0} animationDuration={900} animationBegin={100 + i * 200} />)}
      </BarChart>
    </ResponsiveContainer>
  );
}

function ChainView({ m, reduce }) {
  const next = MILESTONES.find((n) => n > m.streak) || null;
  const prev = [...MILESTONES].reverse().find((n) => n <= m.streak) || 0;
  const prog = next ? ((m.streak - prev) / (next - prev)) * 100 : 100;
  return (
    <div style={{ height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", gap: 16 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 22, flexWrap: "wrap" }}>
        <div style={{ textAlign: "center" }}>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><FlameIcon size={34} live={m.streak > 0} reduce={reduce} /><span style={{ fontSize: 46, fontWeight: 900, letterSpacing: -2, lineHeight: 1 }}><Count value={m.streak} reduce={reduce} /></span></div>
          <div style={{ fontSize: 11, fontWeight: 800, opacity: 0.6 }}>current streak</div>
        </div>
        <div style={{ textAlign: "center" }}>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><Trophy size={26} color={ACC} /><span style={{ fontSize: 46, fontWeight: 900, letterSpacing: -2, lineHeight: 1 }}><Count value={m.bestStreak} reduce={reduce} /></span></div>
          <div style={{ fontSize: 11, fontWeight: 800, opacity: 0.6 }}>best streak</div>
        </div>
      </div>
      <div style={{ padding: "0 8px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, fontWeight: 800, marginBottom: 5 }}>
          <span>{next ? `${next - m.streak} more days to the ${next}-day badge` : "Top badge unlocked"}</span><span style={{ opacity: 0.6 }}>{Math.round(prog)}%</span>
        </div>
        <div style={{ height: 9, borderRadius: 99, background: TRACK, overflow: "hidden" }}>
          <motion.div initial={{ width: 0 }} animate={{ width: `${prog}%` }} transition={{ duration: 1.1, ease: EASE }} style={{ height: "100%", borderRadius: 99, background: `linear-gradient(90deg, ${ACC}, ${ROSE})` }} />
        </div>
      </div>
      <div>
        <div style={{ fontSize: 10.5, fontWeight: 800, opacity: 0.6, textAlign: "center", marginBottom: 7 }}>Last 30 days</div>
        <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 4, flexWrap: "wrap" }}>
          {m.chain.map((v, i) => (
            <motion.i
              key={i} title={niceDate(m.d30[i].iso)}
              initial={{ scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} whileHover={{ scale: 1.5 }}
              transition={{ delay: 0.1 + i * 0.025, type: "spring", stiffness: 420, damping: 20 }}
              style={{ width: 14, height: 14, borderRadius: 5, display: "inline-block", background: v === 2 ? GREEN : v === 1 ? `${ACC}aa` : "rgba(37,36,34,0.12)", outline: m.d30[i].isToday ? `2px solid ${INK}` : "none", outlineOffset: 1 }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

const VIEWS = [
  { id: "bars", label: "14 days", icon: BarChart3 },
  { id: "trend", label: "Trends", icon: Activity },
  { id: "heat", label: "Heatmap", icon: LayoutGrid },
  { id: "week", label: "Weekdays", icon: CalendarDays },
  { id: "hours", label: "By hour", icon: Hourglass },
  { id: "chain", label: "Streak", icon: Zap },
  { id: "focus", label: "Focus", icon: Timer },
];
const VIEW_META = {
  bars: ["Time Table completion, last 14 days", "Share of scheduled items finished each day"],
  trend: ["30-day trend", "Completion with a 7-day moving average"],
  heat: ["Consistency heatmap", "Last 16 weeks. Green means a perfect day"],
  week: ["Best weekdays", "Average completion by day of the week"],
  hours: ["Your day by hour", "Done vs pending slots. Orange is the current hour"],
  chain: ["Streak tracker", "Perfect days in a row, and the next badge"],
  focus: ["Focus time, last 14 days", "Minutes banked per category in the Focus Timer"],
};

function AnalyticsPanel({ m, panelStyle, reduce, onOpenTab }) {
  const [view, setView] = useState("bars");
  const [title, sub] = VIEW_META[view];
  return (
    <Surface panelStyle={panelStyle} delay={0.1} style={{ padding: "16px 18px 14px", display: "flex", flexDirection: "column", minHeight: 470 }}>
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
      <div style={{ marginTop: 10 }}><Switcher items={VIEWS} value={view} onChange={setView} idPrefix="dh-views" /></div>
      <div style={{ flex: 1, minHeight: 300, marginTop: 10, position: "relative" }}>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={view} style={{ position: "absolute", inset: 0 }} initial={{ opacity: 0, y: 12, filter: "blur(4px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.28, ease: EASE }}>
            {view === "bars" && <BarsView m={m} />}
            {view === "trend" && <TimeTrendView m={m} />}
            {view === "heat" && <HeatView m={m} />}
            {view === "week" && <WeekView m={m} />}
            {view === "hours" && <ScheduleView m={m} />}
            {view === "chain" && <ChainView m={m} reduce={reduce} />}
            {view === "focus" && <FocusView m={m} />}
          </motion.div>
        </AnimatePresence>
      </div>
    </Surface>
  );
}

/* ------------------------------------------------------------ pro widgets */

function WidgetShell({ title, sub, icon: Icon, accent = ACC, panelStyle, delay = 0, children, style }) {
  return (
    <Surface panelStyle={panelStyle} delay={delay} accent={accent} style={{ padding: "14px 16px 14px", display: "flex", flexDirection: "column", ...style }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
        <motion.span whileHover={{ rotate: 12, scale: 1.1 }} style={{ width: 32, height: 32, borderRadius: 11, background: `${accent}26`, color: accent, display: "inline-flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><Icon size={17} /></motion.span>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 13.5, fontWeight: 900 }}>{title}</div>
          {sub ? <div style={{ fontSize: 10.5, opacity: 0.6 }}>{sub}</div> : null}
        </div>
      </div>
      <div style={{ flex: 1, minHeight: 0 }}>{children}</div>
    </Surface>
  );
}

function DayTimeline({ m, panelStyle, reduce }) {
  const items = m.sorted;
  const mins = items.map((t) => toMin(t.time));
  let first = Math.floor(Math.min(...(mins.length ? mins : [m.nowMin]), m.nowMin) / 60) * 60 - 60;
  let last = Math.ceil(Math.max(...(mins.length ? mins : [m.nowMin]), m.nowMin) / 60) * 60 + 60;
  first = Math.max(0, first); last = Math.min(1440, last);
  if (last - first < 480) { last = Math.min(1440, first + 480); first = Math.max(0, last - 480); }
  const span = last - first;
  const pos = (x) => clampPct(((x - first) / span) * 100);
  const ticks = [];
  const step = span > 960 ? 180 : span > 600 ? 120 : 60;
  for (let x = Math.ceil(first / step) * step; x <= last; x += step) ticks.push(x);
  const nowIn = m.nowMin >= first && m.nowMin <= last;
  const LV = [-46, 46, -92, 92, -138, 138];
  const lastX = LV.map(() => -999);
  const placed = items.map((t) => {
    const x = pos(toMin(t.time));
    let pick = LV.findIndex((_, k) => x - lastX[k] >= 14);
    if (pick < 0) pick = lastX.indexOf(Math.min(...lastX));
    lastX[pick] = x;
    return pick;
  });
  const maxAbs = Math.max(46, ...placed.map((k) => Math.abs(LV[k])));
  const CY = maxAbs + 52;
  const H = CY * 2;
  return (
    <WidgetShell title="Day timeline" sub="Every slot on a live rail. The glowing line is now" icon={CalendarClock} panelStyle={panelStyle} delay={0.2}>
      {!items.length ? <div style={{ padding: 24, textAlign: "center", fontSize: 12, opacity: 0.6 }}>Your time table is empty. Add a slot to see it here.</div> : (
        <div style={{ position: "relative", height: H, margin: "0 34px" }}>
          <div style={{ position: "absolute", left: 0, right: 0, top: CY, height: 6, marginTop: -3, borderRadius: 99, background: TRACK }} />
          <motion.div initial={{ width: 0 }} animate={{ width: `${nowIn ? pos(m.nowMin) : m.nowMin > last ? 100 : 0}%` }} transition={{ duration: 1.4, ease: EASE, delay: 0.3 }} style={{ position: "absolute", left: 0, top: CY, height: 6, marginTop: -3, borderRadius: 99, background: `linear-gradient(90deg, ${GREEN}, ${ACC})`, boxShadow: `0 0 12px ${ACC}88` }} />
          {ticks.map((x) => (
            <div key={x} style={{ position: "absolute", left: `${pos(x)}%`, top: CY, transform: "translateX(-50%)", display: "flex", flexDirection: "column", alignItems: "center" }}>
              <i style={{ width: 2, height: 12, background: "rgba(37,36,34,0.25)", marginTop: 3 }} />
              <span style={{ fontSize: 9, fontWeight: 800, opacity: 0.5, marginTop: 2 }}>{fmt12(`${Math.floor(x / 60) % 24}:00`).replace(":00", "")}</span>
            </div>
          ))}
          {items.map((t, i) => {
            const cat = catOf(t.category);
            const y = LV[placed[i]];
            const late = !t.done && toMin(t.time) < m.nowMin;
            const ring = t.done ? GREEN : late ? ROSE : ACC;
            return (
              <motion.div key={t.id || i} initial={{ opacity: 0, scale: 0 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.35 + i * 0.07, type: "spring", stiffness: 380, damping: 20 }} style={{ position: "absolute", left: `${pos(toMin(t.time))}%`, top: CY, width: 0, height: 0 }}>
                <motion.i initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ delay: 0.5 + i * 0.07, duration: 0.4 }} style={{ position: "absolute", left: -1, top: y < 0 ? y + 14 : 0, width: 2, height: Math.abs(y) - 14, background: `${ring}88`, transformOrigin: y < 0 ? "bottom" : "top" }} />
                <motion.div whileHover={{ scale: 1.25, zIndex: 5 }} title={`${fmt12(t.time)} ${t.text || ""}`} style={{ position: "absolute", left: -15, top: y - 15, width: 30, height: 30, borderRadius: "50%", background: "#fffdf7", border: `2.5px solid ${ring}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, cursor: "default", boxShadow: `0 4px 12px ${ring}44` }}>
                  {!t.done && !reduce && <motion.i aria-hidden animate={{ scale: [1, 1.9], opacity: [0.5, 0] }} transition={{ duration: 1.8, repeat: Infinity, delay: i * 0.2 }} style={{ position: "absolute", inset: 0, borderRadius: "50%", border: `2px solid ${ring}` }} />}
                  <span style={{ opacity: t.done ? 0.45 : 1 }}>{t.icon || cat.emoji}</span>
                  {t.done && <CheckCircle2 size={13} color={GREEN} fill="#fffdf7" style={{ position: "absolute", right: -5, bottom: -4 }} />}
                </motion.div>
                <div style={{ position: "absolute", left: -48, width: 96, top: y < 0 ? y - 36 : y + 18, textAlign: "center", lineHeight: 1.15 }}>
                  <div style={{ fontSize: 10.5, fontWeight: 900, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: t.done ? "line-through" : "none", opacity: t.done ? 0.5 : 1 }}>{t.text || "Untitled"}</div>
                  <div style={{ fontSize: 9, fontWeight: 800, opacity: 0.55 }}>{fmt12(t.time)}</div>
                </div>
              </motion.div>
            );
          })}
          {nowIn && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1, left: `${pos(m.nowMin)}%` }} transition={{ left: { duration: 1.4, ease: EASE, delay: 0.3 }, opacity: { delay: 0.3 } }} style={{ position: "absolute", top: 0, bottom: 0, width: 0 }}>
              <span style={{ position: "absolute", left: -1.5, top: 22, bottom: 22, width: 3, borderRadius: 3, background: `linear-gradient(180deg, transparent, ${ROSE}, transparent)`, boxShadow: `0 0 14px ${ROSE}` }} />
              <motion.span animate={reduce ? undefined : { y: [0, -3, 0] }} transition={{ duration: 1.6, repeat: Infinity }} style={{ position: "absolute", left: -18, top: 0, padding: "2px 7px", borderRadius: 99, background: ROSE, color: "#fff", fontSize: 9, fontWeight: 900, letterSpacing: 0.6 }}>NOW</motion.span>
            </motion.div>
          )}
        </div>
      )}
    </WidgetShell>
  );
}

function ConsistencyGauge({ m, panelStyle, reduce }) {
  const R = 86, CX = 110, CY = 108;
  const arc = `M ${CX - R} ${CY} A ${R} ${R} 0 0 1 ${CX + R} ${CY}`;
  const tier = m.score >= 85 ? "Elite" : m.score >= 65 ? "Strong" : m.score >= 40 ? "Steady" : m.score > 0 ? "Warming up" : "Not started";
  const color = m.score >= 85 ? GREEN : m.score >= 65 ? "#7bc043" : m.score >= 40 ? ACC : ROSE;
  const parts = [["30-day average", m.avg30, ACC], ["This week", Math.round(m.thisWeek), BLUE], ["Streak (30 max)", Math.round((Math.min(m.streak, 30) / 30) * 100), ROSE]];
  return (
    <WidgetShell title="Consistency score" sub="One number for how steady you are" icon={Gauge} accent={color} panelStyle={panelStyle} delay={0.25}>
      <div style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap", justifyContent: "center" }}>
        <div style={{ position: "relative", width: 220, height: 130 }}>
          <svg width={220} height={130} viewBox="0 0 220 130" style={{ overflow: "visible" }}>
            <defs><linearGradient id="dh-gauge" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor={ROSE} /><stop offset="0.5" stopColor={ACC} /><stop offset="1" stopColor={GREEN} /></linearGradient></defs>
            <path d={arc} fill="none" stroke={TRACK} strokeWidth={14} strokeLinecap="round" />
            <motion.path d={arc} fill="none" stroke="url(#dh-gauge)" strokeWidth={14} strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: m.score / 100 }} transition={{ duration: 1.5, ease: EASE }} />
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
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10.5, fontWeight: 800, marginBottom: 3 }}><span>{l}</span><span style={{ opacity: 0.7 }}>{v}%</span></div>
              <div style={{ height: 6, borderRadius: 99, background: TRACK, overflow: "hidden" }}>
                <motion.div initial={{ width: 0 }} animate={{ width: `${v}%` }} transition={{ duration: 1, ease: EASE, delay: 0.2 + i * 0.12 }} style={{ height: "100%", borderRadius: 99, background: c }} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </WidgetShell>
  );
}

function TimeBlocks({ m, panelStyle, reduce }) {
  return (
    <WidgetShell title="Time of day" sub="How each part of the day is going" icon={Sun} accent="#f4a261" panelStyle={panelStyle} delay={0.3}>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        {m.blocks.map((b, i) => {
          const Ico = b.icon;
          const pct = b.total ? (b.done / b.total) * 100 : 0;
          return (
            <motion.div key={b.id} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 + i * 0.08, duration: 0.45, ease: EASE }} whileHover={{ y: -3 }} style={{ display: "flex", alignItems: "center", gap: 10, padding: "9px 10px", borderRadius: 16, background: `${b.color}14` }}>
              <Ring size={54} stroke={6} pct={pct} from={b.color} to={b.color} delay={0.3 + i * 0.1}>
                <motion.span animate={reduce ? undefined : { rotate: [0, 12, -12, 0] }} transition={{ duration: 3.4, repeat: Infinity, delay: i * 0.5 }} style={{ color: b.color, display: "inline-flex" }}><Ico size={17} /></motion.span>
              </Ring>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 12, fontWeight: 900 }}>{b.label}</div>
                <div style={{ fontSize: 10, opacity: 0.6 }}>{b.range}</div>
                <div style={{ fontSize: 11, fontWeight: 900, marginTop: 1 }}>{b.total ? `${b.done}/${b.total} done` : "No slots"}</div>
              </div>
            </motion.div>
          );
        })}
      </div>
    </WidgetShell>
  );
}

function CategoryMix({ m, panelStyle, reduce }) {
  const size = 150, stroke = 22, r = (size - stroke) / 2, c = 2 * Math.PI * r;
  const total = m.cats.reduce((s, x) => s + x.count, 0);
  let acc = 0;
  return (
    <WidgetShell title="Category mix" sub="What your schedule is made of" icon={PieChart} accent={BLUE} panelStyle={panelStyle} delay={0.2} style={{ minHeight: 280 }}>
      {!total ? <div style={{ padding: 22, textAlign: "center", fontSize: 12, opacity: 0.6 }}>Add slots with a category to see the mix.</div> : (
        <div style={{ display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap", justifyContent: "center" }}>
          <div style={{ position: "relative", width: size, height: size }}>
            <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
              <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={TRACK} strokeWidth={stroke} />
              {m.cats.map((x, i) => {
                const seg = (x.count / total) * c;
                const off = -acc; acc += seg;
                return <motion.circle key={x.key} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={x.color} strokeWidth={stroke} strokeDashoffset={off} initial={{ strokeDasharray: `0 ${c}` }} animate={{ strokeDasharray: `${Math.max(0, seg - 2)} ${c - Math.max(0, seg - 2)}` }} transition={{ duration: 1, ease: EASE, delay: 0.2 + i * 0.12 }} />;
              })}
            </svg>
            <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
              <div style={{ fontSize: 26, fontWeight: 900, letterSpacing: -1, lineHeight: 1 }}><Count value={total} reduce={reduce} /></div>
              <div style={{ fontSize: 10, fontWeight: 800, opacity: 0.6 }}>slots</div>
            </div>
          </div>
          <div style={{ flex: "1 1 130px", display: "flex", flexDirection: "column", gap: 6, minWidth: 130, maxHeight: 170, overflowY: "auto" }} className="btl-scroll">
            {m.cats.map((x, i) => (
              <motion.div key={x.key} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.3 + i * 0.07 }} style={{ display: "flex", alignItems: "center", gap: 7, fontSize: 11, fontWeight: 800 }}>
                <i style={{ width: 10, height: 10, borderRadius: 4, background: x.color, display: "inline-block", flexShrink: 0 }} />
                <span style={{ flex: 1, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{x.emoji} {x.label}</span>
                <span style={{ opacity: 0.65 }}>{x.done}/{x.count}</span>
              </motion.div>
            ))}
          </div>
        </div>
      )}
    </WidgetShell>
  );
}

function FocusToday({ m, panelStyle, reduce }) {
  const top = Math.max(30, ...m.focusToday.map((c) => c.min));
  return (
    <WidgetShell title="Focus time today" sub="From the Focus Timer" icon={Timer} accent={GREEN} panelStyle={panelStyle} delay={0.25} style={{ minHeight: 280 }}>
      <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 10, marginBottom: 10 }}>
        <div>
          <div style={{ fontSize: 30, fontWeight: 900, letterSpacing: -1, lineHeight: 1 }}><Count value={m.focusTotal} reduce={reduce} /><span style={{ fontSize: 13, opacity: 0.6 }}> min</span></div>
          <div style={{ fontSize: 10.5, opacity: 0.6, marginTop: 2 }}>{m.focusTotal ? fmtMins(m.focusTotal) + " banked today" : "Nothing logged yet today"}</div>
        </div>
        <Spark values={m.focusSpark} color={GREEN} w={110} h={34} />
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
        {m.focusToday.map((c, i) => (
          <div key={c.id}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, fontWeight: 800, marginBottom: 3 }}><span>{c.label}</span><span style={{ opacity: 0.65 }}>{fmtMins(c.min)}</span></div>
            <div style={{ height: 8, borderRadius: 99, background: TRACK, overflow: "hidden" }}>
              <motion.div initial={{ width: 0 }} animate={{ width: `${(c.min / top) * 100}%` }} transition={{ duration: 1, ease: EASE, delay: 0.2 + i * 0.1 }} style={{ height: "100%", borderRadius: 99, background: `linear-gradient(90deg, ${c.color}, ${c.color}bb)` }} />
            </div>
          </div>
        ))}
      </div>
    </WidgetShell>
  );
}

function Milestones({ m, panelStyle, reduce }) {
  return (
    <WidgetShell title="Streak badges" sub={`Best streak ${m.bestStreak} days`} icon={Medal} accent={ROSE} panelStyle={panelStyle} delay={0.3} style={{ minHeight: 280 }}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(78px, 1fr))", gap: 10 }}>
        {MILESTONES.map((n, i) => {
          const on = m.bestStreak >= n;
          return (
            <motion.div key={n} initial={{ opacity: 0, scale: 0.6, rotate: -12 }} animate={{ opacity: on ? 1 : 0.5, scale: 1, rotate: 0 }} transition={{ delay: 0.25 + i * 0.08, type: "spring", stiffness: 320, damping: 16 }} whileHover={{ y: -4, scale: 1.06 }} style={{ position: "relative", overflow: "hidden", borderRadius: 18, padding: "12px 6px", textAlign: "center", background: on ? `linear-gradient(145deg, ${INK}, #3d372f)` : "rgba(37,36,34,0.08)", color: on ? "#fffcf2" : INK }}>
              {on && !reduce && <motion.i aria-hidden style={{ position: "absolute", top: 0, bottom: 0, width: "30%", background: "linear-gradient(100deg, transparent, rgba(255,255,255,0.25), transparent)" }} animate={{ left: ["-40%", "140%"] }} transition={{ duration: 1.6, repeat: Infinity, repeatDelay: 3 + i * 0.5 }} />}
              <div style={{ position: "relative", display: "inline-flex", color: on ? ACC : "inherit" }}>{on ? <Medal size={22} /> : <Lock size={20} />}</div>
              <div style={{ position: "relative", fontSize: 19, fontWeight: 900, letterSpacing: -0.5, lineHeight: 1.1, marginTop: 3 }}>{n}</div>
              <div style={{ position: "relative", fontSize: 9.5, fontWeight: 800, opacity: 0.7 }}>days</div>
            </motion.div>
          );
        })}
      </div>
    </WidgetShell>
  );
}

/* ------------------------------------------------------------------- main */

export default function DailyHub({ state, widgets, panelStyle, onOpenTab }) {
  const reduce = !!useReducedMotion();
  const now = useNowMinute();
  const m = useDailyModel(state, now);
  const arrow = m.delta > 0 ? TrendingUp : m.delta < 0 ? TrendingDown : Minus;
  const deltaColor = m.delta > 0 ? GREEN : m.delta < 0 ? ROSE : BLUE;
  const pending = m.total - m.done;
  const summary = m.total === 0 ? "Your time table is empty. Add a time slot below."
    : pending === 0 ? "Every item on today's time table is done."
      : `${pending} item${pending === 1 ? "" : "s"} left on today's time table.`;
  const spark = m.d14.map((d) => d.total);

  return (
    <motion.div
      className="btl-scroll" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.25 }}
      style={{ flex: 1, minHeight: 0, overflowY: "auto", overscrollBehavior: "contain", paddingRight: 4, paddingBottom: 16 }}
    >
      <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 12, flexWrap: "wrap", margin: "4px 0 14px" }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <motion.span initial={{ rotate: -90, scale: 0 }} animate={{ rotate: 0, scale: 1 }} transition={{ type: "spring", stiffness: 260, damping: 16 }} style={{ display: "inline-flex" }}><CalendarClock size={28} strokeWidth={2.2} /></motion.span>
            <motion.h1 initial={{ opacity: 0, x: -14 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.45, ease: EASE }} style={{ margin: 0, fontSize: 30, fontWeight: 900, letterSpacing: -0.8 }}>Daily Works</motion.h1>
            {m.streak > 0 && (
              <motion.span initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.25, type: "spring" }} style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 13, fontWeight: 900 }}>
                <FlameIcon size={18} reduce={reduce} />{m.streak}
              </motion.span>
            )}
          </div>
          <p style={{ margin: "6px 0 0", fontSize: 13, opacity: 0.7, maxWidth: 520 }}>{summary}</p>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "minmax(340px, 0.9fr) minmax(400px, 1.7fr)", gap: 12, alignItems: "start", marginBottom: 12 }}>
        {/* left: the real Time Table, kept in view while the right side scrolls */}
        <div style={{ display: "flex", flexDirection: "column", gap: 12, minWidth: 0, position: "sticky", top: 0, alignSelf: "start" }}>
          <WidgetFrame title="Daily Time Table" icon={CalendarClock} accent={ACC} done={m.done} total={m.total} height="max(580px, calc(100vh - 170px))" panelStyle={panelStyle} delay={0.2} reduce={reduce}>
            {widgets.timeTable}
          </WidgetFrame>
        </div>

        {/* right: live hero + tiles on top, then analytics + pro widgets */}
        <div style={{ display: "flex", flexDirection: "column", gap: 12, minWidth: 0 }}>
          <Hero m={m} panelStyle={panelStyle} reduce={reduce} />
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 12 }}>
            <StatTile label="Time Table" value={`${m.done}/${m.total}`} hint="done today" icon={ListChecks} color={ACC} spark={spark} delay={0.15} panelStyle={panelStyle} reduce={reduce} />
            <StatTile label="Streak" value={m.streak} hint="days in a row" icon={FlameIcon} color={ROSE} delay={0.22} panelStyle={panelStyle} reduce={reduce} />
            <StatTile label="Up next" value={m.next ? fmt12(m.next.time) : "None"} hint={m.next ? String(m.next.text || "").slice(0, 22) : "Nothing left today"} icon={Timer} color={BLUE} delay={0.29} panelStyle={panelStyle} reduce={reduce} />
            <StatTile label="Overdue" value={m.overdue.length} hint={m.overdue.length ? "slots to catch up" : "all on track"} icon={AlertTriangle} color={m.overdue.length ? ROSE : GREEN} delay={0.36} panelStyle={panelStyle} reduce={reduce} />
          </div>
          <AnalyticsPanel m={m} panelStyle={panelStyle} reduce={reduce} onOpenTab={onOpenTab} />
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 12 }}>
            <Insight icon={CalendarCheck} label="Perfect days" value={`${m.perfect} in 30 days`} sub={`Average ${m.avg30}% per day`} color={GREEN} delay={0.2} panelStyle={panelStyle} reduce={reduce} />
            <Insight icon={arrow} label="This week vs last" value={`${m.delta > 0 ? "+" : ""}${m.delta} pts`} sub={`${Math.round(m.thisWeek)}% now, ${Math.round(m.lastWeek)}% before`} color={deltaColor} delay={0.27} panelStyle={panelStyle} reduce={reduce} />
            <Insight icon={Trophy} label="Best day" value={m.best && m.best.total > 0 ? niceDate(m.best.iso) : "No data yet"} sub={m.best && m.best.total > 0 ? `${Math.round(m.best.total)}% completed` : "Finish some slots"} color={ACC} delay={0.34} panelStyle={panelStyle} reduce={reduce} />
            <Insight icon={Layers} label="Best weekday" value={m.bestDow.score > 0 ? m.bestDow.day : "None yet"} sub={m.bestDow.score > 0 ? `${m.bestDow.score}% on average` : "Needs a few days"} color={BLUE} delay={0.41} panelStyle={panelStyle} reduce={reduce} />
          </div>
          <DayTimeline m={m} panelStyle={panelStyle} reduce={reduce} />
          <ConsistencyGauge m={m} panelStyle={panelStyle} reduce={reduce} />
        </div>
      </div>

      {/* below: deeper analysis widgets */}
      <div style={{ fontSize: 16, fontWeight: 900, margin: "6px 2px 10px" }}>Deeper analysis</div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(330px, 1fr))", gap: 12 }}>
        <TimeBlocks m={m} panelStyle={panelStyle} reduce={reduce} />
        <CategoryMix m={m} panelStyle={panelStyle} reduce={reduce} />
        <FocusToday m={m} panelStyle={panelStyle} reduce={reduce} />
        <Milestones m={m} panelStyle={panelStyle} reduce={reduce} />
      </div>
    </motion.div>
  );
}
