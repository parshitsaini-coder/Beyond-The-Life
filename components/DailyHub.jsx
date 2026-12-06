"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import {
  ResponsiveContainer, BarChart, Bar, Cell, XAxis, YAxis, Tooltip, CartesianGrid,
  ComposedChart, Area, Line, RadarChart, PolarGrid, PolarAngleAxis, Radar,
} from "recharts";
import {
  CalendarClock, Clock, Flame, Trophy, TrendingUp, TrendingDown, Minus, CalendarCheck, Sparkles,
  ChevronRight, BarChart3, Activity, Layers, CalendarDays, Target, Timer, AlarmClockCheck, Gauge, Hourglass,
} from "lucide-react";
import {
  Ring, Count, Surface, Switcher, FlameIcon, Burst, StatTile, Insight,
  ACC, ACC2, INK, GREEN, BLUE, ROSE, TRACK, EASE,
} from "@/components/GoalsHub";

/* DAILY WORKS TAB — full upgrade (desktop sidebar → Daily Works).
   Left  : the REAL Time Table widget (every tick / edit / delete still saves through the
           existing handlers) in a tall animated frame that fills the tab height.
   Right : pro-level analytics — day pulse, live "up next", 24h day-shape ribbon,
           category balance donut, 5 switchable charts, insight cards.
   Calendar / Clock & Alarm / Timer / the 4 old stat tiles are removed from this tab
   (they still exist on the main dashboard + sidebar). Everything is derived from existing
   state (timeTable, widgetHistory.timeTable, widgetStreaks.timeTable) — no schema change.
   Motion: framer-motion (springs, layoutId, stagger, path-draw), recharts, CSS conic border-beam. */

const pad2 = (n) => String(n).padStart(2, "0");
const isoOf = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const clampPct = (v) => Math.max(0, Math.min(100, Number.isFinite(v) ? v : 0));
const toMin = (t) => { const [h, m] = String(t || "0:0").split(":").map(Number); return (h || 0) * 60 + (m || 0); };
const DOW = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const dowIdx = (d) => (d.getDay() + 6) % 7;
const niceDate = (iso) => new Date(iso + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short" });
const fmt12 = (t) => { const m = toMin(t); const h = Math.floor(m / 60); return `${h % 12 || 12}:${pad2(m % 60)} ${h < 12 ? "AM" : "PM"}`; };
const fmtDur = (min) => { const m = Math.max(0, Math.round(min)); const h = Math.floor(m / 60); return h ? `${h}h ${pad2(m % 60)}m` : `${m}m`; };

const CATS = {
  study: ["Study", "#98c1d9"], work: ["Work", "#fca311"], health: ["Health", "#4a7c59"], rest: ["Rest", "#b083f0"],
  personal: ["Personal", "#f4d35e"], sleep: ["Sleep", "#5c6bc0"], meals: ["Meals", "#e07a5f"], commute: ["Commute", "#457b9d"],
  exercise: ["Exercise", "#e63946"], family: ["Family", "#f77f00"], social: ["Social", "#ff6f91"], chores: ["Chores", "#8d99ae"],
  finance: ["Finance", "#2a9d8f"], hobby: ["Hobby", "#9d4edd"], meeting: ["Meeting", "#219ebc"], other: ["Other", "#b3ac99"],
};
const catOf = (k) => { const c = CATS[k] || CATS.other; return { key: CATS[k] ? k : "other", label: c[0], color: c[1] }; };

/* ------------------------------------------------------------------ hooks */

function useNow(ms) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}

function useNarrow(px = 1020) {
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const q = window.matchMedia(`(max-width: ${px}px)`);
    const on = () => setNarrow(q.matches);
    on();
    q.addEventListener ? q.addEventListener("change", on) : q.addListener(on);
    return () => { q.removeEventListener ? q.removeEventListener("change", on) : q.removeListener(on); };
  }, [px]);
  return narrow;
}

/* ------------------------------------------------------------------ model */

function useDailyModel(state, now) {
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const items = Array.isArray(state.timeTable) ? state.timeTable : [];
  const wh = state.widgetHistory?.timeTable || {};
  return useMemo(() => {
    const today = isoOf(now);
    const total = items.length;
    const done = items.filter((t) => t && t.done).length;
    const live = total ? (done / total) * 100 : 0;
    const sorted = items.filter(Boolean).slice().sort((a, b) => toMin(a.time) - toMin(b.time));

    const days = [];
    for (let i = 111; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const iso = isoOf(d);
      const isToday = iso === today;
      days.push({
        iso, date: d, dow: dowIdx(d), label: `${d.getDate()}/${d.getMonth() + 1}`, isToday,
        pct: clampPct(isToday ? live : wh[iso] || 0),
        has: isToday ? total > 0 : wh[iso] !== undefined,
      });
    }
    const d14 = days.slice(-14), d30 = days.slice(-30);
    const ma = d30.map((d, i) => {
      const win = d30.slice(Math.max(0, i - 6), i + 1);
      return Math.round(win.reduce((s, x) => s + x.pct, 0) / win.length);
    });
    const trend = d30.map((d, i) => ({ label: d.label, pct: Math.round(d.pct), avg: ma[i] }));
    const avg = (arr) => (arr.length ? arr.reduce((s, x) => s + x.pct, 0) / arr.length : 0);
    const thisWeek = avg(days.slice(-7)), lastWeek = avg(days.slice(-14, -7));
    const delta = Math.round(thisWeek - lastWeek);
    const tracked30 = d30.filter((d) => d.has);
    const perfect = d30.filter((d) => d.pct >= 100).length;
    const solid = tracked30.filter((d) => d.pct >= 70).length;
    const consistency = tracked30.length ? Math.round((solid / tracked30.length) * 100) : 0;
    const best = d30.reduce((b, d) => (d.pct > (b?.pct ?? -1) ? d : b), null);

    const firstIdx = days.findIndex((d) => d.has);
    const span = firstIdx < 0 ? [] : days.slice(Math.max(firstIdx, 112 - 84));
    const sums = Array(7).fill(0), cnt = Array(7).fill(0);
    span.forEach((d) => { sums[d.dow] += d.pct; cnt[d.dow] += 1; });
    const weekday = DOW.map((name, i) => ({ day: name, score: cnt[i] ? Math.round(sums[i] / cnt[i]) : 0 }));
    const bestDow = weekday.reduce((b, w) => (w.score > b.score ? w : b), weekday[0]);

    // longest run of "solid" (>=70%) days in the last 112
    let run = 0, bestRun = 0, curRun = 0;
    days.forEach((d, i) => {
      if (d.pct >= 70) { run++; bestRun = Math.max(bestRun, run); } else if (!(d.isToday && i === days.length - 1)) run = 0;
    });
    for (let i = days.length - 1; i >= 0; i--) { if (days[i].pct >= 70) curRun++; else if (i === days.length - 1) continue; else break; }

    // today's categories
    const catMap = {};
    sorted.forEach((t) => {
      const c = catOf(t.category);
      if (!catMap[c.key]) catMap[c.key] = { ...c, count: 0, done: 0 };
      catMap[c.key].count += 1; if (t.done) catMap[c.key].done += 1;
    });
    const cats = Object.values(catMap).sort((a, b) => b.count - a.count);

    // 24h ribbon segments
    const segs = sorted.map((t, i) => {
      const s = toMin(t.time);
      const nextS = i < sorted.length - 1 ? toMin(sorted[i + 1].time) : 1440;
      const e = Math.max(s + 10, Math.min(nextS, s + 180));
      return { id: t.id, text: t.text || "Untitled", time: t.time, s, e: Math.min(e, 1440), done: !!t.done, ...catOf(t.category) };
    });

    const pending = sorted.filter((t) => !t.done);
    const next = pending.find((t) => toMin(t.time) >= nowMin) || null;
    const overdue = pending.filter((t) => toMin(t.time) < nowMin);
    const expected = sorted.filter((t) => toMin(t.time) <= nowMin).length;
    const pace = done - expected; // >=0 on pace or ahead

    return {
      today, total, done, live, sorted, days, d14, d30, trend, thisWeek, lastWeek, delta, perfect, consistency,
      best, weekday, bestDow, bestRun, curRun, cats, segs, next, overdue, pace, expected,
      avg30: Math.round(avg(d30)), streak: state.widgetStreaks?.timeTable || 0,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, wh, nowMin, state.widgetStreaks]);
}

/* ---------------------------------------------------------- left: Time Table */

function BorderBeam({ color = ACC, reduce }) {
  if (reduce) return null;
  return (
    <div aria-hidden style={{
      position: "absolute", inset: 0, borderRadius: 24, padding: 2, pointerEvents: "none", overflow: "hidden", zIndex: 3,
      WebkitMask: "linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)", WebkitMaskComposite: "xor",
      mask: "linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0)",
    }}>
      <motion.div
        style={{ position: "absolute", inset: "-80%", background: `conic-gradient(from 0deg, transparent 0 62%, ${color}00 62%, ${color} 84%, ${ACC2} 92%, transparent 100%)` }}
        animate={{ rotate: 360 }} transition={{ duration: 7, repeat: Infinity, ease: "linear" }}
      />
    </div>
  );
}

function LiveClock() {
  const now = useNow(1000);
  const h = now.getHours();
  return (
    <div style={{ fontVariantNumeric: "tabular-nums", fontWeight: 900, fontSize: 20, letterSpacing: -0.5, lineHeight: 1 }}>
      {h % 12 || 12}:{pad2(now.getMinutes())}
      <span style={{ fontSize: 12, opacity: 0.55, marginLeft: 3 }}>:{pad2(now.getSeconds())}</span>
      <span style={{ fontSize: 11, marginLeft: 5, opacity: 0.6 }}>{h < 12 ? "AM" : "PM"}</span>
    </div>
  );
}

function TimeTableFrame({ m, panelStyle, reduce, children }) {
  const pct = Math.round(m.live);
  const full = m.total > 0 && pct >= 100;
  const accent = full ? GREEN : ACC;
  return (
    <div style={{ position: "relative", height: "100%", minHeight: 460 }}>
      <BorderBeam color={accent} reduce={reduce} />
      <Surface panelStyle={panelStyle} accent={accent} style={{ height: "100%", display: "flex", flexDirection: "column", padding: "14px 12px 12px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 11, padding: "0 6px 10px" }}>
          <motion.span
            animate={reduce ? undefined : { rotate: [0, 8, -8, 0] }} transition={{ duration: 4, repeat: Infinity, repeatDelay: 3 }}
            whileHover={{ scale: 1.12 }}
            style={{ width: 40, height: 40, borderRadius: 14, background: `${accent}28`, color: accent, display: "inline-flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}
          ><Clock size={21} /></motion.span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 16, fontWeight: 900, letterSpacing: -0.4 }}>Time Table</div>
            <div style={{ fontSize: 11, opacity: 0.62 }}><Count value={m.done} reduce={reduce} /> of {m.total} done today</div>
          </div>
          <div style={{ textAlign: "right" }}>
            <LiveClock />
            <div style={{ fontSize: 10.5, fontWeight: 800, color: full ? GREEN : INK, opacity: full ? 1 : 0.6, marginTop: 3 }}><Count value={pct} suffix="%" reduce={reduce} /> complete</div>
          </div>
        </div>
        <div style={{ position: "relative", height: 8, borderRadius: 99, background: TRACK, overflow: "hidden", margin: "0 6px 10px" }}>
          <motion.div
            initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 1.1, ease: EASE }}
            style={{ height: "100%", borderRadius: 99, background: full ? GREEN : `linear-gradient(90deg, ${ACC}, ${ACC2})`, position: "relative", overflow: "hidden" }}
          >
            {!reduce && <motion.span aria-hidden style={{ position: "absolute", top: 0, bottom: 0, width: 40, background: "linear-gradient(90deg, transparent, rgba(255,255,255,0.7), transparent)" }} animate={{ left: ["-20%", "120%"] }} transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut", repeatDelay: 1 }} />}
          </motion.div>
        </div>
        <AnimatePresence initial={false}>
          {m.next && (
            <motion.div
              key={m.next.id} initial={{ opacity: 0, height: 0, y: -6 }} animate={{ opacity: 1, height: "auto", y: 0 }} exit={{ opacity: 0, height: 0 }}
              style={{ margin: "0 6px 10px", overflow: "hidden" }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "7px 11px", borderRadius: 12, background: "rgba(252,163,17,0.14)", fontSize: 11.5, fontWeight: 800 }}>
                <motion.i animate={reduce ? undefined : { scale: [1, 1.6, 1], opacity: [1, 0.4, 1] }} transition={{ duration: 1.6, repeat: Infinity }} style={{ width: 8, height: 8, borderRadius: 99, background: ACC, display: "inline-block" }} />
                <span style={{ opacity: 0.65 }}>Up next</span>
                <span style={{ flex: 1, minWidth: 0, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{m.next.text}</span>
                <span style={{ fontVariantNumeric: "tabular-nums" }}>{fmt12(m.next.time)}</span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        <div style={{ flex: 1, minHeight: 0, minWidth: 0, borderRadius: 16, overflow: "hidden" }}>{children}</div>
      </Surface>
    </div>
  );
}

/* ----------------------------------------------------------- right: widgets */

function PulseHero({ m, state, panelStyle, reduce, now }) {
  const pct = Math.round(m.live);
  const full = m.total > 0 && pct >= 100;
  const [burst, setBurst] = useState(0);
  const prev = useRef(pct);
  useEffect(() => {
    if (prev.current < 100 && pct >= 100 && m.total > 0) setBurst((b) => b + 1);
    prev.current = pct;
  }, [pct, m.total]);

  const nowMin = now.getHours() * 60 + now.getMinutes();
  const dayPct = Math.round((nowMin / 1440) * 100);
  const hour = now.getHours();
  const hello = hour < 5 ? "Late night" : hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : hour < 21 ? "Good evening" : "Wind down";
  const paceTxt = m.total === 0 ? "No slots yet" : m.pace > 0 ? `${m.pace} ahead of schedule` : m.pace === 0 ? "Right on schedule" : `${-m.pace} behind schedule`;
  const paceColor = m.total === 0 ? BLUE : m.pace >= 0 ? GREEN : ROSE;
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
  const minsToNext = m.next ? toMin(m.next.time) - nowMin : null;
  return (
    <Surface panelStyle={panelStyle} accent={full ? GREEN : ACC} style={{ padding: 18, display: "flex", gap: 18, alignItems: "center", flexWrap: "wrap" }}>
      <div style={{ position: "relative" }}>
        <Ring size={150} pct={pct} from={full ? GREEN : ACC} to={full ? "#7be0a8" : ACC2}>
          <div style={{ fontSize: 34, fontWeight: 900, letterSpacing: -1.2, lineHeight: 1 }}><Count value={pct} suffix="%" reduce={reduce} /></div>
          <div style={{ fontSize: 10.5, fontWeight: 800, opacity: 0.6, marginTop: 3 }}>day pulse</div>
        </Ring>
        <Burst fireKey={burst} />
      </div>
      <div style={{ flex: 1, minWidth: 200, display: "flex", flexDirection: "column", gap: 10 }}>
        <div>
          <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: 0.6, textTransform: "uppercase", opacity: 0.55 }}>{hello}</div>
          <div style={{ fontSize: 21, fontWeight: 900, letterSpacing: -0.5, lineHeight: 1.2, marginTop: 2 }}>
            <Count value={m.done} reduce={reduce} /> of {m.total} slots done
          </div>
          <div style={{ fontSize: 12, opacity: 0.65, marginTop: 3 }}>
            {m.total === 0 ? "Add your first time slot on the left." : full ? "Perfect day. Every slot is checked off." : `${m.total - m.done} to go. ${m.overdue.length ? `${m.overdue.length} overdue.` : "Nothing overdue."}`}
          </div>
        </div>
        {bar("Done", m.live, ACC, 0.2)}
        {bar("Day elapsed", dayPct, BLUE, 0.35)}
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 7, padding: "5px 12px 5px 9px", borderRadius: 999, background: "rgba(252,163,17,0.16)", fontSize: 12, fontWeight: 900 }}>
            <FlameIcon size={18} live={m.streak > 0} reduce={reduce} /><Count value={m.streak} reduce={reduce} /> day streak
          </div>
          <motion.div layout style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "5px 12px", borderRadius: 999, background: `${paceColor}22`, color: paceColor, fontSize: 12, fontWeight: 900 }}>
            <Gauge size={14} />{paceTxt}
          </motion.div>
        </div>
      </div>
      <motion.div
        initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.35, ease: EASE, duration: 0.5 }}
        style={{ minWidth: 168, padding: "12px 14px", borderRadius: 18, background: "rgba(37,36,34,0.07)", alignSelf: "stretch", display: "flex", flexDirection: "column", justifyContent: "center", gap: 3 }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11, fontWeight: 800, opacity: 0.65 }}><Hourglass size={13} />Up next</div>
        {m.next ? (
          <>
            <div style={{ fontSize: 17, fontWeight: 900, letterSpacing: -0.4, lineHeight: 1.2, wordBreak: "break-word" }}>{m.next.text || "Untitled"}</div>
            <div style={{ fontSize: 12, fontWeight: 800, color: ACC }}>{fmt12(m.next.time)}</div>
            <div style={{ fontSize: 11, opacity: 0.65 }}>{minsToNext <= 0 ? "starting now" : `in ${fmtDur(minsToNext)}`}</div>
          </>
        ) : (
          <div style={{ fontSize: 14, fontWeight: 800, opacity: 0.7 }}>{m.total ? "Nothing left today" : "No slots"}</div>
        )}
      </motion.div>
    </Surface>
  );
}

function DayShape({ m, panelStyle, reduce, now }) {
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const ticks = [0, 3, 6, 9, 12, 15, 18, 21, 24];
  const [hov, setHov] = useState(null);
  const active = m.segs.find((s) => s.id === hov);
  return (
    <Surface panelStyle={panelStyle} delay={0.12} accent={BLUE} style={{ padding: "14px 16px 12px" }}>
      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
        <div>
          <div style={{ fontSize: 14, fontWeight: 900 }}>Day shape</div>
          <div style={{ fontSize: 10.5, opacity: 0.6, marginTop: 2 }}>Your 24 hours, slot by slot. Faded blocks are not done yet.</div>
        </div>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={active ? active.id : "idle"} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }} style={{ fontSize: 11.5, fontWeight: 800, color: active ? active.color : INK, opacity: active ? 1 : 0.55 }}>
            {active ? `${fmt12(active.time)} · ${active.text}` : `${m.segs.length} slots`}
          </motion.div>
        </AnimatePresence>
      </div>
      <div style={{ position: "relative", height: 54, marginTop: 14, borderRadius: 14, background: TRACK, overflow: "hidden" }}>
        {m.segs.map((s, i) => (
          <motion.div
            key={s.id} onHoverStart={() => setHov(s.id)} onHoverEnd={() => setHov(null)}
            initial={{ scaleX: 0, opacity: 0 }} animate={{ scaleX: 1, opacity: s.done ? 1 : 0.42 }}
            whileHover={{ scaleY: 1.08, opacity: 1 }}
            transition={{ duration: 0.6, delay: 0.25 + i * 0.07, ease: EASE }}
            style={{ position: "absolute", top: 4, bottom: 4, left: `${(s.s / 1440) * 100}%`, width: `calc(${((s.e - s.s) / 1440) * 100}% - 2px)`, transformOrigin: "left center", borderRadius: 10, background: `linear-gradient(180deg, ${s.color}, ${s.color}cc)`, boxShadow: s.done ? `0 2px 10px ${s.color}66` : "none", cursor: "default" }}
          />
        ))}
        <motion.div
          aria-hidden initial={{ opacity: 0 }} animate={{ opacity: 1, left: `${(nowMin / 1440) * 100}%` }} transition={{ duration: 0.8, ease: EASE }}
          style={{ position: "absolute", top: 0, bottom: 0, width: 2, marginLeft: -1, background: ROSE, zIndex: 2, boxShadow: `0 0 10px ${ROSE}` }}
        >
          <motion.i animate={reduce ? undefined : { scale: [1, 1.7, 1], opacity: [1, 0.35, 1] }} transition={{ duration: 1.6, repeat: Infinity }} style={{ position: "absolute", top: -1, left: -4, width: 10, height: 10, borderRadius: 99, background: ROSE }} />
        </motion.div>
      </div>
      <div style={{ position: "relative", height: 16, marginTop: 6 }}>
        {ticks.map((h) => (
          <span key={h} style={{ position: "absolute", left: `${(h / 24) * 100}%`, transform: h === 0 ? "none" : h === 24 ? "translateX(-100%)" : "translateX(-50%)", fontSize: 9.5, fontWeight: 700, opacity: 0.5 }}>
            {h === 24 ? "12a" : `${h % 12 || 12}${h < 12 ? "a" : "p"}`}
          </span>
        ))}
      </div>
    </Surface>
  );
}

function CategoryDonut({ m, panelStyle, reduce }) {
  const size = 132, stroke = 20, r = (size - stroke) / 2, c = 2 * Math.PI * r;
  const total = m.cats.reduce((s, x) => s + x.count, 0) || 1;
  let acc = 0;
  return (
    <Surface panelStyle={panelStyle} delay={0.18} accent={GREEN} style={{ padding: "14px 16px", display: "flex", flexDirection: "column", gap: 10 }}>
      <div>
        <div style={{ fontSize: 14, fontWeight: 900 }}>Category balance</div>
        <div style={{ fontSize: 10.5, opacity: 0.6, marginTop: 2 }}>Where today's slots go, and how much is finished</div>
      </div>
      <div style={{ display: "flex", gap: 14, alignItems: "center", flexWrap: "wrap" }}>
        <div style={{ position: "relative", width: size, height: size, flexShrink: 0 }}>
          <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
            <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={TRACK} strokeWidth={stroke} />
            {m.cats.map((cat, i) => {
              const len = (cat.count / total) * c;
              const off = (acc / total) * c; acc += cat.count;
              return (
                <motion.circle
                  key={cat.key} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={cat.color} strokeWidth={stroke}
                  strokeDasharray={`${Math.max(0, len - 3)} ${c}`} strokeDashoffset={-off}
                  initial={{ opacity: 0, strokeWidth: 0 }} animate={{ opacity: 1, strokeWidth: stroke }}
                  whileHover={{ strokeWidth: stroke + 5 }} transition={{ duration: 0.6, delay: 0.3 + i * 0.1 }}
                />
              );
            })}
          </svg>
          <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
            <div style={{ fontSize: 24, fontWeight: 900, letterSpacing: -0.8, lineHeight: 1 }}><Count value={m.done} reduce={reduce} />/{m.total}</div>
            <div style={{ fontSize: 10, fontWeight: 800, opacity: 0.55, marginTop: 2 }}>slots</div>
          </div>
        </div>
        <div className="btl-scroll" style={{ flex: 1, minWidth: 150, maxHeight: 150, overflowY: "auto", display: "flex", flexDirection: "column", gap: 7, paddingRight: 4 }}>
          {m.cats.length === 0 && <div style={{ fontSize: 12, opacity: 0.6 }}>No slots yet.</div>}
          {m.cats.map((cat, i) => (
            <motion.div key={cat.key} initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.35 + i * 0.06 }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, fontWeight: 800, marginBottom: 3 }}>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><i style={{ width: 9, height: 9, borderRadius: 3, background: cat.color, display: "inline-block" }} />{cat.label}</span>
                <span style={{ opacity: 0.65 }}>{cat.done}/{cat.count}</span>
              </div>
              <div style={{ height: 5, borderRadius: 99, background: TRACK, overflow: "hidden" }}>
                <motion.div initial={{ width: 0 }} animate={{ width: `${(cat.done / cat.count) * 100}%` }} transition={{ duration: 0.9, ease: EASE, delay: 0.4 + i * 0.06 }} style={{ height: "100%", background: cat.color, borderRadius: 99 }} />
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </Surface>
  );
}

/* -------------------------------------------------------- analytics panel */

const VIEWS = [
  { id: "bars", label: "14 days", icon: BarChart3 },
  { id: "trend", label: "Trend", icon: Activity },
  { id: "heat", label: "Heatmap", icon: CalendarDays },
  { id: "week", label: "Weekdays", icon: Layers },
  { id: "cats", label: "Radar", icon: Target },
];
const VIEW_META = {
  bars: ["Completion, last 14 days", "Share of time table slots finished each day"],
  trend: ["30-day trend", "Daily score with a 7-day moving average"],
  heat: ["16-week heatmap", "Every square is a day. Darker means more finished"],
  week: ["Average by weekday", "Which days of the week you finish the most"],
  cats: ["Category radar", "Today's slots by category: total vs done"],
};
const TIP = { fontSize: 11, borderRadius: 10, border: "none", boxShadow: "0 6px 18px rgba(0,0,0,0.18)" };
const heatColor = (p, has) => (!has ? "rgba(37,36,34,0.07)" : p >= 100 ? GREEN : p >= 70 ? "#7bc98f" : p >= 40 ? ACC2 : p > 0 ? "#ffd9a0" : "rgba(37,36,34,0.12)");

function BarsView({ m }) {
  const data = m.d14.map((d) => ({ label: d.label, pct: Math.round(d.pct), today: d.isToday }));
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} margin={{ top: 6, right: 4, bottom: 0, left: -18 }} barCategoryGap="16%">
        <CartesianGrid stroke="rgba(128,128,128,0.18)" vertical={false} />
        <XAxis dataKey="label" tick={{ fontSize: 9 }} axisLine={false} tickLine={false} interval={1} />
        <YAxis tick={{ fontSize: 9 }} axisLine={false} tickLine={false} domain={[0, 100]} width={44} />
        <Tooltip cursor={{ fill: "rgba(128,128,128,0.12)" }} contentStyle={TIP} formatter={(v) => [`${v}%`, "Done"]} />
        <Bar dataKey="pct" radius={[7, 7, 0, 0]} animationDuration={900}>
          {data.map((d, i) => <Cell key={i} fill={d.today ? ACC : d.pct >= 100 ? GREEN : INK} fillOpacity={d.today ? 1 : 0.85} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

function TrendView({ m }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <ComposedChart data={m.trend} margin={{ top: 6, right: 6, bottom: 0, left: -18 }}>
        <defs>
          <linearGradient id="dh-area" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={ACC} stopOpacity={0.5} /><stop offset="1" stopColor={ACC} stopOpacity={0.02} /></linearGradient>
        </defs>
        <CartesianGrid stroke="rgba(128,128,128,0.18)" vertical={false} />
        <XAxis dataKey="label" tick={{ fontSize: 9 }} axisLine={false} tickLine={false} interval={3} />
        <YAxis tick={{ fontSize: 9 }} axisLine={false} tickLine={false} domain={[0, 100]} width={44} />
        <Tooltip contentStyle={TIP} formatter={(v, n) => [`${v}%`, n]} />
        <Area type="monotone" dataKey="pct" name="Daily" stroke={ACC} strokeWidth={2} fill="url(#dh-area)" animationDuration={1100} />
        <Line type="monotone" dataKey="avg" name="7-day avg" stroke={INK} strokeWidth={2.4} dot={false} animationDuration={1400} />
      </ComposedChart>
    </ResponsiveContainer>
  );
}

function HeatView({ m }) {
  const weeks = 16;
  const last = m.days.slice(-weeks * 7);
  const pad = last.length ? last[0].dow : 0;
  const cells = [...Array(pad).fill(null), ...last];
  const cols = Math.ceil(cells.length / 7);
  return (
    <div style={{ height: "100%", display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 10 }}>
      <div style={{ display: "grid", gridTemplateRows: "repeat(7, 1fr)", gridAutoFlow: "column", gap: 4, width: "100%", maxWidth: 620 }}>
        {cells.map((d, i) => d ? (
          <motion.div
            key={d.iso} title={`${niceDate(d.iso)} · ${Math.round(d.pct)}%`}
            initial={{ opacity: 0, scale: 0.3 }} animate={{ opacity: 1, scale: 1 }} whileHover={{ scale: 1.35, zIndex: 2 }}
            transition={{ delay: (Math.floor(i / 7)) * 0.025 + (i % 7) * 0.008, type: "spring", stiffness: 380, damping: 22 }}
            style={{ aspectRatio: "1", borderRadius: 5, background: heatColor(d.pct, d.has), outline: d.isToday ? `2px solid ${INK}` : "none", outlineOffset: 1 }}
          />
        ) : <div key={"p" + i} />)}
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 10, fontWeight: 700, opacity: 0.65 }}>
        Less{[0.07, 0.3, 0.5, 0.75, 1].map((o, i) => <i key={i} style={{ width: 11, height: 11, borderRadius: 3, background: ["rgba(37,36,34,0.12)", "#ffd9a0", ACC2, "#7bc98f", GREEN][i] }} />)}More
        <span style={{ marginLeft: 8 }}>{cols} weeks</span>
      </div>
    </div>
  );
}

function WeekView({ m }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={m.weekday} margin={{ top: 6, right: 4, bottom: 0, left: -18 }} barCategoryGap="22%">
        <CartesianGrid stroke="rgba(128,128,128,0.18)" vertical={false} />
        <XAxis dataKey="day" tick={{ fontSize: 10, fontWeight: 700 }} axisLine={false} tickLine={false} />
        <YAxis tick={{ fontSize: 9 }} axisLine={false} tickLine={false} domain={[0, 100]} width={44} />
        <Tooltip cursor={{ fill: "rgba(128,128,128,0.12)" }} contentStyle={TIP} formatter={(v) => [`${v}%`, "Average"]} />
        <Bar dataKey="score" radius={[8, 8, 0, 0]} animationDuration={900}>
          {m.weekday.map((w, i) => <Cell key={i} fill={w.day === m.bestDow.day && w.score > 0 ? GREEN : BLUE} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

function RadarView({ m }) {
  const data = m.cats.map((c) => ({ cat: c.label, total: c.count, done: c.done }));
  if (data.length < 3) {
    return <div style={{ height: "100%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, opacity: 0.6, textAlign: "center", padding: 20 }}>Use at least 3 categories in your time table to see the radar.</div>;
  }
  return (
    <ResponsiveContainer width="100%" height="100%">
      <RadarChart data={data} outerRadius="72%">
        <PolarGrid stroke="rgba(128,128,128,0.3)" />
        <PolarAngleAxis dataKey="cat" tick={{ fontSize: 10, fontWeight: 700 }} />
        <Tooltip contentStyle={TIP} />
        <Radar name="Total" dataKey="total" stroke={BLUE} fill={BLUE} fillOpacity={0.25} animationDuration={1000} />
        <Radar name="Done" dataKey="done" stroke={ACC} fill={ACC} fillOpacity={0.55} animationDuration={1300} />
      </RadarChart>
    </ResponsiveContainer>
  );
}

function AnalyticsPanel({ m, panelStyle, onOpenTab }) {
  const [view, setView] = useState("bars");
  const [title, sub] = VIEW_META[view];
  return (
    <Surface panelStyle={panelStyle} delay={0.1} style={{ padding: "16px 18px 14px", display: "flex", flexDirection: "column", minHeight: 400 }}>
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={view} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.18 }}>
            <div style={{ fontSize: 14, fontWeight: 900 }}>{title}</div>
            <div style={{ fontSize: 10.5, opacity: 0.6, marginTop: 2 }}>{sub}</div>
          </motion.div>
        </AnimatePresence>
        <button type="button" onClick={() => onOpenTab("analytics")} style={{ border: 0, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 4, padding: "6px 12px", borderRadius: 999, background: "rgba(37,36,34,0.08)", color: INK, fontSize: 11.5, fontWeight: 800 }}>
          Full analytics <ChevronRight size={13} />
        </button>
      </div>
      <div style={{ marginTop: 10 }}><Switcher items={VIEWS} value={view} onChange={setView} idPrefix="dh-views" /></div>
      <div style={{ flex: 1, minHeight: 260, marginTop: 10, position: "relative" }}>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={view} style={{ position: "absolute", inset: 0 }} initial={{ opacity: 0, y: 12, filter: "blur(4px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.28, ease: EASE }}>
            {view === "bars" && <BarsView m={m} />}
            {view === "trend" && <TrendView m={m} />}
            {view === "heat" && <HeatView m={m} />}
            {view === "week" && <WeekView m={m} />}
            {view === "cats" && <RadarView m={m} />}
          </motion.div>
        </AnimatePresence>
      </div>
    </Surface>
  );
}

/* ------------------------------------------------------------- main export */

export default function DailyHub({ state, widgets, panelStyle, onOpenTab }) {
  const reduce = !!useReducedMotion();
  const narrow = useNarrow(1020);
  const now = useNow(15000);
  const m = useDailyModel(state, now);

  const arrow = m.delta > 0 ? TrendingUp : m.delta < 0 ? TrendingDown : Minus;
  const deltaColor = m.delta > 0 ? GREEN : m.delta < 0 ? ROSE : BLUE;
  const tSpark = m.d14.map((d) => d.pct);
  const summary = m.total === 0
    ? "Your time table is empty. Add a time slot on the left."
    : m.total - m.done === 0 ? "Every slot on today's time table is done."
      : `${m.total - m.done} slot${m.total - m.done === 1 ? "" : "s"} left on today's time table.`;

  const right = (
    <div style={{ display: "flex", flexDirection: "column", gap: 12, minWidth: 0 }}>
      <PulseHero m={m} state={state} panelStyle={panelStyle} reduce={reduce} now={now} />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 12 }}>
        <StatTile label="Done today" value={`${m.done}/${m.total}`} hint="time table slots" icon={AlarmClockCheck} color={ACC} spark={tSpark} delay={0.15} panelStyle={panelStyle} reduce={reduce} />
        <StatTile label="Streak" value={m.streak} hint="days in a row" icon={Flame} color={ROSE} delay={0.22} panelStyle={panelStyle} reduce={reduce} />
        <StatTile label="Consistency" value={m.consistency} suffix="%" hint="days at 70%+ (30d)" icon={Target} color={GREEN} delay={0.29} panelStyle={panelStyle} reduce={reduce} />
        <StatTile label="30-day average" value={m.avg30} suffix="%" hint="per tracked day" icon={Timer} color={BLUE} delay={0.36} panelStyle={panelStyle} reduce={reduce} />
      </div>
      <AnalyticsPanel m={m} panelStyle={panelStyle} onOpenTab={onOpenTab} />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 12 }}>
        <DayShape m={m} panelStyle={panelStyle} reduce={reduce} now={now} />
        <CategoryDonut m={m} panelStyle={panelStyle} reduce={reduce} />
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 12 }}>
        <Insight icon={CalendarCheck} label="Perfect days" value={`${m.perfect} in 30 days`} sub={`Average ${m.avg30}% per day`} color={GREEN} delay={0.2} panelStyle={panelStyle} reduce={reduce} />
        <Insight icon={arrow} label="This week vs last" value={`${m.delta > 0 ? "+" : ""}${m.delta} pts`} sub={`${Math.round(m.thisWeek)}% now, ${Math.round(m.lastWeek)}% before`} color={deltaColor} delay={0.27} panelStyle={panelStyle} reduce={reduce} />
        <Insight icon={Trophy} label="Best day" value={m.best && m.best.pct > 0 ? niceDate(m.best.iso) : "No data yet"} sub={m.best && m.best.pct > 0 ? `${Math.round(m.best.pct)}% completed` : "Finish some slots"} color={ACC} delay={0.34} panelStyle={panelStyle} reduce={reduce} />
        <Insight icon={Sparkles} label="Best weekday" value={m.bestDow.score > 0 ? m.bestDow.day : "Not yet"} sub={m.bestDow.score > 0 ? `${m.bestDow.score}% on average` : `Longest solid run: ${m.bestRun} days`} color={BLUE} delay={0.41} panelStyle={panelStyle} reduce={reduce} />
      </div>
    </div>
  );

  const left = (
    <TimeTableFrame m={m} panelStyle={panelStyle} reduce={reduce}>{widgets.timeTable}</TimeTableFrame>
  );

  return (
    <motion.div
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.25 }}
      className={narrow ? "btl-scroll" : undefined}
      style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column", overflowY: narrow ? "auto" : "hidden", overscrollBehavior: "contain", paddingBottom: narrow ? 16 : 0 }}
    >
      <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 12, flexWrap: "wrap", margin: "4px 0 12px", flexShrink: 0 }}>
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

      {narrow ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ height: 620 }}>{left}</div>
          {right}
        </div>
      ) : (
        <div style={{ flex: 1, minHeight: 0, display: "grid", gridTemplateColumns: "minmax(360px, 0.82fr) minmax(0, 1.5fr)", gap: 12, alignItems: "stretch" }}>
          <div style={{ minHeight: 0, minWidth: 0, paddingBottom: 4 }}>{left}</div>
          <div className="btl-scroll" style={{ minHeight: 0, minWidth: 0, overflowY: "auto", overscrollBehavior: "contain", paddingRight: 4, paddingBottom: 16 }}>{right}</div>
        </div>
      )}
    </motion.div>
  );
}
