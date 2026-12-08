"use client";
import { useState, useMemo, useEffect, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import {
  FileText, X, Calendar, Check, Download, Sparkles, Flame, Smile, Target, Clock, Timer, Dumbbell,
  Droplets, Wallet, Camera, BarChart3, ExternalLink, Gauge, Palette, Layers,
} from "lucide-react";
import { PDF_CATEGORIES, PDF_QUALITY, PDF_THEMES, buildPdfReport, categoryCounts, isoRange } from "@/lib/pdfStudioBuilder";

/* ---------------------------------------------------------------
   PDF STUDIO — popup opened from the "PDF" pill in Analytics.
   Pick categories, a date range, a quality level and a cover theme,
   then generate a designed multi-page PDF (see lib/pdfStudioBuilder).
   --------------------------------------------------------------- */

const ICONS = { chart: BarChart3, smile: Smile, check: Check, target: Target, clock: Clock, timer: Timer, dumbbell: Dumbbell, drop: Droplets, wallet: Wallet, camera: Camera };
const dISO = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const todayISO = () => dISO(new Date());
const daysAgo = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return dISO(d); };
const EASE = [0.16, 1, 0.3, 1];

function earliestDate(state) {
  const keys = [
    ...Object.keys(state.completionHistory || {}), ...Object.keys(state.moodLog || {}), ...Object.keys(state.moneyHistory || {}),
    ...Object.keys(state.fitnessLog || {}), ...Object.keys(state.focusTimer?.history || {}), ...Object.keys(state.water?.log || {}),
    ...Object.keys(state.dailyLogs || {}),
  ].filter((k) => /^\d{4}-\d{2}-\d{2}$/.test(k)).sort();
  return keys[0] || daysAgo(29);
}

const CSS = `
@keyframes pdfs-spin{to{transform:rotate(360deg)}}
@keyframes pdfs-float{0%,100%{transform:translateY(0) rotate(-4deg)}50%{transform:translateY(-6px) rotate(3deg)}}
@keyframes pdfs-shine{0%{transform:translateX(-120%)}60%,100%{transform:translateX(220%)}}
@keyframes pdfs-pulse{0%,100%{opacity:.55;transform:scale(1)}50%{opacity:1;transform:scale(1.12)}}
@keyframes pdfs-stripes{to{background-position:28px 0}}
.pdfs-scroll::-webkit-scrollbar{width:6px}.pdfs-scroll::-webkit-scrollbar-thumb{background:rgba(255,255,255,.18);border-radius:9px}
.pdfs-date{color-scheme:dark}
.pdfs-reduce *{animation:none!important}
`;

function Burst({ color }) {
  const dots = Array.from({ length: 14 });
  return (
    <div style={{ position: "absolute", left: "50%", top: "50%", pointerEvents: "none" }}>
      {dots.map((_, i) => {
        const a = (i / dots.length) * Math.PI * 2, r = 70 + (i % 3) * 18;
        return (
          <motion.span key={i}
            initial={{ x: 0, y: 0, scale: 0, opacity: 1 }}
            animate={{ x: Math.cos(a) * r, y: Math.sin(a) * r, scale: [0, 1.2, 0], opacity: [1, 1, 0] }}
            transition={{ duration: 0.9, ease: "easeOut", delay: i * 0.012 }}
            style={{ position: "absolute", width: 7, height: 7, borderRadius: i % 2 ? 2 : 99, background: i % 3 ? color : "#fff" }} />
        );
      })}
    </div>
  );
}

export default function PdfStudioModal({ state, user, onClose }) {
  const reduce = useReducedMotion();
  const [mounted, setMounted] = useState(false);
  const [from, setFrom] = useState(() => daysAgo(29));
  const [to, setTo] = useState(todayISO);
  const [preset, setPreset] = useState("30D");
  const [sel, setSel] = useState(() => PDF_CATEGORIES.map((c) => c.id));
  const [quality, setQuality] = useState("high");
  const [theme, setTheme] = useState("sunrise");
  const [phase, setPhase] = useState("idle"); // idle | building | done | error
  const [pct, setPct] = useState(0);
  const [label, setLabel] = useState("");
  const [result, setResult] = useState(null); // { url, size, name }
  const urlRef = useRef(null);

  useEffect(() => { setMounted(true); const k = (e) => e.key === "Escape" && phase !== "building" && onClose(); window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [onClose, phase]);
  useEffect(() => () => { if (urlRef.current) URL.revokeObjectURL(urlRef.current); }, []);

  const dates = useMemo(() => isoRange(from, to), [from, to]);
  const counts = useMemo(() => categoryCounts(state, dates), [state, dates]);
  const valid = dates.length > 0 && sel.length > 0;
  const allOn = sel.length === PDF_CATEGORIES.length;
  const q = PDF_QUALITY[quality];
  const th = PDF_THEMES[theme];
  const pagesEst = 1 + sel.length + (sel.includes("money") ? 0 : 0);

  const applyPreset = (p) => {
    setPreset(p); setTo(todayISO());
    if (p === "7D") setFrom(daysAgo(6));
    else if (p === "30D") setFrom(daysAgo(29));
    else if (p === "90D") setFrom(daysAgo(89));
    else if (p === "Month") { const d = new Date(); setFrom(dISO(new Date(d.getFullYear(), d.getMonth(), 1))); }
    else if (p === "All") setFrom(earliestDate(state));
  };
  const toggle = (id) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const generate = useCallback(async () => {
    if (!valid || phase === "building") return;
    setPhase("building"); setPct(1); setLabel("Warming up…"); setResult(null);
    try {
      const ordered = PDF_CATEGORIES.map((c) => c.id).filter((id) => sel.includes(id));
      const doc = await buildPdfReport(state, { fromISO: from, toISO: to, ids: ordered, quality, theme, user, onProgress: (p, l) => { setPct(p); setLabel(l); } });
      setLabel("Rendering PDF…"); setPct(99);
      const pdfMakeMod = await import("pdfmake/build/pdfmake");
      const fontsMod = await import("pdfmake/build/vfs_fonts");
      const pdfMake = pdfMakeMod.default || pdfMakeMod;
      pdfMake.vfs = (fontsMod.default || fontsMod).pdfMake?.vfs || fontsMod.pdfMake?.vfs || fontsMod.vfs;
      const blob = await new Promise((res, rej) => { try { pdfMake.createPdf(doc).getBlob(res); } catch (e) { rej(e); } });
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
      const url = URL.createObjectURL(blob); urlRef.current = url;
      const name = `BTL-Report_${from}_to_${to}.pdf`;
      const a = document.createElement("a"); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
      setResult({ url, name, size: blob.size });
      setPct(100); setLabel("Done"); setPhase("done");
    } catch (e) {
      console.error("PDF Studio build failed:", e);
      setPhase("error"); setLabel(e?.message || "Something went wrong");
    }
  }, [valid, phase, sel, state, from, to, quality, theme, user]);

  if (!mounted) return null;

  const sizeLabel = result ? (result.size > 1048576 ? `${(result.size / 1048576).toFixed(1)} MB` : `${Math.round(result.size / 1024)} KB`) : "";
  const label10 = { fontSize: 10, fontWeight: 800, letterSpacing: 0.9, textTransform: "uppercase", color: "rgba(226,232,255,0.55)", marginBottom: 9, display: "flex", alignItems: "center", gap: 6 };
  const busy = phase === "building";

  return createPortal(
    <>
      <style>{CSS}</style>
      <motion.div
        onClick={() => !busy && onClose()}
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}
        style={{ position: "fixed", inset: 0, zIndex: 9000, background: "radial-gradient(circle at 50% 30%, rgba(70,70,80,0.45), rgba(4,4,6,0.86))", backdropFilter: "blur(10px)", WebkitBackdropFilter: "blur(10px)" }}
      />
      <div style={{ position: "fixed", inset: 0, zIndex: 9001, display: "flex", alignItems: "center", justifyContent: "center", padding: "3vh 3vw", pointerEvents: "none" }} className={reduce ? "pdfs-reduce" : ""}>
        <motion.div
          role="dialog" aria-modal="true" aria-label="Export PDF report"
          initial={{ opacity: 0, scale: 0.9, y: 36, rotateX: 8 }} animate={{ opacity: 1, scale: 1, y: 0, rotateX: 0 }}
          exit={{ opacity: 0, scale: 0.94, y: 20 }} transition={{ duration: 0.5, ease: EASE }}
          style={{
            pointerEvents: "auto", width: "min(920px, 100%)", maxHeight: "94vh", display: "flex", flexDirection: "column", position: "relative", overflow: "hidden",
            borderRadius: 26, color: "#eef1ff", fontFamily: "Inter, system-ui, sans-serif", transformPerspective: 1200,
            background: "linear-gradient(160deg, rgba(26,26,29,0.97), rgba(10,10,12,0.98))",
            border: "1px solid rgba(255,255,255,0.12)", boxShadow: "0 40px 100px rgba(0,0,0,0.6), inset 0 1px 0 rgba(255,255,255,0.14)",
          }}
        >
          {/* ambient glows */}
          <div aria-hidden style={{ position: "absolute", inset: 0, pointerEvents: "none", overflow: "hidden" }}>
            <div style={{ position: "absolute", width: 380, height: 380, left: -120, top: -140, borderRadius: "50%", background: "radial-gradient(circle, rgba(255,255,255,0.10), transparent 70%)", animation: "pdfs-pulse 6s ease-in-out infinite" }} />
            <div style={{ position: "absolute", width: 420, height: 420, right: -160, bottom: -180, borderRadius: "50%", background: "radial-gradient(circle, rgba(160,160,175,0.12), transparent 70%)", animation: "pdfs-pulse 7s ease-in-out infinite 1s" }} />
          </div>

          {/* header */}
          <div style={{ position: "relative", display: "flex", alignItems: "center", gap: 14, padding: "18px 22px", borderBottom: "1px solid rgba(255,255,255,0.08)", flexShrink: 0 }}>
            <div style={{ position: "relative", width: 46, height: 46, flexShrink: 0 }}>
              <div aria-hidden style={{ position: "absolute", inset: -3, borderRadius: 16, background: `conic-gradient(from 0deg, #ffffff, #71717a, #27272a, #ffffff)`, animation: "pdfs-spin 5s linear infinite", filter: "blur(5px)", opacity: 0.8 }} />
              <div style={{ position: "relative", width: 46, height: 46, borderRadius: 14, background: "linear-gradient(135deg, #ffffff, #a1a1aa)", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "inset 0 1px 0 rgba(255,255,255,.8)" }}>
                <FileText size={22} color="#0b0b0d" style={{ animation: "pdfs-float 3.2s ease-in-out infinite" }} />
              </div>
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <motion.div initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.15 }} style={{ fontSize: 17, fontWeight: 900, letterSpacing: -0.2 }}>Export PDF Report</motion.div>
              <motion.div initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.22 }} style={{ fontSize: 11.5, color: "rgba(226,232,255,0.6)", marginTop: 2 }}>
                Pick categories, dates & quality — get a designed report with charts, widgets and photos.
              </motion.div>
            </div>
            <motion.button type="button" onClick={onClose} disabled={busy} aria-label="Close"
              whileHover={{ rotate: 90, scale: 1.1 }} whileTap={{ scale: 0.9 }}
              style={{ width: 32, height: 32, borderRadius: "50%", border: "1px solid rgba(255,255,255,0.16)", background: "rgba(255,255,255,0.06)", color: "#fff", cursor: busy ? "not-allowed" : "pointer", display: "flex", alignItems: "center", justifyContent: "center", opacity: busy ? 0.4 : 1 }}>
              <X size={15} />
            </motion.button>
          </div>

          {/* body */}
          <div className="pdfs-scroll" style={{ position: "relative", flex: 1, minHeight: 0, overflowY: "auto", padding: 22, display: "flex", flexWrap: "wrap", gap: 22, alignItems: "flex-start" }}>
            {/* left column: dates, quality, theme */}
            <div style={{ flex: "1 1 290px", minWidth: 0, maxWidth: "100%" }}>
              <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1, duration: 0.45, ease: EASE }}>
                <div style={label10}><Calendar size={12} /> Date range</div>
                <div style={{ display: "flex", gap: 4, padding: 4, borderRadius: 14, background: "rgba(255,255,255,0.06)", marginBottom: 12 }}>
                  {["7D", "30D", "90D", "Month", "All"].map((p) => (
                    <button key={p} type="button" onClick={() => applyPreset(p)}
                      style={{ position: "relative", flex: 1, border: "none", background: "none", color: preset === p ? "#0b0b0d" : "rgba(235,235,240,0.62)", fontSize: 11, fontWeight: 800, padding: "7px 0", cursor: "pointer", borderRadius: 10 }}>
                      {preset === p && <motion.span layoutId="pdfs-preset" transition={{ type: "spring", stiffness: 420, damping: 32 }} style={{ position: "absolute", inset: 0, borderRadius: 10, background: "#ffffff", boxShadow: "0 4px 14px rgba(255,255,255,0.25)" }} />}
                      <span style={{ position: "relative" }}>{p === "Month" ? "This month" : p === "All" ? "All time" : p}</span>
                    </button>
                  ))}
                </div>
                <div style={{ display: "flex", gap: 10 }}>
                  {[["From", from, (v) => { setFrom(v); setPreset(""); }, { max: to }], ["To", to, (v) => { setTo(v); setPreset(""); }, { min: from, max: todayISO() }]].map(([l, v, set, lim]) => (
                    <label key={l} style={{ flex: 1, display: "flex", flexDirection: "column", gap: 5, fontSize: 10.5, fontWeight: 700, color: "rgba(226,232,255,0.6)" }}>
                      {l}
                      <input type="date" className="pdfs-date" value={v} {...lim} onChange={(e) => e.target.value && set(e.target.value)}
                        onClick={(e) => { try { e.target.showPicker?.(); } catch {} }}
                        style={{ width: "100%", boxSizing: "border-box", background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.14)", borderRadius: 11, padding: "9px 10px", color: "#fff", fontSize: 12, fontFamily: "inherit", fontWeight: 600, outline: "none", cursor: "pointer" }} />
                    </label>
                  ))}
                </div>
                <div style={{ marginTop: 10, fontSize: 11.5, fontWeight: 700, color: dates.length ? "#e4e4e7" : "#ff8a8a" }}>
                  {dates.length ? <><motion.span key={dates.length} initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} style={{ display: "inline-block" }}>{dates.length}</motion.span> day{dates.length === 1 ? "" : "s"} selected</> : "“To” must be on or after “From”"}
                </div>
              </motion.div>

              <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.18, duration: 0.45, ease: EASE }} style={{ marginTop: 24 }}>
                <div style={label10}><Gauge size={12} /> PDF quality</div>
                <div style={{ display: "flex", gap: 4, padding: 4, borderRadius: 14, background: "rgba(255,255,255,0.06)" }}>
                  {Object.entries(PDF_QUALITY).map(([k, v]) => (
                    <button key={k} type="button" onClick={() => setQuality(k)}
                      style={{ position: "relative", flex: 1, border: "none", background: "none", color: quality === k ? "#0b0b0d" : "rgba(235,235,240,0.62)", fontSize: 11, fontWeight: 800, padding: "8px 0", cursor: "pointer", borderRadius: 10 }}>
                      {quality === k && <motion.span layoutId="pdfs-quality" transition={{ type: "spring", stiffness: 420, damping: 32 }} style={{ position: "absolute", inset: 0, borderRadius: 10, background: "#ffffff", boxShadow: "0 4px 14px rgba(255,255,255,0.25)" }} />}
                      <span style={{ position: "relative" }}>{v.label}</span>
                    </button>
                  ))}
                </div>
                <div style={{ display: "flex", gap: 4, marginTop: 8, height: 5 }}>
                  {Object.keys(PDF_QUALITY).map((k, i) => (
                    <motion.span key={k} animate={{ background: i <= Object.keys(PDF_QUALITY).indexOf(quality) ? "#e4e4e7" : "rgba(255,255,255,0.1)" }} style={{ flex: 1, borderRadius: 4 }} />
                  ))}
                </div>
                <AnimatePresence mode="wait">
                  <motion.div key={quality} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.18 }}
                    style={{ marginTop: 8, fontSize: 11, color: "rgba(226,232,255,0.65)" }}>
                    <b style={{ color: "#fff" }}>{q.dpi}</b> · {q.note}
                  </motion.div>
                </AnimatePresence>
              </motion.div>

              <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.26, duration: 0.45, ease: EASE }} style={{ marginTop: 24 }}>
                <div style={label10}><Palette size={12} /> Cover theme</div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8 }}>
                  {Object.entries(PDF_THEMES).map(([k, v]) => (
                    <motion.button key={k} type="button" onClick={() => setTheme(k)} whileHover={{ y: -3 }} whileTap={{ scale: 0.93 }}
                      style={{ border: theme === k ? "2px solid #fff" : "2px solid transparent", borderRadius: 13, padding: 0, cursor: "pointer", background: "none", overflow: "hidden", boxShadow: theme === k ? "0 6px 18px rgba(255,255,255,0.2)" : "none" }}>
                      <div style={{ height: 38, background: `linear-gradient(135deg, ${v.a}, ${v.c})` }} />
                      <div style={{ fontSize: 9.5, fontWeight: 800, padding: "4px 0", color: theme === k ? "#fff" : "rgba(226,232,255,0.6)", background: "rgba(255,255,255,0.06)" }}>{v.label}</div>
                    </motion.button>
                  ))}
                </div>
              </motion.div>
            </div>

            {/* right column: categories */}
            <div style={{ flex: "2 1 400px", minWidth: 0, maxWidth: "100%" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 9 }}>
                <div style={{ ...label10, marginBottom: 0 }}><Layers size={12} /> Categories <span style={{ color: "#fff" }}>{sel.length}/{PDF_CATEGORIES.length}</span></div>
                <motion.button type="button" onClick={() => setSel(allOn ? [] : PDF_CATEGORIES.map((c) => c.id))} whileTap={{ scale: 0.93 }}
                  style={{ border: "1px solid rgba(255,255,255,0.16)", background: "rgba(255,255,255,0.06)", color: "#fff", borderRadius: 99, fontSize: 10.5, fontWeight: 800, padding: "5px 12px", cursor: "pointer" }}>
                  {allOn ? "Clear all" : "Select all"}
                </motion.button>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(190px, 1fr))", gap: 10 }}>
                {PDF_CATEGORIES.map((c, i) => {
                  const on = sel.includes(c.id), Ic = ICONS[c.ic] || Sparkles, n = counts[c.id] || 0;
                  const unit = c.id === "money" || c.id === "memories" ? "item" : "day";
                  return (
                    <motion.button key={c.id} type="button" onClick={() => toggle(c.id)}
                      initial={{ opacity: 0, y: 18, scale: 0.94 }} animate={{ opacity: 1, y: 0, scale: 1 }}
                      transition={{ delay: 0.12 + i * 0.045, duration: 0.45, ease: EASE }}
                      whileHover={{ y: -4, scale: 1.02 }} whileTap={{ scale: 0.97 }}
                      style={{
                        position: "relative", textAlign: "left", cursor: "pointer", color: "#fff", borderRadius: 18, padding: 13, overflow: "hidden", fontFamily: "inherit",
                        border: `1.5px solid ${on ? "#ffffff" : "rgba(255,255,255,0.1)"}`,
                        background: on ? "linear-gradient(145deg, rgba(255,255,255,0.14), rgba(255,255,255,0.04))" : "rgba(255,255,255,0.04)",
                        boxShadow: on ? "0 8px 26px rgba(255,255,255,0.10), inset 0 1px 0 rgba(255,255,255,.18)" : "none",
                        transition: "border-color .25s, background .25s, box-shadow .25s",
                      }}>
                      {on && <span aria-hidden style={{ position: "absolute", inset: 0, background: "linear-gradient(110deg, transparent 30%, rgba(255,255,255,.14) 50%, transparent 70%)", animation: "pdfs-shine 3.6s ease-in-out infinite", animationDelay: `${i * 0.2}s` }} />}
                      <div style={{ position: "relative", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                        <motion.span animate={{ rotate: on ? [0, -10, 8, 0] : 0, scale: on ? [1, 1.18, 1] : 1 }} transition={{ duration: 0.45 }}
                          style={{ width: 38, height: 38, borderRadius: 12, display: "flex", alignItems: "center", justifyContent: "center", background: on ? "#ffffff" : "rgba(255,255,255,0.08)", boxShadow: on ? "0 4px 14px rgba(255,255,255,0.28)" : "none" }}>
                          <Ic size={18} color={on ? "#0b0b0d" : "#e4e4e7"} />
                        </motion.span>
                        <span style={{ width: 22, height: 22, borderRadius: 7, border: `1.5px solid ${on ? "#ffffff" : "rgba(255,255,255,0.25)"}`, background: on ? "#ffffff" : "transparent", display: "flex", alignItems: "center", justifyContent: "center" }}>
                          <AnimatePresence>{on && <motion.span initial={{ scale: 0, rotate: -90 }} animate={{ scale: 1, rotate: 0 }} exit={{ scale: 0 }} transition={{ type: "spring", stiffness: 500, damping: 22 }} style={{ display: "flex" }}><Check size={14} color="#0b0b0d" strokeWidth={3} /></motion.span>}</AnimatePresence>
                        </span>
                      </div>
                      <div style={{ position: "relative", fontSize: 13, fontWeight: 800, marginTop: 10 }}>{c.label}</div>
                      <div style={{ position: "relative", fontSize: 10.5, color: "rgba(226,232,255,0.58)", marginTop: 2 }}>{c.short}</div>
                      <div style={{ position: "relative", marginTop: 8, display: "inline-block", fontSize: 10, fontWeight: 800, padding: "3px 9px", borderRadius: 99, background: n ? "rgba(255,255,255,0.14)" : "rgba(255,255,255,0.07)", color: n ? "#fff" : "rgba(235,235,240,0.45)" }}>
                        {n ? `${n} ${unit}${n === 1 ? "" : "s"} of data` : "no data in range"}
                      </div>
                    </motion.button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* footer / generate */}
          <div style={{ position: "relative", padding: "14px 22px 18px", borderTop: "1px solid rgba(255,255,255,0.08)", flexShrink: 0, background: "rgba(0,0,0,0.35)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
              <div style={{ flex: "1 1 220px", minWidth: 0 }}>
                <AnimatePresence mode="wait" initial={false}>
                  {phase === "idle" || phase === "error" ? (
                    <motion.div key="sum" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}>
                      <div style={{ fontSize: 12.5, fontWeight: 800 }}>{sel.length} categor{sel.length === 1 ? "y" : "ies"} · {dates.length} days · ≈{pagesEst}+ pages</div>
                      <div style={{ fontSize: 11, color: phase === "error" ? "#ff8a8a" : "rgba(226,232,255,0.55)", marginTop: 2 }}>{phase === "error" ? `Couldn't build: ${label}` : `${q.label} quality · ${th.label} cover`}</div>
                    </motion.div>
                  ) : phase === "building" ? (
                    <motion.div key="prog" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11.5, fontWeight: 800, marginBottom: 6 }}><span>{label}</span><span>{pct}%</span></div>
                      <div style={{ height: 8, borderRadius: 99, background: "rgba(255,255,255,0.1)", overflow: "hidden" }}>
                        <motion.div animate={{ width: `${pct}%` }} transition={{ ease: "easeOut", duration: 0.35 }}
                          style={{ height: "100%", borderRadius: 99, background: `repeating-linear-gradient(115deg, #ffffff, #ffffff 10px, #a1a1aa 10px, #a1a1aa 20px)`, backgroundSize: "28px 100%", animation: "pdfs-stripes .8s linear infinite" }} />
                      </div>
                    </motion.div>
                  ) : (
                    <motion.div key="done" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                      <div style={{ fontSize: 12.5, fontWeight: 800, color: "#ffffff" }}>Your PDF is ready · {sizeLabel}</div>
                      <div style={{ fontSize: 11, color: "rgba(226,232,255,0.55)", marginTop: 2 }}>Downloaded as {result?.name}</div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {phase === "done" && result && (
                <motion.a href={result.url} target="_blank" rel="noreferrer" initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} whileHover={{ y: -2 }} whileTap={{ scale: 0.96 }}
                  style={{ display: "inline-flex", alignItems: "center", gap: 6, textDecoration: "none", color: "#fff", fontSize: 12, fontWeight: 800, padding: "11px 16px", borderRadius: 14, border: "1px solid rgba(255,255,255,0.2)", background: "rgba(255,255,255,0.08)" }}>
                  <ExternalLink size={14} /> Open
                </motion.a>
              )}

              <motion.button type="button" onClick={generate} disabled={!valid || busy}
                whileHover={valid && !busy ? { y: -2, scale: 1.02 } : undefined} whileTap={valid && !busy ? { scale: 0.96 } : undefined}
                style={{
                  position: "relative", overflow: "hidden", border: "none", borderRadius: 16, padding: "13px 26px", color: valid ? "#0b0b0d" : "#fff", fontSize: 13.5, fontWeight: 900, fontFamily: "inherit",
                  cursor: valid && !busy ? "pointer" : "not-allowed", display: "inline-flex", alignItems: "center", gap: 9, flex: "0 0 auto",
                  background: valid ? "#ffffff" : "rgba(255,255,255,0.12)", opacity: valid ? 1 : 0.6,
                  boxShadow: valid ? "0 10px 30px rgba(255,255,255,0.22), inset 0 1px 0 rgba(255,255,255,.9)" : "none",
                }}>
                {valid && !busy && <span aria-hidden style={{ position: "absolute", inset: 0, background: "linear-gradient(110deg, transparent 30%, rgba(0,0,0,.12) 50%, transparent 70%)", animation: "pdfs-shine 2.8s ease-in-out infinite" }} />}
                <span style={{ position: "relative", display: "inline-flex", alignItems: "center", gap: 9 }}>
                  {busy ? <motion.span animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 0.9, ease: "linear" }} style={{ display: "flex" }}><Sparkles size={16} /></motion.span> : <Download size={16} />}
                  {busy ? "Building…" : phase === "done" ? "Download again" : phase === "error" ? "Retry" : "Generate PDF"}
                </span>
                {phase === "done" && <Burst color="#d4d4d8" key={result?.url} />}
              </motion.button>
            </div>
          </div>
        </motion.div>
      </div>
    </>,
    document.body
  );
}
