"use client";
/* Life Story UI kit — header pills, Filters popover, Theme popover.
   Visual language = the rest of BTL: cream glass, ink text, amber (#fca311) accent.
   All entrance motion that must never leave anything hidden is CSS (fill-mode: backwards),
   so a re-render can't strand an element at opacity 0. Framer is used for the popover
   spring in/out, hover/tap and the shared-layout selection ring. */
import { useEffect, useMemo, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Search, X, SlidersHorizontal, Palette, Type, Bold, Camera, CalendarDays, BookOpen,
  RotateCcw, Check, Sparkles, Minus, Plus, PenLine, FileText,
} from "lucide-react";

const AMBER = "#fca311";
const INK = "#252422";
const MUTED = "#8c856f";

/* ---------------- helpers ---------------- */
export function stripHtml(html = "") {
  return String(html)
    .replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\s+/g, " ").trim();
}
export const wordCount = (html) => { const t = stripHtml(html); return t ? t.split(" ").length : 0; };
export const photoCount = (entry) => (entry?.images || []).filter(Boolean).length;

export function relativeDay(iso) {
  const a = new Date(iso + "T00:00:00"), b = new Date(); b.setHours(0, 0, 0, 0);
  const d = Math.round((b - a) / 86400000);
  if (d <= 0) return "today";
  if (d === 1) return "yesterday";
  if (d < 14) return `${d} days ago`;
  if (d < 60) return `${Math.round(d / 7)} weeks ago`;
  if (d < 365) return `${Math.round(d / 30)} months ago`;
  const y = Math.floor(d / 365); return `${y} year${y > 1 ? "s" : ""} ago`;
}
const monthKey = (iso) => iso.slice(0, 7);
const monthLabel = (key) => new Date(key + "-01T00:00:00").toLocaleDateString(undefined, { month: "short", year: "numeric" });

/* ---------------- CSS ---------------- */
const CSS = `
@keyframes lsRise { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: none; } }
@keyframes lsSheen { from { background-position: -200% 0; } to { background-position: 200% 0; } }
@keyframes lsWiggle { 0%,100% { transform: rotate(0); } 25% { transform: rotate(-16deg); } 75% { transform: rotate(12deg); } }
@keyframes lsFloat { 0%,100% { transform: translate(0,0) scale(1); } 50% { transform: translate(-14px,10px) scale(1.12); } }
@keyframes lsPenWrite { 0%,100% { transform: translate(0,0) rotate(0); } 30% { transform: translate(2px,-1px) rotate(8deg); } 60% { transform: translate(-1px,1px) rotate(-6deg); } }
@keyframes lsPing { 0% { transform: scale(1); opacity: .6; } 100% { transform: scale(2.4); opacity: 0; } }
.ls-rise { animation: lsRise .5s cubic-bezier(.2,.8,.2,1) calc(var(--i, 0) * 45ms) backwards; }
.ls-header { position: relative; background: linear-gradient(180deg, #ffffff 0%, #faf7ee 100%); }
.ls-header::after {
  content: ""; position: absolute; left: 0; right: 0; bottom: -1px; height: 2px; pointer-events: none;
  background: linear-gradient(90deg, transparent, #fca311, #ffe2a8, #fca311, transparent); background-size: 200% 100%;
  animation: lsSheen 5s linear infinite; opacity: .85;
}
.ls-pen { display: inline-flex; animation: lsPenWrite 3.2s ease-in-out infinite; transform-origin: 20% 80%; }
.ls-pill {
  position: relative; display: inline-flex; align-items: center; gap: 6px; cursor: pointer; border-radius: 999px;
  padding: 6px 12px; font-size: 10.5px; font-weight: 800; color: ${INK}; letter-spacing: .1px;
  border: 1px solid rgba(37,36,34,.14); background: linear-gradient(180deg, #ffffff, #f5f1e4);
  box-shadow: 0 1px 0 #fff inset, 0 2px 6px rgba(37,36,34,.08); transition: box-shadow .25s, border-color .25s, color .25s;
}
.ls-pill:hover { border-color: rgba(252,163,17,.7); box-shadow: 0 1px 0 #fff inset, 0 6px 16px rgba(252,163,17,.25); }
.ls-pill[data-active="1"] { color: #fff; border-color: #f08a00; background: linear-gradient(135deg, #fdb12e, #ff8a1f); box-shadow: 0 6px 18px rgba(252,163,17,.45), 0 1px 0 rgba(255,255,255,.5) inset; }
.ls-pill:hover .ls-wig { animation: lsWiggle .55s ease; }
.ls-pill:hover .ls-spin { transform: rotate(120deg); }
.ls-spin { transition: transform .5s cubic-bezier(.3,1.3,.5,1); display: inline-flex; }
.ls-wig { display: inline-flex; }
.ls-badge {
  position: absolute; top: -6px; right: -4px; min-width: 16px; height: 16px; border-radius: 99px; padding: 0 4px; box-sizing: border-box;
  display: flex; align-items: center; justify-content: center; font-size: 9px; font-weight: 900; color: #fff;
  background: ${INK}; border: 1.5px solid #fff;
}
.ls-badge::before { content: ""; position: absolute; inset: -1px; border-radius: 99px; border: 1.5px solid ${AMBER}; animation: lsPing 1.8s ease-out infinite; }
.ls-panel-aurora { position: absolute; width: 190px; height: 190px; right: -60px; top: -80px; border-radius: 50%; pointer-events: none;
  background: radial-gradient(circle, rgba(252,163,17,.38), transparent 68%); filter: blur(10px); animation: lsFloat 7s ease-in-out infinite; }
.ls-panel-aurora.b { left: -70px; right: auto; top: auto; bottom: -90px; background: radial-gradient(circle, rgba(152,193,217,.35), transparent 68%); animation-duration: 9s; animation-direction: reverse; }
.ls-scroll { scrollbar-width: thin; scrollbar-color: rgba(252,163,17,.5) transparent; }
.ls-scroll::-webkit-scrollbar { width: 6px; height: 6px; }
.ls-scroll::-webkit-scrollbar-thumb { background: rgba(252,163,17,.45); border-radius: 99px; }
.ls-input { display: flex; align-items: center; gap: 8px; border-radius: 14px; padding: 0 10px; height: 38px; background: rgba(255,255,255,.9);
  border: 1px solid rgba(37,36,34,.12); transition: border-color .2s, box-shadow .2s; }
.ls-input:focus-within { border-color: ${AMBER}; box-shadow: 0 0 0 4px rgba(252,163,17,.18); }
.ls-input input { flex: 1; min-width: 0; border: none; outline: none; background: transparent; font-size: 12px; font-weight: 600; color: ${INK}; }
.ls-chip { flex-shrink: 0; cursor: pointer; border-radius: 99px; padding: 5px 11px; font-size: 10px; font-weight: 800; color: ${INK};
  border: 1px solid rgba(37,36,34,.12); background: rgba(255,255,255,.85); display: inline-flex; align-items: center; gap: 5px; transition: background .2s, border-color .2s, color .2s, transform .2s; }
.ls-chip:hover { border-color: rgba(252,163,17,.7); transform: translateY(-1px); }
.ls-chip[data-on="1"] { color: #fff; background: linear-gradient(135deg, #fdb12e, #ff8a1f); border-color: #f08a00; box-shadow: 0 4px 12px rgba(252,163,17,.4); }
.ls-row { display: flex; align-items: center; gap: 10px; padding: 7px 8px; border-radius: 12px; cursor: pointer; transition: background .2s, transform .2s; }
.ls-row:hover { background: linear-gradient(90deg, rgba(252,163,17,.14), rgba(252,163,17,.03)); transform: translateX(3px); }
.ls-range { -webkit-appearance: none; appearance: none; width: 100%; height: 6px; border-radius: 99px; outline: none; cursor: pointer;
  background: linear-gradient(90deg, ${AMBER} var(--p, 50%), rgba(37,36,34,.13) var(--p, 50%)); }
.ls-range::-webkit-slider-thumb { -webkit-appearance: none; width: 18px; height: 18px; border-radius: 50%; background: #fff; border: 3px solid ${AMBER}; box-shadow: 0 3px 10px rgba(252,163,17,.55); transition: transform .15s; }
.ls-range::-webkit-slider-thumb:hover { transform: scale(1.2); }
.ls-range::-moz-range-thumb { width: 14px; height: 14px; border-radius: 50%; background: #fff; border: 3px solid ${AMBER}; }
.ls-entry { position: relative; border-radius: 14px; transition: background .25s; }
.ls-entry:hover { background: linear-gradient(90deg, rgba(252,163,17,.07), transparent 70%); }
.ls-entry .ls-bar { position: absolute; left: 0; top: 10px; bottom: 10px; width: 3px; border-radius: 3px; transition: box-shadow .3s, top .3s, bottom .3s;
  background: linear-gradient(180deg, ${AMBER}, rgba(252,163,17,.08)); }
.ls-entry:hover .ls-bar { box-shadow: 0 0 12px rgba(252,163,17,.7); top: 4px; bottom: 4px; }
@media (prefers-reduced-motion: reduce) {
  .ls-rise, .ls-header::after, .ls-pen, .ls-badge::before, .ls-panel-aurora { animation: none !important; }
}
`;
export function LsStyles() { return <style dangerouslySetInnerHTML={{ __html: CSS }} />; }

/* ---------------- header pill ---------------- */
export function LsPill({ icon: Icon, label, onClick, active, badge = 0, spin, innerRef, title }) {
  return (
    <motion.button
      ref={innerRef} type="button" title={title} onClick={onClick} className="ls-pill" data-active={active ? "1" : "0"}
      whileHover={{ y: -1.5 }} whileTap={{ scale: 0.94 }} transition={{ type: "spring", stiffness: 500, damping: 26 }}
    >
      <span className={spin ? "ls-spin" : "ls-wig"}><Icon size={12} strokeWidth={2.4} /></span>
      {label}
      {badge > 0 && <span className="ls-badge">{badge}</span>}
    </motion.button>
  );
}

export function LsTitle() {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
      <span style={{
        width: 24, height: 24, borderRadius: 8, display: "inline-flex", alignItems: "center", justifyContent: "center",
        background: "linear-gradient(135deg, rgba(252,163,17,.25), rgba(252,163,17,.08))", boxShadow: "0 0 14px rgba(252,163,17,.3)",
      }}><span className="ls-pen"><PenLine size={13} color={INK} strokeWidth={2.4} /></span></span>
      <span style={{ fontSize: 13, fontWeight: 900, color: INK, letterSpacing: -0.1 }}>Life Story</span>
    </div>
  );
}

/* ---------------- shared popover shell ---------------- */
function Shell({ width = 340, onClose, title, icon: Icon, sub, children }) {
  useEffect(() => {
    const k = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <>
      <motion.div
        key="scrim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}
        style={{ position: "fixed", inset: 0, zIndex: 59, background: "rgba(37,36,34,.18)", backdropFilter: "blur(2px)", WebkitBackdropFilter: "blur(2px)" }}
      />
      <motion.div
        key="panel"
        initial={{ opacity: 0, scale: 0.88, y: -14, filter: "blur(6px)" }}
        animate={{ opacity: 1, scale: 1, y: 0, filter: "blur(0px)" }}
        exit={{ opacity: 0, scale: 0.92, y: -8, filter: "blur(4px)" }}
        transition={{ type: "spring", stiffness: 420, damping: 30 }}
        style={{
          position: "absolute", top: "calc(100% + 10px)", right: 0, width, maxWidth: "min(92vw, " + width + "px)", zIndex: 60, transformOrigin: "top right",
          borderRadius: 22, overflow: "hidden", display: "flex", flexDirection: "column", maxHeight: "min(78vh, 640px)",
          background: "linear-gradient(180deg, rgba(255,255,255,.95), rgba(250,247,238,.93))",
          backdropFilter: "blur(20px) saturate(160%)", WebkitBackdropFilter: "blur(20px) saturate(160%)",
          border: "1px solid rgba(255,255,255,.95)",
          boxShadow: "0 1px 0 #fff inset, 0 28px 70px -14px rgba(37,36,34,.42), 0 0 0 1px rgba(37,36,34,.06)",
        }}
      >
        <span className="ls-panel-aurora" aria-hidden /><span className="ls-panel-aurora b" aria-hidden />
        <div style={{ height: 3, flexShrink: 0, background: "linear-gradient(90deg, #fca311, #ffe2a8, #98c1d9, #fca311)", backgroundSize: "200% 100%", animation: "lsSheen 4s linear infinite" }} />
        <div style={{ position: "relative", display: "flex", alignItems: "center", gap: 10, padding: "12px 14px 8px", flexShrink: 0 }}>
          <motion.span
            initial={{ scale: 0.3, rotate: -90 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 300, damping: 16, delay: 0.08 }}
            style={{ width: 32, height: 32, borderRadius: 11, display: "inline-flex", alignItems: "center", justifyContent: "center", color: "#fff",
              background: "linear-gradient(135deg, #fdb12e, #ff8a1f)", boxShadow: "0 6px 16px rgba(252,163,17,.5)" }}
          ><Icon size={16} strokeWidth={2.4} /></motion.span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 14, fontWeight: 900, color: INK, letterSpacing: -0.2 }}>{title}</div>
            {sub && <div style={{ fontSize: 10, fontWeight: 600, color: MUTED, marginTop: 1 }}>{sub}</div>}
          </div>
          <motion.button
            type="button" onClick={onClose} aria-label="Close" whileHover={{ rotate: 90, scale: 1.12 }} whileTap={{ scale: 0.88 }}
            style={{ width: 28, height: 28, borderRadius: "50%", border: "1px solid rgba(37,36,34,.12)", background: "rgba(255,255,255,.9)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", color: INK }}
          ><X size={13} /></motion.button>
        </div>
        <div className="ls-scroll" style={{ position: "relative", overflowY: "auto", padding: "4px 14px 14px", flex: 1, minHeight: 0 }}>{children}</div>
      </motion.div>
    </>
  );
}

const Label = ({ icon: Icon, children, right, i = 0 }) => (
  <div className="ls-rise" style={{ "--i": i, display: "flex", alignItems: "center", gap: 5, fontSize: 9, fontWeight: 900, letterSpacing: 0.9, color: MUTED, margin: "12px 0 6px", textTransform: "uppercase" }}>
    {Icon && <Icon size={10} strokeWidth={2.6} />}{children}<span style={{ flex: 1 }} />{right}
  </div>
);

/* ============================================================
   FILTERS popover
   ============================================================ */
export function LsFiltersPopover({ onClose, allDates, visibleDates, entries, filters, setFilters, onJump, today }) {
  const months = useMemo(() => {
    const m = new Map();
    allDates.forEach((d) => m.set(monthKey(d), (m.get(monthKey(d)) || 0) + 1));
    return [...m.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1));
  }, [allDates]);
  const active = filters.query || filters.month !== "all" || filters.photos;
  const set = (p) => setFilters({ ...filters, ...p });
  const inputRef = useRef(null);
  useEffect(() => { const t = setTimeout(() => inputRef.current?.focus(), 260); return () => clearTimeout(t); }, []);

  return (
    <Shell width={350} onClose={onClose} title="Filters" icon={SlidersHorizontal}
      sub={`${visibleDates.length} of ${allDates.length} past entries${active ? " · filtered" : ""}`}>
      <div className="ls-rise ls-input" style={{ "--i": 0 }}>
        <Search size={14} color={MUTED} />
        <input ref={inputRef} value={filters.query} onChange={(e) => set({ query: e.target.value })} placeholder="Search your stories…" />
        <AnimatePresence>
          {filters.query && (
            <motion.button type="button" initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} onClick={() => set({ query: "" })}
              style={{ border: "none", background: "rgba(37,36,34,.1)", width: 18, height: 18, borderRadius: "50%", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", padding: 0 }}>
              <X size={10} />
            </motion.button>
          )}
        </AnimatePresence>
      </div>

      <Label icon={CalendarDays} i={1}>Month</Label>
      <div className="ls-rise ls-scroll" style={{ "--i": 2, display: "flex", gap: 6, overflowX: "auto", paddingBottom: 6 }}>
        <span className="ls-chip" data-on={filters.month === "all" ? "1" : "0"} onClick={() => set({ month: "all" })}>All</span>
        {months.map(([k, n]) => (
          <span key={k} className="ls-chip" data-on={filters.month === k ? "1" : "0"} onClick={() => set({ month: filters.month === k ? "all" : k })}>
            {monthLabel(k)} <span style={{ opacity: 0.7 }}>{n}</span>
          </span>
        ))}
      </div>

      <div className="ls-rise" style={{ "--i": 3, display: "flex", gap: 6, marginTop: 4 }}>
        <span className="ls-chip" data-on={filters.photos ? "1" : "0"} onClick={() => set({ photos: !filters.photos })}><Camera size={11} /> With photos</span>
        <AnimatePresence>
          {active && (
            <motion.span key="clr" className="ls-chip" initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -8 }}
              onClick={() => setFilters({ query: "", month: "all", photos: false })}><RotateCcw size={11} /> Clear</motion.span>
          )}
        </AnimatePresence>
      </div>

      <motion.div
        className="ls-rise" whileHover={{ y: -2 }} whileTap={{ scale: 0.97 }} onClick={() => onJump(today)}
        style={{ "--i": 4, marginTop: 12, display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", borderRadius: 14, cursor: "pointer", color: "#fff",
          background: "linear-gradient(135deg, #fdb12e, #ff8a1f)", boxShadow: "0 8px 20px rgba(252,163,17,.42)" }}
      >
        <Sparkles size={15} />
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 12, fontWeight: 900 }}>Write today&apos;s story</div>
          <div style={{ fontSize: 9.5, fontWeight: 600, opacity: 0.9 }}>Open today&apos;s entry</div>
        </div>
        <PenLine size={14} />
      </motion.div>

      <Label icon={FileText} i={5}>Jump to entry</Label>
      <div className="ls-scroll" style={{ maxHeight: 230, overflowY: "auto", margin: "0 -4px", padding: "0 4px" }}>
        {visibleDates.length === 0 ? (
          <div className="ls-rise" style={{ "--i": 6, textAlign: "center", padding: "22px 0", color: MUTED, fontSize: 11, fontWeight: 700 }}>
            <div style={{ fontSize: 24, marginBottom: 4 }}>🔎</div>No entries match
          </div>
        ) : [...visibleDates].reverse().map((iso, idx) => {
          const e = entries[iso]; const d = new Date(iso + "T00:00:00");
          const snip = stripHtml(e?.html || ""); const pc = photoCount(e);
          return (
            <div key={iso} className="ls-row ls-rise" style={{ "--i": Math.min(6 + idx, 16) }} onClick={() => onJump(iso)}>
              <div style={{ width: 38, height: 40, borderRadius: 11, flexShrink: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
                background: "linear-gradient(180deg, #fff, #f6f0dc)", border: "1px solid rgba(252,163,17,.35)", boxShadow: "0 2px 6px rgba(252,163,17,.15)" }}>
                <div style={{ fontSize: 14, fontWeight: 900, color: INK, lineHeight: 1 }}>{d.getDate()}</div>
                <div style={{ fontSize: 8, fontWeight: 800, color: AMBER, textTransform: "uppercase", marginTop: 2 }}>{d.toLocaleDateString(undefined, { month: "short" })}</div>
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 10.5, fontWeight: 800, color: INK }}>{d.toLocaleDateString(undefined, { weekday: "long" })} · <span style={{ color: MUTED, fontWeight: 700 }}>{relativeDay(iso)}</span></div>
                <div style={{ fontSize: 10, color: MUTED, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", marginTop: 1 }}>{snip || "No story written"}</div>
              </div>
              {pc > 0 && <span style={{ display: "flex", alignItems: "center", gap: 2, fontSize: 9, fontWeight: 800, color: MUTED }}><Camera size={10} />{pc}</span>}
            </div>
          );
        })}
      </div>
    </Shell>
  );
}

/* ============================================================
   THEME popover
   ============================================================ */
function ColorField({ label, value, fallback, onChange, previewBg }) {
  const v = /^#[0-9a-fA-F]{6}$/.test(value || "") ? value : fallback;
  return (
    <label style={{ flex: 1, minWidth: 0, cursor: "pointer", display: "block" }}>
      <div style={{ fontSize: 9, fontWeight: 800, color: MUTED, marginBottom: 4 }}>{label}</div>
      <motion.div whileHover={{ y: -1.5 }} whileTap={{ scale: 0.96 }}
        style={{ position: "relative", display: "flex", alignItems: "center", gap: 7, padding: "5px 8px", borderRadius: 12, background: "rgba(255,255,255,.9)", border: "1px solid rgba(37,36,34,.12)" }}>
        <span style={{ width: 20, height: 20, borderRadius: 7, background: previewBg || v, border: "1px solid rgba(0,0,0,.15)", boxShadow: "0 2px 6px rgba(0,0,0,.15)", flexShrink: 0 }} />
        <span style={{ fontSize: 10, fontWeight: 800, color: INK, fontFamily: "ui-monospace, monospace" }}>{v.toUpperCase()}</span>
        <input type="color" value={v} onChange={(e) => onChange(e.target.value)} style={{ position: "absolute", inset: 0, opacity: 0, width: "100%", height: "100%", cursor: "pointer" }} />
      </motion.div>
    </label>
  );
}

export function LsThemePopover({ onClose, theme, onChange, presets, fonts, defaults }) {
  const set = (patch) => onChange({ ...theme, presetId: "custom", ...patch });
  const applyPreset = (p) => onChange({ ...theme, presetId: p.id, textColor: p.text, bgColor: p.bg });
  const pct = ((theme.fontSize - 11) / (22 - 11)) * 100;
  const font = fonts.find((f) => f.stack === theme.fontFamily) || fonts[0];

  return (
    <Shell width={350} onClose={onClose} title="Page theme" icon={Palette} sub={theme.presetId === "custom" ? "Custom look" : `${(presets.find((p) => p.id === theme.presetId) || {}).name || "Classic"} preset`}>
      {/* live preview */}
      <motion.div className="ls-rise" layout style={{
        "--i": 0, borderRadius: 16, padding: "12px 14px", background: theme.bgColor, border: "1px solid rgba(37,36,34,.12)",
        boxShadow: "0 8px 22px rgba(37,36,34,.14), 0 1px 0 rgba(255,255,255,.6) inset", position: "relative", overflow: "hidden",
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 9.5, fontWeight: 800, color: theme.textColor, opacity: 0.75, marginBottom: 5 }}>
          <CalendarDays size={10} /> Wed, 23 Sept 2026 <span style={{ marginLeft: "auto", fontSize: 8.5, letterSpacing: 1 }}>LIVE PREVIEW</span>
        </div>
        <div style={{ fontSize: theme.fontSize, fontWeight: theme.bold ? 700 : 400, lineHeight: 1.55, color: theme.textColor, fontFamily: theme.fontFamily }}>
          Aaj market ne mujhe kuch naya sikhaya — risk management hi sab kuch hai.
        </div>
      </motion.div>

      <Label icon={Sparkles} i={1}>Presets</Label>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 8 }}>
        {presets.map((p, i) => {
          const on = theme.presetId === p.id;
          return (
            <motion.div key={p.id} className="ls-rise" style={{ "--i": 2 + i * 0.5, cursor: "pointer", textAlign: "center" }}
              whileHover={{ y: -3 }} whileTap={{ scale: 0.92 }} onClick={() => applyPreset(p)} title={p.name}>
              <div style={{ position: "relative", aspectRatio: "1", borderRadius: 13, background: p.swatchBg, border: "1px solid rgba(37,36,34,.14)",
                display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 3px 8px rgba(37,36,34,.12)" }}>
                <span style={{ fontSize: 13, fontWeight: 900, color: p.text }}>Aa</span>
                {on && (
                  <>
                    <motion.span layoutId="ls-preset-ring" transition={{ type: "spring", stiffness: 420, damping: 30 }}
                      style={{ position: "absolute", inset: -3, borderRadius: 16, border: `2.5px solid ${AMBER}`, boxShadow: "0 0 14px rgba(252,163,17,.6)" }} />
                    <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} style={{ position: "absolute", right: -5, top: -5, width: 15, height: 15, borderRadius: "50%", background: AMBER, display: "flex", alignItems: "center", justifyContent: "center", border: "1.5px solid #fff" }}>
                      <Check size={9} color="#fff" strokeWidth={3.5} />
                    </motion.span>
                  </>
                )}
              </div>
              <div style={{ fontSize: 8, fontWeight: 800, color: on ? INK : MUTED, marginTop: 4, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{p.name}</div>
            </motion.div>
          );
        })}
      </div>

      <Label icon={Type} i={4} right={<span style={{ color: AMBER, textTransform: "none", letterSpacing: 0 }}>{font.label}</span>}>Font</Label>
      <div className="ls-scroll ls-rise" style={{ "--i": 5, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6, maxHeight: 138, overflowY: "auto", padding: 2 }}>
        {fonts.map((f) => {
          const on = f.stack === theme.fontFamily;
          return (
            <motion.div key={f.id} whileHover={{ y: -1.5 }} whileTap={{ scale: 0.95 }} onClick={() => set({ fontFamily: f.stack })}
              style={{ cursor: "pointer", display: "flex", alignItems: "center", gap: 7, padding: "6px 8px", borderRadius: 11, background: on ? "linear-gradient(135deg, rgba(252,163,17,.22), rgba(252,163,17,.08))" : "rgba(255,255,255,.85)",
                border: `1px solid ${on ? AMBER : "rgba(37,36,34,.1)"}`, boxShadow: on ? "0 4px 12px rgba(252,163,17,.25)" : "none" }}>
              <span style={{ fontFamily: f.stack, fontSize: 15, fontWeight: 700, color: INK, lineHeight: 1 }}>Aa</span>
              <span style={{ fontSize: 9, fontWeight: 800, color: on ? INK : MUTED, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{f.label}</span>
            </motion.div>
          );
        })}
      </div>

      <Label icon={Type} i={6} right={<span style={{ color: INK, textTransform: "none", letterSpacing: 0, fontSize: 11 }}>{theme.fontSize}px</span>}>Text size</Label>
      <div className="ls-rise" style={{ "--i": 7, display: "flex", alignItems: "center", gap: 10 }}>
        <motion.button type="button" whileTap={{ scale: 0.85 }} onClick={() => set({ fontSize: Math.max(11, theme.fontSize - 1) })} aria-label="Smaller"
          style={{ width: 26, height: 26, borderRadius: "50%", border: "1px solid rgba(37,36,34,.14)", background: "#fff", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}><Minus size={12} /></motion.button>
        <input className="ls-range" type="range" min={11} max={22} step={1} value={theme.fontSize} style={{ "--p": pct + "%" }} onChange={(e) => set({ fontSize: Number(e.target.value) })} />
        <motion.button type="button" whileTap={{ scale: 0.85 }} onClick={() => set({ fontSize: Math.min(22, theme.fontSize + 1) })} aria-label="Larger"
          style={{ width: 26, height: 26, borderRadius: "50%", border: "1px solid rgba(37,36,34,.14)", background: "#fff", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}><Plus size={12} /></motion.button>
      </div>

      <div className="ls-rise" style={{ "--i": 8, marginTop: 12, display: "flex", alignItems: "center", gap: 10, padding: "8px 10px", borderRadius: 13, background: "rgba(255,255,255,.85)", border: "1px solid rgba(37,36,34,.1)", cursor: "pointer" }}
        onClick={() => set({ bold: !theme.bold })}>
        <Bold size={14} color={INK} /><span style={{ flex: 1, fontSize: 11, fontWeight: 800, color: INK }}>Bold text</span>
        <span style={{ width: 38, height: 22, borderRadius: 99, padding: 2, boxSizing: "border-box", display: "flex", justifyContent: theme.bold ? "flex-end" : "flex-start",
          background: theme.bold ? "linear-gradient(135deg, #fdb12e, #ff8a1f)" : "rgba(37,36,34,.18)", transition: "background .25s" }}>
          <motion.span layout transition={{ type: "spring", stiffness: 600, damping: 32 }} style={{ width: 18, height: 18, borderRadius: "50%", background: "#fff", boxShadow: "0 2px 5px rgba(0,0,0,.3)" }} />
        </span>
      </div>

      <Label icon={Palette} i={9}>Page colors</Label>
      <div className="ls-rise" style={{ "--i": 10, display: "flex", gap: 8 }}>
        <ColorField label="Text" value={theme.textColor} fallback="#403d39" onChange={(v) => set({ textColor: v })} />
        <ColorField label="Page background" value={theme.bgColor} fallback="#fbf9f2" previewBg={theme.bgColor} onChange={(v) => set({ bgColor: v })} />
      </div>

      <Label icon={BookOpen} i={11}>Today&apos;s entry card</Label>
      <div className="ls-rise" style={{ "--i": 12, display: "flex", gap: 8 }}>
        <ColorField label="Card background" value={theme.todayCardBg} fallback="#ffffff" onChange={(v) => set({ todayCardBg: v })} />
        <ColorField label="Card text" value={theme.todayCardTextColor} fallback="#403d39" onChange={(v) => set({ todayCardTextColor: v })} />
      </div>

      <motion.button type="button" className="ls-rise" whileHover={{ y: -1.5 }} whileTap={{ scale: 0.96 }} onClick={() => onChange(defaults)}
        style={{ "--i": 13, marginTop: 14, width: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: 6, padding: "9px 0", borderRadius: 13, cursor: "pointer",
          fontSize: 11, fontWeight: 800, color: INK, background: "linear-gradient(180deg, #fff, #f5f1e4)", border: "1px solid rgba(37,36,34,.14)" }}>
        <RotateCcw size={12} /> Reset to default
      </motion.button>
    </Shell>
  );
}
