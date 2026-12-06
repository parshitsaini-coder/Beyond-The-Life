"use client";
import { useState } from "react";
import { motion } from "framer-motion";
import {
  LayoutGrid, Target, CalendarClock, Droplets, Wallet,
  Dumbbell, BookOpen, BarChart3, Users, Settings, LogOut,
} from "lucide-react";

/* Desktop-only left rail. Same idea as the reference UI: a tall frosted-grey strip,
   logo on top, icon-only items in the middle (white rounded square on the active
   one), settings + sign-out at the bottom. Labels show as a tooltip on hover/focus.

   It owns no state and no data — BTLDashboard passes `active`, `onSelect` and the
   friend-request badge, and decides what each id does. */

export const SIDEBAR_ITEMS = [
  { id: "overview", label: "Overview", icon: LayoutGrid, group: "main" },
  { id: "goals", label: "Goals", icon: Target, group: "main" },
  { id: "daily", label: "Daily Works", icon: CalendarClock, group: "main" },
  { id: "water", label: "Water", icon: Droplets, group: "main" },
  { id: "money", label: "Money", icon: Wallet, group: "main" },
  { id: "fitness", label: "Fitness", icon: Dumbbell, group: "more" },
  { id: "lifeStory", label: "Life Story", icon: BookOpen, group: "more" },
  { id: "analytics", label: "Analytics", icon: BarChart3, group: "more" },
  { id: "friends", label: "Friends", icon: Users, group: "more" },
];

const RAIL_BG = "linear-gradient(180deg, rgba(92,92,92,0.78), rgba(66,66,66,0.82))";

function Logo() {
  // Six-spoke asterisk, same mark as the reference.
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" aria-hidden>
      <path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9" />
    </svg>
  );
}

function RailButton({ item, active, badge, onSelect, danger }) {
  const [tip, setTip] = useState(false);
  const Icon = item.icon;
  return (
    <div style={{ position: "relative" }}>
      <button
        type="button"
        className="btl-sb-btn"
        aria-label={item.label}
        aria-current={active ? "page" : undefined}
        onClick={() => onSelect(item.id)}
        onMouseEnter={() => setTip(true)}
        onMouseLeave={() => setTip(false)}
        onFocus={() => setTip(true)}
        onBlur={() => setTip(false)}
        style={{
          position: "relative", width: 44, height: 44, borderRadius: 14, border: "none",
          display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer",
          background: active ? "#fff" : "transparent",
          color: active ? "#2a2a2a" : danger ? "#ffb4ab" : "rgba(255,255,255,0.86)",
          boxShadow: active ? "0 6px 16px rgba(0,0,0,0.22)" : "none",
          transition: "background .18s, color .18s, box-shadow .18s",
        }}
      >
        <Icon size={19} strokeWidth={active ? 2.3 : 1.9} />
        {badge > 0 && (
          <span style={{
            position: "absolute", top: 3, right: 3, minWidth: 15, height: 15, borderRadius: 999, padding: "0 3px",
            background: "#e63946", color: "#fff", fontSize: 9, fontWeight: 900, lineHeight: "15px", textAlign: "center",
            border: "1.5px solid #5a5a5a", boxSizing: "border-box",
          }}>{badge}</span>
        )}
      </button>
      {tip && (
        <motion.span
          initial={{ opacity: 0, x: -4 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.12 }}
          role="tooltip"
          style={{
            position: "absolute", left: "calc(100% + 10px)", top: "50%", transform: "translateY(-50%)",
            whiteSpace: "nowrap", padding: "6px 10px", borderRadius: 9, fontSize: 12, fontWeight: 700,
            background: "rgba(30,30,30,0.92)", color: "#fff", pointerEvents: "none", zIndex: 50,
            boxShadow: "0 6px 18px rgba(0,0,0,0.25)",
          }}
        >{item.label}</motion.span>
      )}
    </div>
  );
}

export default function DesktopSidebar({ active, onSelect, friendBadge = 0 }) {
  const main = SIDEBAR_ITEMS.filter((i) => i.group === "main");
  const more = SIDEBAR_ITEMS.filter((i) => i.group === "more");
  return (
    <nav
      aria-label="Main navigation"
      className="btl-desktop-sidebar"
      style={{
        flexShrink: 0, width: 64, marginRight: 12, borderRadius: 24, boxSizing: "border-box",
        padding: "14px 0", display: "flex", flexDirection: "column", alignItems: "center", gap: 6,
        background: RAIL_BG, border: "1px solid rgba(255,255,255,0.28)",
        boxShadow: "0 18px 40px rgba(0,0,0,0.18), inset 0 1px 0 rgba(255,255,255,0.25)",
        overflowY: "auto", overflowX: "visible", scrollbarWidth: "none",
      }}
    >
      <style>{`
        .btl-sb-btn:hover { background: rgba(255,255,255,0.16) !important; }
        .btl-sb-btn[aria-current="page"]:hover { background: #fff !important; }
        .btl-sb-btn:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }
        .btl-desktop-sidebar::-webkit-scrollbar { display: none; }
        @media (prefers-reduced-motion: reduce) { .btl-sb-btn { transition: none !important; } }
      `}</style>

      <div style={{ height: 44, display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 6 }}>
        <Logo />
      </div>

      {main.map((it) => (
        <RailButton key={it.id} item={it} active={active === it.id} onSelect={onSelect} />
      ))}

      <span aria-hidden style={{ width: 26, height: 1, background: "rgba(255,255,255,0.28)", margin: "8px 0" }} />

      {more.map((it) => (
        <RailButton key={it.id} item={it} active={active === it.id} badge={it.id === "friends" ? friendBadge : 0} onSelect={onSelect} />
      ))}

      <div style={{ flex: 1, minHeight: 12 }} />

      <RailButton item={{ id: "settings", label: "Settings", icon: Settings }} active={active === "settings"} onSelect={onSelect} />
      <RailButton item={{ id: "logout", label: "Sign out", icon: LogOut }} onSelect={onSelect} danger />
    </nav>
  );
}
