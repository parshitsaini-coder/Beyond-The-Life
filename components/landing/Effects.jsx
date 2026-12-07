"use client";
import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence, useInView } from "framer-motion";

const pop = { type: "spring", stiffness: 200, damping: 18 };
const n = (k) => Array.from({ length: k }, (_, i) => i);

export function Splash({ still }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (still) { setShow(false); return; }
    try { if (sessionStorage.getItem("btl_intro_seen")) return; sessionStorage.setItem("btl_intro_seen", "1"); } catch {}
    setShow(true);
    const t = setTimeout(() => setShow(false), 2200);
    const key = (e) => e.key === "Escape" && setShow(false);
    window.addEventListener("keydown", key);
    return () => { clearTimeout(t); window.removeEventListener("keydown", key); };
  }, [still]);
  return (
    <AnimatePresence>
      {show && (
        <motion.button className="splash" aria-label="Skip intro" onClick={() => setShow(false)}
          initial={{ clipPath: "circle(150% at 50% 50%)" }} exit={{ clipPath: "circle(0% at 50% 50%)" }} transition={{ duration: 0.8, ease: [0.65, 0, 0.35, 1] }}>
          <svg width="140" viewBox="0 0 64 64">
            <motion.path d="M20 46V18H34A9 9 0 0 1 34 36H20M27 36H36A9 9 0 0 1 36 46H20" fill="none" stroke="#fffcf2" strokeWidth="5" strokeLinecap="round"
              initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.1 }} />
            <motion.circle cx="50" cy="14" r="5" fill="#fca311" initial={{ x: -50, y: 40, scale: 0 }} animate={{ x: 0, y: 0, scale: 1 }} transition={{ ...pop, delay: 0.9 }} />
          </svg>
          <motion.span initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.8 }}>Beyond The Life</motion.span>
        </motion.button>
      )}
    </AnimatePresence>
  );
}

export const Sky = () => (
  <div className="sky" aria-hidden="true">
    <i className="aurora" /><i className="aurora two" />
    {n(18).map((i) => <b key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${-i * 1.3}s`, animationDuration: `${9 + (i % 5) * 2}s` }} />)}
  </div>
);

export const Marquee = ({ items }) => (
  <div className="marquee" aria-hidden="true">
    {[false, true].map((rev) => (
      <div key={String(rev)} className={rev ? "track rev" : "track"}>
        {[...items, ...items].map(([name, color], i) => <span key={i} style={{ borderColor: color }}>{name}</span>)}
      </div>
    ))}
  </div>
);

function art(name, c, still) {
  const from = (v) => (still ? false : v);
  const view = { once: true };
  if (name === "Goals") return ["Read", "Walk", "Plan tomorrow"].map((t, i) => (
    <motion.div key={t} className="task" initial={from({ x: -40, opacity: 0 })} whileInView={{ x: 0, opacity: 1 }} viewport={view} transition={{ ...pop, delay: i * 0.25 }}>
      <motion.i style={{ background: c }} initial={from({ scale: 0, rotate: -90 })} whileInView={{ scale: 1, rotate: 0 }} viewport={view} transition={{ ...pop, delay: 0.7 + i * 0.35 }}>✓</motion.i>{t}
    </motion.div>
  ));
  if (name === "Daily works") return <div className="clock"><i className="hand" style={{ background: c }} /><i className="hand slow" /></div>;
  if (name === "Water") return <div className="bottle"><i className="wave" /><i className="wave w2" />{n(5).map((i) => <b key={i} style={{ left: 15 + i * 17 + "%", animationDelay: i * 0.5 + "s" }} />)}</div>;
  if (name === "Money") return (
    <svg viewBox="0 0 200 120" width="100%">
      <motion.path d="M5 105L40 80L70 92L110 50L145 65L195 15" fill="none" stroke={c} strokeWidth="6" strokeLinecap="round" initial={from({ pathLength: 0 })} whileInView={{ pathLength: 1 }} viewport={view} transition={{ duration: 1.8 }} />
      <text x="10" y="35" fontSize="30" className="coin" fill={c}>₹</text>
    </svg>
  );
  if (name === "Fitness") return (
    <svg viewBox="0 0 120 120" width="160">
      <circle cx="60" cy="60" r="48" fill="none" stroke="#fffcf233" strokeWidth="10" />
      <circle className="count" cx="60" cy="60" r="48" fill="none" stroke={c} strokeWidth="10" pathLength="100" strokeDasharray="100" transform="rotate(-90 60 60)" />
    </svg>
  );
  if (name === "Life story") return <div className="page">{["Today I started again.", "Small steps still count.", "Tomorrow, one more."].map((t, i) => <p key={t} className="type" style={{ animationDelay: i * 1.2 + "s" }}>{t}</p>)}</div>;
  if (name === "Analytics") return <div className="heat">{n(48).map((i) => <i key={i} style={{ background: c, animationDelay: ((i % 12) + Math.floor(i / 12)) * 0.12 + "s" }} />)}</div>;
  return (
    <div className="vs">
      {["You", "VS", "Friend"].map((t, i) => (
        <motion.span key={t} style={{ background: i === 1 ? "none" : c }} initial={from(i === 1 ? { scale: 4, opacity: 0 } : { x: i ? 120 : -120, y: i ? 60 : -60 })}
          whileInView={{ x: 0, y: 0, scale: 1, opacity: 1 }} viewport={view} transition={{ ...pop, delay: i === 1 ? 0.45 : 0 }}>{t}</motion.span>
      ))}
    </div>
  );
}

export function Scene({ name, color, still }) {
  const ref = useRef(null);
  const seen = useInView(ref);
  useEffect(() => {
    const el = ref.current;
    if (still || !window.matchMedia("(pointer:fine)").matches) return;
    let dead = false;
    import("vanilla-tilt").then(({ default: Tilt }) => { if (!dead) Tilt.init(el, { max: 8, glare: true, "max-glare": 0.2, speed: 600 }); });
    return () => { dead = true; el.vanillaTilt?.destroy(); };
  }, [still]);
  return <div ref={ref} className={seen ? "scene" : "scene paused"} aria-hidden="true">{art(name, color, still)}</div>;
}
