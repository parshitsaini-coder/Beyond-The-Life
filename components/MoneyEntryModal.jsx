"use client";
import { useState, useRef, useMemo, useEffect } from "react";
import { motion, useReducedMotion, useMotionValue, useSpring, useTransform } from "framer-motion";
import { X, ArrowUpRight, ArrowDownRight, Image as ImageIcon, Check } from "lucide-react";

/* ============================================================================
   EARN / SPEND POPUP  (opens from the two dashboard buttons)
   - Fully OPAQUE card + dark blurred backdrop: dashboard behind it never shows.
   - Amount is typed here, with quick-add chips.
   - Earn: optional photo + note.  Spend: required category, optional photo + note.
   - Motion: 3D spring entrance, cursor tilt, rotating light border, drifting
     orbs, floating coins, staggered sections, animated dropzone border,
     category pop, shimmer CTA, success burst, shake on errors.
   ========================================================================== */

const THEME = {
  earn: { title: "Earn money", sub: "Add today's income", cta: "Add earning", done: "Earning added", Ico: ArrowUpRight, drop: "Tap or drag an image for this earning" },
  spend: { title: "Spend money", sub: "Add today's expense", cta: "Add spending", done: "Spending added", Ico: ArrowDownRight, drop: "Tap or drag a receipt or bill photo" },
};

/* ---------- THEME-AWARE PALETTE ----------
   Everything (card, backdrop, text, fields, borders, shadows, accent shades)
   is derived from the app theme's background + text colour, so the popup
   matches whatever theme / panel preset is active, light or dark. */
function parseColor(c) {
  if (typeof c !== "string") return null;
  const t = c.trim();
  let m = t.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (m) {
    let h = m[1];
    if (h.length === 3) h = h.split("").map((x) => x + x).join("");
    return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16) };
  }
  m = t.match(/^rgba?\(\s*(\d+(?:\.\d+)?)[\s,]+(\d+(?:\.\d+)?)[\s,]+(\d+(?:\.\d+)?)/i);
  return m ? { r: +m[1], g: +m[2], b: +m[3] } : null;
}
const relLum = ({ r, g, b }) => {
  const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};
const contrast = (a, b) => { const l1 = relLum(a), l2 = relLum(b); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); };
const mix = (a, b, t) => ({ r: Math.round(a.r + (b.r - a.r) * t), g: Math.round(a.g + (b.g - a.g) * t), b: Math.round(a.b + (b.b - a.b) * t) });
const rgba = (c, al = 1) => `rgba(${c.r},${c.g},${c.b},${al})`;
const hex = (c) => "#" + [c.r, c.g, c.b].map((v) => v.toString(16).padStart(2, "0")).join("");

function makePalette(theme) {
  const WHITE = { r: 255, g: 255, b: 255 }, BLACK = { r: 0, g: 0, b: 0 };
  const bg = parseColor(theme?.bg) || { r: 255, g: 252, b: 242 };
  const dark = (0.2126 * bg.r + 0.7152 * bg.g + 0.0722 * bg.b) / 255 < 0.5;
  let txt = parseColor(theme?.text);
  const auto = dark ? { r: 244, g: 240, b: 228 } : { r: 37, g: 36, b: 34 };
  if (!txt || contrast(txt, bg) < 4.5) txt = auto;
  const top = dark ? mix(bg, WHITE, 0.09) : mix(bg, WHITE, 0.6);
  const bot = dark ? mix(bg, BLACK, 0.4) : mix(bg, BLACK, 0.04);
  const scrim = mix(bg, BLACK, dark ? 0.72 : 0.6);
  return {
    dark,
    text: hex(txt),
    muted: rgba(txt, 0.6),
    fieldBg: rgba(txt, dark ? 0.06 : 0.05),
    fieldBorder: rgba(txt, dark ? 0.14 : 0.16),
    dashed: rgba(txt, 0.32),
    cardBg: `linear-gradient(165deg, ${hex(top)} 0%, ${hex(mix(top, bot, 0.55))} 55%, ${hex(bot)} 100%)`,
    overlay: `radial-gradient(ellipse at 50% 40%, ${rgba(scrim, 0.9)}, ${rgba(mix(scrim, BLACK, 0.5), 0.95)})`,
    shadow: dark ? "rgba(0,0,0,0.75)" : "rgba(30,24,10,0.4)",
    err: dark ? "#ff8a95" : "#c0392b",
    errBorder: dark ? "#ff5d6c" : "#d63048",
    acc: dark
      ? { earn: { a: "#34d399", b: "#f5c451", rgb: "52,211,153" }, spend: { a: "#ff6b81", b: "#ff9f5a", rgb: "255,107,129" } }
      : { earn: { a: "#0f9d63", b: "#e0a100", rgb: "15,157,99" }, spend: { a: "#e03a55", b: "#f07a1a", rgb: "224,58,85" } },
  };
}

const QUICK = [100, 500, 1000];

const sectionV = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 300, damping: 26 } },
};

export default function MoneyEntryModal({ mode, theme, categories = [], resizeImage, onClose, onConfirm }) {
  const isEarn = mode === "earn";
  const P = useMemo(() => makePalette(theme), [theme?.bg, theme?.text]);
  const T = { ...THEME[isEarn ? "earn" : "spend"], ...P.acc[isEarn ? "earn" : "spend"] };
  const reduce = useReducedMotion();

  const [amountStr, setAmountStr] = useState("");
  const [amtError, setAmtError] = useState(false);
  const [amtShake, setAmtShake] = useState(0);
  const [bump, setBump] = useState(0);
  const [amtFocus, setAmtFocus] = useState(false);
  const [category, setCategory] = useState(null);
  const [catError, setCatError] = useState(false);
  const [catShake, setCatShake] = useState(0);
  const [note, setNote] = useState("");
  const [noteFocus, setNoteFocus] = useState(false);
  const [image, setImage] = useState(null);
  const [busy, setBusy] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [done, setDone] = useState(false);
  const fileRef = useRef(null);
  const timer = useRef(null);
  const amountNum = parseFloat(amountStr);

  /* ----- cursor tilt (desktop only) ----- */
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const rotX = useSpring(useTransform(my, [-1, 1], [4, -4]), { stiffness: 140, damping: 18 });
  const rotY = useSpring(useTransform(mx, [-1, 1], [-5, 5]), { stiffness: 140, damping: 18 });
  const onMove = (e) => {
    if (reduce) return;
    mx.set((e.clientX / window.innerWidth - 0.5) * 2);
    my.set((e.clientY / window.innerHeight - 0.5) * 2);
  };

  /* ----- esc to close, cleanup -----
     Callbacks live in refs so parent re-renders (new inline onClose) never
     re-run these effects — that used to cancel the pending "save + close" timer. */
  const closeRef = useRef(onClose);
  const confirmRef = useRef(onConfirm);
  const doneRef = useRef(false);
  closeRef.current = onClose;
  confirmRef.current = onConfirm;
  doneRef.current = done;
  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape" && !doneRef.current) closeRef.current?.(); };
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("keydown", onKey); clearTimeout(timer.current); };
  }, []);

  /* ----- floating coins + success burst (computed once) ----- */
  const coins = useMemo(
    () => Array.from({ length: 9 }, (_, i) => ({
      id: i, left: 6 + ((i * 11) % 88), size: 11 + ((i * 5) % 10), dur: 7 + ((i * 3) % 6), delay: -((i * 1.3) % 7),
    })),
    []
  );
  const burst = useMemo(
    () => Array.from({ length: 18 }, (_, i) => {
      const ang = (i / 18) * Math.PI * 2 + (i % 2 ? 0.2 : 0);
      const r = 70 + ((i * 17) % 60);
      return { id: i, x: Math.cos(ang) * r, y: Math.sin(ang) * r - 20, rot: (i * 47) % 360, coin: i % 4 === 0, c: i % 2 ? T.a : T.b };
    }),
    [T.a, T.b]
  );

  /* ----- photo ----- */
  const processFile = (file) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) { alert("Please pick an image file."); return; }
    setBusy(true);
    (resizeImage ? resizeImage(file) : Promise.reject())
      .then((url) => { setImage(url); setBusy(false); })
      .catch(() => { alert("Couldn't read that image, try another one."); setBusy(false); });
  };

  /* ----- amount ----- */
  const onAmount = (v) => {
    const clean = v.replace(/[^0-9.]/g, "").replace(/(\..*)\./g, "$1").slice(0, 10);
    setAmountStr(clean);
    setAmtError(false);
  };
  const addQuick = (n) => {
    const cur = parseFloat(amountStr);
    setAmountStr(String((isNaN(cur) ? 0 : cur) + n));
    setAmtError(false);
    setBump((b) => b + 1);
  };

  /* ----- confirm ----- */
  const handleConfirm = () => {
    if (busy || done) return;
    if (isNaN(amountNum) || amountNum <= 0) { setAmtError(true); setAmtShake((n) => n + 1); return; }
    if (!isEarn && !category) { setCatError(true); setCatShake((n) => n + 1); return; }
    setDone(true);
    const payload = { amount: amountNum, image: image || null, category: isEarn ? null : category, note: note.trim() };
    timer.current = setTimeout(() => confirmRef.current?.(payload), reduce ? 120 : 950);
  };

  /* ----- small style helpers ----- */
  const labelStyle = { fontSize: 11, fontWeight: 800, color: P.text, marginBottom: 7, display: "flex", alignItems: "center", gap: 6 };
  const hint = { color: P.muted, fontWeight: 600, fontSize: 10 };

  /* ----- dropzone ----- */
  const dropzone = (
    <motion.div variants={sectionV}>
      <div style={labelStyle}>Photo <span style={hint}>optional</span></div>
      <motion.div
        whileHover={reduce ? undefined : { y: -2 }} whileTap={{ scale: 0.985 }}
        animate={dragOver ? { scale: 1.02 } : { scale: 1 }}
        onClick={() => !image && fileRef.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => { e.preventDefault(); setDragOver(false); processFile(e.dataTransfer.files?.[0]); }}
        style={{
          position: "relative", borderRadius: 14, cursor: image ? "default" : "pointer", overflow: "hidden",
          background: dragOver ? `rgba(${T.rgb},0.14)` : P.fieldBg,
          display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 7,
          padding: image ? 8 : "20px 12px", transition: "background .25s",
        }}
      >
        <svg style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }}>
          <motion.rect
            rx="14" ry="14" fill="none" strokeWidth="1.5" strokeDasharray="6 6"
            stroke={dragOver || image ? T.a : P.dashed}
            style={{ x: 1, y: 1, width: "calc(100% - 2px)", height: "calc(100% - 2px)" }}
            animate={reduce ? undefined : { strokeDashoffset: [0, -24] }}
            transition={{ duration: 1.6, repeat: Infinity, ease: "linear" }}
          />
        </svg>
        {image ? (
          <motion.div initial={{ opacity: 0, scale: 0.85 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: "spring", stiffness: 260, damping: 20 }}
            style={{ position: "relative", width: "100%" }}>
            <img src={image} alt="attachment" style={{ width: "100%", maxHeight: 150, objectFit: "cover", borderRadius: 10, display: "block" }} />
            <motion.button
              type="button" aria-label="Remove photo" whileHover={{ scale: 1.12, rotate: 90 }} whileTap={{ scale: 0.9 }}
              onClick={(e) => { e.stopPropagation(); setImage(null); }}
              style={{ position: "absolute", top: 6, right: 6, width: 26, height: 26, borderRadius: "50%", border: "none", cursor: "pointer", background: "rgba(0,0,0,0.7)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <X size={14} />
            </motion.button>
          </motion.div>
        ) : busy ? (
          <motion.span animate={{ opacity: [0.4, 1, 0.4] }} transition={{ duration: 1.1, repeat: Infinity }} style={{ fontSize: 11, color: P.muted, position: "relative" }}>Reading photo…</motion.span>
        ) : (
          <>
            <motion.span animate={reduce ? undefined : { y: [0, -4, 0] }} transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }} style={{ position: "relative", display: "flex" }}>
              <ImageIcon size={24} color={dragOver ? T.a : P.muted} />
            </motion.span>
            <span style={{ fontSize: 10.5, color: P.muted, textAlign: "center", position: "relative" }}>{dragOver ? "Drop to attach" : T.drop}</span>
          </>
        )}
      </motion.div>
      <input ref={fileRef} type="file" accept="image/*" style={{ display: "none" }}
        onChange={(e) => { processFile(e.target.files?.[0]); e.target.value = ""; }} />
    </motion.div>
  );

  return (
    <motion.div
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.22 }}
      onClick={() => !done && onClose?.()} onMouseMove={onMove}
      style={{
        position: "fixed", inset: 0, zIndex: 75, display: "flex", alignItems: "center", justifyContent: "center",
        background: P.overlay,
        WebkitBackdropFilter: "blur(14px)", backdropFilter: "blur(14px)", perspective: 1200, padding: 12,
      }}
    >
      <motion.div
        onClick={(e) => e.stopPropagation()}
        initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.86, y: 46, rotateX: 14 }}
        animate={{ opacity: 1, scale: 1, y: 0, rotateX: 0 }}
        exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.94, y: 24 }}
        transition={{ type: "spring", stiffness: 280, damping: 24 }}
        style={{ width: "min(400px, 94vw)", maxHeight: "92vh", position: "relative" }}
      >
        <motion.div style={{ rotateX: reduce ? 0 : rotX, rotateY: reduce ? 0 : rotY, transformStyle: "preserve-3d" }}>
          {/* rotating light border */}
          <div style={{ position: "relative", borderRadius: 24, padding: 1.5, overflow: "hidden", boxShadow: `0 40px 90px ${P.shadow}, 0 0 80px rgba(${T.rgb},0.2)` }}>
            <motion.div
              aria-hidden
              animate={reduce ? undefined : { rotate: 360 }} transition={{ duration: 7, repeat: Infinity, ease: "linear" }}
              style={{ position: "absolute", left: "-50%", top: "-50%", width: "200%", height: "200%", background: `conic-gradient(from 0deg, transparent 0 55%, ${T.a} 72%, ${T.b} 86%, transparent 100%)`, opacity: 0.9 }}
            />
            {/* solid card */}
            <div style={{ position: "relative", borderRadius: 22.5, overflow: "hidden", background: P.cardBg }}>
              {/* drifting orbs */}
              <motion.div aria-hidden animate={reduce ? undefined : { x: [0, 30, -10, 0], y: [0, 20, 40, 0] }} transition={{ duration: 14, repeat: Infinity, ease: "easeInOut" }}
                style={{ position: "absolute", top: -90, right: -70, width: 240, height: 240, borderRadius: "50%", background: `radial-gradient(circle, rgba(${T.rgb},0.30), transparent 68%)`, pointerEvents: "none" }} />
              <motion.div aria-hidden animate={reduce ? undefined : { x: [0, -26, 12, 0], y: [0, -30, -8, 0] }} transition={{ duration: 17, repeat: Infinity, ease: "easeInOut" }}
                style={{ position: "absolute", bottom: -100, left: -80, width: 260, height: 260, borderRadius: "50%", background: `radial-gradient(circle, ${T.b}26, transparent 68%)`, pointerEvents: "none" }} />
              {/* floating coins / drops */}
              {!reduce && coins.map((c) => (
                <motion.span key={c.id} aria-hidden
                  initial={{ opacity: 0 }}
                  animate={isEarn ? { y: [380, -60], opacity: [0, 0.35, 0] } : { y: [-40, 420], opacity: [0, 0.28, 0] }}
                  transition={{ duration: c.dur, delay: c.delay, repeat: Infinity, ease: "linear" }}
                  style={{ position: "absolute", left: `${c.left}%`, top: 0, fontSize: c.size, fontWeight: 900, color: T.b, pointerEvents: "none" }}>
                  ₹
                </motion.span>
              ))}
              {/* top shine */}
              <div aria-hidden style={{ position: "absolute", top: 0, left: 0, right: 0, height: 1, background: `linear-gradient(90deg, transparent, ${T.a}, transparent)`, opacity: 0.8 }} />

              <motion.div
                className="btl-scroll"
                initial="hidden" animate="show"
                variants={{ hidden: {}, show: { transition: { staggerChildren: 0.07, delayChildren: 0.12 } } }}
                style={{ position: "relative", maxHeight: "calc(92vh - 3px)", overflowY: "auto", padding: 20, boxSizing: "border-box", color: P.text }}
              >
                {/* header */}
                <motion.div variants={sectionV} style={{ display: "flex", alignItems: "center", gap: 11, marginBottom: 16 }}>
                  <div style={{ position: "relative", width: 42, height: 42, flexShrink: 0 }}>
                    {!reduce && (
                      <motion.span aria-hidden animate={{ scale: [1, 1.7], opacity: [0.55, 0] }} transition={{ duration: 2, repeat: Infinity, ease: "easeOut" }}
                        style={{ position: "absolute", inset: 0, borderRadius: "50%", border: `1.5px solid ${T.a}` }} />
                    )}
                    <motion.div
                      initial={{ rotate: -90, scale: 0.4 }} animate={{ rotate: 0, scale: 1 }} transition={{ type: "spring", stiffness: 220, damping: 14, delay: 0.15 }}
                      style={{ position: "relative", width: 42, height: 42, borderRadius: "50%", background: `linear-gradient(135deg, ${T.a}, ${T.b})`, color: "#10130f", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: `0 8px 24px rgba(${T.rgb},0.45)` }}>
                      <T.Ico size={22} strokeWidth={2.6} />
                    </motion.div>
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 17, fontWeight: 900, letterSpacing: -0.2 }}>{T.title}</div>
                    <div style={{ fontSize: 11, color: P.muted, fontWeight: 600 }}>{T.sub}</div>
                  </div>
                  <motion.button
                    type="button" aria-label="Close" onClick={() => !done && onClose?.()}
                    whileHover={{ scale: 1.12, rotate: 90, background: P.fieldBorder }} whileTap={{ scale: 0.88 }}
                    style={{ marginLeft: "auto", width: 32, height: 32, borderRadius: "50%", border: `1px solid ${P.fieldBorder}`, background: P.fieldBg, color: P.text, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                    <X size={15} />
                  </motion.button>
                </motion.div>

                {/* amount */}
                <motion.div variants={sectionV} style={{ marginBottom: 16 }}>
                  <motion.div
                    key={`shake-${amtShake}`}
                    animate={amtShake ? { x: [0, -9, 9, -6, 6, 0] } : { x: 0 }} transition={{ duration: 0.42 }}
                    style={{
                      position: "relative", borderRadius: 16, padding: "12px 14px 14px", textAlign: "center",
                      background: `linear-gradient(180deg, rgba(${T.rgb},0.12), rgba(${T.rgb},0.04))`,
                      border: `1.5px solid ${amtError ? P.errBorder : amtFocus ? T.a : `rgba(${T.rgb},0.3)`}`,
                      boxShadow: amtFocus ? `0 0 0 4px rgba(${T.rgb},0.14), 0 10px 34px rgba(${T.rgb},0.25)` : "none",
                      transition: "border-color .25s, box-shadow .25s",
                    }}
                  >
                    <div style={{ fontSize: 11, fontWeight: 700, color: amtError ? P.err : P.muted, marginBottom: 2 }}>
                      {amtError ? "Enter an amount greater than 0" : isEarn ? "How much did you earn?" : "How much did you spend?"}
                    </div>
                    <motion.div
                      key={`bump-${bump}`}
                      animate={bump ? { scale: [1, 1.07, 1] } : { scale: 1 }} transition={{ duration: 0.28 }}
                      style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}
                    >
                      <span style={{ fontSize: 34, fontWeight: 900, background: `linear-gradient(135deg, ${T.a}, ${T.b})`, WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" }}>₹</span>
                      <input
                        autoFocus inputMode="decimal" placeholder="0" value={amountStr} aria-label="Amount"
                        onChange={(e) => onAmount(e.target.value)}
                        onFocus={() => setAmtFocus(true)} onBlur={() => setAmtFocus(false)}
                        onKeyDown={(e) => e.key === "Enter" && handleConfirm()}
                        style={{ width: "62%", border: 0, outline: "none", background: "transparent", textAlign: "center", fontSize: 42, fontWeight: 900, color: P.text, fontFamily: "inherit", caretColor: T.a }}
                      />
                    </motion.div>
                  </motion.div>
                  <div style={{ display: "flex", gap: 8, marginTop: 10, justifyContent: "center" }}>
                    {QUICK.map((n) => (
                      <motion.button
                        key={n} type="button" onClick={() => addQuick(n)}
                        whileHover={reduce ? undefined : { y: -3, scale: 1.05 }} whileTap={{ scale: 0.9 }}
                        style={{ padding: "6px 14px", borderRadius: 999, cursor: "pointer", fontSize: 12, fontWeight: 800, color: P.text, background: P.fieldBg, border: `1px solid rgba(${T.rgb},0.45)`, fontFamily: "inherit" }}>
                        +{n}
                      </motion.button>
                    ))}
                  </div>
                </motion.div>

                {/* spend: category */}
                {isEarn ? (
                  <div style={{ marginBottom: 14 }}>{dropzone}</div>
                ) : (
                  <>
                    <motion.div variants={sectionV} style={{ marginBottom: 14 }}>
                      <div style={{ ...labelStyle, color: catError ? P.err : P.text }}>
                        Category {!category && <span style={{ color: P.err }}>*</span>}
                      </div>
                      <motion.div
                        key={`cat-${catShake}`}
                        animate={catShake ? { x: [0, -8, 8, -5, 5, 0] } : { x: 0 }} transition={{ duration: 0.4 }}
                        style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8, padding: 4, borderRadius: 16, border: `1.5px solid ${catError ? P.errBorder : "transparent"}`, transition: "border-color .2s" }}
                      >
                        {categories.map((c, i) => {
                          const active = category === c.key;
                          return (
                            <motion.button
                              key={c.key} type="button"
                              initial={{ opacity: 0, y: 10, scale: 0.85 }} animate={{ opacity: 1, y: 0, scale: active ? 1.05 : 1 }}
                              transition={{ type: "spring", stiffness: 340, damping: 22, delay: 0.25 + i * 0.03 }}
                              whileHover={reduce ? undefined : { y: -3 }} whileTap={{ scale: 0.93 }}
                              onClick={() => { setCategory(c.key); setCatError(false); }}
                              style={{
                                position: "relative", display: "flex", flexDirection: "column", alignItems: "center", gap: 4, padding: "10px 4px", borderRadius: 12, cursor: "pointer", fontFamily: "inherit",
                                border: `1.5px solid ${active ? c.color : P.fieldBorder}`,
                                background: active ? `${c.color}2e` : P.fieldBg,
                                boxShadow: active ? `0 6px 20px ${c.color}55` : "none", transition: "background .2s, border-color .2s, box-shadow .2s",
                              }}
                            >
                              <motion.span
                                key={active ? "on" : "off"}
                                initial={active ? { scale: 0.4, rotate: -25 } : false} animate={{ scale: 1, rotate: 0 }}
                                transition={{ type: "spring", stiffness: 420, damping: 12 }}
                                style={{ fontSize: 20, lineHeight: 1 }}>{c.emoji}</motion.span>
                              <span style={{ fontSize: 10, fontWeight: active ? 900 : 700, color: active ? (P.dark ? c.color : P.text) : P.muted }}>{c.label}</span>
                              {active && (
                                <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 500, damping: 18 }}
                                  style={{ position: "absolute", top: -6, right: -6, width: 17, height: 17, borderRadius: "50%", background: c.color, color: "#111", display: "flex", alignItems: "center", justifyContent: "center" }}>
                                  <Check size={11} strokeWidth={3.5} />
                                </motion.span>
                              )}
                            </motion.button>
                          );
                        })}
                      </motion.div>
                      {catError && (
                        <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} style={{ fontSize: 11, fontWeight: 700, color: P.err, marginTop: 6 }}>
                          Pick a category to add this spending.
                        </motion.div>
                      )}
                    </motion.div>
                    <div style={{ marginBottom: 14 }}>{dropzone}</div>
                  </>
                )}

                {/* note */}
                <motion.div variants={sectionV} style={{ marginBottom: 16 }}>
                  <textarea
                    value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add a short note (optional)" aria-label="Note"
                    onFocus={() => setNoteFocus(true)} onBlur={() => setNoteFocus(false)}
                    style={{
                      width: "100%", minHeight: 46, maxHeight: 46, fontSize: 12, padding: "10px 12px", borderRadius: 12, resize: "none", outline: "none", boxSizing: "border-box", fontFamily: "inherit", color: P.text,
                      background: P.fieldBg, border: `1.5px solid ${noteFocus ? T.a : P.fieldBorder}`,
                      boxShadow: noteFocus ? `0 0 0 4px rgba(${T.rgb},0.12)` : "none", transition: "border-color .2s, box-shadow .2s",
                    }}
                  />
                </motion.div>

                {/* CTA */}
                <motion.div variants={sectionV} style={{ position: "relative" }}>
                  {done && !reduce && burst.map((p) => (
                    <motion.span key={p.id} aria-hidden
                      initial={{ x: 0, y: 0, scale: 0, opacity: 1, rotate: 0 }}
                      animate={{ x: p.x, y: p.y, scale: [0, 1.2, 0.6], opacity: [1, 1, 0], rotate: p.rot }}
                      transition={{ duration: 0.85, ease: "easeOut" }}
                      style={{ position: "absolute", left: "50%", top: "50%", zIndex: 3, pointerEvents: "none", fontWeight: 900, fontSize: p.coin ? 15 : 0, color: p.c, width: p.coin ? "auto" : 8, height: p.coin ? "auto" : 8, borderRadius: p.coin ? 0 : p.id % 3 ? "50%" : 2, background: p.coin ? "transparent" : p.c }}>
                      {p.coin ? "₹" : null}
                    </motion.span>
                  ))}
                  {done && !reduce && (
                    <motion.span aria-hidden initial={{ scale: 0.2, opacity: 0.55 }} animate={{ scale: 3.2, opacity: 0 }} transition={{ duration: 0.8, ease: "easeOut" }}
                      style={{ position: "absolute", left: "50%", top: "50%", width: 60, height: 60, marginLeft: -30, marginTop: -30, borderRadius: "50%", border: `2px solid ${T.a}`, pointerEvents: "none" }} />
                  )}
                  <motion.button
                    type="button" disabled={busy} onClick={handleConfirm}
                    whileHover={!busy && !done && !reduce ? { y: -2, boxShadow: `0 16px 40px rgba(${T.rgb},0.5)` } : undefined}
                    whileTap={!busy && !done ? { scale: 0.96 } : undefined}
                    animate={done ? { scale: [1, 0.96, 1.03, 1] } : { scale: 1 }} transition={{ duration: 0.4 }}
                    style={{
                      position: "relative", overflow: "hidden", width: "100%", border: "none", borderRadius: 14, padding: "14px 0", cursor: busy ? "not-allowed" : "pointer", fontFamily: "inherit",
                      background: busy ? P.fieldBorder : `linear-gradient(135deg, ${T.a}, ${T.b})`, color: "#10130f", fontSize: 14, fontWeight: 900,
                      boxShadow: `0 10px 28px rgba(${T.rgb},0.35)`, display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
                    }}
                  >
                    {!busy && !done && !reduce && (
                      <motion.span aria-hidden animate={{ x: ["-130%", "260%"] }} transition={{ duration: 1.3, repeat: Infinity, repeatDelay: 2.2, ease: "easeInOut" }}
                        style={{ position: "absolute", top: 0, bottom: 0, width: "40%", background: "linear-gradient(100deg, transparent, rgba(255,255,255,0.6), transparent)", transform: "skewX(-20deg)", pointerEvents: "none" }} />
                    )}
                    {done ? (
                      <motion.span initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} style={{ display: "flex", alignItems: "center", gap: 7, position: "relative" }}>
                        <motion.span initial={{ scale: 0, rotate: -60 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 400, damping: 14 }}
                          style={{ width: 22, height: 22, borderRadius: "50%", background: "#10130f", color: T.a, display: "flex", alignItems: "center", justifyContent: "center" }}>
                          <Check size={14} strokeWidth={3.5} />
                        </motion.span>
                        {T.done}
                      </motion.span>
                    ) : busy ? "Reading photo…" : (
                      <span style={{ position: "relative" }}>{T.cta}</span>
                    )}
                  </motion.button>
                </motion.div>
              </motion.div>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </motion.div>
  );
}
