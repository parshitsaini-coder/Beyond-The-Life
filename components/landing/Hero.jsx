"use client";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { ChevronDown } from "lucide-react";
import { Bullseye } from "./icons";
import { T } from "./tokens";
import { useStatic, useIsMobileView } from "./useLanding";

const SUBS = ["Hit your daily goals", "Build streaks that burn", "Track every rupee", "Drink more water", "Write your story"];

function Ring({ pct, color, label }) {
  const r = 26, c = 2 * Math.PI * r;
  return (
    <div style={{ textAlign: "center" }}>
      <svg width="68" height="68" viewBox="0 0 68 68" role="img" aria-label={`${label} ${pct}%`}>
        <circle cx="34" cy="34" r={r} fill="none" stroke="rgba(255,252,242,.12)" strokeWidth="6" />
        <circle cx="34" cy="34" r={r} fill="none" stroke={color} strokeWidth="6" strokeLinecap="round" transform="rotate(-90 34 34)"
          strokeDasharray={c} strokeDashoffset={c * (1 - pct / 100)} style={{ "--c": c, animation: "btl-fill 1.6s cubic-bezier(.22,1,.36,1) .4s both" }} />
        <text x="34" y="38" textAnchor="middle" fontSize="13" fontWeight="700" fill={T.cream} className="mono">{pct}</text>
      </svg>
      <div style={{ fontSize: 11, color: "rgba(255,252,242,.7)" }}>{label}</div>
    </div>
  );
}

function Mock({ still }) {
  const items = ["Morning workout", "Drink 2L water", "Write in diary", "Review budget"];
  const [done, setDone] = useState(still ? items.length : 0);
  useEffect(() => {
    if (still) return;
    const t = setInterval(() => setDone((d) => (d >= items.length ? 0 : d + 1)), 1400);
    return () => clearInterval(t);
  }, [still]);
  return (
    <motion.div data-no-contrast animate={still ? {} : { y: [0, -8, 0] }} transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
      style={{ width: "min(360px,100%)", borderRadius: 28, padding: 20, background: "linear-gradient(160deg,rgba(255,252,242,.16),rgba(255,252,242,.05))",
        boxShadow: "inset 0 1px 0 rgba(255,255,255,.4), inset 0 0 0 1px rgba(255,252,242,.2), 0 40px 80px rgba(0,0,0,.5)", color: T.cream }}>
      <div className="mono" style={{ fontSize: 11, opacity: .65, marginBottom: 12 }}>TODAY · LIFE SCORE 87</div>
      <div style={{ display: "flex", justifyContent: "space-between" }}>
        <Ring pct={82} color={T.accents.Goals} label="Goals" />
        <Ring pct={64} color={T.accents.Water} label="Water" />
        <Ring pct={91} color={T.accents.Money} label="Money" />
      </div>
      <div style={{ margin: "16px 0 10px", display: "flex", alignItems: "center", gap: 8, fontSize: 14, fontWeight: 700 }}>
        <motion.span aria-hidden animate={still ? {} : { scale: [1, 1.15, 0.97, 1.1, 1], rotate: [0, -4, 3, -2, 0] }} transition={{ duration: 1.6, repeat: Infinity }}>🔥</motion.span>
        <span className="mono">014</span><span style={{ opacity: .7, fontWeight: 400 }}>day streak</span>
      </div>
      <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 8 }}>
        {items.map((t, i) => (
          <li key={t} style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 13.5, opacity: i < done ? 0.6 : 1, textDecoration: i < done ? "line-through" : "none" }}>
            <motion.span animate={{ scale: i === done - 1 && !still ? [1, 1.4, 1] : 1, background: i < done ? T.amber : "rgba(255,252,242,.12)" }}
              style={{ width: 18, height: 18, borderRadius: 6, display: "grid", placeItems: "center", fontSize: 11, color: "#16150f" }}>{i < done ? "✓" : ""}</motion.span>{t}
          </li>
        ))}
      </ul>
    </motion.div>
  );
}

export default function Hero({ cta, onExplore }) {
  const still = useStatic();
  const mobile = useIsMobileView();
  const [i, setI] = useState(0);
  useEffect(() => {
    if (still) return;
    const t = setInterval(() => !document.hidden && setI((x) => (x + 1) % SUBS.length), 2600);
    return () => clearInterval(t);
  }, [still]);
  const words = ["Live", "the", "life", "beyond", "the", "list."];

  return (
    <section id="top" style={{ position: "relative", minHeight: "100svh", display: "grid", alignItems: "center", background: "var(--bg-hero)", overflow: "hidden", padding: "120px 24px 80px" }}>
      <div className="aurora" aria-hidden data-no-contrast>
        <div className="blob" style={{ left: "-20vmax", top: "-25vmax", background: "radial-gradient(circle,rgba(252,163,17,.28),transparent 60%)" }} />
        <div className="blob" style={{ right: "-25vmax", bottom: "-30vmax", animationDelay: "-9s", background: "radial-gradient(circle,rgba(152,193,217,.26),transparent 60%)" }} />
        <div style={{ position: "absolute", inset: 0, backgroundImage: "radial-gradient(rgba(255,252,242,.08) 1px,transparent 1.5px)", backgroundSize: "28px 28px" }} />
        <div style={{ position: "absolute", right: mobile ? "-30%" : "4%", top: "50%", transform: "translateY(-50%)", opacity: mobile ? 0.25 : 0.5 }}>
          <Bullseye size={mobile ? 420 : 620} still={still} />
        </div>
      </div>
      <div style={{ position: "relative", maxWidth: 1280, margin: "0 auto", width: "100%", display: "grid", gridTemplateColumns: mobile ? "1fr" : "1.15fr .85fr", gap: 48, alignItems: "center" }}>
        <div>
          <div className="mono rise" style={{ color: T.amber, fontSize: 13, letterSpacing: ".12em", marginBottom: 20 }}>BEYOND THE LIFE · BTL</div>
          <h1 style={{ fontSize: "clamp(44px, 8vw, 112px)", lineHeight: 1.02 }}>
            {words.map((w, k) => (
              <motion.span key={k} initial={still ? false : { opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.15 + k * 0.08, duration: 0.8, ease: T.ease }} style={{ display: "inline-block", marginRight: "0.25em" }}
                className={w === "beyond" ? "serif hl" : ""}>{w}</motion.span>
            ))}
          </h1>
          <p style={{ fontSize: 18, lineHeight: 1.6, color: "var(--text-mid)", maxWidth: 560, margin: "24px 0 12px" }}>
            Goals, habits, water, money, fitness and your life story — one beautifully alive dashboard that syncs everywhere.
          </p>
          <div className="mono" aria-live="off" style={{ color: T.amber, fontSize: 15, height: 24, marginBottom: 28 }}>
            <motion.span key={i} initial={still ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} style={{ display: "inline-block" }}>▸ {SUBS[i]}</motion.span>
          </div>
          <div style={{ display: "flex", gap: 14, flexWrap: "wrap" }}>
            {cta}
            <button className="btn btn-ghost" onClick={onExplore}>Explore features <ChevronDown size={18} /></button>
          </div>
          <div style={{ marginTop: 24, fontSize: 13, color: "rgba(255,252,242,.62)" }}>Free · Syncs across devices · Android + Web + Installable</div>
        </div>
        <div style={{ display: "flex", justifyContent: "center" }}><Mock still={still} /></div>
      </div>
    </section>
  );
}
