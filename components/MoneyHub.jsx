"use client";
import { useMemo, useRef, useState } from "react";
import { motion, AnimatePresence, LayoutGroup, useReducedMotion } from "framer-motion";
import {
  Wallet, ArrowUpRight, ArrowDownRight, TrendingUp, TrendingDown, PiggyBank, Receipt, Flame, Crown,
  ImagePlus, Smile, Meh, Frown, Plus, Sparkles, ChevronRight, ShieldCheck, Zap, Target, Activity,
} from "lucide-react";
import { INK, GREEN, ROSE, BLUE, ACC, EASE, TRACK, pad2, isoOf, Tilt, Ring, useCountUp } from "@/components/GoalsHub";
import MoneyProWidgets from "@/components/MoneyPro";

/* MONEY TAB — full redesign (desktop sidebar → Money).
   Top   : dark-green balance card with a 3D coin + 3 KPI tiles with month-over-month deltas.
   Mid   : navy "Overview" smooth line chart (hover tooltip, 7D/30D/90D, Net/Earned/Spent) + new Quick Add widget.
   Below : Profit & Loss bars, Income vs Expenses butterfly, Spending heat-calendar, category donut,
           weekday spend, insight tiles, recent activity, then the Money Pro suite (budgets, goals, bills, 3D vault).
   Everything is derived from existing state (moneyHistory, moneyEntries, totalEarnLife/totalSpendLife) —
   no schema change, no new dependency. Sizes are deliberately compact so more fits on screen. */

const GREEN_D = "#0e3b2c";
const GREEN_D2 = "#1c6b4d";
const NAVY = "#0c1233";
const NAVY2 = "#18235a";
const LIGHT_BAR = "#cfcfcf";
const DARK_BAR = "#232323";
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const CATS = [
  { key: "food", label: "Food", emoji: "🍔", color: "#e07a5f" },
  { key: "health", label: "Health", emoji: "💊", color: "#4a7c59" },
  { key: "cloth", label: "Cloth", emoji: "👕", color: "#98c1d9" },
  { key: "friends", label: "Friends", emoji: "🧑‍🤝‍🧑", color: "#f4d35e" },
  { key: "travel", label: "Traveling", emoji: "✈️", color: "#fca311" },
  { key: "shopping", label: "Shopping", emoji: "🛍️", color: "#b083f0" },
  { key: "bills", label: "Bills", emoji: "🧾", color: "#6b8f9c" },
  { key: "entertainment", label: "Entertainment", emoji: "🎬", color: "#e8998d" },
  { key: "other", label: "Other", emoji: "🔖", color: "#b3ac99" },
];
const catOf = (k) => CATS.find((c) => c.key === k) || CATS[CATS.length - 1];

const inr = (n) => `₹${Math.round(n || 0).toLocaleString("en-IN")}`;
const short = (n) => {
  const a = Math.abs(n);
  const s = a >= 10000000 ? `${(a / 10000000).toFixed(1)}Cr` : a >= 100000 ? `${(a / 100000).toFixed(1)}L` : a >= 1000 ? `${(a / 1000).toFixed(a >= 10000 ? 0 : 1)}k` : `${Math.round(a)}`;
  return (n < 0 ? "−" : "") + s;
};
const niceMax = (v) => {
  if (v <= 0) return 100;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  const f = v / p;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p;
};

const CSS = `
@keyframes mhCoin { from { transform: rotateY(0deg); } to { transform: rotateY(360deg); } }
@keyframes mhFloat { 0%,100% { transform: translate3d(0,0,0); } 50% { transform: translate3d(10px,-12px,0); } }
@keyframes mhFloat2 { 0%,100% { transform: translate3d(0,0,0); } 50% { transform: translate3d(-14px,10px,0); } }
@keyframes mhSheen { from { transform: translateX(-130%) skewX(-18deg); } to { transform: translateX(380%) skewX(-18deg); } }
@keyframes mhPulse { 0%,100% { opacity: .35; transform: scale(1); } 50% { opacity: .8; transform: scale(1.5); } }
@keyframes mhRise { 0% { transform: translateY(0) scale(.6); opacity: 0; } 20% { opacity: .8; } 100% { transform: translateY(-90px) scale(1); opacity: 0; } }
@keyframes mhDash { to { stroke-dashoffset: -24; } }
.mh-coin { animation: mhCoin 7s linear infinite; transform-style: preserve-3d; }
.mh-orb1 { animation: mhFloat 9s ease-in-out infinite; }
.mh-orb2 { animation: mhFloat2 11s ease-in-out infinite; }
.mh-sheen { animation: mhSheen 4.2s ease-in-out infinite; }
.mh-pulse { animation: mhPulse 2.6s ease-in-out infinite; }
.mh-rise { animation: mhRise 5s ease-in infinite; }
.mh-dash { animation: mhDash 1.2s linear infinite; }
.mh-root > * { flex-shrink: 0; }
.mh-input::placeholder { opacity: .5; }
@media (prefers-reduced-motion: reduce) { .mh-coin, .mh-orb1, .mh-orb2, .mh-sheen, .mh-pulse, .mh-rise, .mh-dash { animation: none !important; } }
`;

/* ------------------------------------------------------------------ data */

function useMoneyModel(state) {
  return useMemo(() => {
    const now = new Date();
    const today = isoOf(now);
    const hist = state.moneyHistory || {};
    const entries = Array.isArray(state.moneyEntries) ? state.moneyEntries : [];
    const earnLife = state.totalEarnLife || 0;
    const spendLife = state.totalSpendLife || 0;
    const balance = earnLife - spendLife;

    // daily series, 365 days
    const days = [];
    for (let i = 364; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const iso = isoOf(d);
      const r = hist[iso] || {};
      const earn = r.earn || 0, spend = r.spend || 0;
      days.push({ iso, date: d, dow: (d.getDay() + 6) % 7, label: `${d.getDate()} ${MONTHS[d.getMonth()]}`, earn, spend, net: earn - spend });
    }
    // running balance ending at the true lifetime balance
    let run = balance;
    for (let i = days.length - 1; i >= 0; i--) { days[i].bal = run; run -= days[i].net; }

    const sum = (arr, k) => arr.reduce((s, x) => s + x[k], 0);
    const monthKey = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`;
    const thisKey = monthKey(now);
    const prevD = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const prevKey = monthKey(prevD);
    const inMonth = (k) => days.filter((d) => d.iso.startsWith(k));
    const mNow = inMonth(thisKey), mPrev = inMonth(prevKey);
    const monthEarn = sum(mNow, "earn"), monthSpend = sum(mNow, "spend");
    const prevEarn = sum(mPrev, "earn"), prevSpend = sum(mPrev, "spend");
    const saved = monthEarn - monthSpend, prevSaved = prevEarn - prevSpend;
    const saveRate = monthEarn > 0 ? Math.max(0, Math.min(100, Math.round((saved / monthEarn) * 100))) : 0;
    const delta = (a, b) => (b > 0 ? Math.round(((a - b) / b) * 100) : a > 0 ? 100 : 0);

    // monthly series — last 12 calendar months
    const months = [];
    for (let i = 11; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const k = monthKey(d);
      const ds = days.filter((x) => x.iso.startsWith(k));
      months.push({ key: k, label: MONTHS[d.getMonth()], earn: sum(ds, "earn"), spend: sum(ds, "spend") });
    }

    // today
    const todayRec = days[days.length - 1];

    // categories (all time + this month)
    const catMap = {};
    entries.forEach((e) => { if (e.type === "spend") { const k = e.category || "other"; catMap[k] = (catMap[k] || 0) + (e.amount || 0); } });
    const cats = CATS.map((c) => ({ ...c, total: catMap[c.key] || 0 })).filter((c) => c.total > 0).sort((a, b) => b.total - a.total);
    const catTotal = cats.reduce((s, c) => s + c.total, 0);

    // weekday spend (last 90 days)
    const last90 = days.slice(-90);
    const wSum = Array(7).fill(0), wCnt = Array(7).fill(0);
    last90.forEach((d) => { wSum[d.dow] += d.spend; wCnt[d.dow] += 1; });
    const weekday = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((n, i) => ({ day: n, v: wCnt[i] ? Math.round(wSum[i] / wCnt[i]) : 0 }));

    // heat calendar: last 12 weeks, columns = weeks
    const heatDays = days.slice(-84);
    const spends = heatDays.map((d) => d.spend).filter((v) => v > 0).sort((a, b) => a - b);
    const q = (p) => (spends.length ? spends[Math.min(spends.length - 1, Math.floor(spends.length * p))] : 0);
    const t1 = q(0.5), t2 = q(0.8);

    // insights
    const spendDays = days.slice(-30);
    const avgDaily = Math.round(sum(spendDays, "spend") / 30);
    let noSpendRun = 0;
    for (let i = days.length - 1; i >= 0; i--) { if (days[i].spend === 0) noSpendRun++; else break; }
    const noSpend30 = spendDays.filter((d) => d.spend === 0).length;
    const biggest = entries.filter((e) => e.type === "spend").reduce((b, e) => ((e.amount || 0) > (b?.amount || 0) ? e : b), null);
    const bestEarnDay = days.slice(-90).reduce((b, d) => (d.earn > (b?.earn || 0) ? d : b), null);
    const dom = now.getDate();
    const dim = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const projected = dom ? Math.round((monthSpend / dom) * dim) : 0;
    const limit = Number(state.moneyMonthlyLimit) || 0;

    return {
      today, days, months, balance, earnLife, spendLife, monthEarn, monthSpend, saved, saveRate,
      dEarn: delta(monthEarn, prevEarn), dSpend: delta(monthSpend, prevSpend), dSaved: delta(saved, Math.max(prevSaved, 0)),
      prevEarn, prevSpend, prevSaved, todayRec, cats, catTotal, weekday, heatDays, t1, t2,
      avgDaily, noSpendRun, noSpend30, biggest, bestEarnDay, projected, limit, entries,
    };
  }, [state.moneyHistory, state.moneyEntries, state.totalEarnLife, state.totalSpendLife, state.moneyMonthlyLimit]);
}

/* ---------------------------------------------------------------- pieces */

function Money({ value, reduce, prefix = "₹", signed = false }) {
  const v = useCountUp(Math.abs(value), { reduce });
  const sign = value < 0 ? "−" : signed && value > 0 ? "+" : "";
  return <>{sign}{prefix}{Number(v).toLocaleString("en-IN")}</>;
}

function Chip({ pct, good = true }) {
  const up = pct >= 0;
  const ok = good ? up : !up;
  return (
    <motion.span
      initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 420, damping: 18, delay: 0.6 }}
      style={{ display: "inline-flex", alignItems: "center", gap: 2, padding: "2px 7px", borderRadius: 999, fontSize: 9.5, fontWeight: 900, background: ok ? "#c9f2a0" : "#ffb4a8", color: ok ? "#1d4a05" : "#7a1408" }}
    >
      {up ? <ArrowUpRight size={10} /> : <ArrowDownRight size={10} />}{Math.abs(pct)}%
    </motion.span>
  );
}

function Card({ panelStyle, children, style, delay = 0, title, sub, right, dark, accent = ACC }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 18, scale: 0.985 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.55, ease: EASE, delay }}
      whileHover={{ y: -2 }}
      style={{
        ...(dark ? { background: dark, color: "#fff", boxShadow: "0 14px 34px rgba(5,10,40,0.35), inset 0 1px 0 rgba(255,255,255,0.12)" } : { ...panelStyle, color: INK }),
        borderRadius: 18, position: "relative", overflow: "hidden", minWidth: 0, padding: 12, ...style,
      }}
    >
      {!dark && <span aria-hidden style={{ position: "absolute", left: 0, right: 0, top: 0, height: 2, background: `linear-gradient(90deg, transparent, ${accent}, transparent)`, opacity: 0.8 }} />}
      {(title || right) && (
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 8, flexWrap: "wrap" }}>
          <div>
            <div style={{ fontSize: 12.5, fontWeight: 800, letterSpacing: -0.2 }}>{title}</div>
            {sub ? <div style={{ fontSize: 9.5, opacity: 0.6, marginTop: 1 }}>{sub}</div> : null}
          </div>
          {right}
        </div>
      )}
      {children}
    </motion.div>
  );
}

function Pills({ items, value, onChange, id, dark }) {
  return (
    <LayoutGroup id={id}>
      <div style={{ display: "inline-flex", gap: 2, padding: 2, borderRadius: 999, background: dark ? "rgba(255,255,255,0.1)" : "rgba(37,36,34,0.08)" }}>
        {items.map((it) => {
          const on = it.id === value;
          return (
            <button key={it.id} type="button" onClick={() => onChange(it.id)}
              style={{ position: "relative", border: 0, background: "transparent", cursor: "pointer", padding: "4px 9px", borderRadius: 999, fontSize: 10, fontWeight: 800, color: on ? (dark ? NAVY : "#fff") : dark ? "#c9d1ff" : INK }}>
              {on && <motion.span layoutId={`p-${id}`} transition={{ type: "spring", stiffness: 420, damping: 32 }} style={{ position: "absolute", inset: 0, borderRadius: 999, background: dark ? "#fff" : INK }} />}
              <span style={{ position: "relative", zIndex: 1 }}>{it.label}</span>
            </button>
          );
        })}
      </div>
    </LayoutGroup>
  );
}

function Spark({ values, color = "#7ef0b5", w = 120, h = 34 }) {
  if (values.length < 2) return null;
  const mn = Math.min(...values), mx = Math.max(...values), rg = mx - mn || 1;
  const pts = values.map((v, i) => [(i / (values.length - 1)) * w, h - 4 - ((v - mn) / rg) * (h - 8)]);
  const d = smoothPath(pts);
  return (
    <svg width={w} height={h} style={{ overflow: "visible", display: "block" }} aria-hidden>
      <motion.path d={`${d} L${w} ${h} L0 ${h} Z`} fill={color} opacity={0.12} initial={{ opacity: 0 }} animate={{ opacity: 0.16 }} transition={{ delay: 0.8 }} />
      <motion.path d={d} fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.3, ease: EASE, delay: 0.3 }} />
      <circle cx={pts[pts.length - 1][0]} cy={pts[pts.length - 1][1]} r={3} fill={color} className="mh-pulse" />
    </svg>
  );
}

function smoothPath(pts) {
  if (pts.length < 2) return "";
  let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return d;
}

/* ------------------------------------------------------------------ hero */

function BalanceCard({ m, reduce, onAdd }) {
  const series = m.days.slice(-30).map((d) => d.bal);
  const spark = series.length ? series : [0, 0];
  return (
    <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: EASE }} style={{ minWidth: 0 }}>
      <Tilt max={7} style={{ borderRadius: 20 }}>
        <div style={{ position: "relative", overflow: "hidden", borderRadius: 20, padding: 14, minHeight: 168, color: "#fff", background: `radial-gradient(120% 120% at 100% 0%, ${GREEN_D2} 0%, ${GREEN_D} 55%, #06241a 100%)`, boxShadow: "0 16px 38px rgba(4,30,20,0.45), inset 0 1px 0 rgba(255,255,255,0.18)" }}>
          <span className="mh-orb1" aria-hidden style={{ position: "absolute", right: -30, top: -36, width: 130, height: 130, borderRadius: "50%", background: "radial-gradient(circle, rgba(126,240,181,0.45), transparent 65%)" }} />
          <span className="mh-orb2" aria-hidden style={{ position: "absolute", left: -40, bottom: -50, width: 140, height: 140, borderRadius: "50%", background: "radial-gradient(circle, rgba(255,209,102,0.22), transparent 65%)" }} />
          <svg aria-hidden width="100%" height="100%" viewBox="0 0 300 170" preserveAspectRatio="none" style={{ position: "absolute", inset: 0, opacity: 0.25 }}>
            <path d="M-10 120 C 70 40, 150 190, 320 60" fill="none" stroke="#7ef0b5" strokeWidth="1" strokeDasharray="4 6" className="mh-dash" />
          </svg>
          <span className="mh-sheen" aria-hidden style={{ position: "absolute", top: 0, bottom: 0, width: "22%", background: "linear-gradient(100deg, transparent, rgba(255,255,255,0.18), transparent)", pointerEvents: "none" }} />
          {!reduce && Array.from({ length: 5 }).map((_, i) => (
            <i key={i} className="mh-rise" aria-hidden style={{ position: "absolute", bottom: 10, left: `${58 + i * 7}%`, width: 5, height: 5, borderRadius: "50%", background: "#ffd166", animationDelay: `${i * 1}s` }} />
          ))}

          <div style={{ position: "relative", transform: "translateZ(30px)" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <span style={{ fontSize: 10.5, fontWeight: 800, letterSpacing: 0.8, opacity: 0.75, textTransform: "uppercase", display: "inline-flex", alignItems: "center", gap: 5 }}><Wallet size={12} /> Total balance</span>
              <span style={{ fontSize: 9, fontWeight: 800, padding: "2px 8px", borderRadius: 999, background: "rgba(255,255,255,0.14)", display: "inline-flex", alignItems: "center", gap: 4 }}><ShieldCheck size={10} /> life</span>
            </div>
            <div style={{ fontSize: 30, fontWeight: 900, letterSpacing: -1.2, lineHeight: 1.1, marginTop: 6, textShadow: "0 4px 18px rgba(0,0,0,0.35)" }}>
              <Money value={m.balance} reduce={reduce} />
            </div>
            <div style={{ fontSize: 10, opacity: 0.7, marginTop: 2 }}>Earned {inr(m.earnLife)} · Spent {inr(m.spendLife)}</div>
            <div style={{ marginTop: 8 }}><Spark values={spark} w={150} h={34} /></div>
            {onAdd && <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
              <motion.button type="button" whileHover={{ y: -2 }} whileTap={{ scale: 0.94 }} onClick={() => onAdd("earn")}
                style={{ border: 0, cursor: "pointer", padding: "6px 11px", borderRadius: 999, fontSize: 10.5, fontWeight: 900, background: "#c9f2a0", color: "#14400a", display: "inline-flex", alignItems: "center", gap: 4 }}><ArrowUpRight size={12} />Earn</motion.button>
              <motion.button type="button" whileHover={{ y: -2 }} whileTap={{ scale: 0.94 }} onClick={() => onAdd("spend")}
                style={{ border: "1px solid rgba(255,255,255,0.3)", cursor: "pointer", padding: "6px 11px", borderRadius: 999, fontSize: 10.5, fontWeight: 900, background: "rgba(255,255,255,0.1)", color: "#fff", display: "inline-flex", alignItems: "center", gap: 4 }}><ArrowDownRight size={12} />Spend</motion.button>
            </div>}
          </div>

          {/* 3D spinning coin */}
          <div aria-hidden style={{ position: "absolute", right: 16, top: 38, width: 62, height: 62, perspective: 400, transform: "translateZ(50px)" }}>
            <div className="mh-coin" style={{ width: "100%", height: "100%", position: "relative" }}>
              {[0, 180].map((r) => (
                <div key={r} style={{ position: "absolute", inset: 0, borderRadius: "50%", backfaceVisibility: "hidden", transform: `rotateY(${r}deg)`, background: "radial-gradient(circle at 30% 28%, #fff3b0, #ffc43d 45%, #b97a08 100%)", boxShadow: "inset 0 0 0 3px rgba(255,255,255,0.35), inset 0 -6px 12px rgba(120,60,0,0.35), 0 8px 18px rgba(0,0,0,0.35)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 26, fontWeight: 900, color: "#8a5200" }}>₹</div>
              ))}
            </div>
          </div>
        </div>
      </Tilt>
    </motion.div>
  );
}

function Kpi({ label, value, chip, hint, icon: Icon, color, delay, panelStyle, reduce, children }) {
  return (
    <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: EASE, delay }} style={{ minWidth: 0 }}>
      <Tilt max={6} style={{ borderRadius: 18, height: "auto" }}>
        <div style={{ ...panelStyle, color: INK, borderRadius: 18, padding: "11px 13px", position: "relative", overflow: "hidden" }}>
          <span aria-hidden style={{ position: "absolute", right: -16, top: -16, width: 64, height: 64, borderRadius: "50%", background: `${color}26` }} />
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", transform: "translateZ(20px)" }}>
            <span style={{ fontSize: 11, fontWeight: 800 }}>{label}</span>
            <motion.span animate={reduce ? undefined : { y: [0, -2, 0] }} transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut", delay }} style={{ color, display: "inline-flex" }}><Icon size={14} /></motion.span>
          </div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6, transform: "translateZ(28px)", marginTop: 3 }}>
            <div style={{ fontSize: 22, fontWeight: 900, letterSpacing: -0.8, lineHeight: 1.15 }}>{value}</div>
            {children}
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 5, fontSize: 9.5, opacity: 0.85 }}>
            {chip}<span style={{ opacity: 0.65 }}>{hint}</span>
          </div>
        </div>
      </Tilt>
    </motion.div>
  );
}

/* -------------------------------------------------------------- overview */

function Overview({ m, reduce }) {
  const [range, setRange] = useState(30);
  const [metric, setMetric] = useState("bal");
  const [hover, setHover] = useState(null);
  const svgRef = useRef(null);
  const W = 560, H = 168, PX = 30, PT = 14, PB = 22;

  const data = useMemo(() => m.days.slice(-range).map((d) => ({ ...d, v: metric === "bal" ? d.bal : metric === "earn" ? d.earn : d.spend })), [m.days, range, metric]);
  const { pts, lo, hi, d, area } = useMemo(() => {
    const vals = data.map((x) => x.v);
    let lo = Math.min(0, ...vals), hi = Math.max(...vals, 1);
    if (metric === "bal") { lo = Math.min(...vals); hi = Math.max(...vals); if (hi === lo) { hi += 1; lo -= 1; } }
    const pad = (hi - lo) * 0.12;
    const mn = lo - (metric === "bal" ? pad : 0), mx = hi + pad;
    const pts = data.map((x, i) => [PX + (i / Math.max(1, data.length - 1)) * (W - PX - 8), PT + (1 - (x.v - mn) / (mx - mn || 1)) * (H - PT - PB)]);
    const d = smoothPath(pts);
    const area = pts.length ? `${d} L${pts[pts.length - 1][0]} ${H - PB} L${pts[0][0]} ${H - PB} Z` : "";
    return { pts, lo: mn, hi: mx, d, area };
  }, [data, metric]);

  const onMove = (e) => {
    const r = svgRef.current?.getBoundingClientRect();
    if (!r || !pts.length) return;
    const x = ((e.clientX - r.left) / r.width) * W;
    let best = 0, bd = Infinity;
    pts.forEach((p, i) => { const dd = Math.abs(p[0] - x); if (dd < bd) { bd = dd; best = i; } });
    setHover(best);
  };
  const h = hover != null ? { p: pts[hover], row: data[hover] } : null;
  const ticks = [0, 0.5, 1].map((t) => ({ y: PT + t * (H - PT - PB), v: hi - t * (hi - lo) }));
  const color = metric === "spend" ? "#ff9d8a" : metric === "earn" ? "#8ff0b8" : "#c8d2ff";

  return (
    <Card dark={`radial-gradient(120% 130% at 0% 0%, ${NAVY2} 0%, ${NAVY} 70%)`} delay={0.15} style={{ padding: 12 }}
      title="Overview" sub={metric === "bal" ? "Running balance" : metric === "earn" ? "Daily earnings" : "Daily spending"}
      right={
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          <Pills id="ov-m" dark value={metric} onChange={setMetric} items={[{ id: "bal", label: "Net" }, { id: "earn", label: "Earned" }, { id: "spend", label: "Spent" }]} />
          <Pills id="ov-r" dark value={range} onChange={setRange} items={[{ id: 7, label: "Week" }, { id: 30, label: "Month" }, { id: 90, label: "90D" }]} />
        </div>
      }
    >
      <div style={{ position: "relative" }} onMouseMove={onMove} onMouseLeave={() => setHover(null)}>
        <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: "auto", display: "block", overflow: "visible" }}>
          <defs>
            <linearGradient id="mhOvA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={color} stopOpacity="0.4" /><stop offset="1" stopColor={color} stopOpacity="0" /></linearGradient>
            <filter id="mhGlow"><feGaussianBlur stdDeviation="3" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
          </defs>
          {ticks.map((t, i) => (
            <g key={i}>
              <line x1={PX} x2={W - 4} y1={t.y} y2={t.y} stroke="rgba(255,255,255,0.1)" strokeDasharray="2 5" />
              <text x={PX - 5} y={t.y + 3} textAnchor="end" fontSize="8.5" fill="rgba(200,210,255,0.7)">{short(t.v)}</text>
            </g>
          ))}
          <motion.path key={`a${range}${metric}`} d={area} fill="url(#mhOvA)" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.9, delay: 0.3 }} />
          <motion.path key={`l${range}${metric}`} d={d} fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round" filter="url(#mhGlow)" initial={{ pathLength: reduce ? 1 : 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.1, ease: EASE }} />
          {data.map((x, i) => (i % Math.ceil(data.length / 7) === 0 ? <text key={x.iso} x={pts[i]?.[0]} y={H - 6} textAnchor="middle" fontSize="8.5" fill="rgba(200,210,255,0.65)">{x.label}</text> : null))}
          {h && (
            <g>
              <line x1={h.p[0]} x2={h.p[0]} y1={PT} y2={H - PB} stroke="#fff" strokeDasharray="3 4" opacity="0.8" />
              <circle cx={h.p[0]} cy={h.p[1]} r={9} fill={color} opacity="0.25" className="mh-pulse" />
              <circle cx={h.p[0]} cy={h.p[1]} r={4.5} fill={NAVY} stroke="#fff" strokeWidth={2} />
            </g>
          )}
        </svg>
        <AnimatePresence>
          {h && (
            <motion.div initial={{ opacity: 0, y: 4, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.12 }}
              style={{ position: "absolute", left: `${(h.p[0] / W) * 100}%`, top: `${(h.p[1] / H) * 100}%`, transform: "translate(-50%, -135%)", pointerEvents: "none", padding: "4px 9px", borderRadius: 9, background: "#fff", color: NAVY, fontSize: 10.5, fontWeight: 900, whiteSpace: "nowrap", boxShadow: "0 8px 20px rgba(0,0,0,0.35)" }}>
              {inr(h.row.v)}
              <span style={{ marginLeft: 6, fontWeight: 800, color: h.row.net >= 0 ? "#1b8a4e" : "#c0392b" }}>{h.row.net >= 0 ? "+" : "−"}{short(Math.abs(h.row.net))}</span>
              <div style={{ fontSize: 8.5, fontWeight: 700, opacity: 0.55 }}>{h.row.label}</div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </Card>
  );
}

/* --------------------------------------------------------------- quick add */

function QuickAdd({ state, update, onOpenMoneyModal, onImageFile, panelStyle, mode, setMode }) {
  const [drag, setDrag] = useState(false);
  const fileRef = useRef(null);
  const field = mode === "earn" ? "earnToday" : "spendToday";
  const amount = state[field] ?? "";
  const mood = state.moodLog?.[isoOf(new Date())];
  const accent = mode === "earn" ? GREEN : ROSE;
  const setAmt = (v) => update((s) => { s[field] = v; return s; });
  const bump = (n) => setAmt(String((parseFloat(amount) || 0) + n));
  const setNotes = (val) => update((s) => {
    s.notes = val;
    const day = isoOf(new Date());
    const cur = s.dailyLogs?.[day] || {};
    s.dailyLogs = { ...(s.dailyLogs || {}), [day]: { ...cur, notes: val } };
    return s;
  });
  const setMood = (mo) => update((s) => { s.moodLog = { ...(s.moodLog || {}), [isoOf(new Date())]: mo }; return s; });
  const ok = parseFloat(amount) > 0;

  return (
    <Card panelStyle={panelStyle} delay={0.2} accent={accent} title="Quick add" sub="Saves to today's log"
      right={
        <LayoutGroup id="qa">
          <div style={{ display: "inline-flex", padding: 2, borderRadius: 999, background: "rgba(37,36,34,0.08)" }}>
            {[["earn", "Earn", GREEN], ["spend", "Spend", ROSE]].map(([id, label, c]) => (
              <button key={id} type="button" onClick={() => setMode(id)} style={{ position: "relative", border: 0, background: "transparent", cursor: "pointer", padding: "4px 11px", fontSize: 10.5, fontWeight: 900, borderRadius: 999, color: mode === id ? "#fff" : INK }}>
                {mode === id && <motion.span layoutId="qa-p" transition={{ type: "spring", stiffness: 420, damping: 30 }} style={{ position: "absolute", inset: 0, borderRadius: 999, background: c }} />}
                <span style={{ position: "relative", zIndex: 1 }}>{label}</span>
              </button>
            ))}
          </div>
        </LayoutGroup>
      }
    >
      <motion.div key={mode} initial={{ opacity: 0, x: mode === "earn" ? -10 : 10 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.25 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "6px 10px", borderRadius: 14, background: "rgba(255,255,255,0.55)", border: `1.5px solid ${accent}55`, boxShadow: `0 0 0 3px ${accent}14` }}>
          <span style={{ fontSize: 18, fontWeight: 900, color: accent }}>₹</span>
          <input id="mh-amt" className="mh-input" type="number" inputMode="decimal" placeholder="0" value={amount}
            onChange={(e) => setAmt(e.target.value)} onKeyDown={(e) => e.key === "Enter" && ok && onOpenMoneyModal(mode)}
            style={{ flex: 1, minWidth: 0, border: 0, outline: "none", background: "transparent", fontSize: 20, fontWeight: 900, color: INK, letterSpacing: -0.6 }} />
          <motion.button type="button" whileHover={ok ? { scale: 1.06 } : undefined} whileTap={ok ? { scale: 0.92 } : undefined} onClick={() => ok && onOpenMoneyModal(mode)} disabled={!ok}
            style={{ border: 0, cursor: ok ? "pointer" : "not-allowed", opacity: ok ? 1 : 0.4, padding: "7px 13px", borderRadius: 999, background: accent, color: "#fff", fontSize: 11, fontWeight: 900, display: "inline-flex", alignItems: "center", gap: 4, boxShadow: ok ? `0 6px 16px ${accent}66` : "none" }}>
            <Plus size={12} />Add
          </motion.button>
        </div>
        <div style={{ display: "flex", gap: 5, marginTop: 6, flexWrap: "wrap" }}>
          {[50, 100, 500, 1000].map((n) => (
            <motion.button key={n} type="button" whileHover={{ y: -2 }} whileTap={{ scale: 0.9 }} onClick={() => bump(n)}
              style={{ border: "1px solid rgba(37,36,34,0.15)", background: "rgba(255,255,255,0.5)", color: INK, borderRadius: 999, padding: "2px 9px", fontSize: 10, fontWeight: 800, cursor: "pointer" }}>+{n}</motion.button>
          ))}
          {ok && <motion.button type="button" initial={{ opacity: 0 }} animate={{ opacity: 1 }} onClick={() => setAmt("")} style={{ border: 0, background: "transparent", color: INK, opacity: 0.6, fontSize: 10, fontWeight: 800, cursor: "pointer" }}>clear</motion.button>}
        </div>
      </motion.div>

      <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
        <textarea value={state.notes || ""} onChange={(e) => setNotes(e.target.value)} placeholder="Notes for today…"
          className="mh-input"
          style={{ flex: 1, minWidth: 0, height: 56, resize: "none", borderRadius: 12, border: "1px solid rgba(37,36,34,0.15)", background: "rgba(255,255,255,0.5)", padding: 7, fontSize: 10.5, color: INK, outline: "none" }} />
        <motion.div
          whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.96 }}
          onClick={() => fileRef.current?.click()}
          onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
          onDrop={(e) => { e.preventDefault(); setDrag(false); const f = e.dataTransfer.files?.[0]; if (f) onImageFile(f); }}
          style={{ width: 56, height: 56, borderRadius: 12, cursor: "pointer", overflow: "hidden", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 2, border: `1.5px dashed ${drag ? accent : "rgba(37,36,34,0.3)"}`, background: drag ? `${accent}22` : "rgba(255,255,255,0.4)", color: INK, fontSize: 8, fontWeight: 800 }}>
          {state.uploadedImage ? <img src={state.uploadedImage} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <><ImagePlus size={16} />Photo</>}
        </motion.div>
        <input ref={fileRef} type="file" accept="image/*" style={{ display: "none" }} onChange={(e) => { const f = e.target.files?.[0]; if (f) onImageFile(f); e.target.value = ""; }} />
      </div>

      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 8, paddingTop: 7, borderTop: "1px solid rgba(37,36,34,0.1)" }}>
        <span style={{ fontSize: 10.5, fontWeight: 800 }}>Today's mood</span>
        <div style={{ display: "flex", gap: 5 }}>
          {[["happy", Smile, "#2fa36b"], ["neutral", Meh, "#f4a261"], ["sad", Frown, "#e0556b"]].map(([id, Ico, c]) => (
            <motion.button key={id} type="button" whileHover={{ y: -2, rotate: -6 }} whileTap={{ scale: 0.85 }} onClick={() => setMood(id)} title={id}
              animate={mood === id ? { scale: [1, 1.2, 1] } : { scale: 1 }}
              style={{ width: 26, height: 26, borderRadius: "50%", cursor: "pointer", display: "inline-flex", alignItems: "center", justifyContent: "center", border: `1.5px solid ${mood === id ? c : "rgba(37,36,34,0.2)"}`, background: mood === id ? c : "rgba(255,255,255,0.5)", color: mood === id ? "#fff" : INK }}>
              <Ico size={15} />
            </motion.button>
          ))}
        </div>
      </div>
    </Card>
  );
}

/* ------------------------------------------------------------ chart cards */

function ProfitLoss({ m, panelStyle, reduce }) {
  const [n, setN] = useState(12);
  const [hot, setHot] = useState(null);
  const rows = m.months.slice(-n);
  const mx = niceMax(Math.max(...rows.map((r) => r.earn + r.spend), 1));
  const H = 130;
  return (
    <Card panelStyle={panelStyle} delay={0.25} title="Profit and loss" sub={hot != null ? `${rows[hot].label}: earned ${inr(rows[hot].earn)}, spent ${inr(rows[hot].spend)}` : "Monthly earned vs spent"}
      right={
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <span style={{ display: "inline-flex", gap: 8, fontSize: 9.5, fontWeight: 700 }}>
            <span><i style={{ display: "inline-block", width: 8, height: 8, borderRadius: 3, background: LIGHT_BAR, marginRight: 3 }} />Earned</span>
            <span><i style={{ display: "inline-block", width: 8, height: 8, borderRadius: 3, background: DARK_BAR, marginRight: 3 }} />Spent</span>
          </span>
          <Pills id="pl" value={n} onChange={setN} items={[{ id: 6, label: "6M" }, { id: 12, label: "12M" }]} />
        </div>
      }>
      <div style={{ display: "flex", gap: 6 }}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", height: H, fontSize: 8.5, opacity: 0.55, textAlign: "right", width: 26 }}>
          {[1, 0.75, 0.5, 0.25, 0].map((t) => <span key={t}>{short(mx * t)}</span>)}
        </div>
        <div style={{ flex: 1, position: "relative", height: H + 16 }}>
          {[0, 0.25, 0.5, 0.75, 1].map((t) => <span key={t} aria-hidden style={{ position: "absolute", left: 0, right: 0, top: t * H + 4, borderTop: "1px dashed rgba(37,36,34,0.12)" }} />)}
          <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "flex-end", justifyContent: "space-around", gap: 4, paddingBottom: 16, paddingTop: 4 }}>
            {rows.map((r, i) => {
              const sh = (r.spend / mx) * H, eh = (r.earn / mx) * H;
              return (
                <div key={r.key} onMouseEnter={() => setHot(i)} onMouseLeave={() => setHot(null)} style={{ flex: 1, maxWidth: 30, display: "flex", flexDirection: "column", justifyContent: "flex-end", height: "100%", opacity: hot == null || hot === i ? 1 : 0.45, transition: "opacity .2s" }}>
                  <motion.div initial={{ height: reduce ? eh : 0 }} animate={{ height: eh }} transition={{ duration: 0.9, ease: EASE, delay: 0.3 + i * 0.04 }}
                    style={{ borderRadius: "8px 8px 3px 3px", background: `repeating-linear-gradient(135deg, #dcdcdc 0 3px, #c4c4c4 3px 6px)`, marginBottom: 2 }} />
                  <motion.div initial={{ height: reduce ? sh : 0 }} animate={{ height: sh }} transition={{ duration: 0.9, ease: EASE, delay: 0.4 + i * 0.04 }}
                    style={{ borderRadius: "3px 3px 8px 8px", background: `linear-gradient(180deg, #3a3a3a, ${DARK_BAR})` }} />
                </div>
              );
            })}
          </div>
          <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, display: "flex", justifyContent: "space-around", fontSize: 9, opacity: 0.6, gap: 4 }}>
            {rows.map((r) => <span key={r.key} style={{ flex: 1, maxWidth: 30, textAlign: "center" }}>{r.label}</span>)}
          </div>
        </div>
      </div>
    </Card>
  );
}

function Butterfly({ m, panelStyle, reduce }) {
  const rows = m.months.slice(-8);
  const mx = Math.max(...rows.map((r) => Math.max(r.earn, r.spend)), 1);
  return (
    <Card panelStyle={panelStyle} delay={0.3} title="Income vs expenses" sub="Last 8 months"
      right={<span style={{ display: "inline-flex", gap: 8, fontSize: 9.5, fontWeight: 700 }}>
        <span><i style={{ display: "inline-block", width: 8, height: 8, borderRadius: 3, background: LIGHT_BAR, marginRight: 3 }} />Income</span>
        <span><i style={{ display: "inline-block", width: 8, height: 8, borderRadius: 3, background: DARK_BAR, marginRight: 3 }} />Expenses</span></span>}>
      <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
        {rows.map((r, i) => (
          <div key={r.key} style={{ display: "grid", gridTemplateColumns: "1fr 28px 1fr", alignItems: "center", gap: 4 }} title={`${r.label}: income ${inr(r.earn)}, expenses ${inr(r.spend)}`}>
            <div style={{ display: "flex", justifyContent: "flex-end" }}>
              <motion.div initial={{ width: reduce ? `${(r.earn / mx) * 100}%` : 0 }} animate={{ width: `${(r.earn / mx) * 100}%` }} transition={{ duration: 0.9, ease: EASE, delay: 0.3 + i * 0.05 }}
                style={{ height: 10, borderRadius: 99, background: "linear-gradient(90deg, #e6e6e6, #bdbdbd)", minWidth: r.earn ? 4 : 0 }} />
            </div>
            <span style={{ fontSize: 9, fontWeight: 800, textAlign: "center", opacity: 0.6 }}>{r.label}</span>
            <div>
              <motion.div initial={{ width: reduce ? `${(r.spend / mx) * 100}%` : 0 }} animate={{ width: `${(r.spend / mx) * 100}%` }} transition={{ duration: 0.9, ease: EASE, delay: 0.35 + i * 0.05 }}
                style={{ height: 10, borderRadius: 99, background: "linear-gradient(90deg, #4a4a4a, #1c1c1c)", minWidth: r.spend ? 4 : 0 }} />
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}

function HeatCalendar({ m, panelStyle, reduce }) {
  const cols = 12;
  const cells = m.heatDays;
  const [hot, setHot] = useState(null);
  const tone = (v) => (v <= 0 ? "linear-gradient(145deg,#efefef,#d9d9d9)" : v <= m.t1 ? "linear-gradient(145deg,#c8c8c8,#a9a9a9)" : v <= m.t2 ? "linear-gradient(145deg,#6d6d6d,#4a4a4a)" : "linear-gradient(145deg,#2a2a2a,#050505)");
  const total = cells.reduce((s, c) => s + c.spend, 0);
  return (
    <Card panelStyle={panelStyle} delay={0.35} title="Spending overview" sub={hot != null ? `${cells[hot].label}: ${inr(cells[hot].spend)}` : "Last 12 weeks, darker is heavier"}
      right={<span style={{ display: "inline-flex", gap: 7, fontSize: 9, fontWeight: 700, alignItems: "center" }}>
        {[["#d9d9d9", "none"], ["#a9a9a9", `≤${short(m.t1)}`], ["#4a4a4a", `≤${short(m.t2)}`], ["#050505", `>${short(m.t2)}`]].map(([c, l]) => (
          <span key={l}><i style={{ display: "inline-block", width: 8, height: 8, borderRadius: 3, background: c, marginRight: 3 }} />{l}</span>))}</span>}>
      <div style={{ fontSize: 20, fontWeight: 900, letterSpacing: -0.6, marginBottom: 6 }}><Money value={total} reduce={reduce} /></div>
      <div style={{ display: "grid", gridTemplateRows: "repeat(7, 1fr)", gridAutoFlow: "column", gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: 3 }}>
        {cells.map((c, i) => (
          <motion.div key={c.iso} onMouseEnter={() => setHot(i)} onMouseLeave={() => setHot(null)}
            initial={{ opacity: 0, scale: 0.3 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: reduce ? 0 : 0.3 + (i % 12) * 0.025 + Math.floor(i / 12) * 0.01, type: "spring", stiffness: 380, damping: 18 }}
            whileHover={{ scale: 1.25, zIndex: 2 }}
            style={{ aspectRatio: "1", borderRadius: 6, background: tone(c.spend), boxShadow: c.iso === m.today ? `0 0 0 2px ${ACC}` : "inset 0 1px 0 rgba(255,255,255,0.4)", minHeight: 12 }} />
        ))}
      </div>
    </Card>
  );
}

function Donut({ m, panelStyle, reduce }) {
  const size = 96, stroke = 14, r = (size - stroke) / 2, c = 2 * Math.PI * r;
  let acc = 0;
  return (
    <Card panelStyle={panelStyle} delay={0.4} title="Spend by category" sub="All time" accent={ROSE}>
      {m.cats.length === 0 ? (
        <div style={{ fontSize: 10.5, opacity: 0.6, padding: "18px 0", textAlign: "center" }}>No spending logged yet. Pick a category when you add an expense.</div>
      ) : (
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ position: "relative", width: size, height: size, flexShrink: 0 }}>
            <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
              <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={TRACK} strokeWidth={stroke} />
              {m.cats.map((k, i) => {
                const len = (k.total / m.catTotal) * c;
                const off = acc; acc += len;
                return (
                  <motion.circle key={k.key} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={k.color} strokeWidth={stroke} strokeLinecap="butt"
                    strokeDasharray={`${Math.max(0, len - 2)} ${c}`} strokeDashoffset={-off}
                    initial={{ opacity: 0, strokeWidth: 0 }} animate={{ opacity: 1, strokeWidth: stroke }} transition={{ delay: reduce ? 0 : 0.4 + i * 0.1, duration: 0.6 }} />
                );
              })}
            </svg>
            <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", lineHeight: 1.1 }}>
              <span style={{ fontSize: 13, fontWeight: 900 }}>{short(m.catTotal)}</span><span style={{ fontSize: 8.5, opacity: 0.6 }}>spent</span>
            </div>
          </div>
          <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 4 }}>
            {m.cats.slice(0, 5).map((k, i) => (
              <motion.div key={k.key} initial={{ opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.5 + i * 0.06 }} style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 10 }}>
                <span style={{ width: 7, height: 7, borderRadius: "50%", background: k.color, flexShrink: 0 }} />
                <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{k.emoji} {k.label}</span>
                <b>{short(k.total)}</b>
                <span style={{ width: 26, textAlign: "right", opacity: 0.55, fontSize: 9 }}>{Math.round((k.total / m.catTotal) * 100)}%</span>
              </motion.div>
            ))}
          </div>
        </div>
      )}
    </Card>
  );
}

function Weekdays({ m, panelStyle, reduce }) {
  const mx = Math.max(...m.weekday.map((w) => w.v), 1);
  const top = m.weekday.reduce((b, w) => (w.v > b.v ? w : b), m.weekday[0]);
  return (
    <Card panelStyle={panelStyle} delay={0.45} title="Spend by weekday" sub={top.v ? `${top.day} is your heaviest day` : "Average of the last 90 days"} accent={BLUE}>
      <div style={{ display: "flex", alignItems: "flex-end", gap: 6, height: 92 }}>
        {m.weekday.map((w, i) => (
          <div key={w.day} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-end", height: "100%", gap: 3 }} title={`${w.day}: ${inr(w.v)} avg`}>
            <span style={{ fontSize: 8.5, fontWeight: 800, opacity: 0.7 }}>{w.v ? short(w.v) : ""}</span>
            <motion.div initial={{ height: reduce ? `${(w.v / mx) * 70}%` : 0 }} animate={{ height: `${Math.max(w.v ? 6 : 3, (w.v / mx) * 70)}%` }} transition={{ duration: 0.8, ease: EASE, delay: 0.4 + i * 0.05 }} whileHover={{ scaleY: 1.06 }}
              style={{ width: "100%", borderRadius: 8, transformOrigin: "bottom", background: w === top && w.v ? `linear-gradient(180deg, ${ACC}, #d98200)` : "linear-gradient(180deg,#4a4a4a,#1c1c1c)" }} />
            <span style={{ fontSize: 9, fontWeight: 700, opacity: 0.6 }}>{w.day}</span>
          </div>
        ))}
      </div>
    </Card>
  );
}

function Insights({ m, panelStyle, reduce }) {
  const items = [
    { icon: Zap, color: ACC, label: "Today", value: `${inr(m.todayRec.earn)} in · ${inr(m.todayRec.spend)} out`, sub: m.todayRec.net >= 0 ? "You are ahead today" : "Spending beats earning today" },
    { icon: Activity, color: BLUE, label: "Avg daily spend", value: inr(m.avgDaily), sub: "last 30 days" },
    { icon: Flame, color: ROSE, label: "No-spend streak", value: `${m.noSpendRun} day${m.noSpendRun === 1 ? "" : "s"}`, sub: `${m.noSpend30} no-spend days in 30` },
    { icon: Crown, color: "#b083f0", label: "Biggest expense", value: m.biggest ? inr(m.biggest.amount) : "None", sub: m.biggest ? `${catOf(m.biggest.category).label} · ${m.biggest.date}` : "Nothing logged" },
    { icon: TrendingUp, color: GREEN, label: "Best earning day", value: m.bestEarnDay && m.bestEarnDay.earn ? inr(m.bestEarnDay.earn) : "None", sub: m.bestEarnDay && m.bestEarnDay.earn ? m.bestEarnDay.label : "last 90 days" },
    { icon: Target, color: "#2bb5a0", label: m.limit ? "Month limit" : "Month-end pace", value: m.limit ? `${Math.min(999, Math.round((m.monthSpend / m.limit) * 100))}% used` : inr(m.projected), sub: m.limit ? `${inr(m.monthSpend)} of ${inr(m.limit)}` : "projected spend this month" },
  ];
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 8 }}>
      {items.map((it, i) => (
        <motion.div key={it.label} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, ease: EASE, delay: 0.3 + i * 0.05 }} whileHover={{ y: -3 }}
          style={{ ...panelStyle, color: INK, borderRadius: 14, padding: "9px 11px", display: "flex", alignItems: "center", gap: 9, minWidth: 0 }}>
          <motion.span animate={reduce ? undefined : { rotate: [0, -8, 8, 0] }} transition={{ duration: 3.2, repeat: Infinity, repeatDelay: 2.5 + i * 0.4 }}
            style={{ width: 30, height: 30, borderRadius: 10, background: `${it.color}22`, color: it.color, display: "inline-flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><it.icon size={15} /></motion.span>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 9.5, fontWeight: 800, opacity: 0.6 }}>{it.label}</div>
            <div style={{ fontSize: 13, fontWeight: 900, letterSpacing: -0.3, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{it.value}</div>
            <div style={{ fontSize: 9, opacity: 0.6, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{it.sub}</div>
          </div>
        </motion.div>
      ))}
    </div>
  );
}

function Recent({ m, panelStyle, onOpenTab }) {
  const rows = m.entries.slice(0, 6);
  return (
    <Card panelStyle={panelStyle} delay={0.5} title="Recent activity" sub={`${m.entries.length} entries logged`}
      right={<button type="button" onClick={() => onOpenTab("money")} style={{ border: 0, background: "transparent", cursor: "pointer", color: INK, fontSize: 10, fontWeight: 900, display: "inline-flex", alignItems: "center" }}>Money Management<ChevronRight size={12} /></button>}>
      {rows.length === 0 ? (
        <div style={{ fontSize: 10.5, opacity: 0.6, padding: "14px 0", textAlign: "center" }}>Nothing logged yet. Use Quick add to record your first entry.</div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
          {rows.map((e, i) => {
            const earn = e.type === "earn", c = catOf(e.category);
            return (
              <motion.div key={e.id || i} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.3 + i * 0.05 }} whileHover={{ x: 3 }}
                style={{ display: "flex", alignItems: "center", gap: 8, padding: "5px 7px", borderRadius: 10, background: "rgba(255,255,255,0.4)" }}>
                {e.image ? <img src={e.image} alt="" style={{ width: 26, height: 26, borderRadius: 8, objectFit: "cover" }} />
                  : <span style={{ width: 26, height: 26, borderRadius: 8, display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 13, background: earn ? `${GREEN}22` : `${c.color}33`, color: GREEN }}>{earn ? <ArrowUpRight size={14} /> : c.emoji}</span>}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 10.5, fontWeight: 800, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{earn ? "Earning" : c.label}{e.note ? ` · ${e.note}` : ""}</div>
                  <div style={{ fontSize: 9, opacity: 0.55 }}>{e.date}</div>
                </div>
                <b style={{ fontSize: 11.5, color: earn ? GREEN : ROSE }}>{earn ? "+" : "−"}{inr(e.amount)}</b>
              </motion.div>
            );
          })}
        </div>
      )}
    </Card>
  );
}

/* --------------------------------------- Money Management tab (shared body) */

function ActivityFeed({ m, panelStyle, onOpenPhoto }) {
  const [f, setF] = useState("all");
  const [cat, setCat] = useState("all");
  const rows = m.entries.filter((e) => (f === "all" || e.type === f) && (cat === "all" || (e.type === "spend" && (e.category || "other") === cat))).slice(0, 40);
  return (
    <Card panelStyle={panelStyle} delay={0.5} title="Activity" sub={`${rows.length} shown of ${m.entries.length}`}
      right={<Pills id="act" value={f} onChange={(v) => { setF(v); if (v === "earn") setCat("all"); }} items={[{ id: "all", label: "All" }, { id: "earn", label: "Earned" }, { id: "spend", label: "Spent" }]} />}>
      {f !== "earn" && m.cats.length > 0 && (
        <div style={{ display: "flex", gap: 4, flexWrap: "wrap", marginBottom: 7 }}>
          {[{ key: "all", label: "All", emoji: "✨" }, ...m.cats].map((c) => (
            <motion.button key={c.key} type="button" whileTap={{ scale: 0.9 }} onClick={() => setCat(c.key)}
              style={{ border: "1px solid rgba(37,36,34,0.15)", cursor: "pointer", padding: "2px 8px", borderRadius: 999, fontSize: 9.5, fontWeight: 800, background: cat === c.key ? INK : "rgba(255,255,255,0.5)", color: cat === c.key ? "#fff" : INK }}>{c.emoji} {c.label}</motion.button>
          ))}
        </div>
      )}
      {rows.length === 0 ? (
        <div style={{ fontSize: 10.5, opacity: 0.6, padding: "14px 0", textAlign: "center" }}>No entries match. Use Add on the Money screen to log one.</div>
      ) : (
        <div className="btl-scroll" style={{ display: "flex", flexDirection: "column", gap: 5, maxHeight: 320, overflowY: "auto" }}>
          <AnimatePresence initial={false}>
            {rows.map((e, i) => {
              const earn = e.type === "earn", c = catOf(e.category);
              return (
                <motion.div key={e.id || i} layout initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} transition={{ delay: Math.min(i, 10) * 0.025 }} whileHover={{ x: 3 }}
                  style={{ display: "flex", alignItems: "center", gap: 8, padding: "5px 7px", borderRadius: 10, background: "rgba(255,255,255,0.4)" }}>
                  {e.image ? <img src={e.image} alt="" onClick={() => onOpenPhoto && onOpenPhoto(e.image)} style={{ width: 28, height: 28, borderRadius: 8, objectFit: "cover", cursor: "zoom-in" }} />
                    : <span style={{ width: 28, height: 28, borderRadius: 8, display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 13, background: earn ? `${GREEN}22` : `${c.color}33`, color: GREEN }}>{earn ? <ArrowUpRight size={14} /> : c.emoji}</span>}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 10.5, fontWeight: 800, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{earn ? "Earning" : c.label}{e.note ? ` · ${e.note}` : ""}</div>
                    <div style={{ fontSize: 9, opacity: 0.55 }}>{e.date}</div>
                  </div>
                  <b style={{ fontSize: 11.5, color: earn ? GREEN : ROSE }}>{earn ? "+" : "−"}{inr(e.amount)}</b>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      )}
    </Card>
  );
}

/* Body of the Money Management tab: same widget family as the Money screen, minus Quick add. */
export function MoneyManagementView({ state, panelStyle, onOpenPhoto }) {
  const reduce = useReducedMotion();
  const m = useMoneyModel(state);
  const grid = (min) => ({ display: "grid", gridTemplateColumns: `repeat(auto-fit, minmax(${min}px, 1fr))`, gap: 10 });
  return (
    <div className="mh-root" style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 12 }}>
      <style>{CSS}</style>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(250px, 1.1fr) minmax(300px, 2fr)", gap: 10 }}>
        <BalanceCard m={m} reduce={reduce} onAdd={null} />
        <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gridAutoRows: "min-content", alignContent: "start", gap: 10 }}>
          <Kpi label="Income" icon={TrendingUp} color={GREEN} value={<Money value={m.monthEarn} reduce={reduce} />} chip={<Chip pct={m.dEarn} />} hint={`last month ${short(m.prevEarn)}`} delay={0.1} panelStyle={panelStyle} reduce={reduce} />
          <Kpi label="Expenses" icon={TrendingDown} color={ROSE} value={<Money value={m.monthSpend} reduce={reduce} />} chip={<Chip pct={m.dSpend} good={false} />} hint={`last month ${short(m.prevSpend)}`} delay={0.16} panelStyle={panelStyle} reduce={reduce} />
          <Kpi label="Saved" icon={PiggyBank} color={BLUE} value={<Money value={m.saved} reduce={reduce} signed />} chip={<Chip pct={m.dSaved} />} hint={`last month ${short(m.prevSaved)}`} delay={0.22} panelStyle={panelStyle} reduce={reduce}>
            <Ring size={42} stroke={6} pct={m.saveRate} from={BLUE} to="#7fd3ff"><span style={{ fontSize: 9, fontWeight: 900 }}>{m.saveRate}%</span></Ring>
          </Kpi>
          <Kpi label="Entries" icon={Receipt} color="#b083f0" value={<>{m.entries.length}</>} chip={<span style={{ fontWeight: 800 }}>{m.noSpendRun}d</span>} hint="no-spend streak" delay={0.28} panelStyle={panelStyle} reduce={reduce} />
        </div>
      </div>
      <div style={grid(380)}>
        <Overview m={m} reduce={reduce} />
        <ProfitLoss m={m} panelStyle={panelStyle} reduce={reduce} />
      </div>
      <Insights m={m} panelStyle={panelStyle} reduce={reduce} />
      <div style={grid(260)}>
        <Butterfly m={m} panelStyle={panelStyle} reduce={reduce} />
        <Donut m={m} panelStyle={panelStyle} reduce={reduce} />
        <Weekdays m={m} panelStyle={panelStyle} reduce={reduce} />
      </div>
      <div style={grid(300)}>
        <HeatCalendar m={m} panelStyle={panelStyle} reduce={reduce} />
        <ActivityFeed m={m} panelStyle={panelStyle} onOpenPhoto={onOpenPhoto} />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ root */

export default function MoneyHub({ state, update, panelStyle, onOpenTab, onOpenMoneyModal, onImageFile }) {
  const reduce = useReducedMotion();
  const m = useMoneyModel(state);
  const [mode, setMode] = useState("earn");
  const focusAdd = (md) => { setMode(md); setTimeout(() => { const el = document.getElementById("mh-amt"); if (el) { el.scrollIntoView({ block: "center", behavior: "smooth" }); el.focus(); } }, 60); };
  const grid = (min) => ({ display: "grid", gridTemplateColumns: `repeat(auto-fit, minmax(${min}px, 1fr))`, gap: 10 });

  return (
    <div className="btl-scroll mh-root" style={{ flex: 1, minHeight: 0, overflowY: "auto", overscrollBehavior: "contain", paddingRight: 4, paddingBottom: 14, display: "flex", flexDirection: "column", gap: 10 }}>
      <style>{CSS}</style>

      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap", marginTop: 2 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <motion.span animate={reduce ? undefined : { rotate: [0, -10, 10, 0] }} transition={{ duration: 3, repeat: Infinity, repeatDelay: 3 }} style={{ display: "inline-flex" }}><Wallet size={22} /></motion.span>
          <h1 style={{ margin: 0, fontSize: 24, fontWeight: 900, letterSpacing: -0.8 }}>Money</h1>
          <span style={{ fontSize: 10.5, opacity: 0.7, maxWidth: 360 }}>Earned {inr(m.todayRec.earn)} and spent {inr(m.todayRec.spend)} today.</span>
        </div>
        <motion.button type="button" whileHover={{ y: -2 }} whileTap={{ scale: 0.95 }} onClick={() => onOpenTab("money")}
          style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "6px 13px", borderRadius: 999, cursor: "pointer", fontSize: 11, fontWeight: 900, border: "1px solid rgba(128,128,128,0.4)", background: "rgba(255,255,255,0.55)", color: INK }}>
          <Sparkles size={12} />Money Management<ChevronRight size={12} />
        </motion.button>
      </div>

      {/* row 1 — balance + KPIs */}
      <div style={{ display: "grid", gridTemplateColumns: "minmax(250px, 1.1fr) minmax(300px, 2fr)", gap: 10 }}>
        <BalanceCard m={m} reduce={reduce} onAdd={focusAdd} />
        <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gridAutoRows: "min-content", alignContent: "start", gap: 10 }}>
          <Kpi label="Income" icon={TrendingUp} color={GREEN} value={<Money value={m.monthEarn} reduce={reduce} />} chip={<Chip pct={m.dEarn} />} hint={`last month ${short(m.prevEarn)}`} delay={0.1} panelStyle={panelStyle} reduce={reduce} />
          <Kpi label="Expenses" icon={TrendingDown} color={ROSE} value={<Money value={m.monthSpend} reduce={reduce} />} chip={<Chip pct={m.dSpend} good={false} />} hint={`last month ${short(m.prevSpend)}`} delay={0.16} panelStyle={panelStyle} reduce={reduce} />
          <Kpi label="Saved" icon={PiggyBank} color={BLUE} value={<Money value={m.saved} reduce={reduce} signed />} chip={<Chip pct={m.dSaved} />} hint={`last month ${short(m.prevSaved)}`} delay={0.22} panelStyle={panelStyle} reduce={reduce}>
            <Ring size={42} stroke={6} pct={m.saveRate} from={BLUE} to="#7fd3ff"><span style={{ fontSize: 9, fontWeight: 900 }}>{m.saveRate}%</span></Ring>
          </Kpi>
          <Kpi label="Entries" icon={Receipt} color="#b083f0" value={<>{m.entries.length}</>} chip={<span style={{ fontWeight: 800 }}>{m.noSpendRun}d</span>} hint="no-spend streak" delay={0.28} panelStyle={panelStyle} reduce={reduce} />
        </div>
      </div>

      {/* row 2 — overview + quick add */}
      <div style={{ display: "grid", gridTemplateColumns: "minmax(320px, 1.8fr) minmax(260px, 1fr)", gap: 10 }}>
        <Overview m={m} reduce={reduce} />
        <QuickAdd state={state} update={update} onOpenMoneyModal={onOpenMoneyModal} onImageFile={onImageFile} panelStyle={panelStyle} mode={mode} setMode={setMode} />
      </div>

      <Insights m={m} panelStyle={panelStyle} reduce={reduce} />

      {/* row 3 — bars */}
      <div style={grid(300)}>
        <ProfitLoss m={m} panelStyle={panelStyle} reduce={reduce} />
        <Butterfly m={m} panelStyle={panelStyle} reduce={reduce} />
      </div>

      {/* row 4 — heat + donut + weekdays */}
      <div style={grid(260)}>
        <HeatCalendar m={m} panelStyle={panelStyle} reduce={reduce} />
        <Donut m={m} panelStyle={panelStyle} reduce={reduce} />
        <Weekdays m={m} panelStyle={panelStyle} reduce={reduce} />
      </div>

      <Recent m={m} panelStyle={panelStyle} onOpenTab={onOpenTab} />

      {/* Money Pro suite: safe-to-spend, budgets, savings goals, bills, 3D vault */}
      <MoneyProWidgets state={state} update={update} />
    </div>
  );
}
