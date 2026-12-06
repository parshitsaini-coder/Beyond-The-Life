"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence, LayoutGroup, useReducedMotion } from "framer-motion";
import { ArrowUpRight, ArrowDownRight, Plus, ImagePlus, X, Smile, Meh, Frown, CheckCircle2, Sparkles } from "lucide-react";
import { useCountUp } from "@/components/GoalsHub";

/* DASHBOARD "Earn / Spend money" widget — full upgrade.
   Same state + same popup flow as before (earnToday / spendToday / notes / uploadedImage / moodLog,
   Add → category/photo popup), new smart UI: sliding Earn|Spend switch, glowing amount field, quick-amount chips,
   live today strip with 7-day mini bars, notes + photo tile, animated mood picker, and a floating "+₹" burst
   whenever a new entry is saved. Compact by default, scales up inside the expanded popup. No new dependency. */

const EASE = [0.22, 1, 0.36, 1];
const GREEN = "#2fa36b", ROSE = "#e0556b", AMBER = "#f4a261";
const pad2 = (n) => String(n).padStart(2, "0");
const isoOf = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const inr = (n) => `₹${Math.round(n || 0).toLocaleString("en-IN")}`;

const CSS = `
@keyframes mqGlow { 0%,100% { opacity: .35; transform: scale(1); } 50% { opacity: .7; transform: scale(1.18); } }
@keyframes mqSheen { from { transform: translateX(-140%) skewX(-18deg); } to { transform: translateX(420%) skewX(-18deg); } }
@keyframes mqRipple { from { transform: scale(0); opacity: .5; } to { transform: scale(2.6); opacity: 0; } }
.mq-glow { animation: mqGlow 3.4s ease-in-out infinite; }
.mq-sheen { animation: mqSheen 3.6s ease-in-out infinite; }
.mq-in::placeholder { opacity: .45; }
.mq-in::-webkit-outer-spin-button, .mq-in::-webkit-inner-spin-button { -webkit-appearance: none; margin: 0; }
.mq-in[type=number] { -moz-appearance: textfield; }
@media (prefers-reduced-motion: reduce) { .mq-glow, .mq-sheen { animation: none !important; } }
`;

function Num({ value, reduce }) {
  const v = useCountUp(value, { reduce, duration: 0.7 });
  return <>{inr(v)}</>;
}

function MiniBars({ values, color }) {
  const mx = Math.max(...values, 1);
  return (
    <div style={{ display: "flex", alignItems: "flex-end", gap: 2, height: 11 }} aria-hidden>
      {values.map((v, i) => (
        <motion.i key={i} initial={{ height: 2 }} animate={{ height: Math.max(2, (v / mx) * 11) }} transition={{ duration: 0.7, ease: EASE, delay: 0.1 + i * 0.04 }}
          style={{ flex: 1, minWidth: 3, maxWidth: 16, borderRadius: 2, background: color, opacity: i === values.length - 1 ? 1 : 0.45 }} />
      ))}
    </div>
  );
}

export default function MoneyQuickCard({ state, update, onOpenEarn, onOpenSpend, onImageFile, onImageDrop, fileRef, todayMood, onSetMood, textColor }) {
  const reduce = useReducedMotion();
  const [mode, setMode] = useState("earn");
  const [drag, setDrag] = useState(false);
  const [ripple, setRipple] = useState(0);
  const [bursts, setBursts] = useState([]);
  const earn = mode === "earn";
  const accent = earn ? GREEN : ROSE;
  const field = earn ? "earnToday" : "spendToday";
  const amount = state[field] ?? "";
  const ok = parseFloat(amount) > 0;
  const fg = textColor || "#fffcf2";
  const box = useRef(null);
  const [zoom, setZoom] = useState(1);
  useEffect(() => {
    const el = box.current?.parentElement;
    if (!el || typeof ResizeObserver === "undefined") return undefined;
    const ro = new ResizeObserver(() => {
      const w = el.clientWidth, h = el.clientHeight;
      const z = Math.max(1, Math.min(1.9, Math.min(w / 190, h / 205)));
      setZoom((p) => (Math.abs(p - z) > 0.03 ? Number(z.toFixed(2)) : p));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  /* today + last 7 days from the existing daily aggregate */
  const week = useMemo(() => {
    const hist = state.moneyHistory || {};
    const now = new Date();
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (6 - i));
      const r = hist[isoOf(d)] || {};
      return { earn: r.earn || 0, spend: r.spend || 0 };
    });
  }, [state.moneyHistory]);
  const today = week[6];
  const net = today.earn - today.spend;

  /* floating +₹ burst when a new entry gets saved (totals go up) */
  const prev = useRef({ e: state.totalEarnLife || 0, s: state.totalSpendLife || 0 });
  useEffect(() => {
    const e = state.totalEarnLife || 0, s = state.totalSpendLife || 0;
    const add = [];
    if (e > prev.current.e) add.push({ id: `e${Date.now()}`, v: e - prev.current.e, c: GREEN, sign: "+" });
    if (s > prev.current.s) add.push({ id: `s${Date.now()}`, v: s - prev.current.s, c: ROSE, sign: "−" });
    prev.current = { e, s };
    if (add.length) {
      setBursts((b) => [...b, ...add]);
      setTimeout(() => setBursts((b) => b.filter((x) => !add.some((a) => a.id === x.id))), 1800);
    }
  }, [state.totalEarnLife, state.totalSpendLife]);

  const setAmt = (v) => update((s) => { s[field] = v; return s; });
  const bump = (n) => setAmt(String((parseFloat(amount) || 0) + n));
  const submit = () => { if (!ok) return; setRipple((r) => r + 1); (earn ? onOpenEarn : onOpenSpend)(); };
  const setNotes = (val) => update((s) => {
    s.notes = val;
    const day = isoOf(new Date());
    const cur = s.dailyLogs?.[day] || {};
    s.dailyLogs = { ...(s.dailyLogs || {}), [day]: { ...cur, notes: val } };
    return s;
  });
  const clearAll = () => update((s) => { s.notes = ""; s.uploadedImage = null; return s; });
  const removePhoto = (e) => { e.stopPropagation(); update((s) => { s.uploadedImage = null; return s; }); };

  const glass = { background: "rgba(255,255,255,0.12)", border: "1px solid rgba(255,255,255,0.16)", backdropFilter: "blur(8px)", WebkitBackdropFilter: "blur(8px)" };

  return (
    <div ref={box} className="btl-scroll" style={{ position: "relative", display: "flex", flexDirection: "column", gap: 5, height: "100%", overflowY: "auto", overflowX: "hidden", color: fg, zoom: zoom !== 1 ? zoom : undefined }}>
      <style>{CSS}</style>
      {/* ambient glow that follows the mode colour */}
      <span aria-hidden className="mq-glow" style={{ position: "absolute", right: -30, top: -30, width: 110, height: 110, borderRadius: "50%", background: `radial-gradient(circle, ${accent}66, transparent 65%)`, pointerEvents: "none", transition: "background .4s" }} />

      {/* header: switch + today's net */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6, position: "relative" }}>
        <LayoutGroup id="mq-sw">
          <div style={{ display: "inline-flex", padding: 2, borderRadius: 999, ...glass }}>
            {[["earn", "Earn", GREEN, ArrowUpRight], ["spend", "Spend", ROSE, ArrowDownRight]].map(([id, label, c, Ico]) => (
              <button key={id} type="button" onClick={() => setMode(id)}
                style={{ position: "relative", border: 0, background: "transparent", cursor: "pointer", padding: "3px 8px", borderRadius: 999, fontSize: 9.5, fontWeight: 900, color: mode === id ? "#fff" : fg, display: "inline-flex", alignItems: "center", gap: 2 }}>
                {mode === id && <motion.span layoutId="mq-pill" transition={{ type: "spring", bounce: 0.18, duration: 0.4 }} style={{ position: "absolute", inset: 0, borderRadius: 999, background: c, boxShadow: `0 4px 12px ${c}77` }} />}
                <span style={{ position: "relative", zIndex: 1, display: "inline-flex", alignItems: "center", gap: 2 }}><Ico size={10} />{label}</span>
              </button>
            ))}
          </div>
        </LayoutGroup>
        <motion.span key={net >= 0 ? "p" : "n"} initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 420, damping: 20 }}
          style={{ fontSize: 9, fontWeight: 900, padding: "2px 7px", borderRadius: 999, background: net >= 0 ? "rgba(47,163,107,0.25)" : "rgba(224,85,107,0.25)", color: net >= 0 ? "#7be0a8" : "#ff9aa8", whiteSpace: "nowrap" }}>
          {net >= 0 ? "+" : "−"}<Num value={Math.abs(net)} reduce={reduce} /> today
        </motion.span>
      </div>

      {/* amount field */}
      <motion.div key={mode} initial={{ opacity: 0, x: earn ? -10 : 10 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.28, ease: EASE }} style={{ position: "relative" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 4, padding: "3px 4px 3px 8px", borderRadius: 12, background: "rgba(255,255,255,0.92)", border: `1.5px solid ${accent}`, boxShadow: `0 0 0 3px ${accent}22, 0 6px 16px rgba(0,0,0,0.18)`, transition: "box-shadow .3s, border-color .3s" }}>
          <span style={{ fontSize: 14, fontWeight: 900, color: accent }}>₹</span>
          <input className="mq-in" type="number" inputMode="decimal" placeholder="Amount" value={amount}
            onChange={(e) => setAmt(e.target.value)} onKeyDown={(e) => e.key === "Enter" && submit()}
            style={{ flex: 1, minWidth: 0, border: 0, outline: "none", background: "transparent", fontSize: 14, fontWeight: 900, color: "#252422", letterSpacing: -0.4 }} />
          <AnimatePresence>
            {ok && <motion.button key="clr" type="button" aria-label="Clear amount" initial={{ opacity: 0, scale: 0.5 }} animate={{ opacity: 0.6, scale: 1 }} exit={{ opacity: 0, scale: 0.5 }} onClick={() => setAmt("")}
              style={{ border: 0, background: "transparent", color: "#252422", cursor: "pointer", padding: 0, display: "inline-flex" }}><X size={12} /></motion.button>}
          </AnimatePresence>
          <motion.button type="button" onClick={submit} disabled={!ok}
            whileHover={ok ? { scale: 1.07 } : undefined} whileTap={ok ? { scale: 0.9 } : undefined}
            animate={ok ? { opacity: 1 } : { opacity: 0.4 }}
            style={{ position: "relative", overflow: "hidden", border: 0, cursor: ok ? "pointer" : "not-allowed", padding: "5px 9px", borderRadius: 9, background: accent, color: "#fff", fontSize: 10, fontWeight: 900, display: "inline-flex", alignItems: "center", gap: 2, flexShrink: 0 }}>
            {ok && <span className="mq-sheen" aria-hidden style={{ position: "absolute", top: 0, bottom: 0, width: "30%", background: "linear-gradient(100deg, transparent, rgba(255,255,255,0.5), transparent)" }} />}
            <AnimatePresence>{ripple > 0 && <motion.i key={ripple} aria-hidden initial={{ scale: 0, opacity: 0.5 }} animate={{ scale: 2.6, opacity: 0 }} transition={{ duration: 0.6 }} style={{ position: "absolute", inset: 0, margin: "auto", width: 20, height: 20, borderRadius: "50%", background: "#fff" }} />}</AnimatePresence>
            <Plus size={11} style={{ position: "relative" }} /><span style={{ position: "relative" }}>Add</span>
          </motion.button>
        </div>
        {/* floating +₹ bursts */}
        <AnimatePresence>
          {bursts.map((b) => (
            <motion.div key={b.id} initial={{ opacity: 0, y: 6, scale: 0.7 }} animate={{ opacity: [0, 1, 1, 0], y: -34, scale: 1.1 }} exit={{ opacity: 0 }} transition={{ duration: 1.6, ease: "easeOut" }}
              style={{ position: "absolute", right: 8, top: -6, pointerEvents: "none", fontSize: 13, fontWeight: 900, color: b.c, textShadow: "0 2px 10px rgba(0,0,0,0.5)", zIndex: 5 }}>
              {b.sign}{inr(b.v)} <Sparkles size={11} style={{ verticalAlign: -1 }} />
            </motion.div>
          ))}
        </AnimatePresence>
      </motion.div>

      {/* quick chips */}
      <div style={{ display: "flex", gap: 3, flexWrap: "wrap", alignItems: "center" }}>
        {[100, 500, 1000].map((n) => (
          <motion.button key={n} type="button" whileHover={{ y: -2 }} whileTap={{ scale: 0.88 }} onClick={() => bump(n)}
            style={{ ...glass, cursor: "pointer", color: fg, borderRadius: 999, padding: "1px 7px", fontSize: 9, fontWeight: 800 }}>+{n}</motion.button>
        ))}
      </div>

      {/* today strip */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 5 }}>
        {[["Earned", today.earn, GREEN, week.map((w) => w.earn)], ["Spent", today.spend, ROSE, week.map((w) => w.spend)]].map(([label, v, c, series], i) => (
          <motion.div key={label} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 + i * 0.07, ease: EASE }} whileHover={{ y: -2 }}
            style={{ ...glass, borderRadius: 10, padding: "3px 7px", minWidth: 0 }}>
            <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 4 }}>
              <span style={{ fontSize: 8.5, fontWeight: 800, opacity: 0.75, display: "inline-flex", alignItems: "center", gap: 3 }}><i style={{ width: 5, height: 5, borderRadius: "50%", background: c, display: "inline-block" }} />{label}</span>
              <span style={{ fontSize: 11, fontWeight: 900, letterSpacing: -0.3, whiteSpace: "nowrap" }}><Num value={v} reduce={reduce} /></span>
            </div>
            <div style={{ marginTop: 2 }}><MiniBars values={series} color={c} /></div>
          </motion.div>
        ))}
      </div>

      {/* notes + photo */}
      <div style={{ display: "flex", gap: 5, alignItems: "stretch" }}>
        <textarea className="mq-in" value={state.notes || ""} onChange={(e) => setNotes(e.target.value)} placeholder="Notes…"
          style={{ flex: 1, minWidth: 0, minHeight: 30, height: 32, resize: "none", borderRadius: 10, ...glass, color: fg, padding: "5px 7px", fontSize: 9.5, outline: "none", fontFamily: "inherit" }} />
        <motion.div
          whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
          onClick={() => fileRef.current?.click()}
          onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
          onDrop={(e) => { e.preventDefault(); setDrag(false); const f = e.dataTransfer.files?.[0]; if (f) onImageDrop(f); }}
          style={{ position: "relative", width: 36, flexShrink: 0, borderRadius: 10, cursor: "pointer", overflow: "hidden", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 1, border: `1.5px dashed ${drag ? accent : "rgba(255,255,255,0.4)"}`, background: drag ? `${accent}33` : "rgba(255,255,255,0.08)", fontSize: 7.5, fontWeight: 800, transition: "background .2s, border-color .2s" }}>
          {state.uploadedImage ? (
            <>
              <img src={state.uploadedImage} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
              <button type="button" onClick={removePhoto} aria-label="Remove photo" style={{ position: "absolute", top: 2, right: 2, width: 14, height: 14, borderRadius: "50%", border: 0, background: "rgba(0,0,0,0.6)", color: "#fff", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", padding: 0 }}><X size={9} /></button>
            </>
          ) : (
            <><motion.span animate={reduce ? undefined : { y: [0, -2, 0] }} transition={{ duration: 2.2, repeat: Infinity }} style={{ display: "inline-flex" }}><ImagePlus size={12} /></motion.span>Photo</>
          )}
        </motion.div>
        <input ref={fileRef} type="file" accept="image/*" onChange={onImageFile} style={{ display: "none" }} />
      </div>

      <AnimatePresence>
        {(state.notes || state.uploadedImage) && (
          <motion.button type="button" key="done" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} whileHover={{ y: -1 }} whileTap={{ scale: 0.96 }} onClick={clearAll}
            title="Clears today's draft notes and photo (saved memories stay)"
            style={{ border: 0, borderRadius: 9, padding: "4px 0", background: GREEN, color: "#fff", fontSize: 9, fontWeight: 900, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 4, overflow: "hidden" }}>
            <CheckCircle2 size={11} />Done, clear notes and photo
          </motion.button>
        )}
      </AnimatePresence>

      {/* mood */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", paddingTop: 4, marginTop: "auto", borderTop: "1px solid rgba(255,255,255,0.14)" }}>
        <span style={{ fontSize: 9.5, fontWeight: 900 }}>Today's mood</span>
        <div style={{ display: "flex", gap: 4 }}>
          {[["happy", Smile, "#2fa36b", "Happy"], ["neutral", Meh, AMBER, "Neutral"], ["sad", Frown, ROSE, "Sad"]].map(([id, Ico, c, t]) => {
            const on = todayMood === id;
            return (
              <motion.button key={id} type="button" title={t} aria-pressed={on} onClick={() => onSetMood(id)}
                whileHover={{ y: -2, rotate: -8 }} whileTap={{ scale: 0.82 }}
                animate={on ? { scale: [1, 1.28, 1] } : { scale: 1 }} transition={{ type: "spring", stiffness: 420, damping: 16 }}
                style={{ width: 22, height: 22, borderRadius: "50%", cursor: "pointer", display: "inline-flex", alignItems: "center", justifyContent: "center", padding: 0, border: `1.5px solid ${on ? c : "rgba(255,255,255,0.3)"}`, background: on ? c : "rgba(255,255,255,0.1)", color: on ? "#fff" : fg, boxShadow: on ? `0 0 12px ${c}99` : "none" }}>
                <Ico size={13} />
              </motion.button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
