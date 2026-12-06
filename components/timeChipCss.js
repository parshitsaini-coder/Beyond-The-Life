/* Glowing Time Table time chips — injected once from app/layout.jsx
   (app/globals.css is not imported anywhere in this project). */
export const TIME_CHIP_CSS = `
/* ============================================================
   TIME TABLE — glowing time chips (per-row time pill)
   --tc = tone colour (accent for NOW, category colour otherwise,
   coral for overdue, green for done), --tt-text = readable text.
   ============================================================ */
.tt-time {
  position: relative; overflow: hidden; display: inline-block; cursor: default;
  font-variant-numeric: tabular-nums; letter-spacing: 0.2px; line-height: 1.35;
  color: var(--tt-text, inherit);
  border: 1px solid color-mix(in srgb, var(--tc) 55%, transparent);
  background:
    linear-gradient(135deg, color-mix(in srgb, var(--tc) 34%, transparent), color-mix(in srgb, var(--tc) 12%, transparent));
  box-shadow: 0 0 9px color-mix(in srgb, var(--tc) 42%, transparent), inset 0 1px 0 rgba(255, 255, 255, 0.28);
  text-shadow: 0 0 8px color-mix(in srgb, var(--tc) 75%, transparent);
  transition: box-shadow 0.25s ease, transform 0.25s ease, border-color 0.25s ease;
}
.tt-time::after {            /* light sweep */
  content: ""; position: absolute; top: 0; bottom: 0; left: 0; width: 38%; pointer-events: none;
  background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.55), transparent);
  transform: translateX(-160%) skewX(-18deg);
}
.tt-time:hover {
  box-shadow: 0 0 18px 2px color-mix(in srgb, var(--tc) 70%, transparent), inset 0 1px 0 rgba(255, 255, 255, 0.35);
  border-color: color-mix(in srgb, var(--tc) 85%, transparent);
}
.tt-time:hover::after { animation: ttSheen 0.8s ease; }

/* NOW — solid, bright, breathing glow + repeating shine */
.tt-time.tt-now {
  color: #1a1306; text-shadow: none; font-weight: 900;
  border-color: color-mix(in srgb, var(--tc) 80%, #fff);
  background: linear-gradient(135deg, color-mix(in srgb, var(--tc) 100%, #fff 8%), color-mix(in srgb, var(--tc) 62%, #fff));
  animation: ttGlow 1.8s ease-in-out infinite;
}
.tt-time.tt-now::after { animation: ttSheen 2.6s ease-in-out infinite; }
/* OVERDUE — slow warm warning pulse */
.tt-time.tt-overdue { animation: ttWarn 2.8s ease-in-out infinite; }
/* DONE — calm, no looping motion */
.tt-time.tt-done { opacity: 0.8; text-shadow: none; box-shadow: 0 0 6px color-mix(in srgb, var(--tc) 30%, transparent); }

.tt-nowtag { text-shadow: 0 0 8px currentColor; animation: ttTag 1.4s ease-in-out infinite; }

@keyframes ttGlow {
  0%, 100% { box-shadow: 0 0 7px 0 color-mix(in srgb, var(--tc) 60%, transparent), 0 0 0 0 color-mix(in srgb, var(--tc) 50%, transparent), inset 0 1px 0 rgba(255,255,255,.5); transform: scale(1); }
  50%      { box-shadow: 0 0 17px 3px color-mix(in srgb, var(--tc) 80%, transparent), 0 0 0 6px color-mix(in srgb, var(--tc) 0%, transparent), inset 0 1px 0 rgba(255,255,255,.5); transform: scale(1.05); }
}
@keyframes ttWarn {
  0%, 100% { box-shadow: 0 0 6px color-mix(in srgb, var(--tc) 35%, transparent), inset 0 1px 0 rgba(255,255,255,.2); }
  50%      { box-shadow: 0 0 15px 2px color-mix(in srgb, var(--tc) 65%, transparent), inset 0 1px 0 rgba(255,255,255,.3); }
}
@keyframes ttSheen { from { transform: translateX(-160%) skewX(-18deg); } to { transform: translateX(520%) skewX(-18deg); } }
@keyframes ttTag { 0%, 100% { opacity: 0.55; } 50% { opacity: 1; } }

@media (prefers-reduced-motion: reduce) {
  .tt-time, .tt-time::after, .tt-nowtag { animation: none !important; }
}
`;
