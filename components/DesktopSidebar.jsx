"use client";
import { useState, useRef, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import {
  motion, AnimatePresence, LayoutGroup,
  useMotionValue, useSpring, useTransform, useReducedMotion,
} from "framer-motion";
import {
  LayoutGrid, Target, CalendarClock, Droplets, Wallet,
  Dumbbell, BookOpen, BarChart3, Users, Settings, LogOut,
} from "lucide-react";
import { useAnimOff } from "@/lib/animPrefs";

/* Desktop left rail — "liquid glass" edition.

   - Dark frosted glass body, rotating conic edge-glow, drifting aurora + light sweep.
   - Every item has its own accent colour; the active one gets a shared-layout glass tile
     + glowing lamp that glides between items.
   - Dock-style magnetism: icons swell as the cursor approaches.
   - Per-icon hover micro-animation, spotlight that follows the cursor.
   - HOLD an item for 3 s: a ring charges around it, then a label bursts out
     (blur-in, per-letter reveal, shimmer, sparkles). Release = label lingers briefly, then leaves.
     A normal tap/click still just navigates (the click after a completed hold is swallowed).
   - Keyboard focus also reveals the label. prefers-reduced-motion = no loops, no blur, no magnetism.

   Props / exports are unchanged: BTLDashboard passes `active`, `onSelect`, `friendBadge`. */

export const SIDEBAR_ITEMS = [
  { id: "overview", label: "Overview", icon: LayoutGrid, group: "main", accent: "#9ecbff" },
  { id: "goals", label: "Goals", icon: Target, group: "main", accent: "#ffb340" },
  { id: "daily", label: "Daily Works", icon: CalendarClock, group: "main", accent: "#ff7a7a" },
  { id: "water", label: "Water", icon: Droplets, group: "main", accent: "#4dd0ff" },
  { id: "money", label: "Money", icon: Wallet, group: "main", accent: "#3ddc97" },
  { id: "fitness", label: "Fitness", icon: Dumbbell, group: "more", accent: "#ff8a3d" },
  { id: "lifeStory", label: "Life Story", icon: BookOpen, group: "more", accent: "#c58bff" },
  { id: "analytics", label: "Analytics", icon: BarChart3, group: "more", accent: "#5eead4" },
  { id: "friends", label: "Friends", icon: Users, group: "more", accent: "#ff7ad9" },
];
const SETTINGS_ITEM = { id: "settings", label: "Settings", icon: Settings, accent: "#cbd5e1" };
const LOGOUT_ITEM = { id: "logout", label: "Sign out", icon: LogOut, accent: "#ff6b6b" };

const HOLD_MS = 3000;
const LINGER_MS = 1500;
const EASE_OUT = [0.23, 1, 0.32, 1];

/* Per-icon hover choreography (children of the button inherit the "hover" variant). */
const T = { duration: 0.6, ease: EASE_OUT };
const ICON_HOVER = {
  overview: { rotate: 90, scale: 1.12, transition: T },
  goals: { scale: [1, 1.25, 0.95, 1.1], rotate: [0, -14, 10, 0], transition: T },
  daily: { rotate: [0, -16, 13, -8, 0], transition: T },
  water: { y: [0, -5, 1, 0], scale: [1, 1.1, 0.95, 1], transition: T },
  money: { rotateY: 360, scale: 1.1, transition: { duration: 0.7, ease: EASE_OUT } },
  fitness: { rotate: [0, -28, 16, -8, 0], y: [0, -1, 0], transition: T },
  lifeStory: { rotateY: [0, -40, 0], scale: 1.12, transition: T },
  analytics: { scaleY: [1, 1.22, 0.92, 1.08], transition: T },
  friends: { x: [0, -2, 2, 0], scale: 1.14, transition: T },
  settings: { rotate: 120, transition: { type: "spring", stiffness: 140, damping: 12 } },
  logout: { x: [0, 5, 0], transition: { duration: 0.5, ease: EASE_OUT } },
};

function Logo({ reduce }) {
  /* BTL mark = the site icon (B + amber dot, same glyph as app/icon.svg) in a glass disc:
     B draws itself in, the dot pops and pings, an amber conic ring orbits, click = spin + burst. */
  const [spin, setSpin] = useState(0);
  const [burst, setBurst] = useState(0);
  const draw = (delay) => (reduce ? { pathLength: 1 } : { pathLength: [0, 1], transition: { duration: 1.1, delay, ease: [0.22, 1, 0.36, 1] } });
  return (
    <motion.button
      type="button"
      aria-label="Beyond The Life"
      onClick={() => { setSpin((n) => n + 360); setBurst((n) => n + 1); }}
      whileHover={{ scale: 1.1 }}
      whileTap={{ scale: 0.92 }}
      style={{
        width: 44, height: 44, display: "flex", alignItems: "center", justifyContent: "center",
        background: "transparent", border: "none", cursor: "pointer", position: "relative", padding: 0,
      }}
    >
      <span className="btl-sb-logo-halo" aria-hidden />
      <span className="btl-sb-logo-ring" aria-hidden />
      <motion.span
        animate={{ rotate: spin }}
        transition={{ type: "spring", stiffness: 70, damping: 14 }}
        className="btl-sb-logo-disc"
      >
        <svg width="26" height="26" viewBox="0 0 64 64" fill="none" aria-hidden style={{ overflow: "visible" }}>
          <motion.path
            d="M20 46 V18 H34 A9 9 0 0 1 34 36 H20 M27 36 H36 A9 9 0 0 1 36 46 H20"
            stroke="#fffcf2" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round"
            initial={reduce ? false : { pathLength: 0 }} animate={draw(0.15)}
            className={reduce ? "" : "btl-sb-logo-b"}
          />
          <motion.circle
            cx="46" cy="20" r="4.4" fill="#fca311"
            initial={reduce ? false : { scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: reduce ? 0 : 0.9, type: "spring", stiffness: 420, damping: 12 }}
            style={{ transformOrigin: "46px 20px", filter: "drop-shadow(0 0 5px #fca311)" }}
          />
          {!reduce && <circle className="btl-sb-logo-ping" cx="46" cy="20" r="4.4" fill="none" stroke="#fca311" strokeWidth="1.6" />}
        </svg>
      </motion.span>
      {!reduce && (
        <motion.span
          key={burst} aria-hidden
          initial={{ opacity: burst ? 0.9 : 0, scale: 0.6 }} animate={{ opacity: 0, scale: 2.1 }}
          transition={{ duration: 0.7, ease: "easeOut" }}
          style={{ position: "absolute", inset: 4, borderRadius: "50%", border: "2px solid #fca311", pointerEvents: "none" }}
        />
      )}
    </motion.button>
  );
}

/* The label that bursts out of a held item. Rendered in a portal so the rail's
   scroll container can never clip it. */
function HoldLabel({ info, reduce }) {
  const { label, accent, x, y, cx } = info;
  const sparks = Array.from({ length: 10 });
  return createPortal(
    <>
      {/* shockwave + sparkles at the button's centre */}
      <div aria-hidden style={{ position: "fixed", left: cx, top: y, width: 0, height: 0, zIndex: 2147483000, pointerEvents: "none" }}>
        <motion.span
          initial={{ opacity: 0.9, scale: 0.4 }} animate={{ opacity: 0, scale: 2.6 }}
          transition={{ duration: 0.7, ease: EASE_OUT }}
          style={{
            position: "absolute", left: -26, top: -26, width: 52, height: 52, borderRadius: 18,
            border: `2px solid ${accent}`, boxShadow: `0 0 24px ${accent}`,
          }}
        />
        {!reduce && sparks.map((_, i) => {
          const a = (i / sparks.length) * Math.PI * 2;
          const d = 34 + (i % 3) * 10;
          return (
            <motion.span
              key={i}
              initial={{ opacity: 1, x: 0, y: 0, scale: 1 }}
              animate={{ opacity: 0, x: Math.cos(a) * d, y: Math.sin(a) * d, scale: 0.2 }}
              transition={{ duration: 0.7 + (i % 3) * 0.1, ease: EASE_OUT }}
              style={{
                position: "absolute", left: -2.5, top: -2.5, width: 5, height: 5, borderRadius: 5,
                background: accent, boxShadow: `0 0 8px 1px ${accent}`,
              }}
            />
          );
        })}
      </div>

      <motion.div
        role="tooltip"
        initial={reduce ? { opacity: 0 } : { opacity: 0, x: -18, scale: 0.7, filter: "blur(10px)" }}
        animate={reduce ? { opacity: 1 } : { opacity: 1, x: 0, scale: 1, filter: "blur(0px)" }}
        exit={reduce ? { opacity: 0 } : { opacity: 0, x: -10, scale: 0.9, filter: "blur(6px)", transition: { duration: 0.2, ease: EASE_OUT } }}
        transition={{ type: "spring", stiffness: 380, damping: 22, mass: 0.8 }}
        style={{
          position: "fixed", left: x, top: y, y: "-50%", transformOrigin: "left center",
          zIndex: 2147483000, pointerEvents: "none",
        }}
      >
        <div className="btl-sb-label" style={{ "--ac": accent }}>
          <span className="btl-sb-label-tail" aria-hidden />
          <span className="btl-sb-label-dot" aria-hidden />
          <span style={{ display: "inline-flex" }} aria-label={label}>
            {Array.from(label).map((ch, i) => (
              <motion.span
                key={i}
                initial={reduce ? false : { opacity: 0, y: 9, filter: "blur(4px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                transition={{ delay: reduce ? 0 : 0.12 + i * 0.035, type: "spring", stiffness: 420, damping: 22 }}
                style={{ display: "inline-block", whiteSpace: "pre" }}
              >{ch}</motion.span>
            ))}
          </span>
          {!reduce && <span className="btl-sb-label-shine" aria-hidden />}
        </div>
      </motion.div>
    </>,
    document.body
  );
}

function RailButton({ item, active, badge, onSelect, danger, mouseY, reduce, index }) {
  const Icon = item.icon;
  const accent = item.accent;
  const wrapRef = useRef(null);
  const btnRef = useRef(null);
  const [holding, setHolding] = useState(false);
  const [labelInfo, setLabelInfo] = useState(null);
  const timer = useRef(null);
  const linger = useRef(null);
  const fired = useRef(false);
  const swallowClick = useRef(false);

  /* dock magnetism — distance of the cursor from this item's centre */
  const dist = useTransform(mouseY, (y) => {
    const el = wrapRef.current;
    if (!el || !Number.isFinite(y)) return 999;
    const r = el.getBoundingClientRect();
    return y - (r.top + r.height / 2);
  });
  const magScale = useSpring(useTransform(dist, [-120, 0, 120], [1, 1.16, 1]), { stiffness: 320, damping: 26 });
  const magX = useSpring(useTransform(dist, [-120, 0, 120], [0, 3, 0]), { stiffness: 320, damping: 26 });

  const measure = useCallback(() => {
    const r = btnRef.current?.getBoundingClientRect();
    if (!r) return null;
    return { label: item.label, accent, x: r.right + 16, cx: r.left + r.width / 2, y: r.top + r.height / 2 };
  }, [item.label, accent]);

  const clearTimers = () => { clearTimeout(timer.current); clearTimeout(linger.current); };
  useEffect(() => clearTimers, []);

  const startHold = (e) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    clearTimers();
    fired.current = false;
    setHolding(true);
    timer.current = setTimeout(() => {
      fired.current = true;
      swallowClick.current = true;
      setHolding(false);
      setLabelInfo(measure());
      try { navigator.vibrate?.(18); } catch {}
    }, HOLD_MS);
  };
  const endHold = () => {
    clearTimeout(timer.current);
    setHolding(false);
    if (fired.current) {
      fired.current = false;
      linger.current = setTimeout(() => setLabelInfo(null), LINGER_MS);
    }
  };

  const moveSpot = (e) => {
    const r = btnRef.current?.getBoundingClientRect();
    if (!r) return;
    btnRef.current.style.setProperty("--mx", `${e.clientX - r.left}px`);
    btnRef.current.style.setProperty("--my", `${e.clientY - r.top}px`);
  };

  const handleClick = () => {
    if (swallowClick.current) { swallowClick.current = false; return; }
    onSelect(item.id);
  };

  const hoverAnim = reduce ? {} : (ICON_HOVER[item.id] || { scale: 1.12 });

  return (
    <motion.div
      ref={wrapRef}
      variants={{
        hidden: { opacity: 0, x: -16, scale: 0.7 },
        show: { opacity: 1, x: 0, scale: 1, transition: { type: "spring", stiffness: 340, damping: 24 } },
      }}
      style={{ position: "relative", scale: reduce ? 1 : magScale, x: reduce ? 0 : magX }}
    >
      {active && (
        <motion.span
          layoutId="btl-sb-lamp"
          aria-hidden
          transition={{ type: "spring", stiffness: 420, damping: 32 }}
          style={{
            position: "absolute", left: -10, top: 9, bottom: 9, width: 3, borderRadius: 3,
            background: accent, boxShadow: `0 0 10px 1px ${accent}, 0 0 22px ${accent}`,
          }}
        />
      )}

      <motion.button
        ref={btnRef}
        type="button"
        className="btl-sb-btn"
        aria-label={item.label}
        aria-current={active ? "page" : undefined}
        onClick={handleClick}
        onPointerDown={startHold}
        onPointerUp={endHold}
        onPointerLeave={endHold}
        onPointerCancel={endHold}
        onPointerMove={moveSpot}
        onContextMenu={(e) => { if (holding || fired.current || swallowClick.current) e.preventDefault(); }}
        onFocus={(e) => {
          if (e.currentTarget.matches(":focus-visible")) { clearTimeout(linger.current); setLabelInfo(measure()); }
        }}
        onBlur={() => setLabelInfo(null)}
        initial="rest"
        whileHover="hover"
        whileTap={{ scale: 0.9 }}
        transition={{ type: "spring", stiffness: 500, damping: 26 }}
        style={{
          "--ac": accent,
          position: "relative", width: 44, height: 44, borderRadius: 14, border: "none", padding: 0,
          display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer",
          background: "transparent", outline: "none",
          color: danger ? "#ff9d94" : "var(--sb-fg, rgba(255,255,255,0.74))",
        }}
      >
        {/* active glass tile — shared layout, glides between items */}
        {active && (
          <motion.span
            layoutId="btl-sb-tile"
            aria-hidden
            transition={{ type: "spring", stiffness: 420, damping: 32 }}
            style={{
              position: "absolute", inset: 0, borderRadius: 14,
              background: `linear-gradient(145deg, ${accent}40, ${accent}0f 70%)`,
              border: `1px solid ${accent}77`,
              boxShadow: `0 0 20px ${accent}55, inset 0 1px 0 rgba(255,255,255,0.35), inset 0 -8px 14px ${accent}1f`,
              backdropFilter: "blur(6px)",
            }}
          />
        )}

        {/* cursor spotlight */}
        <span className="btl-sb-spot" aria-hidden />

        {/* hold-charge glow (3 s linear build-up, 0.2 s release) */}
        <motion.span
          aria-hidden
          animate={{ opacity: holding ? 1 : 0, scale: holding ? 1.5 : 1 }}
          transition={holding ? { duration: HOLD_MS / 1000, ease: "linear" } : { duration: 0.2, ease: EASE_OUT }}
          style={{
            position: "absolute", inset: -2, borderRadius: 18, pointerEvents: "none",
            background: `radial-gradient(circle, ${accent}88 0%, ${accent}00 70%)`,
          }}
        />

        {/* hold progress ring */}
        <svg width="52" height="52" viewBox="0 0 52 52" aria-hidden style={{ position: "absolute", left: -4, top: -4, pointerEvents: "none", overflow: "visible" }}>
          <motion.rect
            x="1.5" y="1.5" width="49" height="49" rx="17" fill="none" stroke={accent} strokeWidth="2.5" strokeLinecap="round"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: holding ? 1 : 0, opacity: holding ? 1 : 0 }}
            transition={holding ? { duration: HOLD_MS / 1000, ease: "linear" } : { duration: 0.2, ease: EASE_OUT }}
            style={{ filter: `drop-shadow(0 0 5px ${accent})` }}
          />
        </svg>

        <motion.span
          className={"btl-sb-ic" + (active ? " is-active" : "")}
          variants={{ rest: {}, hover: hoverAnim }}
          style={{
            position: "relative", display: "flex", color: active ? accent : undefined,
            filter: active ? `drop-shadow(0 0 6px ${accent}) drop-shadow(0 0 14px ${accent}99)` : undefined,
          }}
        >
          <Icon size={19} strokeWidth={active ? 2.3 : 1.9} />
        </motion.span>

        <AnimatePresence>
          {badge > 0 && (
            <motion.span
              key="badge"
              initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }}
              transition={{ type: "spring", stiffness: 500, damping: 18 }}
              style={{
                position: "absolute", top: 1, right: 1, minWidth: 15, height: 15, borderRadius: 999, padding: "0 3px",
                background: "linear-gradient(180deg,#ff5d6c,#e63946)", color: "#fff", fontSize: 9, fontWeight: 900, lineHeight: "15px",
                textAlign: "center", border: "1.5px solid #15151a", boxSizing: "border-box",
                boxShadow: "0 0 10px rgba(255,80,96,0.8)",
              }}
            >
              {!reduce && <span className="btl-sb-badge-ping" aria-hidden />}
              {badge}
            </motion.span>
          )}
        </AnimatePresence>
      </motion.button>

      <AnimatePresence>
        {labelInfo && typeof document !== "undefined" && <HoldLabel key="lbl" info={labelInfo} reduce={reduce} />}
      </AnimatePresence>
    </motion.div>
  );
}


/* Sign-out confirmation: glass card springs in over a blurred scrim. */
function LogoutConfirm({ open, onCancel, onConfirm, reduce }) {
  const [busy, setBusy] = useState(false);
  const cancelRef = useRef(null);
  const confirmRef = useRef(null);

  useEffect(() => {
    if (!open) { setBusy(false); return; }
    const t = setTimeout(() => cancelRef.current?.focus(), 60);
    const onKey = (e) => {
      if (e.key === "Escape" && !busy) { e.preventDefault(); onCancel(); }
      if (e.key === "Tab") {
        e.preventDefault();
        (document.activeElement === cancelRef.current ? confirmRef.current : cancelRef.current)?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => { clearTimeout(t); window.removeEventListener("keydown", onKey); };
  }, [open, busy, onCancel]);

  const go = () => {
    if (busy) return;
    setBusy(true);
    setTimeout(onConfirm, reduce ? 0 : 750);
  };

  if (typeof document === "undefined") return null;
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          key="lo"
          className="btl-lo-scrim"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.18 } }}
          transition={{ duration: 0.22, ease: EASE_OUT }}
          onClick={() => { if (!busy) onCancel(); }}
        >
          <motion.div
            role="alertdialog" aria-modal="true" aria-labelledby="btl-lo-title" aria-describedby="btl-lo-desc"
            className="btl-lo-card"
            onClick={(e) => e.stopPropagation()}
            initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.86, y: 24, filter: "blur(12px)" }}
            animate={reduce ? { opacity: 1 } : { opacity: 1, scale: busy ? 0.97 : 1, y: 0, filter: "blur(0px)" }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.92, y: 12, filter: "blur(8px)", transition: { duration: 0.2, ease: EASE_OUT } }}
            transition={{ type: "spring", stiffness: 380, damping: 26 }}
          >
            <span className="btl-lo-edge" aria-hidden />
            <span className="btl-lo-glow" aria-hidden />
            {!reduce && [0, 1, 2, 3, 4, 5, 6].map((i) => <span key={i} className={"btl-lo-ember e" + i} aria-hidden />)}

            <div className="btl-lo-icon">
              {!reduce && <><span className="btl-lo-ring r1" /><span className="btl-lo-ring r2" /></>}
              <motion.span
                initial={reduce ? false : { scale: 0, rotate: -120 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ delay: 0.12, type: "spring", stiffness: 260, damping: 15 }}
                className="btl-lo-icon-core"
              >
                <motion.span
                  animate={busy ? { x: 34, opacity: 0 } : { x: 0, opacity: 1 }}
                  transition={{ duration: 0.5, ease: EASE_OUT }}
                  style={{ display: "flex" }}
                >
                  <LogOut size={30} strokeWidth={2.1} />
                </motion.span>
              </motion.span>
            </div>

            <motion.h2
              id="btl-lo-title"
              initial={reduce ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.18, duration: 0.35, ease: EASE_OUT }}
            >{busy ? "Signing out…" : "Sign out?"}</motion.h2>

            <motion.p
              id="btl-lo-desc"
              initial={reduce ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.26, duration: 0.35, ease: EASE_OUT }}
            >{busy ? "See you soon. Your progress is saved." : "Aap apne account se logout ho jaoge. Aapka data safe rahega."}</motion.p>

            <motion.div
              className="btl-lo-actions"
              initial={reduce ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.34, duration: 0.35, ease: EASE_OUT }}
            >
              <motion.button
                ref={cancelRef} type="button" className="btl-lo-btn cancel" disabled={busy} onClick={onCancel}
                whileHover={reduce ? undefined : { scale: 1.04 }} whileTap={{ scale: 0.95 }}
                transition={{ type: "spring", stiffness: 500, damping: 26 }}
              >Cancel</motion.button>
              <motion.button
                ref={confirmRef} type="button" className="btl-lo-btn danger" disabled={busy} onClick={go}
                whileHover={reduce ? undefined : { scale: 1.05 }} whileTap={{ scale: 0.95 }}
                transition={{ type: "spring", stiffness: 500, damping: 26 }}
              >
                <span className="btl-lo-shine" aria-hidden />
                <LogOut size={15} strokeWidth={2.4} />
                <span>{busy ? "Please wait" : "Sign out"}</span>
              </motion.button>
            </motion.div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}

/* Theme tone — the rail follows the dashboard theme (Setting → Theme).
   `themeBg` / `themeText` come from BTLDashboard's dashTheme. Dark themes keep the
   frosted-dark glass; light themes (Sunset, Liquid Glass, Ocean...) get a light
   tinted glass with dark icons so they never look like a grey slab. */
function sbLum(hex) {
  if (typeof hex !== "string" || !/^#[0-9a-fA-F]{6}$/.test(hex)) return null;
  const r = parseInt(hex.slice(1, 3), 16) / 255, g = parseInt(hex.slice(3, 5), 16) / 255, b = parseInt(hex.slice(5, 7), 16) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function sbToneVars(themeBg, themeText) {
  const lum = sbLum(themeBg);
  if (lum === null) return {}; // no theme info -> original dark look
  const dark = lum < 0.5;
  const fg = /^#[0-9a-fA-F]{6}$/.test(themeText || "") ? themeText : (dark ? "#ffffff" : "#2a2418");
  return {
    "--sb-tint": themeBg,
    "--sb-fg": `color-mix(in srgb, ${fg} 82%, transparent)`,
    "--sb-rgb": dark ? "255,255,255" : "40,32,20",
    "--sb-body": dark ? `color-mix(in srgb, ${themeBg} 62%, rgba(10,10,16,0.55))` : `color-mix(in srgb, ${themeBg} 72%, rgba(255,255,255,0.55))`,
    "--sb-hi": dark ? "0.13" : "0.55",
    "--sb-shadow": dark ? "0 22px 50px rgba(0,0,0,0.55)" : "0 14px 34px rgba(60,40,10,0.18)",
    "--sb-aurora": dark ? "0.5" : "0.22",
    "--sb-mote": dark ? "#fff" : "#b8860b",
  };
}

export default function DesktopSidebar({ active, onSelect, friendBadge = 0, themeBg, themeText }) {
  const toneVars = sbToneVars(themeBg, themeText);
  const osReduce = !!useReducedMotion();
  const animOff = useAnimOff("sidebar"); // Setting → Animations
  const reduce = osReduce || animOff;
  const mouseY = useMotionValue(Infinity);
  const main = SIDEBAR_ITEMS.filter((i) => i.group === "main");
  const more = SIDEBAR_ITEMS.filter((i) => i.group === "more");
  const all = [...SIDEBAR_ITEMS, SETTINGS_ITEM, LOGOUT_ITEM];
  const activeItem = all.find((i) => i.id === active);
  const glow = activeItem?.accent || "#ffb340";
  const [confirmOpen, setConfirmOpen] = useState(false);
  const handleSelect = (id) => { if (id === "logout") setConfirmOpen(true); else onSelect(id); };
  const closeConfirm = useCallback(() => setConfirmOpen(false), []);
  const doLogout = useCallback(() => { setConfirmOpen(false); onSelect("logout"); }, [onSelect]);

  return (
    <LayoutGroup id="btl-sidebar">
      <div className="btl-desktop-sidebar" style={{ position: "relative", flexShrink: 0, width: 64, marginRight: 12, display: "flex", ...toneVars }}>
        {/* ambient halo that takes the active item's colour */}
        <motion.div
          aria-hidden
          animate={{ backgroundColor: glow }}
          transition={{ duration: 0.6 }}
          style={{ position: "absolute", inset: 6, borderRadius: 28, filter: "blur(26px)", opacity: 0.28, pointerEvents: "none" }}
        />

        {/* glass body */}
        <div className="btl-sb-glass" aria-hidden>
          <span className="btl-sb-aurora a1" />
          <span className="btl-sb-aurora a2" />
          <span className="btl-sb-sweep" />
          {[0, 1, 2, 3, 4, 5].map((i) => <span key={i} className={"btl-sb-mote m" + i} />)}
          <span className="btl-sb-sheen" />
        </div>
        <span className="btl-sb-edge" aria-hidden />

        <motion.nav
          aria-label="Main navigation"
          className="btl-sb-nav"
          variants={{ show: { transition: { staggerChildren: 0.045, delayChildren: 0.1 } } }}
          initial={reduce ? "show" : "hidden"}
          animate="show"
          onPointerMove={(e) => { if (e.pointerType === "mouse") mouseY.set(e.clientY); }}
          onPointerLeave={() => mouseY.set(Infinity)}
        >
          <motion.div
            variants={{ hidden: { opacity: 0, scale: 0.5, rotate: -90 }, show: { opacity: 1, scale: 1, rotate: 0, transition: { type: "spring", stiffness: 200, damping: 16 } } }}
            style={{ marginBottom: 6 }}
          >
            <Logo reduce={reduce} />
          </motion.div>

          {main.map((it, i) => (
            <RailButton key={it.id} item={it} index={i} active={active === it.id} onSelect={handleSelect} mouseY={mouseY} reduce={reduce} />
          ))}

          <motion.span
            aria-hidden
            variants={{ hidden: { scaleX: 0, opacity: 0 }, show: { scaleX: 1, opacity: 1 } }}
            style={{ width: 26, height: 1, margin: "8px 0", background: "linear-gradient(90deg, transparent, rgba(var(--sb-rgb,255,255,255),0.45), transparent)" }}
          />

          {more.map((it, i) => (
            <RailButton
              key={it.id} item={it} index={i + main.length} active={active === it.id}
              badge={it.id === "friends" ? friendBadge : 0} onSelect={handleSelect} mouseY={mouseY} reduce={reduce}
            />
          ))}

          <div style={{ flex: 1, minHeight: 12 }} />

          <RailButton item={SETTINGS_ITEM} active={active === "settings"} onSelect={handleSelect} mouseY={mouseY} reduce={reduce} />
          <RailButton item={LOGOUT_ITEM} onSelect={handleSelect} mouseY={mouseY} reduce={reduce} danger />
        </motion.nav>

        <LogoutConfirm open={confirmOpen} onCancel={closeConfirm} onConfirm={doLogout} reduce={reduce} />

        <style>{`
          @property --btl-a { syntax: "<angle>"; inherits: false; initial-value: 0deg; }

          .btl-desktop-sidebar { isolation: isolate; }
          .btl-sb-nav {
            position: relative; z-index: 2; flex: 1; box-sizing: border-box; padding: 14px 0;
            display: flex; flex-direction: column; align-items: center; gap: 6px;
            overflow-y: auto; overflow-x: hidden; scrollbar-width: none;
          }
          .btl-sb-nav::-webkit-scrollbar { display: none; }

          /* ---- glass body ---- */
          .btl-sb-glass {
            position: absolute; inset: 0; z-index: 0; border-radius: 24px; overflow: hidden;
            background:
              linear-gradient(180deg, rgba(255,255,255,var(--sb-hi,0.13)) 0%, rgba(255,255,255,0.04) 40%, rgba(255,255,255,0.07) 100%),
              var(--sb-body, rgba(16,16,22,0.62));
            -webkit-backdrop-filter: blur(22px) saturate(180%);
            backdrop-filter: blur(22px) saturate(180%);
            box-shadow:
              var(--sb-shadow, 0 22px 50px rgba(0,0,0,0.55)),
              0 0 30px rgba(255,180,80,0.10),
              inset 0 1px 0 rgba(255,255,255,0.45),
              inset 0 -1px 0 rgba(255,255,255,0.08),
              inset 0 0 24px rgba(255,255,255,0.04);
          }
          .btl-sb-sheen {
            position: absolute; inset: 0; border-radius: inherit; pointer-events: none;
            background: linear-gradient(115deg, rgba(255,255,255,0.20) 0%, rgba(255,255,255,0) 28%, rgba(255,255,255,0) 70%, rgba(255,255,255,0.07) 100%);
          }
          .btl-sb-aurora { position: absolute; width: 120px; height: 120px; border-radius: 50%; filter: blur(28px); opacity: var(--sb-aurora, .5); }
          .btl-sb-aurora.a1 { left: -50px; top: -20px; background: radial-gradient(circle, #ffb340, transparent 70%); animation: btl-sb-drift1 11s ease-in-out infinite; }
          .btl-sb-aurora.a2 { right: -60px; bottom: 10%; background: radial-gradient(circle, #4dd0ff, transparent 70%); animation: btl-sb-drift2 13s ease-in-out infinite; }
          @keyframes btl-sb-drift1 { 0%,100% { transform: translate(0,0); } 50% { transform: translate(30px, 380px); } }
          @keyframes btl-sb-drift2 { 0%,100% { transform: translate(0,0); } 50% { transform: translate(-20px, -360px); } }

          .btl-sb-sweep {
            position: absolute; left: -20%; right: -20%; height: 90px; top: -100px; pointer-events: none;
            background: linear-gradient(180deg, transparent, rgba(255,255,255,0.14), transparent);
            transform: skewY(-12deg); animation: btl-sb-sweep 7s ease-in-out infinite;
          }
          @keyframes btl-sb-sweep { 0% { top: -100px; opacity: 0; } 10% { opacity: 1; } 55% { top: 110%; opacity: 1; } 100% { top: 110%; opacity: 0; } }

          .btl-sb-mote { position: absolute; width: 3px; height: 3px; border-radius: 50%; background: var(--sb-mote, #fff); opacity: 0; bottom: -6px; box-shadow: 0 0 6px 1px rgba(255,255,255,.8); animation: btl-sb-rise 9s linear infinite; }
          .btl-sb-mote.m0 { left: 18%; animation-delay: 0s; }
          .btl-sb-mote.m1 { left: 72%; animation-delay: 1.8s; animation-duration: 11s; }
          .btl-sb-mote.m2 { left: 45%; animation-delay: 3.5s; animation-duration: 8s; }
          .btl-sb-mote.m3 { left: 85%; animation-delay: 5.2s; animation-duration: 12s; }
          .btl-sb-mote.m4 { left: 30%; animation-delay: 6.6s; animation-duration: 10s; }
          .btl-sb-mote.m5 { left: 58%; animation-delay: 8s; animation-duration: 9.5s; }
          @keyframes btl-sb-rise { 0% { transform: translateY(0); opacity: 0; } 10% { opacity: .8; } 90% { opacity: .5; } 100% { transform: translateY(-640px); opacity: 0; } }

          /* ---- rotating conic edge glow ---- */
          .btl-sb-edge {
            position: absolute; inset: 0; z-index: 1; border-radius: 24px; padding: 1.5px; pointer-events: none;
            background: conic-gradient(from var(--btl-a),
              rgba(255,255,255,0.22) 0deg, rgba(255,255,255,0.10) 120deg,
              rgba(255,179,64,0.95) 190deg, rgba(255,122,217,0.85) 235deg, rgba(77,208,255,0.95) 285deg,
              rgba(255,255,255,0.22) 360deg);
            -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
            -webkit-mask-composite: xor; mask-composite: exclude;
            animation: btl-sb-spin 7s linear infinite;
            filter: drop-shadow(0 0 5px rgba(255,190,90,0.45));
          }
          @keyframes btl-sb-spin { to { --btl-a: 360deg; } }

          /* ---- logo ---- */
          .btl-sb-logo-halo { position: absolute; inset: 6px; border-radius: 50%; background: radial-gradient(circle, rgba(255,255,255,.35), transparent 70%); filter: blur(6px); animation: btl-sb-pulse 3.2s ease-in-out infinite; }
          .btl-sb-logo-halo { background: radial-gradient(circle, rgba(252,163,17,.42), transparent 70%) !important; }
          .btl-sb-logo-disc {
            position: relative; width: 34px; height: 34px; border-radius: 50%; display: flex; align-items: center; justify-content: center;
            background: radial-gradient(circle at 30% 25%, rgba(255,255,255,.22), rgba(37,36,34,.92) 62%);
            box-shadow: inset 0 1px 0 rgba(255,255,255,.35), 0 4px 14px rgba(0,0,0,.45), 0 0 12px rgba(252,163,17,.25);
          }
          .btl-sb-logo-ring {
            position: absolute; inset: 2px; border-radius: 50%; padding: 1.5px; pointer-events: none;
            background: conic-gradient(from var(--btl-a), transparent 0 55%, #fca311 80%, #ffe2a8 95%, transparent);
            -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0); -webkit-mask-composite: xor; mask-composite: exclude;
            animation: btl-sb-logo-orbit 3.6s linear infinite;
          }
          @keyframes btl-sb-logo-orbit { to { --btl-a: 360deg; } }
          .btl-sb-logo-b { filter: drop-shadow(0 0 4px rgba(255,255,255,.55)); }
          .btl-sb-logo-ping { transform-origin: 46px 20px; animation: btl-sb-logo-ping 2.4s ease-out 1.6s infinite; }
          @keyframes btl-sb-logo-ping { 0% { transform: scale(1); opacity: .9; } 70%, 100% { transform: scale(3); opacity: 0; } }
          @keyframes btl-sb-pulse { 0%,100% { opacity: .45; transform: scale(.9); } 50% { opacity: 1; transform: scale(1.15); } }

          /* ---- buttons ---- */
          .btl-sb-btn { -webkit-tap-highlight-color: transparent; -webkit-touch-callout: none; user-select: none; touch-action: manipulation; }
          .btl-sb-btn .btl-sb-ic { transition: color .2s ease, filter .2s ease; }
          .btl-sb-btn:hover .btl-sb-ic:not(.is-active) { color: var(--ac); filter: drop-shadow(0 0 6px var(--ac)); }
          .btl-sb-spot {
            position: absolute; inset: 0; border-radius: 14px; opacity: 0; transition: opacity .2s ease; pointer-events: none;
            background: radial-gradient(46px circle at var(--mx, 50%) var(--my, 50%), color-mix(in srgb, var(--ac) 38%, transparent), transparent 72%);
            box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--ac) 28%, transparent);
          }
          .btl-sb-btn:hover .btl-sb-spot { opacity: 1; }
          .btl-sb-btn:focus-visible { box-shadow: 0 0 0 2px #fff, 0 0 14px var(--ac); }

          .btl-sb-badge-ping { position: absolute; inset: -2px; border-radius: 999px; border: 2px solid #ff5d6c; animation: btl-sb-ping 1.8s ease-out infinite; }
          @keyframes btl-sb-ping { 0% { transform: scale(1); opacity: .9; } 100% { transform: scale(2.2); opacity: 0; } }

          /* ---- long-press label ---- */
          .btl-sb-label {
            position: relative; display: inline-flex; align-items: center; gap: 9px; white-space: nowrap; overflow: hidden;
            padding: 9px 16px 9px 12px; border-radius: 14px; font-size: 13px; font-weight: 800; letter-spacing: .02em; color: #fff;
            background: linear-gradient(135deg, color-mix(in srgb, var(--ac) 30%, rgba(20,20,26,.88)), rgba(18,18,24,.88));
            -webkit-backdrop-filter: blur(16px) saturate(170%); backdrop-filter: blur(16px) saturate(170%);
            border: 1px solid color-mix(in srgb, var(--ac) 70%, transparent);
            box-shadow: 0 0 24px color-mix(in srgb, var(--ac) 55%, transparent), 0 12px 30px rgba(0,0,0,.5), inset 0 1px 0 rgba(255,255,255,.4);
            text-shadow: 0 0 10px color-mix(in srgb, var(--ac) 80%, transparent);
          }
          .btl-sb-label-dot { width: 8px; height: 8px; border-radius: 50%; background: var(--ac); box-shadow: 0 0 10px 2px var(--ac); animation: btl-sb-pulse 1.4s ease-in-out infinite; }
          .btl-sb-label-tail { position: absolute; left: -5px; top: 50%; width: 10px; height: 10px; margin-top: -5px; transform: rotate(45deg); background: color-mix(in srgb, var(--ac) 30%, rgb(20,20,26)); border-left: 1px solid color-mix(in srgb, var(--ac) 70%, transparent); border-bottom: 1px solid color-mix(in srgb, var(--ac) 70%, transparent); }
          .btl-sb-label-shine { position: absolute; top: 0; bottom: 0; width: 40%; left: -50%; background: linear-gradient(100deg, transparent, rgba(255,255,255,.55), transparent); transform: skewX(-18deg); animation: btl-sb-shine 1.1s .25s ease-out 1 both; }
          @keyframes btl-sb-shine { to { left: 130%; } }


          /* ---- logout confirm ---- */
          .btl-lo-scrim {
            position: fixed; inset: 0; z-index: 2147483200; display: flex; align-items: center; justify-content: center; padding: 16px;
            background: radial-gradient(circle at 50% 45%, rgba(255,60,70,0.14), rgba(0,0,0,0.72) 70%);
            -webkit-backdrop-filter: blur(10px) saturate(130%); backdrop-filter: blur(10px) saturate(130%);
          }
          .btl-lo-card {
            position: relative; width: min(340px, 100%); box-sizing: border-box; padding: 30px 24px 22px; border-radius: 28px; text-align: center; overflow: hidden; color: #fff;
            background: linear-gradient(180deg, rgba(255,255,255,0.12), rgba(255,255,255,0.03) 45%), rgba(18,18,24,0.78);
            -webkit-backdrop-filter: blur(26px) saturate(180%); backdrop-filter: blur(26px) saturate(180%);
            box-shadow: 0 30px 70px rgba(0,0,0,0.65), 0 0 50px rgba(255,80,90,0.22), inset 0 1px 0 rgba(255,255,255,0.45);
          }
          .btl-lo-edge {
            position: absolute; inset: 0; border-radius: 28px; padding: 1.5px; pointer-events: none;
            background: conic-gradient(from var(--btl-a), rgba(255,255,255,0.18), rgba(255,90,100,0.95) 90deg, rgba(255,179,64,0.9) 150deg, rgba(255,255,255,0.18) 220deg, rgba(255,90,100,0.9) 300deg, rgba(255,255,255,0.18));
            -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0); -webkit-mask-composite: xor; mask-composite: exclude;
            animation: btl-sb-spin 5s linear infinite;
          }
          .btl-lo-glow { position: absolute; left: 50%; top: -40px; width: 240px; height: 160px; margin-left: -120px; border-radius: 50%; background: radial-gradient(circle, rgba(255,80,90,0.5), transparent 70%); filter: blur(24px); pointer-events: none; animation: btl-sb-pulse 3s ease-in-out infinite; }
          .btl-lo-icon { position: relative; width: 84px; height: 84px; margin: 0 auto 16px; display: flex; align-items: center; justify-content: center; }
          .btl-lo-icon-core {
            position: relative; z-index: 1; width: 68px; height: 68px; border-radius: 22px; display: flex; align-items: center; justify-content: center; color: #ffd9d6;
            background: linear-gradient(145deg, rgba(255,90,100,0.55), rgba(255,90,100,0.12)); border: 1px solid rgba(255,120,128,0.75);
            box-shadow: 0 0 28px rgba(255,80,90,0.65), inset 0 1px 0 rgba(255,255,255,0.45);
            filter: drop-shadow(0 0 8px rgba(255,120,128,0.9));
          }
          .btl-lo-ring { position: absolute; inset: 8px; border-radius: 24px; border: 2px solid rgba(255,100,110,0.8); animation: btl-lo-ring 2.4s ease-out infinite; }
          .btl-lo-ring.r2 { animation-delay: 1.2s; }
          @keyframes btl-lo-ring { 0% { transform: scale(0.9); opacity: .9; } 100% { transform: scale(1.7); opacity: 0; } }
          .btl-lo-card h2 { margin: 0 0 6px; font-size: 22px; font-weight: 900; letter-spacing: -0.02em; text-shadow: 0 0 18px rgba(255,120,128,0.55); }
          .btl-lo-card p { margin: 0 0 22px; font-size: 13px; line-height: 1.5; color: rgba(255,255,255,0.68); }
          .btl-lo-actions { display: flex; gap: 10px; }
          .btl-lo-btn {
            position: relative; flex: 1; height: 46px; border-radius: 15px; border: none; cursor: pointer; overflow: hidden; font-size: 14px; font-weight: 800;
            display: flex; align-items: center; justify-content: center; gap: 7px; color: #fff; font-family: inherit;
          }
          .btl-lo-btn:disabled { cursor: default; opacity: .75; }
          .btl-lo-btn.cancel { background: rgba(255,255,255,0.10); border: 1px solid rgba(255,255,255,0.28); box-shadow: inset 0 1px 0 rgba(255,255,255,0.3); }
          .btl-lo-btn.cancel:hover { background: rgba(255,255,255,0.18); }
          .btl-lo-btn.danger { background: linear-gradient(180deg, #ff6a74, #e0313f); border: 1px solid rgba(255,170,175,0.7); box-shadow: 0 0 22px rgba(255,70,84,0.55), inset 0 1px 0 rgba(255,255,255,0.5); }
          .btl-lo-btn:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }
          .btl-lo-shine { position: absolute; top: 0; bottom: 0; width: 40%; left: -60%; background: linear-gradient(100deg, transparent, rgba(255,255,255,0.5), transparent); transform: skewX(-18deg); animation: btl-lo-shine 2.8s 0.6s ease-in-out infinite; }
          @keyframes btl-lo-shine { 0% { left: -60%; } 40%, 100% { left: 140%; } }
          .btl-lo-ember { position: absolute; bottom: -6px; width: 3px; height: 3px; border-radius: 50%; background: #ff8a8f; box-shadow: 0 0 6px 1px #ff5a64; opacity: 0; animation: btl-lo-rise 5s linear infinite; pointer-events: none; }
          .btl-lo-ember.e0 { left: 12%; animation-delay: 0s; } .btl-lo-ember.e1 { left: 28%; animation-delay: 1.1s; animation-duration: 6s; }
          .btl-lo-ember.e2 { left: 44%; animation-delay: 2.3s; } .btl-lo-ember.e3 { left: 60%; animation-delay: .6s; animation-duration: 6.5s; }
          .btl-lo-ember.e4 { left: 74%; animation-delay: 3.1s; } .btl-lo-ember.e5 { left: 88%; animation-delay: 1.8s; animation-duration: 5.5s; }
          .btl-lo-ember.e6 { left: 52%; animation-delay: 4s; }
          @keyframes btl-lo-rise { 0% { transform: translateY(0); opacity: 0; } 15% { opacity: .9; } 100% { transform: translateY(-300px); opacity: 0; } }
          @media (prefers-reduced-motion: reduce) { .btl-lo-edge, .btl-lo-glow, .btl-lo-ring, .btl-lo-shine, .btl-lo-ember { animation: none !important; } }

          @media (prefers-reduced-motion: reduce) {
            .btl-sb-aurora, .btl-sb-sweep, .btl-sb-mote, .btl-sb-edge, .btl-sb-logo-halo, .btl-sb-logo-ring, .btl-sb-logo-ping, .btl-sb-label-dot, .btl-sb-badge-ping { animation: none !important; }
            .btl-sb-mote, .btl-sb-sweep { display: none; }
          }
          @media (prefers-reduced-transparency: reduce) {
            .btl-sb-glass, .btl-sb-label { -webkit-backdrop-filter: none; backdrop-filter: none; background: rgb(22,22,28); }
          }
        `}</style>
      </div>
    </LayoutGroup>
  );
}
