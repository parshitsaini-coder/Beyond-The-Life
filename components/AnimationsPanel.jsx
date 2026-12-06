"use client";
import { Component } from "react";
import { motion } from "framer-motion";
import { Sparkles, CalendarClock, BarChart3, Waves, LayoutGrid, Settings } from "lucide-react";
const Zap = Sparkles, PanelLeft = CalendarClock, RotateCcw = Settings;
import { useAnimOffList, useAnimPrefsActions } from "@/lib/animPrefs";

/* Setting → Animations: master switch + one switch per area + one per widget.
   Everything is stored per device (see lib/animPrefs.jsx). Switch ON = animated. */

const INK = "#252422", TEXT = "#403d39", ACCENT = "#fca311", FAINT = "#8a8579";

function Switch({ on, onChange, label, disabled }) {
  return (
    <button
      type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled}
      onClick={() => onChange(!on)}
      style={{
        position: "relative", width: 44, height: 24, borderRadius: 999, border: "none", padding: 0, flexShrink: 0,
        cursor: disabled ? "default" : "pointer", opacity: disabled ? 0.45 : 1,
        background: on ? `linear-gradient(135deg, ${ACCENT}, #ffcf70)` : "rgba(64,61,57,0.22)",
        boxShadow: on ? `0 0 14px ${ACCENT}88, inset 0 1px 0 rgba(255,255,255,0.5)` : "inset 0 1px 3px rgba(0,0,0,0.25)",
        transition: "background .25s, box-shadow .25s",
      }}
    >
      <motion.span
        animate={{ x: on ? 22 : 2 }} transition={{ type: "spring", stiffness: 520, damping: 30 }}
        whileTap={{ scaleX: 1.2 }}
        style={{ position: "absolute", top: 2, width: 20, height: 20, borderRadius: 999, background: "#fff", boxShadow: "0 2px 6px rgba(0,0,0,0.35)" }}
      />
    </button>
  );
}

function Row({ icon, title, hint, on, onChange, disabled }) {
  return (
    <motion.div
      layout="position"
      style={{
        display: "flex", alignItems: "center", gap: 10, padding: "9px 12px", borderRadius: 12,
        background: "rgba(255,255,255,0.65)", border: "1px solid rgba(64,61,57,0.12)",
      }}
    >
      {icon && <span style={{ display: "flex", color: on ? ACCENT : FAINT }}>{icon}</span>}
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: "block", fontSize: 12, fontWeight: 800, color: INK }}>{title}</span>
        {hint && <span style={{ display: "block", fontSize: 10, color: FAINT, marginTop: 1 }}>{hint}</span>}
      </span>
      <span style={{ fontSize: 9, fontWeight: 900, letterSpacing: ".05em", color: on ? "#b7791f" : FAINT, minWidth: 22, textAlign: "right" }}>{on ? "ON" : "OFF"}</span>
      <Switch on={on} onChange={onChange} label={title} disabled={disabled} />
    </motion.div>
  );
}

function Group({ title, children, right }) {
  return (
    <div style={{ border: "1px solid rgba(64,61,57,0.15)", borderRadius: 14, padding: 12, background: "rgba(255,252,242,0.6)" }}>
      <div style={{ display: "flex", alignItems: "center", marginBottom: 8 }}>
        <span style={{ flex: 1, fontSize: 12, fontWeight: 900, color: INK }}>{title}</span>
        {right}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>{children}</div>
    </div>
  );
}

/* Local safety net: if this panel ever throws it must not blank the whole dashboard. */
class PanelBoundary extends Component {
  constructor(p) { super(p); this.state = { err: null }; }
  static getDerivedStateFromError(err) { return { err }; }
  componentDidCatch(err) { console.error("Animations panel crashed:", err); }
  render() {
    if (this.state.err) return <div style={{ fontSize: 11, color: "#8a8579", padding: 12 }}>Animations panel could not load: {String(this.state.err?.message || this.state.err)}</div>;
    return this.props.children;
  }
}

export default function AnimationsPanel(props) {
  return <PanelBoundary><AnimationsPanelInner {...props} /></PanelBoundary>;
}

function AnimationsPanelInner({ widgets = [] }) {
  const list = useAnimOffList();
  const { setOff, setMany, reset } = useAnimPrefsActions();
  const masterOn = !list.includes("all");
  const isOn = (scope) => masterOn && !list.includes(scope);
  const widgetScopes = widgets.map((w) => "w:" + w.id);
  const allWidgetsOn = widgetScopes.every((s) => isOn(s));
  const offCount = list.filter((x) => x !== "all").length;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <div>
        <div style={{ fontSize: 12, fontWeight: 800, color: INK, display: "flex", alignItems: "center", gap: 5 }}>
          <Zap size={14} /> Animations
        </div>
        <div style={{ fontSize: 10, color: FAINT, marginTop: 3, maxWidth: 460 }}>
          Switch animations on or off for the whole app, or area by area and widget by widget. Saved on this device.
          Turning them off also makes the app lighter and smoother on slow phones.
        </div>
      </div>

      <motion.div
        animate={{ boxShadow: masterOn ? `0 0 26px ${ACCENT}55` : "0 0 0 rgba(0,0,0,0)" }}
        style={{
          display: "flex", alignItems: "center", gap: 12, padding: "12px 14px", borderRadius: 16,
          background: masterOn ? `linear-gradient(135deg, ${ACCENT}33, rgba(255,255,255,0.7))` : "rgba(255,255,255,0.7)",
          border: `1px solid ${masterOn ? ACCENT : "rgba(64,61,57,0.2)"}`,
        }}
      >
        <motion.span animate={{ rotate: masterOn ? 0 : -20, scale: masterOn ? 1 : 0.9 }} style={{ display: "flex", color: masterOn ? ACCENT : FAINT }}>
          <Zap size={22} />
        </motion.span>
        <span style={{ flex: 1 }}>
          <span style={{ display: "block", fontSize: 13, fontWeight: 900, color: INK }}>All animations</span>
          <span style={{ display: "block", fontSize: 10, color: FAINT }}>
            {masterOn ? (offCount ? `${offCount} area${offCount > 1 ? "s" : ""} switched off below` : "Everything animated") : "Master switch is OFF — nothing in the app animates"}
          </span>
        </span>
        <Switch on={masterOn} onChange={(v) => setOff("all", !v)} label="All animations" />
      </motion.div>

      <Group title="Interface">
        <Row icon={<PanelLeft size={15} />} title="Left sidebar (toolbar)" hint="Glow, magnetic icons, hold-to-show names, popups" on={isOn("sidebar")} onChange={(v) => setOff("sidebar", !v)} disabled={!masterOn} />
        <Row icon={<BarChart3 size={15} />} title="Analytics screen" hint="Card reveals, count-ups, tilt, charts" on={isOn("analytics")} onChange={(v) => setOff("analytics", !v)} disabled={!masterOn} />
        <Row icon={<Waves size={15} />} title="Background effects" hint="Liquid background + edge light (stops completely)" on={isOn("background")} onChange={(v) => setOff("background", !v)} disabled={!masterOn} />
      </Group>

      <Group
        title="Dashboard widgets"
        right={
          <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ fontSize: 10, fontWeight: 800, color: FAINT }}>All widgets</span>
            <Switch on={allWidgetsOn} onChange={(v) => setMany(widgetScopes, !v)} label="All widgets" disabled={!masterOn} />
          </span>
        }
      >
        {widgets.map((w) => (
          <Row key={w.id} icon={<LayoutGrid size={14} />} title={w.label} on={isOn("w:" + w.id)} onChange={(v) => setOff("w:" + w.id, !v)} disabled={!masterOn} />
        ))}
      </Group>

      <div>
        <motion.button
          type="button" whileHover={{ y: -1 }} whileTap={{ scale: 0.95 }} onClick={reset}
          style={{
            display: "inline-flex", alignItems: "center", gap: 5, cursor: "pointer", fontSize: 10, fontWeight: 800, padding: "6px 12px",
            borderRadius: 999, border: `1px solid ${TEXT}`, background: "rgba(255,255,255,0.6)", color: TEXT,
          }}
        ><RotateCcw size={11} /> Turn everything back on</motion.button>
      </div>
    </div>
  );
}
