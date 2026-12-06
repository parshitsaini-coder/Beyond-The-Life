"use client";
import { createContext, useContext, useEffect, useId, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence, animate, useMotionValue, useSpring, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { ResponsiveContainer, AreaChart, Area, BarChart, Bar, Cell, XAxis, YAxis, Tooltip, CartesianGrid, PieChart, Pie } from "recharts";
import {
  Wallet, ArrowUpCircle, ArrowDownCircle, ArrowUpRight, ArrowDownRight, TrendingUp, TrendingDown, Minus, PiggyBank, Flame, Coins,
  ChevronRight, Gauge, CalendarDays, Hourglass, Sparkles, Trophy, ShieldCheck, ReceiptText, Utensils, HeartPulse, Shirt, Users,
  Plane, ShoppingBag, Receipt, Clapperboard, CircleDot, BarChart3, Activity, Grid3x3, PieChart as PieIcon, Zap, Target,
} from "lucide-react";

/* MONEY TAB — full upgrade (desktop sidebar → Money).
   Left  : new "Add money" quick panel + the REAL Earn / Spend / Notes / Mood widget (same state, same saving) in an animated frame.
   Right : balance card + Income / Expenses / Saving tiles (vs last month), Overview line chart (range + metric tabs),
           Profit-and-Loss bars, Income-vs-Expenses butterfly, Spending heatmap, category donut,
           then pro widgets: health score, month pace, cash runway, weekday pattern, insights, recent activity.
   Everything is derived from state.moneyHistory / moneyEntries / totalEarnLife / totalSpendLife — no schema change,
   no new dependency (framer-motion, recharts, lucide-react are already used). The old "Analytics Summary" widget is gone from this tab. */

const GREEN = "#2fb67c";
const EMER = "#0f5a43";
const LIME = "#c3f53c";
const ROSE = "#e5484d";
const GOLD = "#f0b429";
const VIOLET = "#7c6cf0";
const SKY = "#4aa8e8";
const EASE = [0.22, 1, 0.36, 1];
const MN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const CATS = [
  { id: "food", label: "Food", icon: Utensils, color: "#f08a24", re: /food|eat|grocer/ },
  { id: "health", label: "Health", icon: HeartPulse, color: "#e5484d", re: /health|medic/ },
  { id: "cloth", label: "Cloth", icon: Shirt, color: "#7c6cf0", re: /cloth|fashion/ },
  { id: "friends", label: "Friends", icon: Users, color: "#e86aa8", re: /friend/ },
  { id: "travel", label: "Travelling", icon: Plane, color: "#4aa8e8", re: /travel|transport/ },
  { id: "shopping", label: "Shopping", icon: ShoppingBag, color: "#2bb5a0", re: /shop/ },
  { id: "bills", label: "Bills", icon: Receipt, color: "#f0b429", re: /bill|rent|recharge/ },
  { id: "fun", label: "Fun", icon: Clapperboard, color: "#9b5de5", re: /entertain|fun|movie|game/ },
  { id: "other", label: "Other", icon: CircleDot, color: "#8a8f98", re: /./ },
];
const catOf = (c) => { const s = String(c || "").toLowerCase(); return CATS.find((k) => k.re.test(s)) || CATS[CATS.length - 1]; };

const pad2 = (n) => String(n).padStart(2, "0");
const isoOf = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const inr = (n) => (n < 0 ? "-" : "") + "₹" + Math.round(Math.abs(n) || 0).toLocaleString("en-IN");
const compact = (n) => {
  const a = Math.abs(n || 0), s = n < 0 ? "-" : "";
  if (a >= 1e7) return `${s}₹${(a / 1e7).toFixed(1)}Cr`;
  if (a >= 1e5) return `${s}₹${(a / 1e5).toFixed(1)}L`;
  if (a >= 1e3) return `${s}₹${(a / 1e3).toFixed(a >= 1e4 ? 0 : 1)}k`;
  return `${s}₹${Math.round(a)}`;
};
const clamp = (v, a = 0, b = 100) => Math.max(a, Math.min(b, v));
const pctDelta = (a, b) => (b > 0 ? ((a - b) / b) * 100 : null);

function entryIso(e) {
  const v = e?.date ?? e?.iso ?? e?.day ?? e?.ts ?? e?.createdAt;
  if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}/.test(v)) return v.slice(0, 10);
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? "" : isoOf(d);
}
const isEarnEntry = (e) => ["earn", "income", "earning"].includes(String(e?.type || "").toLowerCase());

function sparkPath(vals, w, h, pad = 2) {
  if (!vals.length) return "";
  const mn = Math.min(...vals), mx = Math.max(...vals), r = mx - mn || 1;
  return vals
    .map((v, i) => `${i ? "L" : "M"}${(pad + (i * (w - pad * 2)) / Math.max(1, vals.length - 1)).toFixed(1)} ${(h - pad - ((v - mn) / r) * (h - pad * 2)).toFixed(1)}`)
    .join(" ");
}

const HUB_CSS = `
@keyframes mhSheen { from { transform: translateX(-130%) skewX(-18deg); } to { transform: translateX(380%) skewX(-18deg); } }
@keyframes mhPulse { 0%, 100% { opacity: 0.35; transform: scale(1); } 50% { opacity: 0.75; transform: scale(1.18); } }
@keyframes mhFloat { 0%, 100% { transform: translateY(0) rotate(0deg); } 50% { transform: translateY(-5px) rotate(8deg); } }
@keyframes mhRise { 0% { transform: translateY(8px) scale(0.6); opacity: 0; } 20% { opacity: 0.8; } 100% { transform: translateY(-46px) scale(1); opacity: 0; } }
@keyframes mhDot { 0%, 100% { box-shadow: 0 0 0 0 rgba(195,245,60,0.55); } 50% { box-shadow: 0 0 0 5px rgba(195,245,60,0); } }
.mh-sheen { animation: mhSheen 3.4s ease-in-out infinite; }
.mh-pulse { animation: mhPulse 3.4s ease-in-out infinite; }
.mh-float { animation: mhFloat 3.2s ease-in-out infinite; }
.mh-rise { animation: mhRise 3.6s ease-in infinite; }
.mh-dot { animation: mhDot 1.8s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) { .mh-sheen, .mh-pulse, .mh-float, .mh-rise, .mh-dot { animation: none !important; } }
`;

const Ctx = createContext({ panelStyle: {}, reduce: false });
const useCtx = () => useContext(Ctx);

/* ------------------------------------------------------------ primitives */

function Count({ value, money = false, prefix = "", suffix = "", decimals = 0 }) {
  const { reduce } = useCtx();
  const [v, setV] = useState(reduce ? value : 0);
  const prev = useRef(0);
  useEffect(() => {
    if (reduce) { setV(value); prev.current = value; return undefined; }
    const c = animate(prev.current, value, { duration: 0.9, ease: EASE, onUpdate: (x) => setV(x) });
    prev.current = value;
    return () => c.stop();
  }, [value, reduce]);
  const shown = money ? inr(v) : `${prefix}${decimals ? v.toFixed(decimals) : Math.round(v).toLocaleString("en-IN")}${suffix}`;
  return <span style={{ fontVariantNumeric: "tabular-nums" }}>{shown}</span>;
}

function Tilt({ children, max = 5, style }) {
  const { reduce } = useCtx();
  const rx = useMotionValue(0), ry = useMotionValue(0);
  const srx = useSpring(rx, { stiffness: 220, damping: 20 }), sry = useSpring(ry, { stiffness: 220, damping: 20 });
  const move = (e) => {
    if (reduce) return;
    const r = e.currentTarget.getBoundingClientRect();
    ry.set(((e.clientX - r.left) / r.width - 0.5) * max * 2);
    rx.set(-((e.clientY - r.top) / r.height - 0.5) * max * 2);
  };
  const leave = () => { rx.set(0); ry.set(0); };
  return (
    <motion.div onPointerMove={move} onPointerLeave={leave} style={{ rotateX: srx, rotateY: sry, transformPerspective: 800, minWidth: 0, ...style }}>
      {children}
    </motion.div>
  );
}

function Surface({ children, style, accent, delay = 0 }) {
  const { panelStyle, reduce } = useCtx();
  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, y: 12, scale: 0.985 }} animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.45, ease: EASE, delay }}
      style={{ ...panelStyle, borderRadius: 16, position: "relative", overflow: "hidden", minWidth: 0, ...style }}
    >
      {accent ? <span aria-hidden style={{ position: "absolute", left: 14, right: 14, top: 0, height: 2, borderRadius: 2, background: `linear-gradient(90deg, transparent, ${accent}, transparent)`, opacity: 0.8 }} /> : null}
      {children}
    </motion.div>
  );
}

function Head({ icon: Icon, title, sub, accent = GREEN, right }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
      <span style={{ width: 26, height: 26, borderRadius: 9, background: `${accent}26`, color: accent, display: "inline-flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><Icon size={14} /></span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 12, fontWeight: 900, lineHeight: 1.2 }}>{title}</div>
        {sub ? <div style={{ fontSize: 9.5, opacity: 0.6 }}>{sub}</div> : null}
      </div>
      {right}
    </div>
  );
}

function Seg({ options, value, onChange, accent = GREEN }) {
  const id = useId();
  return (
    <div style={{ display: "inline-flex", padding: 2, borderRadius: 999, background: "rgba(128,128,128,0.16)", gap: 1 }}>
      {options.map((o) => {
        const on = o.id === value;
        return (
          <button key={o.id} type="button" onClick={() => onChange(o.id)} style={{ position: "relative", border: 0, background: "transparent", color: "inherit", cursor: "pointer", padding: "3px 9px", fontSize: 10, fontWeight: 800, borderRadius: 999, opacity: on ? 1 : 0.6 }}>
            {on && <motion.span layoutId={`seg-${id}`} transition={{ type: "spring", stiffness: 420, damping: 32 }} style={{ position: "absolute", inset: 0, borderRadius: 999, background: "rgba(255,255,255,0.22)", boxShadow: `0 0 0 1px ${accent}66 inset` }} />}
            <span style={{ position: "relative" }}>{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}

function Delta({ pct, goodWhenUp = true }) {
  if (pct === null || pct === undefined || !Number.isFinite(pct)) {
    return <span style={{ display: "inline-flex", alignItems: "center", gap: 3, padding: "2px 7px", borderRadius: 999, background: "rgba(128,128,128,0.2)", fontSize: 9.5, fontWeight: 900 }}><Minus size={10} />New</span>;
  }
  const up = pct >= 0, good = up === goodWhenUp;
  const c = Math.abs(pct) < 0.05 ? "#8a8f98" : good ? GREEN : ROSE;
  const Ic = up ? ArrowUpRight : ArrowDownRight;
  return (
    <motion.span initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 380, damping: 18, delay: 0.3 }}
      style={{ display: "inline-flex", alignItems: "center", gap: 2, padding: "2px 7px", borderRadius: 999, background: `${c}26`, color: c, fontSize: 9.5, fontWeight: 900 }}>
      <Ic size={11} />{Math.abs(pct).toFixed(1)}%
    </motion.span>
  );
}

function Spark({ vals, color = GREEN, w = 70, h = 26 }) {
  const id = useId().replace(/:/g, "");
  const { reduce } = useCtx();
  const d = sparkPath(vals, w, h);
  if (!d) return null;
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ display: "block", overflow: "visible" }} aria-hidden>
      <defs><linearGradient id={id} x1="0" x2="1"><stop offset="0" stopColor={color} stopOpacity="0.2" /><stop offset="1" stopColor={color} /></linearGradient></defs>
      <motion.path d={d} fill="none" stroke={`url(#${id})`} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
        initial={reduce ? false : { pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1, ease: EASE, delay: 0.2 }} />
    </svg>
  );
}

function Ring({ size = 64, pct, from = GREEN, to = LIME, stroke = 7, children }) {
  const id = useId().replace(/:/g, "");
  const { reduce } = useCtx();
  const r = (size - stroke) / 2, c = size / 2;
  return (
    <div style={{ position: "relative", width: size, height: size, flexShrink: 0 }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ transform: "rotate(-90deg)" }}>
        <defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={from} /><stop offset="1" stopColor={to} /></linearGradient></defs>
        <circle cx={c} cy={c} r={r} fill="none" stroke="rgba(128,128,128,0.22)" strokeWidth={stroke} />
        <motion.circle cx={c} cy={c} r={r} fill="none" stroke={`url(#${id})`} strokeWidth={stroke} strokeLinecap="round"
          initial={reduce ? false : { pathLength: 0 }} animate={{ pathLength: clamp(pct) / 100 }} transition={{ duration: 1.1, ease: EASE, delay: 0.2 }} />
      </svg>
      <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center" }}>{children}</div>
    </div>
  );
}

/* ------------------------------------------------------------------- data */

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

function useMoneyModel(state, now) {
  const nowKey = isoOf(now);
  return useMemo(() => {
    const mh = state.moneyHistory || {};
    const E = (iso) => Number(mh[iso]?.earn) || 0;
    const S = (iso) => Number(mh[iso]?.spend) || 0;
    const today = isoOf(now);
    const days = [];
    for (let i = 111; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const iso = isoOf(d);
      days.push({ iso, d, earn: E(iso), spend: S(iso), net: E(iso) - S(iso), label: `${d.getDate()}/${d.getMonth() + 1}`, dow: d.getDay() });
    }
    const sum = (arr, k) => arr.reduce((s, x) => s + x[k], 0);
    const earnLife = Number(state.totalEarnLife) || 0, spendLife = Number(state.totalSpendLife) || 0;
    const balance = earnLife - spendLife;

    // running balance at the end of each day (back-calculated from the lifetime totals)
    const bal = new Array(days.length);
    let run = balance;
    for (let i = days.length - 1; i >= 0; i--) { bal[i] = run; run -= days[i].net; }

    const agg = {};
    Object.keys(mh).forEach((iso) => { const k = iso.slice(0, 7); const o = agg[k] || (agg[k] = { earn: 0, spend: 0 }); o.earn += E(iso); o.spend += S(iso); });
    const months = [];
    for (let i = 11; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const a = agg[`${d.getFullYear()}-${pad2(d.getMonth() + 1)}`] || { earn: 0, spend: 0 };
      months.push({ label: MN[d.getMonth()], earn: a.earn, spend: a.spend, net: a.earn - a.spend, saved: Math.max(0, a.earn - a.spend) });
    }
    const monthBal = new Array(12);
    let mrun = balance;
    for (let i = 11; i >= 0; i--) { monthBal[i] = mrun; mrun -= months[i].net; }
    const cur = months[11], prev = months[10];

    const entries = (Array.isArray(state.moneyEntries) ? state.moneyEntries : []).map((e, i) => ({
      i, iso: entryIso(e), type: isEarnEntry(e) ? "earn" : "spend", amount: Math.abs(Number(e?.amount) || 0),
      cat: catOf(e?.category), note: e?.note || "", image: e?.image || e?.photo || null,
    }));
    const recent = entries.slice().reverse().slice(0, 7);
    const spends = entries.filter((e) => e.type === "spend");
    const biggest = spends.reduce((b, e) => (!b || e.amount > b.amount ? e : b), null);

    const catTotals = (fromIso) => {
      const map = {};
      spends.forEach((e) => { if (fromIso && e.iso < fromIso) return; map[e.cat.id] = (map[e.cat.id] || 0) + e.amount; });
      return CATS.map((c) => ({ ...c, value: map[c.id] || 0 })).filter((c) => c.value > 0).sort((a, b) => b.value - a.value);
    };
    const cat30 = catTotals(days[days.length - 30].iso), catAll = catTotals("");

    // weekday spend pattern
    const dowAgg = Array.from({ length: 7 }, () => ({ spend: 0, n: 0 }));
    days.forEach((d) => { dowAgg[d.dow].spend += d.spend; dowAgg[d.dow].n += 1; });
    const dowAvg = dowAgg.map((x, i) => ({ day: DOW[i], v: x.n ? x.spend / x.n : 0 }));
    const dowMax = Math.max(...dowAvg.map((x) => x.v), 0);

    // 16-week heatmap, aligned to weekdays
    const startWeek = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay() - 15 * 7);
    const heat = [];
    for (let w = 0; w < 16; w++) {
      for (let dw = 0; dw < 7; dw++) {
        const d = new Date(startWeek.getFullYear(), startWeek.getMonth(), startWeek.getDate() + w * 7 + dw);
        const iso = isoOf(d);
        heat.push({ iso, w, dw, future: iso > today, spend: iso > today ? 0 : S(iso), label: `${d.getDate()} ${MN[d.getMonth()]}` });
      }
    }
    const nz = heat.filter((h) => h.spend > 0).map((h) => h.spend).sort((a, b) => a - b);
    const q = (p) => nz[Math.min(nz.length - 1, Math.floor(nz.length * p))] || 0;
    const cuts = [q(0.25), q(0.5), q(0.75)];
    const heatTotal = heat.reduce((s, h) => s + h.spend, 0);

    const d30 = days.slice(-30), d14 = days.slice(-14), d7 = days.slice(-7);
    const spend30 = sum(d30, "spend"), earn30 = sum(d30, "earn");
    const avgDaily = spend30 / 30;
    const runway = balance > 0 && avgDaily > 0 ? balance / avgDaily : null;
    const hasData = earnLife + spendLife > 0 || entries.length > 0;
    let noSpend = 0;
    for (let i = days.length - 1; i >= 0 && days[i].spend === 0; i--) noSpend++;
    const noSpend30 = d30.filter((d) => d.spend === 0).length;
    const active14 = d14.filter((d) => d.earn > 0 || d.spend > 0).length;

    const elapsed = now.getDate(), dim = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const projected = elapsed ? (cur.spend / elapsed) * dim : 0;
    const rate = cur.earn > 0 ? ((cur.earn - cur.spend) / cur.earn) * 100 : 0;

    const ratio = cur.earn > 0 ? cur.spend / cur.earn : cur.spend > 0 ? 2 : 0.85;
    const paceScore = cur.earn === 0 && cur.spend === 0 ? 50 : ratio <= 0.7 ? 100 : ratio >= 1 ? 0 : ((1 - ratio) / 0.3) * 100;
    const parts = [
      { label: "Saving rate", v: clamp((rate / 30) * 100), w: 0.4, hint: "30% saved = full" },
      { label: "Spend pace", v: clamp(paceScore), w: 0.25, hint: "spent vs earned" },
      { label: "No-spend days", v: clamp((noSpend30 / 8) * 100), w: 0.2, hint: "8 in 30 days = full" },
      { label: "Tracking", v: clamp((active14 / 14) * 100), w: 0.15, hint: "days logged in 2 weeks" },
    ];
    const score = hasData ? Math.round(parts.reduce((s, p) => s + p.v * p.w, 0)) : 0;

    const bestDay = d30.reduce((b, d) => (d.net > (b?.net ?? -Infinity) ? d : b), null);
    const t = days[days.length - 1];

    return {
      days, d7, d14, d30, bal, months, monthBal, cur, prev, balance, earnLife, spendLife, today: t, todayIso: today,
      entries, recent, biggest, cat30, catAll, dowAvg, dowMax, heat, cuts, heatTotal, spend30, earn30, avgDaily, runway, hasData,
      noSpend, noSpend30, projected, elapsed, dim, rate, parts, score, bestDay,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.moneyHistory, state.moneyEntries, state.totalEarnLife, state.totalSpendLife, nowKey]);
}

/* ----------------------------------------------------------- hero + tiles */

function BalanceCard({ m }) {
  const { reduce } = useCtx();
  const spark = m.bal.slice(-14);
  return (
    <Tilt max={6} style={{ height: "100%" }}>
      <motion.div
        initial={reduce ? false : { opacity: 0, y: 14, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.5, ease: EASE }}
        style={{ position: "relative", overflow: "hidden", height: "100%", minHeight: 112, borderRadius: 16, padding: 12, color: "#fff", background: `linear-gradient(145deg, ${EMER}, #0a3d2e 62%, #072a20)`, boxShadow: "0 10px 26px rgba(7,42,32,0.38), inset 0 1px 0 rgba(255,255,255,0.14)", display: "flex", flexDirection: "column", justifyContent: "space-between" }}
      >
        <svg aria-hidden width="100%" height="100%" viewBox="0 0 200 120" preserveAspectRatio="none" style={{ position: "absolute", inset: 0, opacity: 0.2 }}>
          <path d="M-10 110 C 60 20, 120 140, 220 30" fill="none" stroke="#fff" strokeWidth="1" />
          <path d="M-10 90 C 70 10, 130 120, 220 14" fill="none" stroke="#fff" strokeWidth="0.6" />
        </svg>
        <span aria-hidden className="mh-sheen" style={{ position: "absolute", top: 0, bottom: 0, left: 0, width: 36, background: "linear-gradient(90deg, transparent, rgba(255,255,255,0.18), transparent)", pointerEvents: "none" }} />
        <div style={{ position: "relative", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <span style={{ fontSize: 10, fontWeight: 800, opacity: 0.8, display: "inline-flex", alignItems: "center", gap: 5 }}><Wallet size={12} />Balance</span>
          <span className="mh-dot" style={{ width: 8, height: 8, borderRadius: "50%", background: LIME }} />
        </div>
        <div style={{ position: "relative" }}>
          <div style={{ fontSize: 22, fontWeight: 900, letterSpacing: -0.8, lineHeight: 1.1 }}><Count value={m.balance} money /></div>
          <div style={{ fontSize: 9.5, opacity: 0.7, marginTop: 2 }}>earned minus spent, all time</div>
        </div>
        <div style={{ position: "relative", display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 6 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 2, fontSize: 9.5, fontWeight: 800 }}>
            <span style={{ color: LIME }}>+{compact(m.today.earn)} today</span>
            <span style={{ color: "#ff9aa0" }}>-{compact(m.today.spend)} today</span>
          </div>
          <Spark vals={spark} color={LIME} w={78} h={26} />
        </div>
      </motion.div>
    </Tilt>
  );
}

function MoneyTile({ label, value, last, pct, goodWhenUp, color, icon: Icon, spark, delay }) {
  return (
    <Tilt max={5} style={{ height: "100%" }}>
      <Surface accent={color} delay={delay} style={{ padding: 11, height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 6 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <span style={{ fontSize: 10.5, fontWeight: 800, opacity: 0.7, display: "inline-flex", alignItems: "center", gap: 5 }}><Icon size={12} color={color} />{label}</span>
          <Delta pct={pct} goodWhenUp={goodWhenUp} />
        </div>
        <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 6 }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 20, fontWeight: 900, letterSpacing: -0.7, lineHeight: 1.1, whiteSpace: "nowrap" }}><Count value={value} money /></div>
            <div style={{ fontSize: 9.5, opacity: 0.6, marginTop: 2 }}>Last month {inr(last)}</div>
          </div>
          <Spark vals={spark} color={color} w={44} h={22} />
        </div>
      </Surface>
    </Tilt>
  );
}

/* --------------------------------------------------------------- overview */

const RANGES = [{ id: "7D", label: "7D" }, { id: "14D", label: "14D" }, { id: "30D", label: "30D" }, { id: "90D", label: "90D" }, { id: "1Y", label: "Year" }];
const METRICS = [{ id: "net", label: "Balance" }, { id: "earn", label: "Earned" }, { id: "spend", label: "Spent" }];

function OverviewTip({ active, payload, label, metric }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  const names = { net: "Balance", earn: "Earned", spend: "Spent" };
  return (
    <div style={{ background: "#0d2a21", color: "#fff", padding: "6px 10px", borderRadius: 10, boxShadow: "0 8px 20px rgba(0,0,0,0.3)", fontSize: 10.5 }}>
      <div style={{ opacity: 0.65, fontWeight: 700 }}>{label}</div>
      <div style={{ fontSize: 14, fontWeight: 900, letterSpacing: -0.3 }}>{inr(p.v)}</div>
      {p.change !== null && p.change !== undefined ? (
        <div style={{ color: p.change >= 0 === (metric !== "spend") ? LIME : "#ff9aa0", fontWeight: 800 }}>{p.change >= 0 ? "+" : "-"}{compact(Math.abs(p.change))} vs before</div>
      ) : <div style={{ opacity: 0.6 }}>{names[metric]}</div>}
    </div>
  );
}

function Overview({ m }) {
  const { reduce } = useCtx();
  const gid = useId().replace(/:/g, "");
  const [range, setRange] = useState("30D");
  const [metric, setMetric] = useState("net");
  const color = metric === "spend" ? ROSE : metric === "earn" ? SKY : GREEN;
  const data = useMemo(() => {
    let rows;
    if (range === "1Y") {
      rows = m.months.map((x, i) => ({ label: x.label, v: metric === "net" ? m.monthBal[i] : x[metric] }));
    } else {
      const n = parseInt(range, 10);
      rows = m.days.slice(-n).map((d, i) => ({ label: d.label, v: metric === "net" ? m.bal[m.days.length - n + i] : d[metric] }));
    }
    return rows.map((r, i) => ({ ...r, change: i ? r.v - rows[i - 1].v : null }));
  }, [m, range, metric]);
  const total = metric === "net" ? m.balance : data.reduce((s, r) => s + r.v, 0);
  return (
    <Surface accent={color} delay={0.1} style={{ padding: "11px 12px 6px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 2 }}>
        <div style={{ flex: 1, minWidth: 140 }}>
          <div style={{ fontSize: 12, fontWeight: 900, display: "flex", alignItems: "center", gap: 6 }}><Activity size={13} color={color} />Overview</div>
          <div style={{ fontSize: 17, fontWeight: 900, letterSpacing: -0.5, lineHeight: 1.2 }}><Count value={total} money /> <span style={{ fontSize: 9.5, fontWeight: 700, opacity: 0.55 }}>{metric === "net" ? "balance now" : `in ${range === "1Y" ? "12 months" : range}`}</span></div>
        </div>
        <Seg options={METRICS} value={metric} onChange={setMetric} accent={color} />
        <Seg options={RANGES} value={range} onChange={setRange} accent={color} />
      </div>
      <div style={{ height: 168 }}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart key={`${range}-${metric}`} data={data} margin={{ top: 10, right: 8, bottom: 0, left: -12 }}>
            <defs>
              <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={color} stopOpacity={0.42} /><stop offset="1" stopColor={color} stopOpacity={0} /></linearGradient>
            </defs>
            <CartesianGrid stroke="rgba(128,128,128,0.16)" strokeDasharray="2 5" vertical={false} />
            <XAxis dataKey="label" tick={{ fontSize: 9 }} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={18} />
            <YAxis tick={{ fontSize: 9 }} axisLine={false} tickLine={false} width={44} tickFormatter={compact} />
            <Tooltip content={<OverviewTip metric={metric} />} cursor={{ stroke: "currentColor", strokeDasharray: "3 4", strokeOpacity: 0.5 }} />
            <Area type="monotone" dataKey="v" stroke={color} strokeWidth={2.2} fill={`url(#${gid})`} dot={false}
              activeDot={{ r: 5, fill: "#fff", stroke: color, strokeWidth: 2.5 }} isAnimationActive={!reduce} animationDuration={900} animationEasing="ease-out" />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </Surface>
  );
}

/* ----------------------------------------------- profit/loss + butterfly */

function PnlTip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <div style={{ background: "#0d2a21", color: "#fff", padding: "6px 10px", borderRadius: 10, fontSize: 10.5, boxShadow: "0 8px 20px rgba(0,0,0,0.3)" }}>
      <div style={{ fontWeight: 900 }}>{label}</div>
      <div style={{ color: LIME }}>Earned {inr(p.earn)}</div>
      <div style={{ color: "#ff9aa0" }}>Spent {inr(p.spend)}</div>
      <div style={{ fontWeight: 800 }}>{p.net >= 0 ? "Saved" : "Overspent"} {inr(Math.abs(p.net))}</div>
    </div>
  );
}

function ProfitLoss({ m }) {
  const { reduce } = useCtx();
  const sum = m.months.reduce((s, x) => s + x.net, 0);
  return (
    <Surface accent={VIOLET} delay={0.15} style={{ padding: "11px 12px 8px" }}>
      <Head icon={BarChart3} title="Profit and loss" sub="Spent (dark) and saved (light) per month" accent={VIOLET}
        right={<span style={{ fontSize: 13, fontWeight: 900, color: sum >= 0 ? GREEN : ROSE }}>{sum >= 0 ? "+" : ""}{compact(sum)}</span>} />
      <div style={{ height: 150 }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={m.months} margin={{ top: 4, right: 2, bottom: 0, left: -14 }} barCategoryGap="22%">
            <CartesianGrid stroke="rgba(128,128,128,0.16)" strokeDasharray="2 5" vertical={false} />
            <XAxis dataKey="label" tick={{ fontSize: 9 }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize: 9 }} axisLine={false} tickLine={false} width={42} tickFormatter={compact} />
            <Tooltip content={<PnlTip />} cursor={{ fill: "rgba(128,128,128,0.12)" }} />
            <Bar dataKey="spend" stackId="a" isAnimationActive={!reduce} animationDuration={800}>
              {m.months.map((x, i) => <Cell key={i} fill={x.net < 0 ? ROSE : "currentColor"} fillOpacity={x.net < 0 ? 0.9 : 0.82} />)}
            </Bar>
            <Bar dataKey="saved" stackId="a" fill="rgba(128,128,128,0.38)" radius={[6, 6, 0, 0]} isAnimationActive={!reduce} animationDuration={800} animationBegin={150} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Surface>
  );
}

function Butterfly({ m }) {
  const { reduce } = useCtx();
  const [span, setSpan] = useState("12");
  const rows = span === "6" ? m.months.slice(-6) : m.months;
  const max = Math.max(1, ...rows.map((r) => Math.max(r.earn, r.spend)));
  const [hover, setHover] = useState(-1);
  return (
    <Surface accent={SKY} delay={0.2} style={{ padding: "11px 12px 10px" }}>
      <Head icon={Activity} title="Income vs expenses" sub="Earned on the left, spent on the right" accent={SKY}
        right={<Seg options={[{ id: "6", label: "6M" }, { id: "12", label: "12M" }]} value={span} onChange={setSpan} accent={SKY} />} />
      <div style={{ display: "flex", flexDirection: "column", gap: span === "6" ? 9 : 4.5 }}>
        {rows.map((r, i) => (
          <div key={`${span}-${r.label}-${i}`} onPointerEnter={() => setHover(i)} onPointerLeave={() => setHover(-1)}
            style={{ display: "grid", gridTemplateColumns: "1fr 26px 1fr", alignItems: "center", gap: 4, opacity: hover === -1 || hover === i ? 1 : 0.55, transition: "opacity 0.15s" }}>
            <div style={{ display: "flex", justifyContent: "flex-end", alignItems: "center", gap: 4 }}>
              {hover === i && <span style={{ fontSize: 9, fontWeight: 800, color: GREEN }}>{compact(r.earn)}</span>}
              <motion.div initial={reduce ? false : { width: 0 }} animate={{ width: `${(r.earn / max) * 100}%` }} transition={{ duration: 0.7, ease: EASE, delay: 0.1 + i * 0.03 }}
                style={{ height: 8, minWidth: r.earn > 0 ? 3 : 0, borderRadius: 5, background: `linear-gradient(270deg, ${GREEN}, ${GREEN}66)` }} />
            </div>
            <div style={{ fontSize: 9, fontWeight: 800, textAlign: "center", opacity: 0.65 }}>{r.label}</div>
            <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
              <motion.div initial={reduce ? false : { width: 0 }} animate={{ width: `${(r.spend / max) * 100}%` }} transition={{ duration: 0.7, ease: EASE, delay: 0.1 + i * 0.03 }}
                style={{ height: 8, minWidth: r.spend > 0 ? 3 : 0, borderRadius: 5, background: "currentColor", opacity: 0.82 }} />
              {hover === i && <span style={{ fontSize: 9, fontWeight: 800, color: ROSE }}>{compact(r.spend)}</span>}
            </div>
          </div>
        ))}
      </div>
    </Surface>
  );
}

/* ---------------------------------------------------- heatmap + categories */

function Heatmap({ m }) {
  const { reduce } = useCtx();
  const level = (v) => (v <= 0 ? 0 : v <= m.cuts[0] ? 1 : v <= m.cuts[1] ? 2 : v <= m.cuts[2] ? 3 : 4);
  const fills = ["rgba(128,128,128,0.16)", `${ROSE}40`, `${ROSE}70`, `${ROSE}b0`, ROSE];
  const [tip, setTip] = useState(null);
  return (
    <Surface accent={ROSE} delay={0.25} style={{ padding: "11px 12px 10px" }}>
      <Head icon={Grid3x3} title="Spending overview" sub="Last 16 weeks, one square per day" accent={ROSE}
        right={<span style={{ fontSize: 13, fontWeight: 900 }}><Count value={m.heatTotal} money /></span>} />
      <div style={{ display: "grid", gridTemplateColumns: "14px 1fr", gap: 5 }}>
        <div style={{ display: "grid", gridTemplateRows: "repeat(7, 1fr)", gap: 3, fontSize: 8, fontWeight: 800, opacity: 0.55 }}>
          {DOW.map((d, i) => <span key={d} style={{ display: "flex", alignItems: "center" }}>{i % 2 ? d[0] : ""}</span>)}
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(16, 1fr)", gridTemplateRows: "repeat(7, auto)", gridAutoFlow: "column", gap: 3 }}>
          {m.heat.map((h, i) => (
            <motion.div key={h.iso}
              initial={reduce ? false : { opacity: 0, scale: 0.4 }} animate={{ opacity: h.future ? 0.18 : 1, scale: 1 }} transition={{ delay: 0.15 + (h.w * 7 + h.dw) * 0.004, type: "spring", stiffness: 420, damping: 22 }}
              whileHover={h.future ? undefined : { scale: 1.35, zIndex: 3 }}
              onPointerEnter={() => !h.future && setTip(h)} onPointerLeave={() => setTip(null)}
              style={{ aspectRatio: "1 / 1", borderRadius: 5, background: h.future ? "rgba(128,128,128,0.1)" : fills[level(h.spend)], boxShadow: level(h.spend) === 4 ? `0 0 8px ${ROSE}88` : "none" }} />
          ))}
        </div>
      </div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 8, fontSize: 9.5, fontWeight: 700, minHeight: 14 }}>
        <span style={{ opacity: 0.75 }}>{tip ? `${tip.label}: ${inr(tip.spend)} spent` : "Hover a square for the day"}</span>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 3, opacity: 0.7 }}>Low{fills.map((f, i) => <i key={i} style={{ width: 8, height: 8, borderRadius: 3, background: f, display: "inline-block" }} />)}High</span>
      </div>
    </Surface>
  );
}

function Categories({ m }) {
  const { reduce } = useCtx();
  const [win, setWin] = useState("30");
  const list = win === "30" ? m.cat30 : m.catAll;
  const total = list.reduce((s, c) => s + c.value, 0);
  return (
    <Surface accent={GOLD} delay={0.3} style={{ padding: "11px 12px 10px" }}>
      <Head icon={PieIcon} title="Where it went" sub="Spending by category" accent={GOLD}
        right={<Seg options={[{ id: "30", label: "30D" }, { id: "all", label: "All" }]} value={win} onChange={setWin} accent={GOLD} />} />
      {total === 0 ? (
        <div style={{ padding: "26px 8px", textAlign: "center", fontSize: 11, opacity: 0.6 }}>Add a spending with a category and the split shows up here.</div>
      ) : (
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{ position: "relative", width: 118, height: 118, flexShrink: 0 }}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart key={win}>
                <Pie data={list} dataKey="value" innerRadius={36} outerRadius={56} paddingAngle={3} cornerRadius={5} stroke="none" isAnimationActive={!reduce} animationDuration={800}>
                  {list.map((c) => <Cell key={c.id} fill={c.color} />)}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", pointerEvents: "none" }}>
              <span style={{ fontSize: 9, opacity: 0.6, fontWeight: 700 }}>Total</span>
              <span style={{ fontSize: 12, fontWeight: 900 }}>{compact(total)}</span>
            </div>
          </div>
          <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 5 }}>
            {list.slice(0, 5).map((c, i) => (
              <div key={c.id}>
                <div style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 10, fontWeight: 800 }}>
                  <c.icon size={11} color={c.color} /><span style={{ flex: 1 }}>{c.label}</span><span style={{ opacity: 0.7 }}>{compact(c.value)}</span><span style={{ width: 28, textAlign: "right", opacity: 0.55 }}>{Math.round((c.value / total) * 100)}%</span>
                </div>
                <div style={{ height: 4, borderRadius: 4, background: "rgba(128,128,128,0.2)", marginTop: 2 }}>
                  <motion.div initial={reduce ? false : { width: 0 }} animate={{ width: `${(c.value / list[0].value) * 100}%` }} transition={{ duration: 0.7, ease: EASE, delay: 0.1 + i * 0.06 }} style={{ height: "100%", borderRadius: 4, background: c.color }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </Surface>
  );
}

/* ------------------------------------------------------------ pro widgets */

function HealthScore({ m }) {
  const { reduce } = useCtx();
  const s = m.score;
  const label = !m.hasData ? "No data yet" : s >= 80 ? "Excellent" : s >= 60 ? "Healthy" : s >= 40 ? "Fair" : "Needs care";
  const col = s >= 60 ? GREEN : s >= 40 ? GOLD : ROSE;
  return (
    <Surface accent={col} delay={0.1} style={{ padding: "11px 12px" }}>
      <Head icon={ShieldCheck} title="Financial health" sub="Built from your own numbers" accent={col} />
      <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
        <div style={{ position: "relative", width: 112, flexShrink: 0 }}>
          <svg viewBox="0 0 120 70" width="112" style={{ display: "block", overflow: "visible" }}>
            <path d="M10 62 A50 50 0 0 1 110 62" fill="none" stroke="rgba(128,128,128,0.22)" strokeWidth="9" strokeLinecap="round" />
            <motion.path d="M10 62 A50 50 0 0 1 110 62" fill="none" stroke={col} strokeWidth="9" strokeLinecap="round"
              initial={reduce ? false : { pathLength: 0 }} animate={{ pathLength: s / 100 }} transition={{ duration: 1.2, ease: EASE, delay: 0.2 }} />
            <motion.line x1="60" y1="62" x2="60" y2="26" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"
              initial={reduce ? false : { rotate: -90 }} animate={{ rotate: (s / 100) * 180 - 90 }} transition={{ type: "spring", stiffness: 70, damping: 12, delay: 0.3 }} style={{ originX: "60px", originY: "62px" }} />
            <circle cx="60" cy="62" r="4" fill="currentColor" />
          </svg>
          <div style={{ textAlign: "center", marginTop: -2 }}>
            <div style={{ fontSize: 20, fontWeight: 900, letterSpacing: -0.6, lineHeight: 1 }}><Count value={s} /></div>
            <div style={{ fontSize: 10, fontWeight: 800, color: col }}>{label}</div>
          </div>
        </div>
        <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 6 }}>
          {m.parts.map((p, i) => (
            <div key={p.label} title={p.hint}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 9.5, fontWeight: 800 }}><span>{p.label}</span><span style={{ opacity: 0.6 }}>{Math.round(p.v)}</span></div>
              <div style={{ height: 4, borderRadius: 4, background: "rgba(128,128,128,0.2)", marginTop: 2 }}>
                <motion.div initial={reduce ? false : { width: 0 }} animate={{ width: `${p.v}%` }} transition={{ duration: 0.8, ease: EASE, delay: 0.2 + i * 0.07 }} style={{ height: "100%", borderRadius: 4, background: p.v >= 60 ? GREEN : p.v >= 35 ? GOLD : ROSE }} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </Surface>
  );
}

function MonthPace({ m }) {
  const { reduce } = useCtx();
  const earn = m.cur.earn, spend = m.cur.spend;
  const scale = Math.max(earn, spend, m.projected, 1);
  const over = earn > 0 ? m.projected > earn : m.projected > 0;
  const note = earn === 0 && spend === 0 ? "Nothing logged this month yet."
    : earn === 0 ? "You have spent but not logged any earning this month."
    : over ? `At this pace you will overspend by ${inr(m.projected - earn)}.`
    : `At this pace you keep ${inr(earn - m.projected)} by month end.`;
  return (
    <Surface accent={over ? ROSE : GREEN} delay={0.15} style={{ padding: "11px 12px" }}>
      <Head icon={CalendarDays} title="Month pace" sub={`Day ${m.elapsed} of ${m.dim}`} accent={over ? ROSE : GREEN}
        right={<span style={{ fontSize: 11, fontWeight: 900, color: m.rate >= 0 ? GREEN : ROSE }}>{Math.round(m.rate)}% saved</span>} />
      {[["Earned", earn, GREEN], ["Spent", spend, ROSE]].map(([n, v, c], i) => (
        <div key={n} style={{ marginBottom: 7 }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10, fontWeight: 800, marginBottom: 2 }}><span>{n}</span><span>{inr(v)}</span></div>
          <div style={{ position: "relative", height: 8, borderRadius: 6, background: "rgba(128,128,128,0.2)" }}>
            <motion.div initial={reduce ? false : { width: 0 }} animate={{ width: `${(v / scale) * 100}%` }} transition={{ duration: 0.9, ease: EASE, delay: 0.15 + i * 0.1 }} style={{ height: "100%", borderRadius: 6, background: `linear-gradient(90deg, ${c}88, ${c})` }} />
            {n === "Spent" && m.projected > 0 && (
              <motion.span initial={reduce ? false : { opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.9 }} title={`Projected ${inr(m.projected)}`}
                style={{ position: "absolute", left: `${Math.min(99, (m.projected / scale) * 100)}%`, top: -3, width: 2, height: 14, borderRadius: 2, background: "currentColor" }} />
            )}
          </div>
        </div>
      ))}
      <div style={{ fontSize: 10, opacity: 0.72, lineHeight: 1.35 }}>{note}</div>
    </Surface>
  );
}

function Runway({ m }) {
  const { reduce } = useCtx();
  return (
    <Surface accent={GOLD} delay={0.2} style={{ padding: "11px 12px" }}>
      <Head icon={Hourglass} title="Cash runway" sub="Balance divided by 30-day daily spend" accent={GOLD} />
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
        <div style={{ padding: 9, borderRadius: 12, background: "rgba(128,128,128,0.13)" }}>
          <div style={{ fontSize: 9.5, opacity: 0.65, fontWeight: 700 }}>Runway</div>
          <div style={{ fontSize: 19, fontWeight: 900, letterSpacing: -0.6, lineHeight: 1.15 }}>{m.runway === null ? "—" : <><Count value={Math.round(m.runway)} /><span style={{ fontSize: 10, opacity: 0.6 }}> days</span></>}</div>
        </div>
        <div style={{ padding: 9, borderRadius: 12, background: "rgba(128,128,128,0.13)", position: "relative", overflow: "hidden" }}>
          <div style={{ fontSize: 9.5, opacity: 0.65, fontWeight: 700 }}>Daily burn</div>
          <div style={{ fontSize: 19, fontWeight: 900, letterSpacing: -0.6, lineHeight: 1.15 }}><Count value={m.avgDaily} money /></div>
          {!reduce && <Flame className="mh-float" size={16} color="#f08a24" style={{ position: "absolute", right: 8, top: 8 }} />}
        </div>
        <div style={{ padding: 9, borderRadius: 12, background: "rgba(128,128,128,0.13)" }}>
          <div style={{ fontSize: 9.5, opacity: 0.65, fontWeight: 700 }}>No-spend streak</div>
          <div style={{ fontSize: 19, fontWeight: 900, letterSpacing: -0.6, lineHeight: 1.15 }}>{m.hasData ? <><Count value={m.noSpend} /><span style={{ fontSize: 10, opacity: 0.6 }}> days</span></> : "—"}</div>
        </div>
        <div style={{ padding: 9, borderRadius: 12, background: "rgba(128,128,128,0.13)" }}>
          <div style={{ fontSize: 9.5, opacity: 0.65, fontWeight: 700 }}>Net, 30 days</div>
          <div style={{ fontSize: 19, fontWeight: 900, letterSpacing: -0.6, lineHeight: 1.15, color: m.earn30 - m.spend30 >= 0 ? GREEN : ROSE }}><Count value={m.earn30 - m.spend30} money /></div>
        </div>
      </div>
    </Surface>
  );
}

function WeekdayPattern({ m }) {
  const { reduce } = useCtx();
  const top = m.dowAvg.reduce((b, x, i) => (x.v > m.dowAvg[b].v ? i : b), 0);
  return (
    <Surface accent={VIOLET} delay={0.25} style={{ padding: "11px 12px" }}>
      <Head icon={BarChart3} title="Weekday pattern" sub="Average spend per weekday" accent={VIOLET}
        right={<span style={{ fontSize: 10, fontWeight: 800, opacity: 0.75 }}>{m.dowMax > 0 ? `${m.dowAvg[top].day} costs most` : ""}</span>} />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 6, alignItems: "end", height: 86 }}>
        {m.dowAvg.map((x, i) => {
          const h = m.dowMax > 0 ? Math.max(4, (x.v / m.dowMax) * 70) : 4;
          const isTop = m.dowMax > 0 && i === top;
          return (
            <div key={x.day} title={`${x.day}: ${inr(x.v)} average`} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 3 }}>
              <span style={{ fontSize: 8.5, fontWeight: 800, opacity: 0.6 }}>{x.v > 0 ? compact(x.v) : ""}</span>
              <motion.div initial={reduce ? false : { height: 0 }} animate={{ height: h }} whileHover={{ scaleY: 1.06 }} transition={{ type: "spring", stiffness: 160, damping: 18, delay: 0.1 + i * 0.05 }}
                style={{ width: "100%", maxWidth: 26, borderRadius: 7, transformOrigin: "bottom", background: isTop ? `linear-gradient(180deg, ${ROSE}, ${ROSE}99)` : `linear-gradient(180deg, ${VIOLET}, ${VIOLET}77)` }} />
              <span style={{ fontSize: 9, fontWeight: 800, opacity: 0.7 }}>{x.day}</span>
            </div>
          );
        })}
      </div>
    </Surface>
  );
}

function InsightCard({ icon: Icon, label, value, sub, color, delay }) {
  return (
    <Tilt max={5}>
      <Surface accent={color} delay={delay} style={{ padding: 10, display: "flex", gap: 9, alignItems: "center" }}>
        <motion.span animate={{ y: [0, -2.5, 0] }} transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut" }}
          style={{ width: 30, height: 30, borderRadius: 10, background: `${color}26`, color, display: "inline-flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><Icon size={15} /></motion.span>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 9.5, fontWeight: 800, opacity: 0.6 }}>{label}</div>
          <div style={{ fontSize: 13, fontWeight: 900, letterSpacing: -0.3, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{value}</div>
          <div style={{ fontSize: 9.5, opacity: 0.6, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{sub}</div>
        </div>
      </Surface>
    </Tilt>
  );
}

function Activity7({ m, onAdd }) {
  const { reduce } = useCtx();
  return (
    <Surface accent={GREEN} delay={0.3} style={{ padding: "11px 12px", gridColumn: "span 1" }}>
      <Head icon={ReceiptText} title="Recent activity" sub="Newest entries first" accent={GREEN} />
      {m.recent.length === 0 ? (
        <div style={{ padding: "18px 6px", textAlign: "center", fontSize: 11, opacity: 0.65 }}>
          No entries yet.
          <div style={{ marginTop: 8 }}><button type="button" onClick={() => onAdd("earn")} style={{ border: 0, cursor: "pointer", padding: "6px 12px", borderRadius: 999, background: GREEN, color: "#fff", fontWeight: 800, fontSize: 11 }}>Add your first earning</button></div>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
          <AnimatePresence initial={false}>
            {m.recent.map((e, i) => {
              const earn = e.type === "earn";
              return (
                <motion.div key={e.i} layout initial={reduce ? false : { opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.3, ease: EASE, delay: i * 0.04 }}
                  style={{ display: "flex", alignItems: "center", gap: 8, padding: "5px 7px", borderRadius: 11, background: "rgba(128,128,128,0.11)" }}>
                  {e.image ? (
                    <img src={e.image} alt="" style={{ width: 26, height: 26, borderRadius: 8, objectFit: "cover", flexShrink: 0 }} />
                  ) : (
                    <span style={{ width: 26, height: 26, borderRadius: 8, flexShrink: 0, display: "inline-flex", alignItems: "center", justifyContent: "center", background: earn ? `${GREEN}26` : `${e.cat.color}26`, color: earn ? GREEN : e.cat.color }}>
                      {earn ? <ArrowUpCircle size={14} /> : <e.cat.icon size={14} />}
                    </span>
                  )}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 10.5, fontWeight: 800, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{e.note || (earn ? "Earning" : e.cat.label)}</div>
                    <div style={{ fontSize: 9, opacity: 0.55 }}>{e.iso ? e.iso.slice(8, 10) + " " + MN[Number(e.iso.slice(5, 7)) - 1] : ""}{earn ? "" : ` · ${e.cat.label}`}</div>
                  </div>
                  <span style={{ fontSize: 11, fontWeight: 900, color: earn ? GREEN : ROSE }}>{earn ? "+" : "-"}{inr(e.amount)}</span>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      )}
    </Surface>
  );
}

/* ----------------------------------------------------- left column pieces */

function QuickAdd({ m, onAdd }) {
  const { reduce } = useCtx();
  const e = m.today.earn, s = m.today.spend, tot = e + s;
  const btn = (kind, label, color, Icon) => (
    <motion.button type="button" onClick={() => onAdd(kind)} whileHover={reduce ? undefined : { y: -2 }} whileTap={{ scale: 0.95 }} transition={{ type: "spring", stiffness: 500, damping: 26 }}
      style={{ position: "relative", overflow: "hidden", border: 0, cursor: "pointer", borderRadius: 14, padding: "9px 10px", color: "#fff", textAlign: "left", background: `linear-gradient(145deg, ${color}, ${color}bb)`, boxShadow: `0 6px 16px ${color}55` }}>
      <span aria-hidden className="mh-sheen" style={{ position: "absolute", top: 0, bottom: 0, left: 0, width: 26, background: "linear-gradient(90deg, transparent, rgba(255,255,255,0.28), transparent)" }} />
      <span style={{ position: "relative", display: "flex", alignItems: "center", gap: 7 }}>
        <span className={reduce ? undefined : "mh-float"} style={{ width: 26, height: 26, borderRadius: 9, background: "rgba(255,255,255,0.22)", display: "inline-flex", alignItems: "center", justifyContent: "center" }}><Icon size={15} /></span>
        <span><span style={{ display: "block", fontSize: 12, fontWeight: 900, lineHeight: 1.1 }}>{label}</span><span style={{ fontSize: 9.5, opacity: 0.85 }}>{kind === "earn" ? "Tap to add income" : "Pick a category"}</span></span>
      </span>
    </motion.button>
  );
  return (
    <Surface accent={GREEN} delay={0.05} style={{ padding: 10, flexShrink: 0 }}>
      <Head icon={Coins} title="Add money" sub="Opens the amount popup, saves instantly" accent={GREEN} />
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
        {btn("earn", "Add earning", GREEN, ArrowUpCircle)}
        {btn("spend", "Add spending", ROSE, ArrowDownCircle)}
      </div>
      <div style={{ marginTop: 9 }}>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10, fontWeight: 800, marginBottom: 3 }}>
          <span style={{ color: GREEN }}>+{inr(e)}</span><span style={{ opacity: 0.6 }}>today</span><span style={{ color: ROSE }}>-{inr(s)}</span>
        </div>
        <div style={{ display: "flex", height: 7, borderRadius: 6, overflow: "hidden", background: "rgba(128,128,128,0.2)", gap: 2 }}>
          <motion.div initial={reduce ? false : { width: 0 }} animate={{ width: tot ? `${(e / tot) * 100}%` : "0%" }} transition={{ duration: 0.8, ease: EASE }} style={{ background: GREEN, borderRadius: 6 }} />
          <motion.div initial={reduce ? false : { width: 0 }} animate={{ width: tot ? `${(s / tot) * 100}%` : "0%" }} transition={{ duration: 0.8, ease: EASE, delay: 0.1 }} style={{ background: ROSE, borderRadius: 6 }} />
        </div>
      </div>
    </Surface>
  );
}

function Frame({ title, icon: Icon, accent = GREEN, children, style }) {
  return (
    <Surface accent={accent} delay={0.12} style={{ display: "flex", flexDirection: "column", padding: 8, ...style }}>
      <div style={{ display: "flex", alignItems: "center", gap: 7, padding: "2px 4px 7px" }}>
        <span style={{ width: 22, height: 22, borderRadius: 8, background: `${accent}26`, color: accent, display: "inline-flex", alignItems: "center", justifyContent: "center" }}><Icon size={12} /></span>
        <span style={{ fontSize: 11.5, fontWeight: 900 }}>{title}</span>
      </div>
      <div style={{ flex: 1, minHeight: 0, minWidth: 0, borderRadius: 12, overflow: "hidden" }}>{children}</div>
    </Surface>
  );
}

/* ------------------------------------------------------------------- hub */

export default function MoneyHub({ state, widgets, panelStyle, onOpenTab, onOpenMoneyModal }) {
  const reduce = !!useReducedMotion();
  const now = useNowMinute();
  const m = useMoneyModel(state, now);
  const scrollRef = useRef(null);
  const { scrollYProgress, scrollY } = useScroll({ container: scrollRef });
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 24, mass: 0.4 });
  const parY1 = useTransform(scrollY, [0, 400], [0, -40]);
  const parY2 = useTransform(scrollY, [0, 400], [0, -90]);
  const ctx = useMemo(() => ({ panelStyle, reduce }), [panelStyle, reduce]);
  const add = (kind) => { if (typeof onOpenMoneyModal === "function") onOpenMoneyModal(kind); };

  const { cur, prev } = m;
  const trend = (key) => m.months.map((x) => x[key]).slice(-7);
  const catTop = m.cat30[0];
  const netDelta = cur.net - prev.net;
  const summary = `Earned ${inr(m.today.earn)} and spent ${inr(m.today.spend)} today.`;

  return (
    <Ctx.Provider value={ctx}>
      <motion.div ref={scrollRef} className="btl-scroll" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.25 }}
        style={{ flex: 1, minHeight: 0, overflowY: "auto", overscrollBehavior: "contain", paddingRight: 4, paddingBottom: 16, position: "relative" }}>
        <style>{HUB_CSS}</style>
        <div style={{ position: "sticky", top: 0, height: 0, zIndex: 20 }}>
          <motion.div style={{ scaleX: progress, transformOrigin: "0 50%", height: 3, borderRadius: 3, background: `linear-gradient(90deg, ${LIME}, ${GREEN}, ${SKY})`, boxShadow: `0 0 10px ${GREEN}99` }} />
        </div>

        <div style={{ position: "relative", display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 10, flexWrap: "wrap", margin: "4px 0 12px" }}>
          {!reduce && (
            <>
              <motion.span aria-hidden style={{ y: parY1, position: "absolute", left: "44%", top: -4, color: GOLD, opacity: 0.5, pointerEvents: "none" }}><Coins size={20} /></motion.span>
              <motion.span aria-hidden style={{ y: parY2, position: "absolute", left: "56%", top: 8, color: GREEN, opacity: 0.4, pointerEvents: "none" }}><Coins size={13} /></motion.span>
              <motion.span aria-hidden style={{ y: parY1, position: "absolute", left: "68%", top: -2, color: SKY, opacity: 0.35, pointerEvents: "none" }}><Coins size={16} /></motion.span>
            </>
          )}
          <div style={{ minWidth: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
              <motion.span initial={{ y: -20, opacity: 0, scale: 0.5 }} animate={{ y: 0, opacity: 1, scale: 1 }} transition={{ type: "spring", stiffness: 260, damping: 12 }} style={{ display: "inline-flex", color: GREEN }}><Wallet size={26} strokeWidth={2.1} /></motion.span>
              <motion.h1 initial={{ opacity: 0, x: -14 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.45, ease: EASE }} style={{ margin: 0, fontSize: 28, fontWeight: 900, letterSpacing: -0.8 }}>Money</motion.h1>
              {m.noSpend >= 2 && m.hasData && (
                <motion.span initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.25, type: "spring" }} style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 11.5, fontWeight: 900, padding: "2px 8px", borderRadius: 999, background: `${GREEN}22`, color: GREEN }}>
                  <Flame size={13} />{m.noSpend} no-spend days
                </motion.span>
              )}
            </div>
            <p style={{ margin: "5px 0 0", fontSize: 12, opacity: 0.7, maxWidth: 520 }}>{summary}</p>
          </div>
          <motion.button type="button" whileHover={{ y: -1 }} whileTap={{ scale: 0.96 }} onClick={() => onOpenTab && onOpenTab("money")}
            style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "6px 12px", borderRadius: 999, cursor: "pointer", fontSize: 11, fontWeight: 800, border: "1px solid rgba(128,128,128,0.35)", background: "rgba(255,255,255,0.14)", color: "inherit" }}>
            Money Management<ChevronRight size={13} />
          </motion.button>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "minmax(300px, 0.78fr) minmax(420px, 1.9fr)", gap: 12, alignItems: "start", marginBottom: 12 }}>
          {/* left: new add-money panel + the REAL Earn / Spend / Notes / Mood widget */}
          <div style={{ display: "flex", flexDirection: "column", gap: 10, minWidth: 0, position: "sticky", top: 0, alignSelf: "start", height: "max(600px, calc(100vh - 150px))" }}>
            <QuickAdd m={m} onAdd={add} />
            <Frame title="Earn, spend and notes" icon={PiggyBank} style={{ flex: 1, minHeight: 0 }}>{widgets.earnMoney}</Frame>
          </div>

          {/* right: balance + tiles, charts, pro widgets */}
          <div style={{ display: "flex", flexDirection: "column", gap: 12, minWidth: 0 }}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 10, alignItems: "stretch" }}>
              <BalanceCard m={m} />
              <MoneyTile label="Income" value={cur.earn} last={prev.earn} pct={pctDelta(cur.earn, prev.earn)} goodWhenUp color={GREEN} icon={TrendingUp} spark={trend("earn")} delay={0.08} />
              <MoneyTile label="Expenses" value={cur.spend} last={prev.spend} pct={pctDelta(cur.spend, prev.spend)} goodWhenUp={false} color={ROSE} icon={TrendingDown} spark={trend("spend")} delay={0.14} />
              <MoneyTile label="Saving" value={cur.net} last={prev.net} pct={pctDelta(cur.net, prev.net)} goodWhenUp color={SKY} icon={PiggyBank} spark={trend("net")} delay={0.2} />
            </div>
            <Overview m={m} />
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))", gap: 12 }}>
              <ProfitLoss m={m} />
              <Butterfly m={m} />
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))", gap: 12 }}>
              <Heatmap m={m} />
              <Categories m={m} />
            </div>
          </div>
        </div>

        <div style={{ fontSize: 14, fontWeight: 900, margin: "4px 2px 9px", display: "flex", alignItems: "center", gap: 7 }}><Sparkles size={15} color={GREEN} />Smart insights</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 10, marginBottom: 12 }}>
          <InsightCard icon={netDelta >= 0 ? TrendingUp : TrendingDown} label="Saving vs last month" value={`${netDelta >= 0 ? "+" : "-"}${inr(Math.abs(netDelta))}`} sub={`${inr(cur.net)} now, ${inr(prev.net)} before`} color={netDelta >= 0 ? GREEN : ROSE} delay={0.1} />
          <InsightCard icon={catTop ? catTop.icon : Target} label="Top spend (30 days)" value={catTop ? catTop.label : "No data yet"} sub={catTop ? `${inr(catTop.value)} spent` : "Add a categorised spend"} color={catTop ? catTop.color : GOLD} delay={0.16} />
          <InsightCard icon={Trophy} label="Best day (30 days)" value={m.bestDay && m.bestDay.net > 0 ? `${m.bestDay.d.getDate()} ${MN[m.bestDay.d.getMonth()]}` : "No data yet"} sub={m.bestDay && m.bestDay.net > 0 ? `${inr(m.bestDay.net)} saved` : "Log an earning"} color={GOLD} delay={0.22} />
          <InsightCard icon={Zap} label="Biggest spend" value={m.biggest ? inr(m.biggest.amount) : "No data yet"} sub={m.biggest ? `${m.biggest.cat.label}${m.biggest.note ? ", " + m.biggest.note : ""}` : "Nothing logged"} color={ROSE} delay={0.28} />
        </div>

        <div style={{ fontSize: 14, fontWeight: 900, margin: "4px 2px 9px", display: "flex", alignItems: "center", gap: 7 }}><Gauge size={15} color={GREEN} />Deeper analysis</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 12 }}>
          <HealthScore m={m} />
          <MonthPace m={m} />
          <Runway m={m} />
          <WeekdayPattern m={m} />
          <Activity7 m={m} onAdd={add} />
        </div>
      </motion.div>
    </Ctx.Provider>
  );
}
