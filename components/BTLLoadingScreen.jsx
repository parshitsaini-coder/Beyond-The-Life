"use client";
/* Loading screen: the same "B draws itself, amber dot flies in" animation as the landing intro,
   looping for as long as the app takes to load. Extra colour props from callers are ignored on purpose. */
import { motion, useReducedMotion } from "framer-motion";
import { useAnimOff } from "@/lib/animPrefs";

const LOOP = 2.6;

export default function BTLLoadingScreen({ label = "Loading BTL" }) {
  const reduced = useReducedMotion();
  const off = useAnimOff("all");
  const still = reduced || off;
  const loop = (times) => ({ duration: LOOP, times, repeat: Infinity, ease: "easeInOut" });

  return (
    <div className="btl-loader" role="status" aria-label={label} data-no-contrast>
      <style>{`.btl-loader{position:fixed;inset:0;z-index:9999;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;background:#252422;color:#fffcf2;font:800 28px Poppins,sans-serif}`}</style>
      <svg width="140" height="140" viewBox="0 0 64 64" aria-hidden="true">
        <motion.path d="M20 46V18H34A9 9 0 0 1 34 36H20M27 36H36A9 9 0 0 1 36 46H20" fill="none" stroke="#fffcf2" strokeWidth="5" strokeLinecap="round"
          initial={still ? false : { pathLength: 0, opacity: 0 }}
          animate={still ? undefined : { pathLength: [0, 1, 1, 1], opacity: [1, 1, 1, 0] }}
          transition={loop([0, 0.45, 0.88, 1])} />
        <motion.circle cx="50" cy="14" r="5" fill="#fca311"
          initial={still ? false : { opacity: 0 }}
          animate={still ? undefined : { x: [-50, -50, 0, 0, 0], y: [40, 40, 0, 0, 0], scale: [0, 0, 1.3, 1, 0], opacity: [0, 0, 1, 1, 0] }}
          transition={loop([0, 0.3, 0.55, 0.88, 1])} />
      </svg>
      <motion.span aria-hidden="true"
        initial={still ? false : { opacity: 0, y: 20 }}
        animate={still ? undefined : { opacity: [0, 0, 1, 1, 0], y: [20, 20, 0, 0, 0] }}
        transition={loop([0, 0.32, 0.55, 0.88, 1])}>
        Beyond The Life
      </motion.span>
    </div>
  );
}
