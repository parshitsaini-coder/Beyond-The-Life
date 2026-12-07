"use client";
/* One loading experience for the whole app.
   <BTLLoadingScreen/> only says "something is still loading" (AuthGuard and the dashboard both use it).
   <BootLoader/>, mounted once in the root layout, covers the screen, waits until nothing is loading,
   then plays the logo animation exactly once from start to end before revealing the page. */
import { useEffect, useState, useSyncExternalStore } from "react";

let pending = 0;
const subs = new Set();
const emit = () => subs.forEach((f) => f());
const subscribe = (f) => { subs.add(f); return () => subs.delete(f); };

const PLAY_MS = 2600;
const FADE_MS = 400;

export default function BTLLoadingScreen({ label = "Loading BTL" }) {
  useEffect(() => { pending++; emit(); return () => { pending--; emit(); }; }, []);
  // Dark cover from the very first server-rendered frame, so nothing flashes before BootLoader starts.
  return <div role="status" aria-label={label} data-no-contrast style={{ position: "fixed", inset: 0, zIndex: 9998, background: "#252422" }} />;
}

export function BootLoader() {
  const count = useSyncExternalStore(subscribe, () => pending, () => 0);
  const [phase, setPhase] = useState("off"); // off → wait → play → fade → off

  useEffect(() => { if (count > 0 && phase === "off") setPhase("wait"); }, [count, phase]);

  useEffect(() => {
    let t;
    if (phase === "wait" && count === 0) {
      // Let the freshly mounted page settle first, so its heavy first render cannot make frames skip.
      t = setTimeout(() => {
        let still = false;
        try {
          still = window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
            JSON.parse(localStorage.getItem("btl_anim_off_v1") || "[]").includes("all");
        } catch {}
        setPhase(still ? "off" : "play");
      }, 300);
    }
    if (phase === "play") t = setTimeout(() => setPhase("fade"), PLAY_MS);
    if (phase === "fade") t = setTimeout(() => setPhase("off"), FADE_MS);
    return () => clearTimeout(t);
  }, [phase, count]);

  if (phase === "off") return null;
  return (
    <div className={`btl-boot ${phase}`} aria-hidden="true" data-no-contrast>
      <style>{CSS}</style>
      {phase === "wait" ? <i className="wait-dot" /> : (
        <>
          <svg width="140" height="140" viewBox="0 0 64 64">
            <path className="letter" pathLength="1" d="M20 46V18H34A9 9 0 0 1 34 36H20M27 36H36A9 9 0 0 1 36 46H20" fill="none" stroke="#fffcf2" strokeWidth="5" strokeLinecap="round" />
            <circle className="dot" cx="50" cy="14" r="5" fill="#fca311" />
          </svg>
          <span>Beyond The Life</span>
        </>
      )}
    </div>
  );
}

const CSS = `
.btl-boot{position:fixed;inset:0;z-index:10000;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;background:#252422;color:#fffcf2;font:800 28px Poppins,sans-serif;transition:opacity ${FADE_MS}ms}
.btl-boot.fade{opacity:0;pointer-events:none}
.btl-boot .wait-dot{width:14px;height:14px;border-radius:50%;background:#fca311;animation:boot-pulse 1s ease-in-out infinite alternate}
.btl-boot .letter{stroke-dasharray:1 2;stroke-dashoffset:1.1;animation:boot-draw 1.4s ease-in-out forwards}
.btl-boot .dot{opacity:0;animation:boot-dot .7s cubic-bezier(.2,1.6,.4,1) 1.2s forwards}
.btl-boot span{opacity:0;animation:boot-name .6s ease-out 1.5s forwards}
@keyframes boot-pulse{to{transform:scale(1.8);opacity:.4}}
@keyframes boot-draw{to{stroke-dashoffset:0}}
@keyframes boot-dot{from{opacity:0;transform:translate(-50px,40px)}to{opacity:1;transform:none}}
@keyframes boot-name{from{opacity:0;transform:translateY(20px)}to{opacity:1;transform:none}}
`;
