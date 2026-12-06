"use client";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence, LayoutGroup, animate, useReducedMotion, useScroll, useSpring, useTransform } from "framer-motion";
import {
  Wallet, TrendingUp, TrendingDown, ArrowUpRight, ArrowDownRight, PiggyBank, Receipt, ChevronRight, Flame, Trophy, Zap,
  Gauge, CalendarDays, PieChart as PieIcon, Activity, Layers, Sparkles, Coins, ShieldCheck, Clock, Plus, Minus,
} from "lucide-react";
import { INK, GREEN, ROSE, TRACK, EASE, DOW, pad2, isoOf, clampPct, niceDate, dowIdx, Tilt, Surface, Insight, Spark } from "@/components/GoalsHub";

/* MONEY TAB — full redesign (desktop sidebar → Money).
   • Balance card (3D tilt + real CSS-3D spinning coin) and 3 summary cards with month-over-month chips
   • Overview: smooth glowing line chart with 24h / Week / Month / Year and Balance / Earned / Spent, hover tooltip
   • Income vs Expenses: butterfly bars by month
   • Add money: the REAL widget (redesigned in BTLDashboard.jsx) in an animated frame
   • New analysis: spending by category (donut), savings gauge + budget pace, weekday pattern,
     spend heatmap, recent activity feed, insight cards
   Derived only from moneyHistory / moneyEntries / totalEarnLife / totalSpendLife / moneyMonthlyLimit.
   No schema change, no new dependency. Everything is kept compact so it fits one screen width. */

const EARN = "#2f9e6b";
const SPEND = "#e0553f";
const NAVY = "#0e1b3a";
const BLUE = "#4f8cff";
const GOLD = "#f6c343";
const VIOLET = "#7c6cf0";
const CATS = [
  { key: "food", label: "Food", emoji: "🍔", color: "#e07a5f" }, { key: "health", label: "Health", emoji: "💊", color: "#4a7c59" },
  { key: "cloth", label: "Cloth", emoji: "👕", color: "#98c1d9" }, { key: "friends", label: "Friends", emoji: "🧑‍🤝‍🧑", color: "#f4d35e" },
  { key: "travel", label: "Traveling", emoji: "✈️", color: "#fca311" }, { key: "shopping", label: "Shopping", emoji: "🛍️", color: "#b083f0" },
  { key: "bills", label: "Bills", emoji: "🧾", color: "#6b8f9c" }, { key: "entertainment", label: "Entertainment", emoji: "🎬", color: "#e8998d" },
  { key: "other", label: "Other", emoji: "🔖", color: "#b3ac99" },
];
const catOf = (k) => CATS.find((c) => c.key === k) || CATS[CATS.length - 1];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const inr = (n) => `${n < 0 ? "-" : ""}₹${Math.abs(Math.round(n || 0)).toLocaleString("en-IN")}`;
const cmp = (n) => { const a = Math.abs(n); const s = n < 0 ? "-" : ""; return a >= 1e7 ? `${s}${(a / 1e7).toFixed(1)}Cr` : a >= 1e5 ? `${s}${(a / 1e5).toFixed(1)}L` : a >= 1e3 ? `${s}${(a / 1e3).toFixed(a >= 1e4 ? 0 : 1)}k` : `${s}${Math.round(a)}`; };
const pctChange = (cur, prev) => (prev ? ((cur - prev) / Math.abs(prev)) * 100 : null);
const monthKey = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`;

const HUB_CSS = `
@keyframes mhSheen { from { transform: translateX(-130%); } to { transform: translateX(330%); } }
@keyframes mhPulse { 0%, 100% { opacity: 0.35; transform: scale(1); } 50% { opacity: 0.75; transform: scale(1.18); } }
@keyframes mhFloat { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-4px); } }
@keyframes mhDash { to { stroke-dashoffset: -24; } }
.mh-sheen { animation: mhSheen 3.2s linear infinite; }
.mh-pulse { animation: mhPulse 3.6s ease-in-out infinite; }
.mh-float { animation: mhFloat 4s ease-in-out infinite; }
.mh-dash { animation: mhDash 1.4s linear infinite; }
@media (prefers-reduced-motion: reduce) { .mh-sheen, .mh-pulse, .mh-float, .mh-dash { animation: none !important; } }
`;

/* ------------------------------------------------------------------- data */

function useMoneyModel(state, now) {
  const nowKey = `${now.getFullYear()}${now.getMonth()}${now.getDate()}${now.getHours()}`;
  return useMemo(() => {
    const mh = state.moneyHistory || {};
    const entries = Array.isArray(state.moneyEntries) ? state.moneyEntries.filter(Boolean) : [];
    const earnAll = state.totalEarnLife || 0, spendAll = state.totalSpendLife || 0;
    const balance = earnAll - spendAll;
    const today = isoOf(now);
    const dayVals = (iso) => ({ earn: mh[iso]?.earn || 0, spend: mh[iso]?.spend || 0 });

    // daily
    const dayList = (n) => Array.from({ length: n }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (n - 1 - i));
      const v = dayVals(isoOf(d));
      return { iso: isoOf(d), date: d, dow: dowIdx(d), label: n <= 7 ? DOW[dowIdx(d)] : `${d.getDate()}/${d.getMonth() + 1}`, earn: v.earn, spend: v.spend, isToday: isoOf(d) === today };
    });
    const week = dayList(7), month = dayList(30), d112 = dayList(112);

    // monthly (last 12, rolling)
    const monthly = Array.from({ length: 12 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth() - (11 - i), 1);
      return { key: monthKey(d), label: MONTHS[d.getMonth()], year: d.getFullYear(), earn: 0, spend: 0 };
    });
    const mIdx = {}; monthly.forEach((m, i) => { mIdx[m.key] = i; });
    Object.keys(mh).forEach((iso) => { const k = iso.slice(0, 7); if (mIdx[k] !== undefined) { monthly[mIdx[k]].earn += mh[iso].earn || 0; monthly[mIdx[k]].spend += mh[iso].spend || 0; } });
    const cur = monthly[11], prev = monthly[10];

    // 24h (today's entries by hour, from entry timestamps)
    const hours = Array.from({ length: 24 }, (_, h) => ({ label: h === 0 ? "12a" : h < 12 ? `${h}a` : h === 12 ? "12p" : `${h - 12}p`, earn: 0, spend: 0 }));
    entries.filter((e) => e.date === today).forEach((e) => { const h = new Date(e.ts || Date.now()).getHours(); hours[h][e.type === "earn" ? "earn" : "spend"] += e.amount || 0; });
    const hoursShown = hours.slice(0, now.getHours() + 1);

    const ranges = {
      "24h": hoursShown.length > 1 ? hoursShown : hours.slice(0, 2),
      Week: week, Month: month,
      Year: monthly.map((m) => ({ label: m.label, earn: m.earn, spend: m.spend })),
    };

    // categories (spend)
    const catSum = {}; let catTotal = 0;
    const catSumMonth = {}; let catTotalMonth = 0;
    entries.forEach((e) => {
      if (e.type !== "spend") return;
      const k = CATS.some((c) => c.key === e.category) ? e.category : "other";
      catSum[k] = (catSum[k] || 0) + (e.amount || 0); catTotal += e.amount || 0;
      if ((e.date || "").slice(0, 7) === cur.key) { catSumMonth[k] = (catSumMonth[k] || 0) + (e.amount || 0); catTotalMonth += e.amount || 0; }
    });
    const mkCats = (sum) => Object.keys(sum).map((k) => ({ ...catOf(k), value: sum[k] })).sort((a, b) => b.value - a.value);
    const cats = { All: { list: mkCats(catSum), total: catTotal }, Month: { list: mkCats(catSumMonth), total: catTotalMonth } };

    // weekday spend average (last 12 weeks)
    const wsum = Array(7).fill(0), wcnt = Array(7).fill(0);
    d112.slice(-84).forEach((d) => { wsum[d.dow] += d.spend; wcnt[d.dow] += 1; });
    const weekday = DOW.map((name, i) => ({ day: name, avg: wcnt[i] ? Math.round(wsum[i] / wcnt[i]) : 0 }));
    const topDow = weekday.reduce((b, x) => (x.avg > b.avg ? x : b), weekday[0]);

    // stats
    const dom = now.getDate();
    const avgDaily = cur.spend / Math.max(1, dom);
    const monthEntries = entries.filter((e) => e.type === "spend" && (e.date || "").slice(0, 7) === cur.key);
    const biggest = monthEntries.reduce((b, e) => ((e.amount || 0) > (b?.amount || 0) ? e : b), null);
    let noSpend = 0;
    const hasAny = Object.keys(mh).length > 0;
    if (hasAny) { for (let i = d112.length - 1; i >= 0; i--) { if (d112[i].spend === 0) noSpend++; else break; } }
    const saving = cur.earn - cur.spend;
    const prevSaving = prev.earn - prev.spend;
    const savingRate = cur.earn > 0 ? clampPct((saving / cur.earn) * 100) : 0;
    const limit = state.moneyMonthlyLimit || 0;
    const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const recent = entries.slice(0, 6);
    const spark = (k) => month.slice(-14).map((d) => d[k]);
    const sparkNet = month.slice(-14).map((d) => d.earn - d.spend);

    return {
      today, balance, earnAll, spendAll, cur, prev, saving, prevSaving, savingRate, ranges, monthly, cats, weekday, topDow, d112, avgDaily,
      biggest, noSpend, hasAny, limit, daysInMonth, dom, recent, entryCount: entries.length, spark, sparkNet, todayVals: dayVals(today),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.moneyHistory, state.moneyEntries, state.totalEarnLife, state.totalSpendLife, state.moneyMonthlyLimit, nowKey]);
}

/* ------------------------------------------------------------ primitives */

function Inr({ value, compact = false, signed = false }) {
  const [shown, setShown] = useState(value);
  const prev = useRef(value);
  useEffect(() => {
    const c = animate(prev.current, value, { duration: 0.9, ease: EASE, onUpdate: (v) => setShown(v) });
    prev.current = value;
    return () => c.stop();
  }, [value]);
  const body = compact ? `₹${cmp(Math.abs(shown))}` : inr(Math.abs(shown));
  return <>{shown < 0 ? "-" : signed ? "+" : ""}{body}</>;
}

function Tabs({ items, value, onChange, id, dark = false, small = true }) {
  return (
    <LayoutGroup id={id}>
      <div role="tablist" style={{ display: "inline-flex", gap: 1, padding: 2, borderRadius: 999, background: dark ? "rgba(255,255,255,0.08)" : "rgba(37,36,34,0.08)" }}>
        {items.map((it) => {
          const on = it === value;
          return (
            <button key={it} role="tab" aria-selected={on} type="button" onClick={() => onChange(it)}
              style={{ position: "relative", border: 0, background: "transparent", cursor: "pointer", padding: small ? "3px 9px" : "5px 11px", borderRadius: 999, fontSize: 10, fontWeight: 800, color: on ? (dark ? NAVY : "#fff") : dark ? "rgba(255,255,255,0.7)" : INK }}>
              {on && <motion.span layoutId={`pill-${id}`} transition={{ type: "spring", stiffness: 420, damping: 32 }} style={{ position: "absolute", inset: 0, borderRadius: 999, background: dark ? "#fff" : INK, boxShadow: "0 3px 10px rgba(0,0,0,0.25)" }} />}
              <span style={{ position: "relative" }}>{it}</span>
            </button>
          );
        })}
      </div>
    </LayoutGroup>
  );
}

function Chip({ delta, up = true, label, dark = false }) {
  if (delta === null || delta === undefined) return <span style={{ fontSize: 9, fontWeight: 800, opacity: 0.6 }}>{label}</span>;
  const good = delta >= 0 === up;
  const c = good ? EARN : SPEND;
  return (
    <motion.span initial={{ opacity: 0, scale: 0.7 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: "spring", stiffness: 360, damping: 18, delay: 0.5 }}
      style={{ display: "inline-flex", alignItems: "center", gap: 2, padding: "1px 6px", borderRadius: 999, fontSize: 9, fontWeight: 900, background: dark ? `${c}33` : `${c}1f`, color: dark ? (good ? "#8ff0bd" : "#ffa08f") : c }}>
      {delta >= 0 ? <ArrowUpRight size={10} /> : <ArrowDownRight size={10} />}{Math.abs(delta).toFixed(1)}%
    </motion.span>
  );
}

/* A real CSS-3D coin: stacked discs rotate around Y, front/back carry the rupee mark. */
function Coin3D({ size = 40, reduce }) {
  const layers = [-3, -2, -1, 0, 1, 2, 3];
  const face = { position: "absolute", inset: 0, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 900, color: "#8a5a00", fontSize: size * 0.5, backfaceVisibility: "hidden" };
  return (
    <div style={{ width: size, height: size, perspective: 400 }} aria-hidden>
      <motion.div animate={reduce ? { rotateY: 25 } : { rotateY: [0, 360] }} transition={{ duration: 7, repeat: Infinity, ease: "linear" }}
        style={{ width: "100%", height: "100%", position: "relative", transformStyle: "preserve-3d" }}>
        {layers.map((z) => <i key={z} style={{ position: "absolute", inset: 0, borderRadius: "50%", background: "linear-gradient(135deg, #c98a0a, #f6c343)", transform: `translateZ(${z * 1.2}px)` }} />)}
        <span style={{ ...face, transform: "translateZ(4.4px)", background: "radial-gradient(circle at 30% 30%, #ffe08a, #f6c343 60%, #d99a14)", border: "2px solid #f0b429", boxSizing: "border-box" }}>₹</span>
        <span style={{ ...face, transform: "rotateY(180deg) translateZ(4.4px)", background: "radial-gradient(circle at 30% 30%, #ffe08a, #f6c343 60%, #d99a14)", border: "2px solid #f0b429", boxSizing: "border-box" }}>₹</span>
      </motion.div>
    </div>
  );
}

function Panel({ title, sub, icon: Icon, accent = EARN, panelStyle, delay = 0, children, right, style, dark = false }) {
  return (
    <Surface panelStyle={dark ? {} : panelStyle} delay={delay} accent={accent} shine={!dark}
      style={{ padding: "11px 12px 12px", display: "flex", flexDirection: "column", ...(dark ? { background: `linear-gradient(160deg, ${NAVY}, #162a57)`, color: "#fff", boxShadow: "0 14px 34px rgba(14,27,58,0.45)" } : {}), ...style }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, paddingBottom: 8 }}>
        {Icon && <motion.span animate={{ y: [0, -2, 0] }} transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
          style={{ width: 26, height: 26, borderRadius: 9, background: dark ? "rgba(255,255,255,0.12)" : `${accent}26`, color: dark ? "#fff" : accent, display: "inline-flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><Icon size={14} /></motion.span>}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 12.5, fontWeight: 900, lineHeight: 1.1 }}>{title}</div>
          {sub ? <div style={{ fontSize: 9.5, opacity: 0.6, marginTop: 1 }}>{sub}</div> : null}
        </div>
        {right}
      </div>
      <div style={{ flex: 1, minHeight: 0 }}>{children}</div>
    </Surface>
  );
}

/* --------------------------------------------------------------- top row */

function BalanceCard({ m, reduce }) {
  const ringId = useId();
  return (
    <motion.div initial={{ opacity: 0, y: 18, rotateX: 12 }} animate={{ opacity: 1, y: 0, rotateX: 0 }} transition={{ duration: 0.6, ease: EASE }} style={{ minWidth: 0, perspective: 900 }}>
      <Tilt max={9} style={{ borderRadius: 20 }}>
        <div style={{ position: "relative", overflow: "hidden", height: "100%", minHeight: 128, borderRadius: 20, padding: "12px 14px", color: "#fff", background: "linear-gradient(145deg, #0f4d3a 0%, #0a3a2c 55%, #072b21 100%)", boxShadow: "0 16px 34px rgba(7,43,33,0.45)" }}>
          <svg aria-hidden width="100%" height="100%" viewBox="0 0 220 130" preserveAspectRatio="none" style={{ position: "absolute", inset: 0, opacity: 0.5 }}>
            <defs><linearGradient id={ringId} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#5be3a4" stopOpacity="0.55" /><stop offset="1" stopColor="#5be3a4" stopOpacity="0" /></linearGradient></defs>
            <circle cx="190" cy="-10" r="90" fill="none" stroke={`url(#${ringId})`} strokeWidth="1.2" />
            <circle cx="190" cy="-10" r="62" fill="none" stroke={`url(#${ringId})`} strokeWidth="1" />
            <circle cx="-10" cy="150" r="80" fill="none" stroke={`url(#${ringId})`} strokeWidth="1" />
          </svg>
          <span className="mh-sheen" style={{ position: "absolute", top: 0, bottom: 0, width: "22%", background: "linear-gradient(100deg, transparent, rgba(255,255,255,0.18), transparent)", pointerEvents: "none" }} />
          <div style={{ position: "relative", transform: "translateZ(24px)", display: "flex", alignItems: "flex-start", justifyContent: "space-between" }}>
            <div>
              <div style={{ fontSize: 9.5, fontWeight: 800, letterSpacing: 0.7, textTransform: "uppercase", opacity: 0.75 }}>Net balance</div>
              <div style={{ fontSize: 24, fontWeight: 900, letterSpacing: -0.8, lineHeight: 1.15, marginTop: 3 }}><Inr value={m.balance} /></div>
            </div>
            <div className={reduce ? undefined : "mh-float"}><Coin3D size={38} reduce={reduce} /></div>
          </div>
          <div style={{ position: "relative", transform: "translateZ(18px)", display: "flex", gap: 14, marginTop: 10, fontSize: 9.5, fontWeight: 800 }}>
            <span><span style={{ opacity: 0.65 }}>Earned </span><span style={{ color: "#8ff0bd" }}><Inr value={m.earnAll} compact /></span></span>
            <span><span style={{ opacity: 0.65 }}>Spent </span><span style={{ color: "#ffa08f" }}><Inr value={m.spendAll} compact /></span></span>
          </div>
          <div style={{ position: "relative", transform: "translateZ(14px)", marginTop: 9 }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 9, fontWeight: 800, opacity: 0.75, marginBottom: 3 }}><span>Saved this month</span><span>{Math.round(m.savingRate)}%</span></div>
            <div style={{ height: 5, borderRadius: 99, background: "rgba(255,255,255,0.15)", overflow: "hidden" }}>
              <motion.div initial={{ width: 0 }} animate={{ width: `${m.savingRate}%` }} transition={{ duration: 1.1, ease: EASE, delay: 0.3 }} style={{ height: "100%", borderRadius: 99, background: "linear-gradient(90deg, #5be3a4, #c8ff9e)" }} />
            </div>
          </div>
        </div>
      </Tilt>
    </motion.div>
  );
}

function SummaryCard({ label, value, prevValue, icon: Icon, color, up = true, spark, delay, panelStyle, reduce }) {
  const d = pctChange(value, prevValue);
  return (
    <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: EASE, delay }} style={{ minWidth: 0 }}>
      <Tilt style={{ borderRadius: 18 }} max={6}>
        <div style={{ ...panelStyle, color: INK, borderRadius: 18, padding: "10px 12px", height: "100%", position: "relative", overflow: "hidden", minHeight: 128, display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
          <span aria-hidden className={reduce ? undefined : "mh-pulse"} style={{ position: "absolute", right: -22, top: -22, width: 80, height: 80, borderRadius: "50%", background: `${color}30`, filter: "blur(4px)" }} />
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", transform: "translateZ(18px)" }}>
            <span style={{ fontSize: 11, fontWeight: 800, opacity: 0.7 }}>{label}</span>
            <motion.span animate={reduce ? undefined : { rotate: [0, -10, 10, 0] }} transition={{ duration: 3.4, repeat: Infinity, repeatDelay: 2, delay }} style={{ color, display: "inline-flex" }}><Icon size={15} /></motion.span>
          </div>
          <div style={{ transform: "translateZ(28px)" }}>
            <div style={{ fontSize: 21, fontWeight: 900, letterSpacing: -0.7, lineHeight: 1.1 }}><Inr value={value} /></div>
            <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 5, flexWrap: "wrap" }}>
              <Chip delta={d} up={up} label="New" />
              <span style={{ fontSize: 9, opacity: 0.6, fontWeight: 700 }}>Last month {inr(prevValue)}</span>
            </div>
          </div>
          {spark ? <div style={{ position: "absolute", right: 8, bottom: 8, opacity: 0.9 }}><Spark values={spark} color={color} w={56} h={20} /></div> : null}
        </div>
      </Tilt>
    </motion.div>
  );
}

/* --------------------------------------------------------- overview chart */

function smoothPath(pts) {
  if (pts.length < 2) return "";
  let d = `M${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    d += ` C${(p1.x + (p2.x - p0.x) / 6).toFixed(1)} ${(p1.y + (p2.y - p0.y) / 6).toFixed(1)} ${(p2.x - (p3.x - p1.x) / 6).toFixed(1)} ${(p2.y - (p3.y - p1.y) / 6).toFixed(1)} ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

function OverviewChart({ m, reduce }) {
  const gid = "ov" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const [range, setRange] = useState("Month");
  const [metric, setMetric] = useState("Balance");
  const [hover, setHover] = useState(null);
  const wrapRef = useRef(null);
  const [w, setW] = useState(520);
  useEffect(() => {
    const el = wrapRef.current; if (!el) return undefined;
    const ro = new ResizeObserver((es) => { const cw = es[0]?.contentRect?.width; if (cw) setW(Math.max(260, cw)); });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const H = 176, PL = 36, PR = 10, PT = 12, PB = 22;
  const rows = m.ranges[range];
  const values = useMemo(() => {
    if (metric === "Earned") return rows.map((r) => r.earn);
    if (metric === "Spent") return rows.map((r) => r.spend);
    const nets = rows.map((r) => r.earn - r.spend);
    const start = m.balance - nets.reduce((a, b) => a + b, 0);
    let run = start; return nets.map((n) => (run += n));
  }, [rows, metric, m.balance]);
  const color = metric === "Spent" ? "#ff8f7a" : metric === "Earned" ? "#6fe3a8" : "#8fb4ff";
  const lo = Math.min(...values, metric === "Balance" ? Infinity : 0), hi = Math.max(...values, 1);
  const span = hi - lo || 1;
  const innerW = w - PL - PR, innerH = H - PT - PB;
  const pts = values.map((v, i) => ({ x: PL + (values.length === 1 ? innerW / 2 : (i / (values.length - 1)) * innerW), y: PT + innerH - ((v - lo) / span) * innerH }));
  const line = smoothPath(pts);
  const area = pts.length > 1 ? `${line} L${pts[pts.length - 1].x} ${H - PB} L${pts[0].x} ${H - PB} Z` : "";
  const ticks = Array.from({ length: 4 }, (_, i) => ({ v: lo + (span * i) / 3, y: PT + innerH - (i / 3) * innerH }));
  const empty = values.every((v) => v === 0) && !m.hasAny;
  const step = Math.max(1, Math.ceil(rows.length / 7));
  const onMove = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - r.left;
    const i = Math.round(((x - PL) / innerW) * (values.length - 1));
    setHover(Math.max(0, Math.min(values.length - 1, i)));
  };
  const hv = hover !== null ? { i: hover, p: pts[hover], v: values[hover], pv: hover > 0 ? values[hover - 1] : null, label: rows[hover].label } : null;
  const hd = hv && hv.pv !== null ? pctChange(hv.v, hv.pv) : null;
  const last = pts[pts.length - 1];
  return (
    <Panel dark title="Overview" sub={`${metric} over ${range === "24h" ? "today" : range === "Week" ? "7 days" : range === "Month" ? "30 days" : "12 months"}`} icon={Activity} accent={BLUE} delay={0.12}
      right={<Tabs id="ov-range" dark items={["24h", "Week", "Month", "Year"]} value={range} onChange={(v) => { setRange(v); setHover(null); }} />}>
      <div style={{ display: "flex", gap: 6, marginBottom: 4 }}>
        {["Balance", "Earned", "Spent"].map((k) => (
          <button key={k} type="button" onClick={() => { setMetric(k); setHover(null); }}
            style={{ border: `1px solid ${metric === k ? "rgba(255,255,255,0.5)" : "rgba(255,255,255,0.14)"}`, background: metric === k ? "rgba(255,255,255,0.14)" : "transparent", color: "#fff", borderRadius: 999, padding: "2px 9px", fontSize: 9.5, fontWeight: 800, cursor: "pointer", opacity: metric === k ? 1 : 0.65 }}>{k}</button>
        ))}
      </div>
      <div ref={wrapRef} style={{ position: "relative", width: "100%", height: H }}>
        <svg width={w} height={H} onPointerMove={onMove} onPointerLeave={() => setHover(null)} style={{ display: "block", touchAction: "none", cursor: "crosshair" }}>
          <defs>
            <linearGradient id={gid + "a"} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={color} stopOpacity="0.4" /><stop offset="1" stopColor={color} stopOpacity="0" /></linearGradient>
            <filter id={gid + "g"} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3.2" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
          </defs>
          {ticks.map((t, i) => (
            <g key={i}>
              <line x1={PL} x2={w - PR} y1={t.y} y2={t.y} stroke="rgba(255,255,255,0.1)" strokeDasharray="3 4" />
              <text x={PL - 6} y={t.y + 3} textAnchor="end" fontSize="8.5" fill="rgba(255,255,255,0.5)">{cmp(t.v)}</text>
            </g>
          ))}
          {rows.map((r, i) => (i % step === 0 || i === rows.length - 1) && (
            <text key={i} x={pts[i].x} y={H - 6} textAnchor="middle" fontSize="8.5" fill={hover === i ? "#fff" : "rgba(255,255,255,0.45)"}>{r.label}</text>
          ))}
          {pts.length > 1 && (
            <g key={`${range}-${metric}`}>
              <motion.path d={area} fill={`url(#${gid}a)`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.9, delay: 0.5 }} />
              <motion.path d={line} fill="none" stroke={color} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" filter={`url(#${gid}g)`}
                initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: reduce ? 0 : 1.3, ease: EASE }} />
            </g>
          )}
          {!hv && last && (
            <g>
              <circle cx={last.x} cy={last.y} r="3.4" fill="#fff" />
              {!reduce && <motion.circle cx={last.x} cy={last.y} r="4" fill="none" stroke={color} strokeWidth="1.5" animate={{ r: [4, 11], opacity: [0.8, 0] }} transition={{ duration: 1.8, repeat: Infinity }} />}
            </g>
          )}
          {hv && (
            <g pointerEvents="none">
              <line x1={hv.p.x} x2={hv.p.x} y1={PT} y2={H - PB} stroke="#fff" strokeWidth="1.2" strokeDasharray="3 3" className="mh-dash" />
              <circle cx={hv.p.x} cy={hv.p.y} r="5" fill="#fff" stroke={color} strokeWidth="2.5" />
            </g>
          )}
        </svg>
        <AnimatePresence>
          {hv && (
            <motion.div key="tip" initial={{ opacity: 0, y: 4, scale: 0.94 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.12 }}
              style={{ position: "absolute", left: Math.min(Math.max(hv.p.x - 46, 2), w - 100), top: Math.max(0, hv.p.y - 52), pointerEvents: "none", padding: "5px 9px", borderRadius: 9, background: "rgba(10,20,45,0.92)", border: "1px solid rgba(255,255,255,0.18)", boxShadow: "0 8px 20px rgba(0,0,0,0.4)", minWidth: 88 }}>
              <div style={{ fontSize: 8.5, opacity: 0.6, fontWeight: 700 }}>{hv.label}</div>
              <div style={{ fontSize: 12, fontWeight: 900 }}>{inr(hv.v)}</div>
              {hd !== null && <div style={{ fontSize: 9, fontWeight: 800, color: hd >= 0 === (metric !== "Spent") ? "#8ff0bd" : "#ffa08f" }}>{hd >= 0 ? "+" : ""}{hd.toFixed(1)}%</div>}
            </motion.div>
          )}
        </AnimatePresence>
        {empty && <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 700, opacity: 0.6, pointerEvents: "none" }}>Add your first earning or spend to see the curve</div>}
      </div>
    </Panel>
  );
}

/* ------------------------------------------------- income vs expenses */

function Butterfly({ m, panelStyle }) {
  const [span, setSpan] = useState("12M");
  const rows = span === "6M" ? m.monthly.slice(-6) : m.monthly;
  const max = Math.max(1, ...rows.map((r) => Math.max(r.earn, r.spend)));
  const [hi, setHi] = useState(null);
  return (
    <Panel title="Income vs Expenses" sub="Each month, side by side" icon={Layers} accent="#444" panelStyle={panelStyle} delay={0.18}
      right={<Tabs id="bf" items={["6M", "12M"]} value={span} onChange={setSpan} />}>
      <div style={{ display: "flex", justifyContent: "center", gap: 14, fontSize: 9.5, fontWeight: 800, marginBottom: 6 }}>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}><i style={{ width: 16, height: 6, borderRadius: 3, background: "#cfcfcf", display: "inline-block" }} />Income</span>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}><i style={{ width: 16, height: 6, borderRadius: 3, background: "#2a2a2a", display: "inline-block" }} />Expenses</span>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: span === "6M" ? 7 : 3.5 }} onPointerLeave={() => setHi(null)}>
        {rows.map((r, i) => (
          <div key={r.key} onPointerEnter={() => setHi(i)} style={{ display: "grid", gridTemplateColumns: "1fr 28px 1fr", alignItems: "center", gap: 4, opacity: hi === null || hi === i ? 1 : 0.45, transition: "opacity .15s" }} title={`${r.label} ${r.year}: income ${inr(r.earn)}, expenses ${inr(r.spend)}`}>
            <div style={{ display: "flex", justifyContent: "flex-end" }}>
              <motion.div key={span} initial={{ width: 0 }} animate={{ width: `${(r.earn / max) * 100}%` }} transition={{ duration: 0.9, ease: EASE, delay: 0.1 + i * 0.04 }}
                style={{ height: span === "6M" ? 11 : 8, minWidth: r.earn ? 3 : 0, borderRadius: "99px 3px 3px 99px", background: "linear-gradient(270deg, #bdbdbd, #dcdcdc)" }} />
            </div>
            <span style={{ fontSize: 8.5, fontWeight: 800, textAlign: "center", opacity: 0.65 }}>{r.label}</span>
            <div>
              <motion.div key={span} initial={{ width: 0 }} animate={{ width: `${(r.spend / max) * 100}%` }} transition={{ duration: 0.9, ease: EASE, delay: 0.14 + i * 0.04 }}
                style={{ height: span === "6M" ? 11 : 8, minWidth: r.spend ? 3 : 0, borderRadius: "3px 99px 99px 3px", background: "linear-gradient(90deg, #1c1c1c, #4a4a4a)" }} />
            </div>
          </div>
        ))}
      </div>
      <AnimatePresence>
        {hi !== null && (
          <motion.div initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} style={{ marginTop: 7, fontSize: 10, fontWeight: 800, display: "flex", justifyContent: "space-between", padding: "4px 8px", borderRadius: 9, background: "rgba(37,36,34,0.07)" }}>
            <span>{rows[hi].label} {rows[hi].year}</span><span style={{ color: EARN }}>{inr(rows[hi].earn)}</span><span style={{ color: SPEND }}>{inr(rows[hi].spend)}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </Panel>
  );
}

/* -------------------------------------------------------- add money frame */

function AddFrame({ children, panelStyle, m }) {
  return (
    <Surface panelStyle={panelStyle} accent={EARN} delay={0.2} style={{ padding: "10px 8px 8px", height: 340, display: "flex", flexDirection: "column" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "0 6px 7px" }}>
        <motion.span whileHover={{ rotate: 12, scale: 1.1 }} style={{ width: 26, height: 26, borderRadius: 9, background: `${EARN}26`, color: EARN, display: "inline-flex", alignItems: "center", justifyContent: "center" }}><Coins size={14} /></motion.span>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 12.5, fontWeight: 900, lineHeight: 1.1 }}>Add money</div>
          <div style={{ fontSize: 9.5, opacity: 0.6 }}>{m.entryCount} entries logged</div>
        </div>
        <span style={{ fontSize: 10, fontWeight: 900, color: m.todayVals.earn - m.todayVals.spend >= 0 ? EARN : SPEND }}><Inr value={m.todayVals.earn - m.todayVals.spend} signed compact /> today</span>
      </div>
      <div style={{ flex: 1, minHeight: 0, borderRadius: 14, overflow: "hidden" }}>{children}</div>
    </Surface>
  );
}

/* ----------------------------------------------------- category donut */

function CategoryDonut({ m, panelStyle, reduce }) {
  const [which, setWhich] = useState("Month");
  const { list, total } = m.cats[which];
  const size = 118, stroke = 17, r = (size - stroke) / 2, c = 2 * Math.PI * r;
  const [hi, setHi] = useState(null);
  let acc = 0;
  const shown = hi !== null && list[hi] ? list[hi] : null;
  return (
    <Panel title="Spending by category" sub={total ? `${list.length} categories, top is ${list[0].label}` : "Nothing spent yet"} icon={PieIcon} accent={SPEND} panelStyle={panelStyle} delay={0.24} style={{ height: 340 }}
      right={<Tabs id="cat" items={["Month", "All"]} value={which} onChange={(v) => { setWhich(v); setHi(null); }} />}>
      {!total ? <div style={{ padding: "36px 10px", textAlign: "center", fontSize: 11, opacity: 0.6 }}>Add a spend with a category and the donut fills up.</div> : (
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
          <Tilt max={10} glare={false} style={{ height: "auto", borderRadius: "50%" }}>
            <div style={{ position: "relative", width: size, height: size, transform: "translateZ(30px)" }}>
              <svg key={which} width={size} height={size} style={{ transform: "rotate(-90deg)", overflow: "visible", filter: "drop-shadow(0 6px 8px rgba(0,0,0,0.18))" }}>
                <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={TRACK} strokeWidth={stroke} />
                {list.map((x, i) => {
                  const seg = (x.value / total) * c; const off = -acc; acc += seg;
                  return <motion.circle key={x.key} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={x.color} strokeWidth={hi === i ? stroke + 4 : stroke} strokeDashoffset={off}
                    initial={{ strokeDasharray: `0 ${c}` }} animate={{ strokeDasharray: `${Math.max(0, seg - 2)} ${c - Math.max(0, seg - 2)}` }} transition={{ duration: reduce ? 0 : 1, ease: EASE, delay: 0.1 + i * 0.1 }}
                    onPointerEnter={() => setHi(i)} onPointerLeave={() => setHi(null)} style={{ cursor: "pointer" }} />;
                })}
              </svg>
              <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center", pointerEvents: "none" }}>
                <div style={{ fontSize: 15 }}>{shown ? shown.emoji : "💸"}</div>
                <div style={{ fontSize: 13, fontWeight: 900, letterSpacing: -0.4, lineHeight: 1.1 }}>{shown ? inr(shown.value) : inr(total)}</div>
                <div style={{ fontSize: 8.5, fontWeight: 800, opacity: 0.6 }}>{shown ? `${shown.label} ${Math.round((shown.value / total) * 100)}%` : "spent"}</div>
              </div>
            </div>
          </Tilt>
          <div className="btl-scroll" style={{ width: "100%", display: "flex", flexDirection: "column", gap: 5, maxHeight: 130, overflowY: "auto", paddingRight: 2 }}>
            {list.map((x, i) => (
              <motion.div key={x.key} initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.2 + i * 0.05 }} onPointerEnter={() => setHi(i)} onPointerLeave={() => setHi(null)}
                style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 10, fontWeight: 800, opacity: hi === null || hi === i ? 1 : 0.5 }}>
                <i style={{ width: 8, height: 8, borderRadius: 3, background: x.color, flexShrink: 0 }} />
                <span style={{ flex: 1, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{x.emoji} {x.label}</span>
                <span style={{ opacity: 0.6 }}>{Math.round((x.value / total) * 100)}%</span>
                <span style={{ width: 54, textAlign: "right" }}>{inr(x.value)}</span>
              </motion.div>
            ))}
          </div>
        </div>
      )}
    </Panel>
  );
}

/* ------------------------------------------------------- recent activity */

function relTime(ts) {
  const d = Math.max(0, Date.now() - (ts || Date.now()));
  const m = Math.floor(d / 60000);
  if (m < 1) return "just now"; if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60); if (h < 24) return `${h}h ago`;
  const dd = Math.floor(h / 24); return dd === 1 ? "yesterday" : `${dd}d ago`;
}

function Activity6({ m, panelStyle }) {
  return (
    <Panel title="Recent activity" sub="Latest earnings and spends" icon={Clock} accent={VIOLET} panelStyle={panelStyle} delay={0.28} style={{ height: 340 }}>
      {!m.recent.length ? <div style={{ padding: "36px 10px", textAlign: "center", fontSize: 11, opacity: 0.6 }}>No entries yet. Add one on the left.</div> : (
        <div className="btl-scroll" style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: 270, overflowY: "auto", paddingRight: 2 }}>
          <AnimatePresence initial>
            {m.recent.map((e, i) => {
              const earn = e.type === "earn";
              const cat = earn ? null : catOf(e.category);
              const col = earn ? EARN : SPEND;
              return (
                <motion.div key={e.id || i} layout initial={{ opacity: 0, x: 18 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.15 + i * 0.06, type: "spring", stiffness: 340, damping: 26 }} whileHover={{ x: 3 }}
                  style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 8px", borderRadius: 12, background: `${col}12`, borderLeft: `3px solid ${col}` }}>
                  {e.image ? <img src={e.image} alt="" style={{ width: 30, height: 30, borderRadius: 9, objectFit: "cover", flexShrink: 0 }} /> :
                    <span style={{ width: 30, height: 30, borderRadius: 9, background: `${col}22`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 15, flexShrink: 0 }}>{earn ? "💰" : cat.emoji}</span>}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 11, fontWeight: 900, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{earn ? "Earning" : cat.label}{e.note ? <span style={{ opacity: 0.55, fontWeight: 700 }}> · {e.note}</span> : null}</div>
                    <div style={{ fontSize: 9, opacity: 0.55, fontWeight: 700 }}>{relTime(e.ts)}</div>
                  </div>
                  <span style={{ fontSize: 12, fontWeight: 900, color: col, whiteSpace: "nowrap" }}>{earn ? "+" : "-"}{inr(e.amount)}</span>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      )}
    </Panel>
  );
}

/* ----------------------------------------------------- savings + budget */

function SavingsGauge({ m, panelStyle, reduce }) {
  const R = 62, CX = 80, CY = 76;
  const arc = `M ${CX - R} ${CY} A ${R} ${R} 0 0 1 ${CX + R} ${CY}`;
  const rate = m.savingRate;
  const color = rate >= 40 ? EARN : rate >= 15 ? "#f0a030" : SPEND;
  const tier = m.cur.earn === 0 ? "No income yet" : rate >= 40 ? "Great saver" : rate >= 15 ? "On track" : "Spending high";
  const budgetPct = m.limit ? clampPct((m.cur.spend / m.limit) * 100) : 0;
  const paceExp = clampPct((m.dom / m.daysInMonth) * 100);
  return (
    <Panel title="Savings & budget" sub="This month so far" icon={Gauge} accent={color} panelStyle={panelStyle} delay={0.3}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", justifyContent: "center" }}>
        <div style={{ position: "relative", width: 160, height: 92 }}>
          <svg width="160" height="92" viewBox="0 0 160 92" style={{ overflow: "visible" }}>
            <defs><linearGradient id="mh-sg" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor={SPEND} /><stop offset="0.5" stopColor="#f0a030" /><stop offset="1" stopColor={EARN} /></linearGradient></defs>
            <path d={arc} fill="none" stroke={TRACK} strokeWidth="11" strokeLinecap="round" />
            <motion.path d={arc} fill="none" stroke="url(#mh-sg)" strokeWidth="11" strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: rate / 100 }} transition={{ duration: 1.4, ease: EASE }} />
            <motion.g initial={{ rotate: -90 }} animate={{ rotate: -90 + (rate / 100) * 180 }} transition={{ type: "spring", stiffness: 70, damping: 12, delay: 0.2 }} style={{ transformOrigin: `${CX}px ${CY}px` }}>
              <line x1={CX} y1={CY} x2={CX} y2={CY - R + 12} stroke={INK} strokeWidth="2.6" strokeLinecap="round" /><circle cx={CX} cy={CY} r="5.5" fill={INK} />
            </motion.g>
          </svg>
          <div style={{ position: "absolute", left: 0, right: 0, bottom: -4, textAlign: "center" }}>
            <div style={{ fontSize: 20, fontWeight: 900, letterSpacing: -0.8, lineHeight: 1, color }}>{Math.round(rate)}%</div>
            <div style={{ fontSize: 9, fontWeight: 900, opacity: 0.7 }}>{tier}</div>
          </div>
        </div>
        <div style={{ flex: "1 1 130px", minWidth: 130 }}>
          {m.limit > 0 ? (
            <>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10, fontWeight: 800, marginBottom: 4 }}><span>Budget used</span><span style={{ opacity: 0.7 }}>{inr(m.cur.spend)} / {inr(m.limit)}</span></div>
              <div style={{ position: "relative", height: 8, borderRadius: 99, background: TRACK, overflow: "visible" }}>
                <motion.div initial={{ width: 0 }} animate={{ width: `${budgetPct}%` }} transition={{ duration: 1.1, ease: EASE }} style={{ height: "100%", borderRadius: 99, background: budgetPct > paceExp ? `linear-gradient(90deg, #f0a030, ${SPEND})` : `linear-gradient(90deg, #6fd3a2, ${EARN})` }} />
                <span title="Where the month says you should be" style={{ position: "absolute", left: `${paceExp}%`, top: -3, width: 2, height: 14, background: INK, borderRadius: 2, opacity: 0.7 }} />
              </div>
              <div style={{ fontSize: 9.5, fontWeight: 700, opacity: 0.7, marginTop: 5 }}>{budgetPct > paceExp ? "Spending faster than the month." : "Within pace for the month."}</div>
            </>
          ) : (
            <div style={{ fontSize: 10, fontWeight: 700, opacity: 0.65, lineHeight: 1.4 }}>No monthly limit set. Set one in Money Management and a pace bar shows up here.</div>
          )}
        </div>
      </div>
    </Panel>
  );
}

function WeekdaySpend({ m, panelStyle, reduce }) {
  const top = Math.max(1, ...m.weekday.map((x) => x.avg));
  return (
    <Panel title="Spend by weekday" sub="Average over the last 12 weeks" icon={CalendarDays} accent="#f0a030" panelStyle={panelStyle} delay={0.32}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 6, alignItems: "end", height: 104 }}>
        {m.weekday.map((x, i) => {
          const hot = x.avg > 0 && x.day === m.topDow.day;
          return (
            <div key={x.day} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 3, height: "100%", justifyContent: "flex-end" }} title={`${x.day}: ${inr(x.avg)}`}>
              <span style={{ fontSize: 8.5, fontWeight: 800, opacity: 0.6 }}>{x.avg ? cmp(x.avg) : ""}</span>
              <motion.div initial={{ height: 0 }} animate={{ height: `${Math.max(4, (x.avg / top) * 100)}%` }} transition={{ type: "spring", stiffness: 70, damping: 14, delay: 0.25 + i * 0.06 }} whileHover={{ scaleX: 1.12 }}
                style={{ width: "100%", maxWidth: 26, borderRadius: "8px 8px 3px 3px", background: hot ? `linear-gradient(180deg, #ff9b7a, ${SPEND})` : "linear-gradient(180deg, #ffd9a0, #f0a030)", opacity: x.avg ? 1 : 0.3, position: "relative", overflow: "hidden" }}>
                {!reduce && x.avg > 0 && <span className="mh-sheen" style={{ position: "absolute", top: 0, bottom: 0, width: "50%", background: "linear-gradient(100deg, transparent, rgba(255,255,255,0.5), transparent)" }} />}
              </motion.div>
              <span style={{ fontSize: 9, fontWeight: 900, opacity: hot ? 1 : 0.6 }}>{x.day}</span>
            </div>
          );
        })}
      </div>
    </Panel>
  );
}

function SpendHeat({ m, panelStyle }) {
  const weeks = 16;
  const last = m.d112.slice(-weeks * 7);
  const pad = last.length ? last[0].dow : 0;
  const cells = [...Array(pad).fill(null), ...last];
  const cols = [];
  for (let i = 0; i < cells.length; i += 7) cols.push(cells.slice(i, i + 7));
  const max = Math.max(1, ...last.map((d) => d.spend));
  const color = (d) => (d.spend <= 0 ? "rgba(37,36,34,0.09)" : `rgba(224,85,63,${(0.25 + (d.spend / max) * 0.75).toFixed(2)})`);
  return (
    <Panel title="Spending heatmap" sub="Last 16 weeks. Deeper red is a bigger spend day" icon={Flame} accent={SPEND} panelStyle={panelStyle} delay={0.34}>
      <div style={{ display: "flex", gap: 3, justifyContent: "center" }}>
        {cols.map((col, ci) => (
          <div key={ci} style={{ display: "grid", gridTemplateRows: "repeat(7, 11px)", gap: 3 }}>
            {col.map((d, ri) => d ? (
              <motion.div key={d.iso} title={`${niceDate(d.iso)}: ${inr(d.spend)}`} initial={{ scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} whileHover={{ scale: 1.5 }}
                transition={{ delay: 0.2 + ci * 0.03 + ri * 0.01, type: "spring", stiffness: 380, damping: 22 }}
                style={{ width: 11, height: 11, borderRadius: 3, background: color(d), outline: d.isToday ? `1.5px solid ${INK}` : "none", outlineOffset: 1 }} />
            ) : <span key={"p" + ri} />)}
          </div>
        ))}
      </div>
    </Panel>
  );
}

/* ------------------------------------------------------------------- main */

export default function MoneyHub({ state, widgets, panelStyle, onOpenTab }) {
  const reduce = !!useReducedMotion();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const id = setInterval(() => setNow(new Date()), 60000); return () => clearInterval(id); }, []);
  const m = useMoneyModel(state, now);
  const scrollRef = useRef(null);
  const { scrollYProgress, scrollY } = useScroll({ container: scrollRef });
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 24, mass: 0.4 });
  const par1 = useTransform(scrollY, [0, 400], [0, -36]);
  const par2 = useTransform(scrollY, [0, 400], [0, -80]);

  const summary = `Earned ${inr(m.todayVals.earn)} and spent ${inr(m.todayVals.spend)} today.`;
  const btn = { display: "inline-flex", alignItems: "center", gap: 5, padding: "6px 12px", borderRadius: 999, cursor: "pointer", fontSize: 11, fontWeight: 800, border: "1px solid rgba(128,128,128,0.35)", background: "rgba(255,255,255,0.5)", color: "inherit" };
  const mm = m.monthly;

  return (
    <motion.div ref={scrollRef} className="btl-scroll" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.25 }}
      style={{ flex: 1, minHeight: 0, overflowY: "auto", overscrollBehavior: "contain", paddingRight: 4, paddingBottom: 16, position: "relative" }}>
      <style>{HUB_CSS}</style>
      <div style={{ position: "sticky", top: 0, height: 0, zIndex: 20 }}>
        <motion.div style={{ scaleX: progress, transformOrigin: "0 50%", height: 3, borderRadius: 3, background: `linear-gradient(90deg, ${EARN}, ${BLUE}, ${GOLD})`, boxShadow: `0 0 10px ${EARN}88` }} />
      </div>

      {/* header */}
      <div style={{ position: "relative", display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 10, flexWrap: "wrap", margin: "2px 0 10px" }}>
        {!reduce && (
          <>
            <motion.span aria-hidden style={{ y: par1, position: "absolute", left: "40%", top: -2, opacity: 0.5, pointerEvents: "none", fontSize: 18 }}>🪙</motion.span>
            <motion.span aria-hidden style={{ y: par2, position: "absolute", left: "52%", top: 6, opacity: 0.35, pointerEvents: "none", fontSize: 13 }}>💸</motion.span>
            <motion.span aria-hidden style={{ y: par1, position: "absolute", left: "63%", top: 0, opacity: 0.4, pointerEvents: "none", fontSize: 15 }}>💰</motion.span>
          </>
        )}
        <div style={{ minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
            <motion.span initial={{ rotateY: -180, scale: 0.4, opacity: 0 }} animate={{ rotateY: 0, scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 180, damping: 14 }} style={{ display: "inline-flex" }}><Wallet size={26} strokeWidth={2.2} /></motion.span>
            <motion.h1 initial={{ opacity: 0, x: -14 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.45, ease: EASE }} style={{ margin: 0, fontSize: 28, fontWeight: 900, letterSpacing: -0.8 }}>Money</motion.h1>
          </div>
          <p style={{ margin: "4px 0 0", fontSize: 12, opacity: 0.7 }}>{summary}</p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <motion.button type="button" whileHover={{ y: -2 }} whileTap={{ scale: 0.95 }} style={btn} onClick={() => onOpenTab("money")}>Money Management<ChevronRight size={13} /></motion.button>
        </div>
      </div>

      {/* row A: balance card + 3 summary cards */}
      <div style={{ display: "grid", gridTemplateColumns: "minmax(230px, 1.15fr) repeat(3, minmax(140px, 1fr))", gap: 10, marginBottom: 10 }}>
        <BalanceCard m={m} reduce={reduce} />
        <SummaryCard label="Total income" value={m.cur.earn} prevValue={m.prev.earn} icon={TrendingUp} color={EARN} up spark={m.spark("earn")} delay={0.1} panelStyle={panelStyle} reduce={reduce} />
        <SummaryCard label="Total expenses" value={m.cur.spend} prevValue={m.prev.spend} icon={Receipt} color={SPEND} up={false} spark={m.spark("spend")} delay={0.17} panelStyle={panelStyle} reduce={reduce} />
        <SummaryCard label="Total saving" value={m.saving} prevValue={m.prevSaving} icon={PiggyBank} color={BLUE} up spark={m.sparkNet} delay={0.24} panelStyle={panelStyle} reduce={reduce} />
      </div>

      {/* row B: overview + butterfly */}
      <div style={{ display: "grid", gridTemplateColumns: "minmax(380px, 1.5fr) minmax(280px, 1fr)", gap: 10, marginBottom: 10, alignItems: "stretch" }}>
        <OverviewChart m={m} reduce={reduce} />
        <Butterfly m={m} panelStyle={panelStyle} />
      </div>

      {/* row C: add money, categories, activity */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))", gap: 10, marginBottom: 10 }}>
        <AddFrame panelStyle={panelStyle} m={m}>{widgets.earnMoney}</AddFrame>
        <CategoryDonut m={m} panelStyle={panelStyle} reduce={reduce} />
        <Activity6 m={m} panelStyle={panelStyle} />
      </div>

      {/* insight cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 10, marginBottom: 10 }}>
        <Insight icon={Zap} label="Avg daily spend" value={inr(m.avgDaily)} sub={`over ${m.dom} days this month`} color="#f0a030" delay={0.2} panelStyle={panelStyle} reduce={reduce} />
        <Insight icon={Trophy} label="Biggest spend" value={m.biggest ? inr(m.biggest.amount) : "None yet"} sub={m.biggest ? catOf(m.biggest.category).label : "this month"} color={SPEND} delay={0.26} panelStyle={panelStyle} reduce={reduce} />
        <Insight icon={ShieldCheck} label="No-spend streak" value={`${m.noSpend} day${m.noSpend === 1 ? "" : "s"}`} sub={m.hasAny ? "in a row, counting today" : "starts with your first entry"} color={EARN} delay={0.32} panelStyle={panelStyle} reduce={reduce} />
        <Insight icon={Sparkles} label="Top category" value={m.cats.All.list[0] ? `${m.cats.All.list[0].emoji} ${m.cats.All.list[0].label}` : "None yet"} sub={m.cats.All.list[0] ? `${inr(m.cats.All.list[0].value)} in total` : "add a spend"} color={VIOLET} delay={0.38} panelStyle={panelStyle} reduce={reduce} />
      </div>

      {/* row D: more analysis */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))", gap: 10 }}>
        <SavingsGauge m={m} panelStyle={panelStyle} reduce={reduce} />
        <WeekdaySpend m={m} panelStyle={panelStyle} reduce={reduce} />
        <SpendHeat m={m} panelStyle={panelStyle} />
      </div>
    </motion.div>
  );
}
