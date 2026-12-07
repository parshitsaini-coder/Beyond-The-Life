"use client";
import { useEffect } from "react";
import { createPortal } from "react-dom";
import { motion } from "framer-motion";

const n = (k) => Array.from({ length: k }, (_, i) => i);
const COLORS = ["#fca311", "#4dd0ff", "#3ddc97", "#ff7ad9", "#c58bff", "#fffcf2"];

export default function LoginWarp({ host, origin, done, name, onCancel }) {
  useEffect(() => {
    const key = (e) => e.key === "Escape" && !done && onCancel();
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [done, onCancel]);
  const at = `${origin.x}px ${origin.y}px`;

  return createPortal(
    <motion.div className="warp" role="dialog" aria-modal="true" aria-label="Signing in"
      initial={{ clipPath: `circle(0px at ${at})` }} animate={{ clipPath: `circle(160vmax at ${at})` }}
      exit={{ opacity: 0 }} transition={{ duration: 0.8, ease: [0.65, 0, 0.35, 1] }}>
      {n(48).map((i) => (
        <i key={i} className="streak" style={{ "--a": `${i * 7.5}deg`, background: COLORS[i % 6], animationDelay: `${-(i * 0.37) % 1.6}s` }} />
      ))}
      <div className="stage">
        {[0, 1, 2].map((i) => <i key={i} className="orbit" style={{ borderTopColor: COLORS[i], inset: i * 22, animationDuration: `${2 + i}s` }} />)}
        <svg viewBox="0 0 200 200" aria-hidden="true">
          {[60, 42, 24].map((r, i) => (
            <motion.circle key={r} cx="100" cy="100" r={r} fill="none" stroke="#fffcf2" strokeWidth="5"
              initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.8, delay: 0.3 + i * 0.15 }} />
          ))}
          <motion.circle cx="100" cy="100" fill="#fca311" initial={{ r: 0 }} animate={{ r: done ? 18 : [8, 13, 8] }} transition={done ? { type: "spring" } : { repeat: Infinity, duration: 1.2 }} />
          {done && (
            <motion.g initial={{ x: -260, y: 260 }} animate={{ x: 0, y: 0 }} transition={{ duration: 0.35, ease: "easeIn" }}>
              <path d="M30 170L92 108" stroke="#fffcf2" strokeWidth="6" />
              <path d="M102 98L95 124L76 105Z" fill="#fca311" />
            </motion.g>
          )}
        </svg>
      </div>
      {done && [0, 1, 2].map((i) => (
        <motion.i key={i} className="shock" initial={{ scale: 0, opacity: 1 }} animate={{ scale: 9, opacity: 0 }} transition={{ delay: 0.35 + i * 0.15, duration: 1 }} />
      ))}
      {done && n(40).map((i) => (
        <motion.i key={i} className="spark" style={{ background: COLORS[i % 6] }} initial={{ x: 0, y: 0, opacity: 0 }}
          animate={{ x: Math.cos(i * 0.157) * (140 + (i % 5) * 60), y: Math.sin(i * 0.157) * (140 + (i % 5) * 60), opacity: [0, 1, 0], rotate: 360 }}
          transition={{ delay: 0.35, duration: 1.1, ease: "easeOut" }} />
      ))}
      <motion.h2 key={done ? "ok" : "wait"} role="status" initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }}>
        {done ? `Welcome${name ? `, ${name}` : ""}!` : "Connecting to Google…"}
      </motion.h2>
      <p>{done ? "Opening your dashboard" : "Finish signing in using the Google window."}</p>
      {!done && <button className="link" autoFocus onClick={onCancel}>Cancel</button>}
    </motion.div>,
    host
  );
}
