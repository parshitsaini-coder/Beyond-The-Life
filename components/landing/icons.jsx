"use client";
import { motion } from "framer-motion";
import { T } from "./tokens";

export const B_PATH = "M20 46 V18 H34 A9 9 0 0 1 34 36 H20 M27 36 H36 A9 9 0 0 1 36 46 H20";

export function BTLLogo({ size = 40, draw = false }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label="Beyond The Life logo" data-no-contrast>
      <circle cx="32" cy="32" r="30" fill={T.charcoal} />
      <motion.path d={B_PATH} fill="none" stroke={T.cream} strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round"
        initial={draw ? { pathLength: 0 } : false} animate={{ pathLength: 1 }} transition={{ duration: 1.1, ease: T.ease }} />
      <circle cx="49" cy="15" r="4.5" fill={T.amber} />
    </svg>
  );
}

export function GoogleG({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5h-1.9V20H24v8h11.3c-1.6 4.6-6 8-11.3 8-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 7.9 3l5.7-5.7C34.6 6.1 29.6 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.7-.4-3.5z"/>
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.6 15.9 18.9 13 24 13c3 0 5.8 1.1 7.9 3l5.7-5.7C34.6 6.1 29.6 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/>
      <path fill="#4CAF50" d="M24 44c5.5 0 10.4-1.9 14.3-5.1l-6.6-5.4C29.6 35.4 26.9 36.3 24 36.3c-5.2 0-9.6-3.3-11.2-7.9l-6.6 5.1C9.6 39.6 16.2 44 24 44z"/>
      <path fill="#1976D2" d="M43.6 20.5H24v8h11.3c-.8 2.3-2.2 4.2-4.1 5.6l6.6 5.4C41.5 36.2 44 30.6 44 24c0-1.3-.1-2.7-.4-3.5z"/>
    </svg>
  );
}

/* Bullseye with arrow that flies in and hits on a ~6s loop (CSS keyframes, transform/opacity only) */
export function Bullseye({ size = 320, still = false, opacity = 1 }) {
  const rings = [46, 36, 26, 16, 7];
  return (
    <div aria-hidden="true" style={{ position: "relative", width: size, height: size, opacity }} data-no-contrast>
      <svg width={size} height={size} viewBox="0 0 100 100" style={{ animation: still ? "none" : "btl-spin 90s linear infinite" }}>
        {rings.map((r, i) => (
          <circle key={r} cx="50" cy="50" r={r} fill={i === rings.length - 1 ? T.amber : "none"}
            stroke={i % 2 ? T.sky : T.cream} strokeOpacity={i === rings.length - 1 ? 1 : 0.35} strokeWidth="0.8" strokeDasharray={i % 2 ? "2 3" : "none"} />
        ))}
      </svg>
      {!still && (
        <>
          <div style={{ position: "absolute", inset: 0, borderRadius: "50%", border: `2px solid ${T.amber}`, animation: "btl-hit 6s ease-out infinite" }} />
          <svg viewBox="0 0 100 100" width={size} height={size} style={{ position: "absolute", inset: 0, animation: "btl-flight 6s cubic-bezier(.22,1,.36,1) infinite" }}>
            <line x1="50" y1="50" x2="14" y2="86" stroke={T.cream} strokeWidth="1.6" strokeLinecap="round" />
            <path d="M50 50 L41 52 L48 59 Z" fill={T.amber} />
            <path d="M14 86 l-5 1 M14 86 l1 -5 M20 80 l-5 1 M20 80 l1 -5" stroke={T.sky} strokeWidth="1.2" strokeLinecap="round" />
          </svg>
        </>
      )}
    </div>
  );
}
