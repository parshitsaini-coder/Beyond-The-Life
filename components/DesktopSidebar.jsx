"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  motion, AnimatePresence, animate,
  useMotionValue, useSpring, useTransform, useReducedMotion,
} from "framer-motion";
import {
  LayoutGrid, Target, CalendarClock, Droplets, Wallet,
  Dumbbell, BookOpen, BarChart3, Users, Settings, LogOut,
} from "lucide-react";

/* Desktop-only left rail — "liquid glass pro" edition.

   Same contract as before: it owns no data. BTLDashboard passes `active`, `onSelect`
   and the friend-request badge and decides what every id does.

   What's new
   - Dark liquid glass (NO blur anywhere — app rule): tinted fill + sheen + rim, a slowly
     orbiting glow border, a breathing outer glow, drifting light motes, a light sweep and
     a pointer-following spotlight.
   - Dock magnification: icons grow smoothly as the pointer comes near (spring).
   - Every item has its own accent colour + its own hover icon animation.
   - Active item = tinted glass pill that slides between items (shared layoutId spring).
   - PRESS & HOLD 3 SECONDS on any item: a ring fills around it, then its NAME flies out
     in an animated glass capsule (letters stagger in, shine sweep, burst ring).
     A normal click still just navigates; a completed hold does NOT navigate.
   - Keyboard focus shows the name at once (nobody can "hold" a key) — accessibility.
   - prefers-reduced-motion: loops + magnify off, label just fades. */

export const SIDEBAR_ITEMS = [
  { id: "overview", label: "Overview", icon: LayoutGrid, group: "main", accent: "#8ab4ff" },
  { id: "goals", label: "Goals", icon: Target, group: "main", accent: "#ffb347" },
  { id: "daily", label: "Daily Works", icon: CalendarClock, group: "main", accent: "#6ff0c4" },
  { id: "water", label: "Water", icon: Droplets, group: "main", accent: "#5cc8ff" },
  { id: "money", label: "Money", icon: Wallet, group: "main", accent: "#7dff9a" },
  { id: "fitness", label: "Fitness", icon: Dumbbell, group: "more", accent: "#ff7a6b" },
  { id: "lifeStory", label: "Life Story", icon: BookOpen, group: "more", accent: "#c79bff" },
  { id: "analytics", label: "Analytics", icon: BarChart3, group: "more", accent: "#ffe066" },
  { id: "friends", label: "Friends", icon: Users, group: "more", accent: "#ff8fd1" },
];
const SETTINGS_ITEM = { id: "settings", label: "Settings", icon: Settings, accent: "#cfd6e4" };
const LOGOUT_ITEM = { id: "logout", label: "Sign out", icon: LogOut, accent: "#ff6b6b" };

const HOLD_MS = 3000;          // press-and-hold time before the name appears
const LABEL_LINGER_MS = 1300;  // how long the name stays after you let go

/* One distinctive hover motion per icon (keyframes, played once per hover). */
const ICON_HOVER = {
  overview: { rotate: [0, 90], scale: [1, 1.12, 1] },
  goals: { scale: [1, 1.3, 0.92, 1.12, 1] },
  daily: { rotate: [0, -14, 12, -8, 0] },
  water: { y: [0, -5, 1.5, -2, 0], scale: [1, 1.08, 0.96, 1] },
  money: { rotateY: [0, 360] },
  fitness: { rotate: [0, -22, 18, -10, 0] },
  lifeStory: { rotateY: [0, -50, 0], scale: [1, 1.12, 1] },
  analytics: { scaleY: [1, 1.28, 0.9, 1.08, 1] },
  friends: { scaleX: [1, 1.2, 0.95, 1], y: [0, -2, 0] },
  settings: { rotate: [0, 180] },
  logout: { x: [0, 4, -1, 2, 0] },
};

const EASE_OUT = [0.23, 1, 0.32, 1];

const SB_CSS = `
@property --sb-ang { syntax: "<angle>"; initial-value: 0deg; inherits: false; }

.btl-sb-rail { position: relative; isolation: isolate; }
.btl-sb-rail::-webkit-scrollbar { display: none; }
@media (max-height: 700px) { .btl-sb-rail { overflow-y: auto; scrollbar-width: none; } }

/* orbiting glow border */
.btl-sb-rail::before {
  content: ""; position: absolute; inset: 0; border-radius: inherit; padding: 1.5px; pointer-events: none; z-index: 3;
  background: conic-gradient(from var(--sb-ang), transparent 0 52%, rgba(255,190,90,.0) 52%, rgba(255,190,90,.95) 70%, rgba(125,225,255,.95) 84%, rgba(199,155,255,.7) 92%, transparent 100%);
  -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
  -webkit-mask-composite: xor; mask-composite: exclude;
  animation: sbSpin 7s linear infinite;
}
@keyframes sbSpin { to { --sb-ang: 360deg; } }

/* breathing outer glow */
.btl-sb-rail { animation: sbBreath 5s ease-in-out infinite; }
@keyframes sbBreath {
  0%, 100% { box-shadow: 0 18px 40px rgba(0,0,0,.45), 0 0 22px rgba(255,170,70,.10), 0 0 40px rgba(110,200,255,.06), inset 0 1px 0 rgba(255,255,255,.30), inset 0 0 0 1px rgba(255,255,255,.12); }
  50%      { box-shadow: 0 18px 40px rgba(0,0,0,.45), 0 0 34px rgba(255,170,70,.22), 0 0 64px rgba(110,200,255,.14), inset 0 1px 0 rgba(255,255,255,.38), inset 0 0 0 1px rgba(255,255,255,.18); }
}

/* pointer spotlight */
.btl-sb-spot {
  position: absolute; inset: 0; border-radius: inherit; pointer-events: none; z-index: 0; opacity: 0;
  background: radial-gradient(130px circle at var(--mx, 50%) var(--my, 50%), rgba(255,255,255,.16), rgba(255,255,255,.05) 45%, transparent 72%);
  transition: opacity .25s ease;
}
.btl-sb-rail:hover .btl-sb-spot { opacity: 1; }

/* slow light sweep down the glass */
.btl-sb-sweep {
  position: absolute; left: 0; right: 0; top: 0; height: 38%; pointer-events: none; z-index: 0; opacity: .0;
  background: linear-gradient(180deg, transparent, rgba(255,255,255,.10), transparent);
  animation: sbSweep 8s ease-in-out infinite;
}
@keyframes sbSweep { 0% { transform: translateY(-120%); opacity: 0; } 12% { opacity: 1; } 60% { opacity: 1; } 100% { transform: translateY(300%); opacity: 0; } }

/* drifting light motes */
.btl-sb-mote { position: absolute; bottom: 8px; width: 3px; height: 3px; border-radius: 50%; pointer-events: none; z-index: 0;
  background: rgba(255,255,255,.8); box-shadow: 0 0 6px 1px rgba(255,220,150,.7); opacity: 0; animation: sbMote 9s linear infinite; }
@keyframes sbMote { 0% { transform: translateY(0) scale(.6); opacity: 0; } 15% { opacity: .85; } 85% { opacity: .5; } 100% { transform: translateY(-560px) translateX(8px) scale(1); opacity: 0; } }

/* logo */
.btl-sb-logo-spin { animation: sbLogoSpin 24s linear infinite; }
@keyframes sbLogoSpin { to { transform: rotate(360deg); } }
.btl-sb-logo-halo { position: absolute; inset: 2px; border-radius: 50%; pointer-events: none;
  background: radial-gradient(circle, rgba(255,214,130,.38), rgba(255,214,130,0) 70%); animation: sbHalo 3.4s ease-in-out infinite; }
@keyframes sbHalo { 0%, 100% { transform: scale(.85); opacity: .55; } 50% { transform: scale(1.2); opacity: 1; } }

/* divider shimmer */
.btl-sb-div { width: 28px; height: 2px; border-radius: 2px; margin: 8px 0; position: relative; overflow: hidden; background: rgba(255,255,255,.14); flex-shrink: 0; }
.btl-sb-div::after { content: ""; position: absolute; inset: 0; width: 50%; background: linear-gradient(90deg, transparent, rgba(255,255,255,.9), transparent); animation: sbDiv 3.2s ease-in-out infinite; }
@keyframes sbDiv { 0% { transform: translateX(-120%); } 100% { transform: translateX(260%); } }

/* buttons */
.btl-sb-btn { -webkit-tap-highlight-color: transparent; -webkit-touch-callout: none; user-select: none; touch-action: manipulation; outline: none; }
.btl-sb-hover {
  position: absolute; inset: 0; border-radius: inherit; opacity: 0; transition: opacity .18s ease; pointer-events: none;
  background: radial-gradient(circle at 30% 18%, color-mix(in srgb, var(--ac) 38%, transparent), transparent 70%);
  box-shadow: 0 0 18px color-mix(in srgb, var(--ac) 38%, transparent), inset 0 0 0 1px color-mix(in srgb, var(--ac) 45%, transparent);
}
.btl-sb-btn:hover .btl-sb-hover, .btl-sb-btn:focus-visible .btl-sb-hover { opacity: 1; }
.btl-sb-btn:focus-visible { box-shadow: 0 0 0 2px #fff, 0 0 0 4px var(--ac); }
.btl-sb-btn:hover .btl-sb-ico { color: color-mix(in srgb, var(--ac) 60%, #fff); }

/* active: slow state-indicating pulse ring */
.btl-sb-pulse { position: absolute; inset: 0; border-radius: inherit; pointer-events: none; border: 1.5px solid var(--ac); animation: sbPulse 3s ease-out infinite; }
@keyframes sbPulse { 0% { transform: scale(1); opacity: .65; } 70%, 100% { transform: scale(1.5); opacity: 0; } }

/* badge */
.btl-sb-badge-ring { position: absolute; inset: -2px; border-radius: 999px; border: 1.5px solid #e63946; animation: sbBadge 1.8s ease-out infinite; pointer-events: none; }
@keyframes sbBadge { 0% { transform: scale(1); opacity: .9; } 100% { transform: scale(2); opacity: 0; } }

/* label capsule shine */
.btl-sb-shine { position: absolute; top: 0; bottom: 0; left: 0; width: 40%; pointer-events: none;
  background: linear-gradient(90deg, transparent, rgba(255,255,255,.55), transparent); transform: translateX(-160%) skewX(-18deg); animation: sbShine 1.1s .25s ease-out forwards; }
@keyframes sbShine { to { transform: translateX(380%) skewX(-18deg); } }

@media (prefers-reduced-motion: reduce) {
  .btl-sb-rail, .btl-sb-rail::before, .btl-sb-sweep, .btl-sb-mote, .btl-sb-logo-spin, .btl-sb-logo-halo,
  .btl-sb-div::after, .btl-sb-pulse, .btl-sb-badge-ring, .btl-sb-shine { animation: none !important; }
  .btl-sb-mote, .btl-sb-sweep { display: none; }
}
`;

function Logo() {
  const reduce = useReducedMotion();
  return (
    <motion.div
      whileHover={reduce ? undefined : { scale: 1.14, rotate: 180 }}
      whileTap={reduce ? undefined : { scale: 0.9 }}
      transition={{ type: "spring", duration: 0.6, bounce: 0.25 }}
      style={{ position: "relative", width: 40, height: 40, display: "flex", alignItems: "center", justifyContent: "center" }}
    >
      <span className="btl-sb-logo-halo" aria-hidden />
      <span className="btl-sb-logo-spin" style={{ display: "flex" }}>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" aria-hidden
          style={{ position: "relative", opacity: 0.96 }}>
          <path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9" />
        </svg>
      </span>
    </motion.div>
  );
}

/* The name capsule. Portalled to <body> so the rail's overflow can never clip it. */
function NameLabel({ item, rect, reduce }) {
  const letters = Array.from(item.label);
  return createPortal(
    <motion.div
      role="tooltip"
      initial={reduce ? { opacity: 0 } : { opacity: 0, x: -14, scale: 0.86 }}
      animate={reduce ? { opacity: 1 } : { opacity: 1, x: 0, scale: 1 }}
      exit={reduce ? { opacity: 0 } : { opacity: 0, x: -10, scale: 0.92, transition: { duration: 0.16, ease: EASE_OUT } }}
      transition={{ type: "spring", duration: 0.5, bounce: 0.3 }}
      style={{
        position: "fixed", left: rect.right + 14, top: rect.top + rect.height / 2, marginTop: -19, zIndex: 100000,
        transformOrigin: "left center", pointerEvents: "none", "--ac": item.accent,
      }}
    >
      {/* notch pointing back at the button */}
      <span aria-hidden style={{
        position: "absolute", left: -5, top: "50%", width: 10, height: 10, marginTop: -5, transform: "rotate(45deg)",
        background: "rgba(24,24,30,0.96)", borderLeft: "1px solid color-mix(in srgb, var(--ac) 70%, transparent)",
        borderBottom: "1px solid color-mix(in srgb, var(--ac) 70%, transparent)", borderRadius: 2,
      }} />
      <span style={{
        position: "relative", overflow: "hidden", display: "flex", alignItems: "center", gap: 8, height: 38, padding: "0 16px 0 12px",
        borderRadius: 13, whiteSpace: "nowrap",
        background: "linear-gradient(135deg, color-mix(in srgb, var(--ac) 30%, rgba(26,26,32,.96)), rgba(14,14,18,.96))",
        border: "1px solid color-mix(in srgb, var(--ac) 65%, transparent)",
        boxShadow: "0 12px 30px rgba(0,0,0,.5), 0 0 22px color-mix(in srgb, var(--ac) 50%, transparent), inset 0 1px 0 rgba(255,255,255,.35)",
      }}>
        <motion.span aria-hidden
          animate={reduce ? undefined : { scale: [1, 1.5, 1], opacity: [1, 0.6, 1] }}
          transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
          style={{ width: 8, height: 8, borderRadius: "50%", background: "var(--ac)", boxShadow: "0 0 10px 2px var(--ac)" }} />
        <span style={{ display: "flex", color: "#fff", fontSize: 13.5, fontWeight: 800, letterSpacing: 0.3, textShadow: "0 0 10px color-mix(in srgb, var(--ac) 80%, transparent)" }}>
          {letters.map((ch, i) => (
            <motion.span key={i}
              initial={reduce ? false : { opacity: 0, y: 9, scale: 0.7 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ delay: reduce ? 0 : 0.12 + i * 0.035, type: "spring", duration: 0.45, bounce: 0.35 }}
              style={{ display: "inline-block", whiteSpace: "pre" }}>{ch}</motion.span>
          ))}
        </span>
        {!reduce && <span className="btl-sb-shine" aria-hidden />}
      </span>
    </motion.div>,
    document.body,
  );
}

function RailButton({ item, active, badge = 0, onSelect, mouseY, reduce, intro, index }) {
  const Icon = item.icon;
  const btnRef = useRef(null);
  const holdCtl = useRef(null);
  const heldRef = useRef(false);       // a completed hold must not also navigate
  const hideTimer = useRef(null);
  const [label, setLabel] = useState(null);   // { rect } while the name is showing
  const [burst, setBurst] = useState(0);

  /* dock magnification (spring) */
  const dist = useTransform(mouseY, (v) => {
    const r = btnRef.current?.getBoundingClientRect();
    return r ? v - (r.top + r.height / 2) : 9999;
  });
  const magRaw = useTransform(dist, [-120, -50, 0, 50, 120], [1, 1.07, 1.22, 1.07, 1]);
  const mag = useSpring(magRaw, { stiffness: 340, damping: 26, mass: 0.5 });

  /* press / hold */
  const hold = useMotionValue(0);                       // 0 → 1 over HOLD_MS
  const press = useSpring(1, { stiffness: 420, damping: 28 });
  const scale = useTransform([mag, press], ([a, b]) => (reduce ? b : a * b));
  const ringOpacity = useTransform(hold, [0, 0.02, 1], [0, 1, 1]);
  const glowOpacity = useTransform(hold, [0, 1], [0, 1]);

  const clearHide = () => { if (hideTimer.current) { clearTimeout(hideTimer.current); hideTimer.current = null; } };
  const showLabel = () => {
    clearHide();
    const rect = btnRef.current?.getBoundingClientRect();
    if (rect) setLabel({ rect });
  };
  const hideLabel = (delay = 0) => {
    clearHide();
    hideTimer.current = setTimeout(() => setLabel(null), delay);
  };

  const cancelHold = () => {
    if (holdCtl.current) { holdCtl.current.stop(); holdCtl.current = null; }
    animate(hold, 0, { duration: 0.2, ease: EASE_OUT });
    press.set(1);
  };

  const onPointerDown = (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    heldRef.current = false;
    clearHide();
    press.set(0.93);                                       // feedback on press, not release
    holdCtl.current?.stop();
    hold.set(0);
    holdCtl.current = animate(hold, 1, {
      duration: HOLD_MS / 1000, ease: "linear",
      onComplete: () => {
        holdCtl.current = null;
        heldRef.current = true;
        showLabel();
        setBurst((n) => n + 1);
        try { navigator.vibrate && navigator.vibrate(14); } catch (_) {}
        press.set(1);
        animate(hold, 0, { duration: 0.45, ease: EASE_OUT });
      },
    });
  };
  const onPointerUp = () => {
    cancelHold();
    if (label) hideLabel(LABEL_LINGER_MS);
  };
  const onPointerLeave = () => {
    cancelHold();
    if (label) hideLabel(500);
  };

  useEffect(() => () => { clearHide(); holdCtl.current?.stop(); }, []);

  return (
    <motion.div
      initial={intro && !reduce ? { opacity: 0, x: -16, scale: 0.7 } : false}
      animate={{ opacity: 1, x: 0, scale: 1 }}
      transition={{ type: "spring", duration: 0.6, bounce: 0.3, delay: intro ? 0.12 + index * 0.05 : 0 }}
      style={{ position: "relative", "--ac": item.accent }}
    >
      <motion.button
        ref={btnRef}
        type="button"
        className="btl-sb-btn"
        aria-label={item.label}
        aria-current={active ? "page" : undefined}
        onClick={(e) => {
          if (heldRef.current) { heldRef.current = false; e.preventDefault(); return; }   // it was a label-hold
          onSelect(item.id);
        }}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerLeave={onPointerLeave}
        onPointerCancel={onPointerLeave}
        onContextMenu={(e) => { if (holdCtl.current) e.preventDefault(); }}
        onFocus={(e) => { if (e.currentTarget.matches(":focus-visible")) showLabel(); }}
        onBlur={() => hideLabel(0)}
        style={{
          position: "relative", width: 46, height: 46, borderRadius: 15, border: "none", padding: 0,
          display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer",
          background: "transparent", scale,
          color: active ? "color-mix(in srgb, var(--ac) 55%, #fff)" : "rgba(255,255,255,0.84)",
        }}
      >
        {/* hover tint */}
        <span className="btl-sb-hover" aria-hidden />

        {/* ACTIVE: tinted glass pill that slides between items */}
        {active && (
          <motion.span
            layoutId="btl-sb-active"
            transition={{ type: "spring", duration: 0.5, bounce: 0.22 }}
            aria-hidden
            style={{
              position: "absolute", inset: 0, borderRadius: 15,
              background: "linear-gradient(145deg, color-mix(in srgb, var(--ac) 42%, rgba(24,24,30,.92)), color-mix(in srgb, var(--ac) 14%, rgba(10,10,14,.94)))",
              border: "1px solid color-mix(in srgb, var(--ac) 70%, transparent)",
              boxShadow: "0 0 20px color-mix(in srgb, var(--ac) 55%, transparent), 0 6px 14px rgba(0,0,0,.4), inset 0 1px 0 rgba(255,255,255,.45), inset 0 0 12px color-mix(in srgb, var(--ac) 25%, transparent)",
            }}
          >
            {!reduce && <span className="btl-sb-pulse" />}
          </motion.span>
        )}

        {/* hold progress: glow + ring that fills over 3 s */}
        <motion.span aria-hidden style={{
          position: "absolute", inset: -4, borderRadius: 19, pointerEvents: "none", opacity: glowOpacity,
          boxShadow: "0 0 22px 2px color-mix(in srgb, var(--ac) 65%, transparent)",
        }} />
        <motion.svg aria-hidden width="58" height="58" viewBox="0 0 58 58"
          style={{ position: "absolute", left: -6, top: -6, pointerEvents: "none", opacity: ringOpacity, overflow: "visible" }}>
          <rect x="4" y="4" width="50" height="50" rx="18" fill="none" stroke="rgba(255,255,255,.14)" strokeWidth="2" />
          <motion.rect x="4" y="4" width="50" height="50" rx="18" fill="none" stroke="var(--ac)" strokeWidth="2.6" strokeLinecap="round"
            style={{ pathLength: hold }} />
        </motion.svg>

        {/* burst when the name appears */}
        <AnimatePresence>
          {burst > 0 && !reduce && (
            <motion.span key={burst} aria-hidden
              initial={{ scale: 1, opacity: 0.75 }} animate={{ scale: 2.1, opacity: 0 }} exit={{ opacity: 0 }}
              transition={{ duration: 0.7, ease: EASE_OUT }}
              style={{ position: "absolute", inset: 0, borderRadius: 15, border: "2px solid var(--ac)", pointerEvents: "none" }} />
          )}
        </AnimatePresence>

        {/* icon with its own hover animation + soft glow behind it */}
        <motion.span
          className="btl-sb-ico"
          whileHover={reduce ? undefined : ICON_HOVER[item.id]}
          transition={{ duration: 0.65, ease: EASE_OUT }}
          style={{ position: "relative", display: "flex", transition: "color .18s", color: "inherit" }}
        >
          {active && <span aria-hidden style={{
            position: "absolute", inset: -8, borderRadius: "50%", pointerEvents: "none",
            background: "radial-gradient(circle, color-mix(in srgb, var(--ac) 55%, transparent), transparent 70%)",
          }} />}
          <Icon size={20} strokeWidth={active ? 2.3 : 1.9} style={{ position: "relative" }} />
        </motion.span>

        {badge > 0 && (
          <motion.span key={badge}
            initial={{ scale: 0.3 }} animate={{ scale: 1 }} transition={{ type: "spring", duration: 0.45, bounce: 0.5 }}
            style={{
              position: "absolute", top: 1, right: 1, minWidth: 16, height: 16, borderRadius: 999, padding: "0 4px",
              background: "#e63946", color: "#fff", fontSize: 9, fontWeight: 900, lineHeight: "16px", textAlign: "center",
              border: "1.5px solid #1b1b20", boxSizing: "border-box", boxShadow: "0 0 10px rgba(230,57,70,.8)",
            }}>
            {!reduce && <span className="btl-sb-badge-ring" />}
            {badge}
          </motion.span>
        )}
      </motion.button>

      <AnimatePresence>
        {label && <NameLabel key="label" item={item} rect={label.rect} reduce={reduce} />}
      </AnimatePresence>
    </motion.div>
  );
}

const MOTES = [
  { left: 12, delay: 0, dur: 9 }, { left: 30, delay: 2.4, dur: 11 }, { left: 46, delay: 5, dur: 8.5 },
  { left: 20, delay: 6.8, dur: 10 }, { left: 38, delay: 3.6, dur: 12 },
];

export default function DesktopSidebar({ active, onSelect, friendBadge = 0 }) {
  const reduce = !!useReducedMotion();
  const mouseY = useMotionValue(9999);
  const navRef = useRef(null);
  const [intro] = useState(() => {            // entrance plays once per session, not on every tab switch
    try { return sessionStorage.getItem("btl-sb-intro") !== "1"; } catch (_) { return true; }
  });
  useEffect(() => { try { sessionStorage.setItem("btl-sb-intro", "1"); } catch (_) {} }, []);

  const main = SIDEBAR_ITEMS.filter((i) => i.group === "main");
  const more = SIDEBAR_ITEMS.filter((i) => i.group === "more");

  const onMove = (e) => {
    mouseY.set(e.clientY);
    const el = navRef.current;
    if (el) {
      const r = el.getBoundingClientRect();
      el.style.setProperty("--mx", e.clientX - r.left + "px");
      el.style.setProperty("--my", e.clientY - r.top + "px");
    }
  };

  let n = 0;
  const idx = () => n++;

  return (
    <motion.nav
      ref={navRef}
      aria-label="Main navigation"
      className="btl-desktop-sidebar btl-sb-rail"
      initial={intro && !reduce ? { opacity: 0, x: -26 } : false}
      animate={{ opacity: 1, x: 0 }}
      transition={{ type: "spring", duration: 0.7, bounce: 0.2 }}
      onPointerMove={onMove}
      onPointerLeave={() => mouseY.set(9999)}
      style={{
        flexShrink: 0, width: 66, marginRight: 12, borderRadius: 26, boxSizing: "border-box",
        padding: "14px 0", display: "flex", flexDirection: "column", alignItems: "center", gap: 6,
        /* dark liquid glass — see-through tint + sheen, no blur */
        background:
          "radial-gradient(120% 60% at 0% 0%, rgba(255,255,255,0.20) 0%, rgba(255,255,255,0.05) 40%, rgba(255,255,255,0) 66%), " +
          "linear-gradient(135deg, rgba(255,255,255,0.10) 0%, rgba(255,255,255,0.01) 45%, rgba(255,255,255,0.07) 100%), " +
          "linear-gradient(180deg, rgba(40,40,46,0.80), rgba(14,14,18,0.88))",
      }}
    >
      <style>{SB_CSS}</style>
      <span className="btl-sb-spot" aria-hidden />
      <span className="btl-sb-sweep" aria-hidden />
      {MOTES.map((m, i) => (
        <span key={i} className="btl-sb-mote" aria-hidden style={{ left: m.left, animationDelay: m.delay + "s", animationDuration: m.dur + "s" }} />
      ))}

      <div style={{ position: "relative", zIndex: 1, height: 44, display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 6 }}>
        <Logo />
      </div>

      <div style={{ position: "relative", zIndex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
        {main.map((it) => (
          <RailButton key={it.id} item={it} active={active === it.id} onSelect={onSelect} mouseY={mouseY} reduce={reduce} intro={intro} index={idx()} />
        ))}
      </div>

      <span className="btl-sb-div" aria-hidden />

      <div style={{ position: "relative", zIndex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
        {more.map((it) => (
          <RailButton key={it.id} item={it} active={active === it.id} badge={it.id === "friends" ? friendBadge : 0}
            onSelect={onSelect} mouseY={mouseY} reduce={reduce} intro={intro} index={idx()} />
        ))}
      </div>

      <div style={{ flex: 1, minHeight: 12 }} />

      <div style={{ position: "relative", zIndex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
        <RailButton item={SETTINGS_ITEM} active={active === "settings"} onSelect={onSelect} mouseY={mouseY} reduce={reduce} intro={intro} index={idx()} />
        <RailButton item={LOGOUT_ITEM} onSelect={onSelect} mouseY={mouseY} reduce={reduce} intro={intro} index={idx()} />
      </div>
    </motion.nav>
  );
}
