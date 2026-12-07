"use client";
/* One loading experience for the whole app.
   <BTLLoadingScreen/> only says "something is still loading" (AuthGuard and the dashboard both use it).
   <BootLoader/>, mounted once in the root layout, shows the BTL logo animation from the very first
   frame of a /dashboard load, keeps it alive (gentle idle loop) while anything is loading, and plays
   a short exit once the app is ready — so there is never a plain dot / blank screen.

   Smoothness: every animation below uses only transform + opacity (compositor-only, no layout / paint),
   so it keeps running at full frame rate even while the dashboard's heavy first render blocks the
   main thread. No stroke-dash / blur / filter animations on purpose. */
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";

let pending = 0;
const subs = new Set();
const emit = () => subs.forEach((f) => f());
const subscribe = (f) => { subs.add(f); return () => subs.delete(f); };

const MIN_MS = 1300;   // let the intro finish before leaving (even if loading is instant)
const SETTLE_MS = 180; // ignore the 0-count blip while AuthGuard hands over to the dashboard
const EXIT_MS = 480;
const NAME = "Beyond The Life";

export default function BTLLoadingScreen({ label = "Loading BTL" }) {
  useEffect(() => { pending++; emit(); return () => { pending--; emit(); }; }, []);
  // Dark cover from the very first server-rendered frame, so nothing flashes before BootLoader starts.
  return <div role="status" aria-label={label} data-no-contrast style={{ position: "fixed", inset: 0, zIndex: 9998, background: "#252422" }} />;
}

export function BootLoader() {
  const count = useSyncExternalStore(subscribe, () => pending, () => 0);
  const path = usePathname();
  // /dashboard hard-loads start with the logo already in the server HTML (first paint = logo, no gap).
  const [phase, setPhase] = useState(() => (path && path.startsWith("/dashboard") ? "show" : "off")); // off → show → exit → off
  const [still, setStill] = useState(false);
  const startedAt = useRef(Date.now());

  useEffect(() => {
    try {
      setStill(
        window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
        JSON.parse(localStorage.getItem("btl_anim_off_v1") || "[]").includes("all")
      );
    } catch {}
  }, []);

  useEffect(() => {
    if (count > 0 && phase === "off") { startedAt.current = Date.now(); setPhase("show"); }
  }, [count, phase]);

  useEffect(() => {
    let t;
    if (phase === "show" && count === 0) {
      const minLeft = Math.max(0, (still ? 300 : MIN_MS) - (Date.now() - startedAt.current));
      t = setTimeout(() => setPhase("exit"), Math.max(SETTLE_MS, minLeft));
    }
    if (phase === "exit") t = setTimeout(() => setPhase("off"), EXIT_MS);
    return () => clearTimeout(t);
  }, [phase, count, still]);

  if (phase === "off") return null;
  return (
    <div className={`btl-boot ${phase}${still ? " still" : ""}`} aria-hidden="true" data-no-contrast>
      <style>{CSS}</style>
      <div className="stage">
        <i className="glow" />
        <i className="ring r1" />
        <i className="ring r2" />
        <div className="float">
          <div className="mark">
            <div className="badge">
              <svg viewBox="0 0 64 64" width="100%" height="100%">
                <path className="b" d="M20 46V18H34A9 9 0 0 1 34 36H20M27 36H36A9 9 0 0 1 36 46H20" fill="none" stroke="#fffcf2" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <i className="shine" />
            </div>
            <div className="dot-pos"><i className="dot" /></div>
          </div>
        </div>
      </div>
      <div className="name">
        {NAME.split("").map((ch, i) => (
          <span key={i} style={{ "--i": i }}>{ch === " " ? "\u00A0" : ch}</span>
        ))}
      </div>
      <div className="bar"><i /></div>
    </div>
  );
}

const CSS = `
.btl-boot{position:fixed;inset:0;z-index:10000;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:26px;background:#252422;color:#fffcf2;font-family:Poppins,system-ui,sans-serif;opacity:1;transition:opacity ${EXIT_MS}ms ease;overflow:hidden}
.btl-boot.exit{opacity:0;pointer-events:none}
.btl-boot *{box-sizing:border-box}
.btl-boot i{display:block;font-style:normal}

.btl-boot .stage{position:relative;width:190px;height:190px;display:flex;align-items:center;justify-content:center;transition:transform ${EXIT_MS}ms cubic-bezier(.4,0,.2,1);will-change:transform}
.btl-boot.exit .stage{transform:scale(1.18)}

.btl-boot .glow{position:absolute;width:340px;height:340px;left:50%;top:50%;margin:-170px 0 0 -170px;border-radius:50%;background:radial-gradient(circle,rgba(252,163,17,.24),rgba(252,163,17,0) 66%);will-change:transform,opacity;animation:btlb-glow-in .9s ease-out both,btlb-glow 2.6s ease-in-out .9s infinite alternate}

.btl-boot .ring{position:absolute;border-radius:50%;will-change:transform,opacity;-webkit-mask:radial-gradient(farthest-side,transparent calc(100% - 3px),#000 calc(100% - 3px));mask:radial-gradient(farthest-side,transparent calc(100% - 3px),#000 calc(100% - 3px))}
.btl-boot .r1{width:178px;height:178px;left:6px;top:6px;background:conic-gradient(from 0deg,rgba(252,163,17,0) 0 55%,rgba(252,163,17,.15) 70%,#fca311 100%);animation:btlb-fade .6s ease-out .55s both,btlb-spin 1.5s linear infinite}
.btl-boot .r2{width:206px;height:206px;left:-8px;top:-8px;background:conic-gradient(from 180deg,rgba(255,252,242,0) 0 70%,rgba(255,252,242,.35) 100%);animation:btlb-fade .6s ease-out .75s both,btlb-spin 3.4s linear infinite reverse}

.btl-boot .float{animation:btlb-float 3.2s ease-in-out 1.4s infinite alternate;will-change:transform}
.btl-boot .mark{position:relative;width:124px;height:124px;animation:btlb-pop .85s cubic-bezier(.2,1.35,.35,1) both;will-change:transform,opacity}
.btl-boot .badge{position:absolute;inset:0;border-radius:50%;overflow:hidden;background:radial-gradient(circle at 35% 28%,#3a3835,#2a2826 70%);border:1px solid rgba(255,252,242,.14);box-shadow:0 18px 44px rgba(0,0,0,.55),inset 0 1px 0 rgba(255,252,242,.12)}
.btl-boot .b{transform-origin:32px 32px;animation:btlb-b .7s cubic-bezier(.2,.9,.3,1) .22s both}
.btl-boot .shine{position:absolute;top:-10%;bottom:-10%;left:0;width:45%;background:linear-gradient(100deg,rgba(255,252,242,0),rgba(255,252,242,.34),rgba(255,252,242,0));transform:translateX(-170%) skewX(-18deg);will-change:transform;animation:btlb-shine 1.1s ease-in-out .9s both,btlb-shine 1.1s ease-in-out 3.6s infinite}
.btl-boot .dot-pos{position:absolute;left:71.9%;top:31.25%;width:16px;height:16px;margin:-8px 0 0 -8px;animation:btlb-drop .75s cubic-bezier(.3,1.5,.5,1) .5s both;will-change:transform,opacity}
.btl-boot .dot{width:16px;height:16px;border-radius:50%;background:#fca311;box-shadow:0 0 18px rgba(252,163,17,.75);animation:btlb-bob 1.6s ease-in-out 1.3s infinite alternate;will-change:transform}

.btl-boot .name{display:flex;font-weight:800;font-size:26px;letter-spacing:.2px}
.btl-boot .name span{display:inline-block;will-change:transform,opacity;animation:btlb-letter .55s cubic-bezier(.2,.9,.3,1) calc(.95s + var(--i) * 38ms) both}
.btl-boot .bar{width:120px;height:3px;border-radius:3px;background:rgba(255,252,242,.1);overflow:hidden;animation:btlb-fade .5s ease-out 1.25s both}
.btl-boot .bar i{width:45%;height:100%;border-radius:3px;background:linear-gradient(90deg,#fca311,#ffd27a);will-change:transform;animation:btlb-bar 1.15s ease-in-out infinite}

@keyframes btlb-pop{0%{opacity:0;transform:scale(.55) rotate(-10deg)}60%{opacity:1}100%{opacity:1;transform:none}}
@keyframes btlb-b{from{opacity:0;transform:scale(.7) rotate(-14deg)}to{opacity:1;transform:none}}
@keyframes btlb-drop{0%{opacity:0;transform:translateY(-70px) scale(.5)}55%{opacity:1}100%{opacity:1;transform:none}}
@keyframes btlb-bob{from{transform:translateY(0) scale(1)}to{transform:translateY(-3px) scale(1.12)}}
@keyframes btlb-float{from{transform:translateY(0)}to{transform:translateY(-6px)}}
@keyframes btlb-shine{0%{transform:translateX(-170%) skewX(-18deg)}100%{transform:translateX(330%) skewX(-18deg)}}
@keyframes btlb-spin{to{transform:rotate(360deg)}}
@keyframes btlb-fade{from{opacity:0}to{opacity:1}}
@keyframes btlb-glow-in{from{opacity:0;transform:scale(.6)}to{opacity:1;transform:scale(1)}}
@keyframes btlb-glow{from{opacity:.65;transform:scale(.92)}to{opacity:1;transform:scale(1.08)}}
@keyframes btlb-letter{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:none}}
@keyframes btlb-bar{0%{transform:translateX(-110%)}100%{transform:translateX(260%)}}

/* Reduced motion / animations switched off in BTL settings: show the finished logo, nothing moves. */
.btl-boot.still *,.btl-boot.still *::before{animation:none!important;transition:none!important}
.btl-boot.still{transition:opacity 200ms}
@media (prefers-reduced-motion:reduce){.btl-boot *{animation:none!important}}
@media (max-width:480px){.btl-boot .name{font-size:22px}}
`;
