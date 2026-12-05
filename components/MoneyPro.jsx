"use client";
import { lgFx, lgInner } from "@/components/liquidGlass";
/* ============================================================
   MONEY PRO — upgraded Money Management widget suite
   ------------------------------------------------------------
   Drop-in: <MoneyProWidgets state={state} update={update} />
   Persists to the existing BTL state (no schema break):
     state.moneyMonthlyLimit  number
     state.moneyBudgets       { [categoryKey]: number }
     state.moneyGoals         [{ id, name, emoji, target, saved }]
     state.moneyBills         [{ id, name, amount, day, category, lastPaid }]

   Motion stack
     - framer-motion : springs, layout, AnimatePresence, 3D tilt, drag-free
     - GSAP + ScrollTrigger : scroll-reveal of every card (scroller-aware)
     - Magic UI / React Bits style : CountUp, BorderBeam, Magnet button
     - A-Frame (lazy CDN) : 3D / VR / AR "Vault" with optional Blender .glb
   ============================================================ */
import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import {
  motion, AnimatePresence, useMotionValue, useTransform, useSpring, useReducedMotion, animate,
} from "framer-motion";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  Target, Plus, X, Check, Trash2, Receipt, Flame, ShieldCheck, TrendingUp, Box, Sparkles, CalendarClock,
} from "lucide-react";

const INK = "#252422";
const MUTED = "#a39c86";
const ACCENT = "#fca311";
const GOOD = "#4a7c59";
const BAD = "#c0392b";
const LINE = "#ece7d8";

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

const pad = (n) => String(n).padStart(2, "0");
const isoOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const inr = (n) => `₹${Math.round(n).toLocaleString("en-IN")}`;
const rid = () => Math.random().toString(36).slice(2, 10);

/* ---------- Magic UI / React Bits style primitives ---------- */

/** React Bits "CountUp" — eased number tween via framer-motion's animate(). */
export function CountUp({ value, prefix = "₹", duration = 1.1, style }) {
  const ref = useRef(null);
  const prev = useRef(0);
  const reduce = useReducedMotion();
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (reduce) { node.textContent = `${prefix}${Math.round(value).toLocaleString("en-IN")}`; return; }
    const ctrl = animate(prev.current, value, {
      duration, ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => { node.textContent = `${prefix}${Math.round(v).toLocaleString("en-IN")}`; },
    });
    prev.current = value;
    return () => ctrl.stop();
  }, [value, prefix, duration, reduce]);
  return <span ref={ref} style={style}>{prefix}0</span>;
}

/** Magic UI "BorderBeam" — a light that travels around a card's border. */
function BorderBeam({ color = ACCENT, duration = 6 }) {
  const reduce = useReducedMotion();
  if (reduce) return null;
  return (
    <span aria-hidden style={{ position: "absolute", inset: 0, borderRadius: "inherit", pointerEvents: "none", overflow: "hidden" }}>
      {/* ring mask so only a 1.5px edge shows */}
      <span style={{
        position: "absolute", inset: 0, borderRadius: "inherit", padding: 1.5,
        background: `conic-gradient(from var(--mp-beam, 0deg), transparent 0 78%, ${color} 92%, transparent 100%)`,
        WebkitMask: "linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)",
        WebkitMaskComposite: "xor", maskComposite: "exclude",
        animation: `mpBeam ${duration}s linear infinite`,
      }} />
    </span>
  );
}

/** React Bits "Magnet" — element leans toward the pointer. */
function Magnet({ children, strength = 0.35, style, ...rest }) {
  const x = useSpring(useMotionValue(0), { stiffness: 220, damping: 16 });
  const y = useSpring(useMotionValue(0), { stiffness: 220, damping: 16 });
  const onMove = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    x.set((e.clientX - (r.left + r.width / 2)) * strength);
    y.set((e.clientY - (r.top + r.height / 2)) * strength);
  };
  const onLeave = () => { x.set(0); y.set(0); };
  return (
    <motion.button onMouseMove={onMove} onMouseLeave={onLeave} whileTap={{ scale: 0.94 }} style={{ x, y, ...style }} {...rest}>
      {children}
    </motion.button>
  );
}

/* ---------- Card shell: GSAP ScrollTrigger target + framer hover ---------- */
function Card({ title, icon: Icon, color = ACCENT, right, children, style }) {
  return (
    <motion.section
      className="mp-card"
      whileHover={{ y: -2 }}
      transition={{ type: "spring", stiffness: 300, damping: 22 }}
      style={{
        position: "relative", border: `1px solid ${LINE}`, borderRadius: 12, padding: 12,
        background: "rgba(255,253,247,0.72)", ...lgFx({ level: "soft" }), ...style,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 8 }}>
        <span style={{ width: 22, height: 22, borderRadius: 7, background: `${color}22`, display: "flex", alignItems: "center", justifyContent: "center" }}>
          {Icon && <Icon size={12} color={color} />}
        </span>
        <span style={{ fontSize: 11, fontWeight: 800, color: INK, flex: 1 }}>{title}</span>
        {right}
      </div>
      {children}
    </motion.section>
  );
}

const pill = (active, c = INK) => ({
  border: `1px solid ${active ? c : LINE}`, background: active ? c : "#fff", color: active ? "#fff" : INK,
  borderRadius: 999, padding: "4px 10px", fontSize: 9.5, fontWeight: 800, cursor: "pointer",
});
const input = {
  border: `1px solid ${LINE}`, borderRadius: 8, padding: "5px 8px", fontSize: 11, outline: "none",
  background: "#fff", color: INK, minWidth: 0,
};

/* ============================================================
   1) HERO — 3D tilt vault card + animated net balance + coin rain
   ============================================================ */
function VaultHero({ net, monthSpend, monthEarn, onOpen3D }) {
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const rx = useSpring(useTransform(my, [-0.5, 0.5], [9, -9]), { stiffness: 160, damping: 16 });
  const ry = useSpring(useTransform(mx, [-0.5, 0.5], [-12, 12]), { stiffness: 160, damping: 16 });
  const reduce = useReducedMotion();
  const coins = useMemo(() => Array.from({ length: 7 }, (_, i) => ({ i, left: 8 + i * 13, delay: i * 0.55, size: 14 + (i % 3) * 4 })), []);
  const positive = net >= 0;

  return (
    <div style={{ perspective: 900 }} className="mp-card">
      <motion.div
        onMouseMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          mx.set((e.clientX - r.left) / r.width - 0.5);
          my.set((e.clientY - r.top) / r.height - 0.5);
        }}
        onMouseLeave={() => { mx.set(0); my.set(0); }}
        style={{
          rotateX: reduce ? 0 : rx, rotateY: reduce ? 0 : ry, transformStyle: "preserve-3d",
          position: "relative", borderRadius: 16, padding: "16px 16px 14px", overflow: "hidden",
          background: positive
            ? "linear-gradient(135deg,#252422 0%,#3b3a36 55%,#4a7c59 140%)"
            : "linear-gradient(135deg,#252422 0%,#3b3a36 55%,#c0392b 140%)",
          color: "#fff", boxShadow: "0 18px 40px rgba(37,36,34,0.28)",
        }}
      >
        <BorderBeam color={ACCENT} />
        {/* falling coins */}
        {!reduce && coins.map((c) => (
          <motion.span
            key={c.i} aria-hidden
            initial={{ y: -30, opacity: 0, rotateY: 0 }}
            animate={{ y: [-30, 150], opacity: [0, 0.9, 0], rotateY: [0, 720] }}
            transition={{ duration: 3.6, delay: c.delay, repeat: Infinity, ease: "easeIn" }}
            style={{
              position: "absolute", top: 0, left: `${c.left}%`, width: c.size, height: c.size, borderRadius: "50%",
              background: "radial-gradient(circle at 30% 30%,#ffe29a,#fca311 60%,#b46f00)", color: "#7a4a00",
              fontSize: c.size * 0.6, fontWeight: 900, display: "flex", alignItems: "center", justifyContent: "center",
              transform: "translateZ(30px)",
            }}
          >₹</motion.span>
        ))}
        <div style={{ position: "relative", transform: "translateZ(40px)" }}>
          <div style={{ fontSize: 9.5, fontWeight: 800, letterSpacing: 1.2, opacity: 0.7 }}>NET WORTH · LIFETIME</div>
          <div style={{ fontSize: 30, fontWeight: 900, lineHeight: 1.15, margin: "2px 0 8px" }}>
            {positive ? "" : "−"}<CountUp value={Math.abs(net)} />
          </div>
          <div style={{ display: "flex", gap: 14, flexWrap: "wrap", alignItems: "center" }}>
            <div>
              <div style={{ fontSize: 8.5, opacity: 0.65, fontWeight: 700 }}>EARNED THIS MONTH</div>
              <div style={{ fontSize: 13, fontWeight: 900, color: "#9fe0b0" }}>+<CountUp value={monthEarn} /></div>
            </div>
            <div>
              <div style={{ fontSize: 8.5, opacity: 0.65, fontWeight: 700 }}>SPENT THIS MONTH</div>
              <div style={{ fontSize: 13, fontWeight: 900, color: "#ffb4a6" }}>−<CountUp value={monthSpend} /></div>
            </div>
            <div style={{ flex: 1 }} />
            <Magnet
              onClick={onOpen3D}
              style={{
                border: "1px solid rgba(255,255,255,0.35)", background: "rgba(255,255,255,0.12)", color: "#fff",
                borderRadius: 999, padding: "6px 12px", fontSize: 10, fontWeight: 800, cursor: "pointer",
                display: "flex", alignItems: "center", gap: 5, ...lgFx({ level: "soft" }),
              }}
            ><Box size={12} /> 3D / VR Vault</Magnet>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

/* ============================================================
   2) SAFE-TO-SPEND — monthly limit, daily allowance, projection
   ============================================================ */
function SafeToSpend({ state, update, monthSpend }) {
  const limit = state.moneyMonthlyLimit || 0;
  const now = new Date();
  const dim = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const day = now.getDate();
  const daysLeft = Math.max(1, dim - day + 1);
  const remaining = limit - monthSpend;
  const perDay = remaining / daysLeft;
  const projected = (monthSpend / Math.max(1, day)) * dim;
  const pct = limit > 0 ? Math.min(100, (monthSpend / limit) * 100) : 0;
  const over = limit > 0 && monthSpend > limit;
  const projOver = limit > 0 && projected > limit;
  const [editing, setEditing] = useState(false);
  const [val, setVal] = useState(String(limit || ""));
  const R = 38, CIRC = 2 * Math.PI * R;
  const ringColor = over ? BAD : pct > 80 ? ACCENT : GOOD;

  const save = () => {
    const n = Math.max(0, Number(val) || 0);
    update((s) => { s.moneyMonthlyLimit = n; return s; });
    setEditing(false);
  };

  return (
    <Card
      title="Safe-to-spend" icon={ShieldCheck} color={GOOD}
      right={<button onClick={() => { setVal(String(limit || "")); setEditing((v) => !v); }} style={pill(editing, INK)}>{limit ? "Edit limit" : "Set limit"}</button>}
    >
      <AnimatePresence initial={false}>
        {editing && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} style={{ overflow: "hidden" }}>
            <div style={{ display: "flex", gap: 6, marginBottom: 8 }}>
              <input autoFocus type="number" inputMode="numeric" placeholder="Monthly limit ₹" value={val} onChange={(e) => setVal(e.target.value)} onKeyDown={(e) => e.key === "Enter" && save()} style={{ ...input, flex: 1 }} />
              <button onClick={save} style={pill(true, GOOD)}><Check size={11} /></button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      {!limit ? (
        <div style={{ fontSize: 10, color: MUTED, padding: "8px 0", textAlign: "center" }}>Set a monthly limit to see your daily allowance and month-end forecast.</div>
      ) : (
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <svg width="92" height="92" viewBox="0 0 92 92" style={{ flexShrink: 0 }}>
            <circle cx="46" cy="46" r={R} fill="none" stroke="#f0ece0" strokeWidth="9" />
            <motion.circle
              cx="46" cy="46" r={R} fill="none" stroke={ringColor} strokeWidth="9" strokeLinecap="round"
              strokeDasharray={CIRC} initial={{ strokeDashoffset: CIRC }} animate={{ strokeDashoffset: CIRC * (1 - pct / 100) }}
              transition={{ type: "spring", stiffness: 60, damping: 16 }} transform="rotate(-90 46 46)"
            />
            <text x="46" y="44" textAnchor="middle" style={{ fontSize: 15, fontWeight: 900, fill: INK }}>{Math.round(pct)}%</text>
            <text x="46" y="57" textAnchor="middle" style={{ fontSize: 7.5, fontWeight: 700, fill: MUTED }}>used</text>
          </svg>
          <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 5 }}>
            <div>
              <div style={{ fontSize: 8.5, fontWeight: 700, color: MUTED }}>{over ? "OVER LIMIT BY" : "SAFE TO SPEND TODAY"}</div>
              <div style={{ fontSize: 19, fontWeight: 900, color: over ? BAD : INK }}>
                <CountUp value={over ? Math.abs(remaining) : Math.max(0, perDay)} />
              </div>
            </div>
            <div style={{ fontSize: 9.5, color: INK, fontWeight: 700 }}>
              {inr(Math.max(0, remaining))} left · {daysLeft} day{daysLeft > 1 ? "s" : ""}
            </div>
            <motion.div
              animate={projOver ? { x: [0, -2, 2, -2, 0] } : { x: 0 }} transition={{ duration: 0.5, delay: 0.6 }}
              style={{ fontSize: 9.5, fontWeight: 800, color: projOver ? BAD : GOOD, display: "flex", alignItems: "center", gap: 4 }}
            >
              <TrendingUp size={11} /> Forecast {inr(projected)} {projOver ? "— on track to overshoot" : "— within limit"}
            </motion.div>
          </div>
        </div>
      )}
    </Card>
  );
}

/* ============================================================
   3) CATEGORY BUDGETS — animated bars, warn at 80%, shake when over
   ============================================================ */
function Budgets({ state, update, monthByCat }) {
  const budgets = state.moneyBudgets || {};
  const [editKey, setEditKey] = useState(null);
  const [val, setVal] = useState("");
  const rows = CATS.map((c) => ({ ...c, spent: monthByCat[c.key] || 0, limit: budgets[c.key] || 0 }))
    .filter((c) => c.limit > 0 || c.spent > 0);

  const commit = (key) => {
    const n = Math.max(0, Number(val) || 0);
    update((s) => { s.moneyBudgets = { ...(s.moneyBudgets || {}), [key]: n }; return s; });
    setEditKey(null);
  };

  return (
    <Card title="Category budgets · this month" icon={Target} color={ACCENT}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 4, marginBottom: 8 }}>
        {CATS.map((c) => (
          <motion.button
            key={c.key} whileHover={{ scale: 1.06 }} whileTap={{ scale: 0.92 }}
            onClick={() => { setEditKey(editKey === c.key ? null : c.key); setVal(String(budgets[c.key] || "")); }}
            style={{ ...pill(editKey === c.key, c.color), fontSize: 9 }}
          >{c.emoji} {c.label}{budgets[c.key] ? ` · ${inr(budgets[c.key])}` : ""}</motion.button>
        ))}
      </div>
      <AnimatePresence initial={false}>
        {editKey && (
          <motion.div key="ed" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} style={{ overflow: "hidden" }}>
            <div style={{ display: "flex", gap: 6, marginBottom: 8 }}>
              <input autoFocus type="number" inputMode="numeric" placeholder={`${catOf(editKey).label} budget ₹ / month`} value={val} onChange={(e) => setVal(e.target.value)} onKeyDown={(e) => e.key === "Enter" && commit(editKey)} style={{ ...input, flex: 1 }} />
              <button onClick={() => commit(editKey)} style={pill(true, GOOD)}><Check size={11} /></button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      {rows.length === 0 ? (
        <div style={{ fontSize: 10, color: MUTED, textAlign: "center", padding: "8px 0" }}>Tap a category above to give it a monthly budget.</div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
          {rows.map((r, i) => {
            const pct = r.limit > 0 ? (r.spent / r.limit) * 100 : 0;
            const over = r.limit > 0 && r.spent > r.limit;
            const warn = !over && pct >= 80;
            const bar = over ? BAD : warn ? ACCENT : r.color;
            return (
              <motion.div key={r.key} layout initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.04 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 10, marginBottom: 3 }}>
                  <span>{r.emoji}</span>
                  <span style={{ fontWeight: 800, color: INK, flex: 1 }}>{r.label}</span>
                  <span style={{ fontWeight: 800, color: over ? BAD : INK }}>{inr(r.spent)}</span>
                  <span style={{ color: MUTED }}>{r.limit ? `/ ${inr(r.limit)}` : "no budget"}</span>
                </div>
                <div style={{ height: 8, borderRadius: 99, background: "#f0ece0", overflow: "hidden", position: "relative" }}>
                  <motion.div
                    initial={{ width: 0 }} animate={{ width: `${r.limit ? Math.min(100, pct) : 0}%` }}
                    transition={{ type: "spring", stiffness: 70, damping: 15, delay: 0.1 + i * 0.04 }}
                    style={{ height: "100%", borderRadius: 99, background: `linear-gradient(90deg, ${bar}aa, ${bar})` }}
                  />
                  {over && (
                    <motion.div
                      aria-hidden animate={{ opacity: [0.2, 0.7, 0.2] }} transition={{ repeat: Infinity, duration: 1.2 }}
                      style={{ position: "absolute", inset: 0, background: `${BAD}33` }}
                    />
                  )}
                </div>
                {(over || warn) && (
                  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ fontSize: 8.5, fontWeight: 800, color: over ? BAD : ACCENT, marginTop: 2 }}>
                    {over ? `Over by ${inr(r.spent - r.limit)}` : `${Math.round(pct)}% used — slow down`}
                  </motion.div>
                )}
              </motion.div>
            );
          })}
        </div>
      )}
    </Card>
  );
}

/* ============================================================
   4) SAVINGS GOALS — liquid-fill orbs, confetti-ish burst on complete
   ============================================================ */
function GoalOrb({ goal, onAdd, onRemove }) {
  const pct = goal.target > 0 ? Math.min(100, (goal.saved / goal.target) * 100) : 0;
  const done = pct >= 100;
  const [amt, setAmt] = useState("");
  const [open, setOpen] = useState(false);
  const reduce = useReducedMotion();
  const submit = () => {
    const n = Number(amt);
    if (n > 0) onAdd(goal.id, n);
    setAmt(""); setOpen(false);
  };
  return (
    <motion.div
      layout initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }}
      style={{ flex: "1 1 120px", minWidth: 118, maxWidth: 170, border: `1px solid ${LINE}`, borderRadius: 12, padding: 10, background: "rgba(255,255,255,0.58)", ...lgInner(), position: "relative", textAlign: "center" }}
    >
      <button onClick={() => onRemove(goal.id)} title="Remove goal" style={{ position: "absolute", top: 5, right: 5, border: "none", background: "transparent", cursor: "pointer", opacity: 0.45 }}><Trash2 size={11} /></button>
      <div style={{ position: "relative", width: 74, height: 74, margin: "0 auto 6px", borderRadius: "50%", overflow: "hidden", border: `2px solid ${done ? GOOD : "#e9e4d3"}`, background: "rgba(255,253,247,0.6)", ...lgInner() }}>
        <motion.div
          initial={{ top: "100%" }} animate={{ top: `${100 - pct}%` }} transition={{ type: "spring", stiffness: 50, damping: 14 }}
          style={{ position: "absolute", left: 0, right: 0, bottom: 0, background: `linear-gradient(180deg, ${done ? "#6fbf8a" : "#ffc861"}, ${done ? GOOD : ACCENT})` }}
        >
          {!reduce && (
            <motion.div
              aria-hidden animate={{ x: ["-25%", "0%"] }} transition={{ repeat: Infinity, duration: 1.8, ease: "linear" }}
              style={{ position: "absolute", top: -6, left: "-25%", width: "250%", height: 12, borderRadius: "45%", background: "inherit", opacity: 0.85 }}
            />
          )}
        </motion.div>
        <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22 }}>{goal.emoji || "🎯"}</div>
      </div>
      <div style={{ fontSize: 10.5, fontWeight: 800, color: INK, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{goal.name}</div>
      <div style={{ fontSize: 9, color: MUTED, margin: "1px 0 5px" }}>{inr(goal.saved)} / {inr(goal.target)} · {Math.round(pct)}%</div>
      {done ? (
        <motion.div initial={{ scale: 0 }} animate={{ scale: [0, 1.25, 1] }} style={{ fontSize: 10, fontWeight: 900, color: GOOD }}>🎉 Goal reached!</motion.div>
      ) : open ? (
        <div style={{ display: "flex", gap: 4 }}>
          <input autoFocus type="number" inputMode="numeric" value={amt} onChange={(e) => setAmt(e.target.value)} onKeyDown={(e) => e.key === "Enter" && submit()} placeholder="₹" style={{ ...input, width: "100%", padding: "3px 6px" }} />
          <button onClick={submit} style={pill(true, GOOD)}><Check size={10} /></button>
        </div>
      ) : (
        <button onClick={() => setOpen(true)} style={pill(false)}><Plus size={9} /> Add savings</button>
      )}
      {done && (
        <AnimatePresence>
          {[...Array(8)].map((_, i) => (
            <motion.span
              key={i} aria-hidden initial={{ opacity: 1, x: 0, y: 0, scale: 1 }}
              animate={{ opacity: 0, x: Math.cos((i / 8) * 6.283) * 46, y: Math.sin((i / 8) * 6.283) * 46 - 20, scale: 0.4 }}
              transition={{ duration: 1.1, ease: "easeOut" }}
              style={{ position: "absolute", top: 46, left: "50%", fontSize: 11, pointerEvents: "none" }}
            >{["✨", "🪙", "💚", "⭐"][i % 4]}</motion.span>
          ))}
        </AnimatePresence>
      )}
    </motion.div>
  );
}

function SavingsGoals({ state, update }) {
  const goals = state.moneyGoals || [];
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [target, setTarget] = useState("");
  const [emoji, setEmoji] = useState("🎯");
  const EMOJIS = ["🎯", "🏍️", "📱", "✈️", "🏠", "🎓", "💍", "🛡️", "💻", "🎁"];

  const create = () => {
    const t = Number(target);
    if (!name.trim() || !(t > 0)) return;
    update((s) => { s.moneyGoals = [...(s.moneyGoals || []), { id: rid(), name: name.trim().slice(0, 28), emoji, target: t, saved: 0 }]; return s; });
    setName(""); setTarget(""); setAdding(false);
  };
  const add = useCallback((id, n) => update((s) => { s.moneyGoals = (s.moneyGoals || []).map((g) => (g.id === id ? { ...g, saved: g.saved + n } : g)); return s; }), [update]);
  const remove = useCallback((id) => update((s) => { s.moneyGoals = (s.moneyGoals || []).filter((g) => g.id !== id); return s; }), [update]);

  return (
    <Card title="Savings goals" icon={Flame} color="#e07a5f" right={<button onClick={() => setAdding((v) => !v)} style={pill(adding, INK)}>{adding ? "Cancel" : "+ New goal"}</button>}>
      <AnimatePresence initial={false}>
        {adding && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} style={{ overflow: "hidden" }}>
            <div style={{ display: "flex", gap: 4, flexWrap: "wrap", marginBottom: 6 }}>
              {EMOJIS.map((e) => <motion.button key={e} whileTap={{ scale: 0.85 }} onClick={() => setEmoji(e)} style={{ ...pill(emoji === e, ACCENT), padding: "2px 7px", fontSize: 13 }}>{e}</motion.button>)}
            </div>
            <div style={{ display: "flex", gap: 6, marginBottom: 10 }}>
              <input placeholder="Goal name" value={name} onChange={(e) => setName(e.target.value)} style={{ ...input, flex: 2 }} />
              <input placeholder="Target ₹" type="number" inputMode="numeric" value={target} onChange={(e) => setTarget(e.target.value)} onKeyDown={(e) => e.key === "Enter" && create()} style={{ ...input, flex: 1 }} />
              <button onClick={create} style={pill(true, GOOD)}><Check size={11} /></button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      {goals.length === 0 ? (
        <div style={{ fontSize: 10, color: MUTED, textAlign: "center", padding: "8px 0" }}>No goals yet — add one (phone, trip, emergency fund…) and watch it fill up.</div>
      ) : (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "center" }}>
          <AnimatePresence>{goals.map((g) => <GoalOrb key={g.id} goal={g} onAdd={add} onRemove={remove} />)}</AnimatePresence>
        </div>
      )}
    </Card>
  );
}

/* ============================================================
   5) RECURRING BILLS — countdown chips, one-tap "Paid" logs a spend
   ============================================================ */
function Bills({ state, update }) {
  const bills = state.moneyBills || [];
  const [adding, setAdding] = useState(false);
  const [f, setF] = useState({ name: "", amount: "", day: "1", category: "bills" });
  const today = new Date();
  const monthKey = `${today.getFullYear()}-${pad(today.getMonth() + 1)}`;

  const daysUntil = (day) => {
    const dim = (y, m) => new Date(y, m + 1, 0).getDate();
    let y = today.getFullYear(), m = today.getMonth();
    let d = Math.min(day, dim(y, m));
    let due = new Date(y, m, d);
    const start = new Date(y, m, today.getDate());
    if (due < start) { m += 1; if (m > 11) { m = 0; y += 1; } due = new Date(y, m, Math.min(day, dim(y, m))); }
    return Math.round((due - start) / 86400000);
  };

  const create = () => {
    const amount = Number(f.amount), day = Math.min(31, Math.max(1, Number(f.day) || 1));
    if (!f.name.trim() || !(amount > 0)) return;
    update((s) => { s.moneyBills = [...(s.moneyBills || []), { id: rid(), name: f.name.trim().slice(0, 28), amount, day, category: f.category, lastPaid: "" }]; return s; });
    setF({ name: "", amount: "", day: "1", category: "bills" }); setAdding(false);
  };
  const remove = (id) => update((s) => { s.moneyBills = (s.moneyBills || []).filter((b) => b.id !== id); return s; });
  const pay = (b) => update((s) => {
    const iso = isoOf(new Date());
    const hist = { ...(s.moneyHistory || {}) };
    const rec = hist[iso] || { earn: 0, spend: 0 };
    hist[iso] = { ...rec, spend: (rec.spend || 0) + b.amount };
    s.moneyHistory = hist;
    s.moneyEntries = [{ id: rid(), date: iso, type: "spend", amount: b.amount, category: b.category, note: `${b.name} (bill)`, ts: Date.now() }, ...(s.moneyEntries || [])];
    s.totalSpendLife = (s.totalSpendLife || 0) + b.amount;
    s.moneyBills = (s.moneyBills || []).map((x) => (x.id === b.id ? { ...x, lastPaid: monthKey } : x));
    return s;
  });

  const sorted = [...bills].sort((a, b) => daysUntil(a.day) - daysUntil(b.day));
  const upcomingTotal = bills.filter((b) => b.lastPaid !== monthKey).reduce((s, b) => s + b.amount, 0);

  return (
    <Card title="Bills & subscriptions" icon={CalendarClock} color="#6b8f9c"
      right={<><span style={{ fontSize: 9, fontWeight: 800, color: MUTED }}>{upcomingTotal ? `${inr(upcomingTotal)} due` : ""}</span><button onClick={() => setAdding((v) => !v)} style={pill(adding, INK)}>{adding ? "Cancel" : "+ Add"}</button></>}>
      <AnimatePresence initial={false}>
        {adding && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} style={{ overflow: "hidden" }}>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 10 }}>
              <input placeholder="Name (Netflix, Rent…)" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} style={{ ...input, flex: "2 1 110px" }} />
              <input placeholder="₹" type="number" inputMode="numeric" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} style={{ ...input, flex: "1 1 60px" }} />
              <input placeholder="Day" type="number" min="1" max="31" value={f.day} onChange={(e) => setF({ ...f, day: e.target.value })} style={{ ...input, flex: "0 1 54px" }} />
              <select value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })} style={{ ...input, flex: "1 1 90px" }}>
                {CATS.map((c) => <option key={c.key} value={c.key}>{c.emoji} {c.label}</option>)}
              </select>
              <button onClick={create} style={pill(true, GOOD)}><Check size={11} /></button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      {sorted.length === 0 ? (
        <div style={{ fontSize: 10, color: MUTED, textAlign: "center", padding: "8px 0" }}>Add rent, subscriptions or EMIs — get a countdown and log them in one tap.</div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <AnimatePresence initial={false}>
            {sorted.map((b) => {
              const du = daysUntil(b.day);
              const paid = b.lastPaid === monthKey;
              const urgent = !paid && du <= 3;
              const c = catOf(b.category);
              return (
                <motion.div key={b.id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 30 }}
                  style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 8px", borderRadius: 10, border: `1px solid ${urgent ? `${BAD}55` : LINE}`, background: paid ? "#f3f8f4" : "#fff" }}>
                  <span style={{ width: 26, height: 26, borderRadius: 8, background: `${c.color}22`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13 }}>{c.emoji}</span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 10.5, fontWeight: 800, color: INK, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{b.name}</div>
                    <motion.div
                      animate={urgent ? { opacity: [1, 0.45, 1] } : { opacity: 1 }} transition={urgent ? { repeat: Infinity, duration: 1.4 } : {}}
                      style={{ fontSize: 8.5, fontWeight: 700, color: paid ? GOOD : urgent ? BAD : MUTED }}>
                      {paid ? "Paid this month ✓" : du === 0 ? "Due today" : `Due in ${du} day${du > 1 ? "s" : ""} · on day ${b.day}`}
                    </motion.div>
                  </div>
                  <span style={{ fontSize: 11, fontWeight: 900, color: INK }}>{inr(b.amount)}</span>
                  {!paid && <motion.button whileTap={{ scale: 0.9 }} onClick={() => pay(b)} style={pill(true, GOOD)}>Paid</motion.button>}
                  <button onClick={() => remove(b.id)} style={{ border: "none", background: "transparent", cursor: "pointer", opacity: 0.4 }}><Trash2 size={11} /></button>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      )}
    </Card>
  );
}

/* ============================================================
   6) 3D / VR / AR VAULT — A-Frame, lazy-loaded from CDN
      Towers = this month's spend by category.
      Blender: drop an optimised glTF at /public/models/vault.glb and it is
      auto-detected and placed in the scene (see README note).
   ============================================================ */
let aframePromise = null;
function loadAFrame() {
  if (typeof window === "undefined") return Promise.reject(new Error("ssr"));
  if (window.AFRAME) return Promise.resolve();
  if (!aframePromise) {
    aframePromise = new Promise((res, rej) => {
      const s = document.createElement("script");
      s.src = "https://aframe.io/releases/1.6.0/aframe.min.js";
      s.async = true;
      s.onload = () => res();
      s.onerror = () => { aframePromise = null; rej(new Error("A-Frame failed to load (offline?)")); };
      document.head.appendChild(s);
    });
  }
  return aframePromise;
}

function VaultXR({ monthByCat, net, onClose }) {
  const host = useRef(null);
  const [status, setStatus] = useState("loading");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await loadAFrame();
        if (cancelled || !host.current) return;
        let hasModel = false;
        try { hasModel = (await fetch("/models/vault.glb", { method: "HEAD" })).ok; } catch { /* no model */ }
        if (cancelled || !host.current) return;
        const rows = CATS.map((c) => ({ ...c, v: monthByCat[c.key] || 0 })).filter((c) => c.v > 0);
        const max = Math.max(1, ...rows.map((r) => r.v));
        const gap = 0.9;
        const towers = rows.map((r, i) => {
          const h = Math.max(0.25, (r.v / max) * 2.2);
          const x = (i - (rows.length - 1) / 2) * gap;
          return `
            <a-cylinder position="${x} ${h / 2} -3" radius="0.32" height="${h}" color="${r.color}" metalness="0.5" roughness="0.3"
              animation="property: scale; from: 1 0.01 1; to: 1 1 1; dur: ${700 + i * 120}; easing: easeOutBack"></a-cylinder>
            <a-text value="${r.emoji} ${r.label}\n₹${Math.round(r.v)}" position="${x} ${h + 0.35} -3" align="center" width="2.4" color="#fff"></a-text>`;
        }).join("");
        const coin = `<a-cylinder position="0 3.3 -3" radius="0.5" height="0.07" color="#fca311" metalness="0.9" roughness="0.2" rotation="90 0 0"
              animation="property: rotation; to: 90 360 0; loop: true; dur: 4200; easing: linear"></a-cylinder>
            <a-text value="Net ₹${Math.round(net)}" position="0 2.75 -3" align="center" width="3" color="#fca311"></a-text>`;
        const model = hasModel ? `<a-entity gltf-model="url(/models/vault.glb)" position="0 0 -3" scale="1 1 1"
              animation="property: rotation; to: 0 360 0; loop: true; dur: 18000; easing: linear"></a-entity>` : "";
        host.current.innerHTML = `
          <a-scene embedded vr-mode-ui="enabled: true" renderer="antialias: true; colorManagement: true"
                   webxr="optionalFeatures: hit-test, local-floor" style="width:100%;height:100%">
            <a-sky color="#1b1a18"></a-sky>
            <a-light type="ambient" intensity="0.7"></a-light>
            <a-light type="directional" position="2 4 2" intensity="0.9"></a-light>
            <a-circle rotation="-90 0 0" radius="6" color="#2b2a27" metalness="0.4" roughness="0.6"></a-circle>
            ${towers}${coin}${model}
            <a-entity position="0 1.4 0"><a-camera look-controls wasd-controls="enabled: true"></a-camera></a-entity>
          </a-scene>`;
        setStatus(rows.length ? "ready" : "empty");
      } catch (e) {
        if (!cancelled) setStatus("error");
      }
    })();
    return () => { cancelled = true; if (host.current) host.current.innerHTML = ""; };
  }, [monthByCat, net]);

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      style={{ position: "fixed", inset: 0, zIndex: 400, background: "rgba(20,19,17,0.82)", ...lgFx({ level: "soft" }), display: "flex", alignItems: "center", justifyContent: "center", padding: 12 }}
      onClick={onClose}>
      <motion.div initial={{ scale: 0.92, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.95, y: 10 }} transition={{ type: "spring", stiffness: 260, damping: 24 }}
        onClick={(e) => e.stopPropagation()}
        style={{ position: "relative", width: "min(920px,100%)", height: "min(560px,82vh)", borderRadius: 16, overflow: "hidden", background: "#1b1a18", border: "1px solid rgba(255,255,255,0.15)" }}>
        <div ref={host} style={{ position: "absolute", inset: 0 }} />
        <div style={{ position: "absolute", top: 10, left: 12, right: 12, display: "flex", alignItems: "center", gap: 8, color: "#fff", pointerEvents: "none" }}>
          <Sparkles size={14} color={ACCENT} />
          <span style={{ fontSize: 12, fontWeight: 800, flex: 1 }}>Money Vault · drag to look around · VR/AR button bottom-right</span>
          <button onClick={onClose} style={{ pointerEvents: "auto", border: "none", borderRadius: "50%", width: 28, height: 28, background: "rgba(255,255,255,0.18)", color: "#fff", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}><X size={14} /></button>
        </div>
        {status !== "ready" && (
          <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontSize: 12, fontWeight: 700, textAlign: "center", padding: 24, pointerEvents: "none" }}>
            {status === "loading" && "Loading 3D engine…"}
            {status === "empty" && "No spending logged this month yet — log an expense and the towers will grow."}
            {status === "error" && "Couldn't load the 3D engine (needs internet the first time)."}
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}

/* ============================================================
   ROOT — computes shared numbers once, wires GSAP ScrollTrigger
   ============================================================ */
export default function MoneyProWidgets({ state, update }) {
  const root = useRef(null);
  const [xr, setXr] = useState(false);

  const { monthSpend, monthEarn, monthByCat } = useMemo(() => {
    const now = new Date();
    const mk = `${now.getFullYear()}-${pad(now.getMonth() + 1)}`;
    const by = {};
    let spend = 0, earn = 0;
    (state.moneyEntries || []).forEach((e) => {
      if (!e.date || !String(e.date).startsWith(mk)) return;
      if (e.type === "spend") { spend += e.amount || 0; const k = e.category || "other"; by[k] = (by[k] || 0) + (e.amount || 0); }
      else if (e.type === "earn") earn += e.amount || 0;
    });
    return { monthSpend: spend, monthEarn: earn, monthByCat: by };
  }, [state.moneyEntries]);

  const net = (state.totalEarnLife || 0) - (state.totalSpendLife || 0);

  // GSAP + ScrollTrigger: reveal each card as it scrolls into view of the
  // Money tab's own scroll container (not the window).
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    gsap.registerPlugin(ScrollTrigger);
    const scroller = el.closest(".btl-scroll") || undefined;
    const ctx = gsap.context(() => {
      gsap.utils.toArray(".mp-card").forEach((card, i) => {
        gsap.fromTo(card,
          { autoAlpha: 0, y: 36, scale: 0.97 },
          {
            autoAlpha: 1, y: 0, scale: 1, duration: 0.7, ease: "power3.out", delay: i === 0 ? 0 : 0,
            scrollTrigger: { trigger: card, scroller, start: "top 94%", once: true },
          });
      });
      ScrollTrigger.refresh();
    }, el);
    return () => ctx.revert();
  }, []);

  return (
    <div ref={root} style={{ display: "flex", flexDirection: "column", gap: 12, marginBottom: 16 }}>
      <style>{`@property --mp-beam{syntax:'<angle>';inherits:false;initial-value:0deg}@keyframes mpBeam{to{--mp-beam:360deg}}`}</style>
      <VaultHero net={net} monthSpend={monthSpend} monthEarn={monthEarn} onOpen3D={() => setXr(true)} />
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
        <div style={{ flex: "1 1 280px", minWidth: 0 }}><SafeToSpend state={state} update={update} monthSpend={monthSpend} /></div>
        <div style={{ flex: "1.2 1 300px", minWidth: 0 }}><Budgets state={state} update={update} monthByCat={monthByCat} /></div>
      </div>
      <SavingsGoals state={state} update={update} />
      <Bills state={state} update={update} />
      <AnimatePresence>{xr && <VaultXR monthByCat={monthByCat} net={net} onClose={() => setXr(false)} />}</AnimatePresence>
    </div>
  );
}
