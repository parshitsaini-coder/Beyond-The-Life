"use client";
import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";

/* ---------------------------------------------------------------------------
   Tablet Mode — full-screen 4 second animation.

   Timeline (all CSS keyframes, compositor friendly: only opacity / transform /
   stroke-dashoffset animate):
     0.00 – 0.30s  dark backdrop fades in
     0.25 – 1.35s  the tablet outline DRAWS itself, screen fades in
     1.30 – 2.45s  the dashboard widgets pop onto the screen one by one
     2.30 – 3.00s  a light sweep runs across the screen
     0.80 – 2.80s  "Saare widgets tablet ke hisaab se adjust ho rahe hain…"
     2.90s on      "✓ Tablet view ready" + one soft pulse
     3.30s         onApply()  — the real layout switch happens here, while the
                   backdrop is still fully opaque (so the page never visibly jumps)
     3.40 – 4.00s  backdrop fades out, revealing the new layout
     4.00s         onDone()

   kind="tablet" = switching the tablet layout ON, kind="standard" = switching it OFF.
--------------------------------------------------------------------------- */

export const TABLET_FX_MS = 4000;
const APPLY_MS = 3300;

// [x, y, w, h, fill] — a miniature of the real 2-column tablet dashboard.
const TABLET_TILES = [
  [100, 22, 120, 7, "#fffcf2"],
  [100, 33, 56, 5, "#fca311"], [160, 33, 60, 5, "#98c1d9"],
  [100, 42, 57, 28, "#98c1d9"], [163, 42, 57, 28, "#c9c2b2"],
  [100, 74, 57, 46, "#8fa3ad"], [163, 74, 57, 46, "#d7d4cb"],
  [100, 124, 57, 32, "#403d39"], [163, 124, 57, 32, "#fca311"],
  [100, 160, 57, 36, "#98c1d9"], [163, 160, 57, 36, "#b083f0"],
];

const SPARKS = [
  { l: "18%", t: "62%", d: 0.9, s: 5 }, { l: "82%", t: "58%", d: 1.2, s: 4 },
  { l: "30%", t: "30%", d: 1.5, s: 6 }, { l: "70%", t: "26%", d: 1.0, s: 5 },
  { l: "12%", t: "40%", d: 1.8, s: 4 }, { l: "90%", t: "42%", d: 2.0, s: 6 },
  { l: "50%", t: "16%", d: 1.4, s: 4 }, { l: "40%", t: "74%", d: 2.2, s: 5 },
];

const FX_CSS = `
.btl-dm-fx{
  position:fixed; inset:0; z-index:100000; display:flex; flex-direction:column;
  align-items:center; justify-content:center; gap:20px; overflow:hidden;
  background:radial-gradient(circle at 50% 38%, #3b404c 0%, #1d2026 62%, #121418 100%);
  animation:btlDmBg ${TABLET_FX_MS}ms linear both;
  font-family:"Poppins",system-ui,sans-serif; user-select:none; -webkit-user-select:none;
  touch-action:none;
}
@keyframes btlDmBg{0%{opacity:0}8%{opacity:1}85%{opacity:1}100%{opacity:0}}

.btl-dm-glow{
  position:absolute; width:min(70vmin,520px); height:min(70vmin,520px); border-radius:50%;
  background:radial-gradient(circle, rgba(252,163,17,.42) 0%, rgba(152,193,217,.18) 45%, transparent 70%);
  filter:blur(18px); opacity:0; animation:btlDmGlow 3.6s ease-in-out .15s both;
}
@keyframes btlDmGlow{0%{opacity:0;transform:scale(.6)}35%{opacity:1;transform:scale(1)}75%{opacity:.9;transform:scale(1.08)}100%{opacity:.4;transform:scale(1.2)}}

.btl-dm-stage{ position:relative; width:min(78vw,430px); animation:btlDmStage 3.7s cubic-bezier(.3,.7,.3,1) .1s both; }
@keyframes btlDmStage{0%{transform:scale(.88) translateY(14px)}30%{transform:scale(1) translateY(0)}78%{transform:scale(1)}90%{transform:scale(1.07)}100%{transform:scale(1.07)}}
.btl-dm-svg{ width:100%; height:auto; display:block; overflow:visible; filter:drop-shadow(0 18px 30px rgba(0,0,0,.45)); }

.btl-dm-frame{ fill:none; stroke:#fca311; stroke-width:5; stroke-linecap:round; stroke-linejoin:round;
  stroke-dasharray:1000; stroke-dashoffset:1000; animation:btlDmDraw 1.1s cubic-bezier(.5,0,.2,1) .25s forwards; }
.btl-dm-stand{ fill:none; stroke:#fca311; stroke-width:5; stroke-linecap:round; stroke-linejoin:round;
  stroke-dasharray:300; stroke-dashoffset:300; animation:btlDmDraw .7s ease-out .95s forwards; }
@keyframes btlDmDraw{to{stroke-dashoffset:0}}
.btl-dm-screen{ fill:#252422; opacity:0; animation:btlDmFade .5s ease-out 1.0s forwards; }
@keyframes btlDmFade{to{opacity:1}}

.btl-dm-tile{ transform-box:fill-box; transform-origin:center; opacity:0; transform:scale(.2);
  animation:btlDmTile .5s cubic-bezier(.2,1.5,.4,1) forwards; }
@keyframes btlDmTile{0%{opacity:0;transform:scale(.2) translateY(8px)}100%{opacity:1;transform:scale(1) translateY(0)}}

.btl-dm-sweep{ opacity:0; animation:btlDmSweep .75s ease-in-out 2.3s both; }
@keyframes btlDmSweep{0%{opacity:0;transform:translateX(-120px)}15%{opacity:.9}85%{opacity:.9}100%{opacity:0;transform:translateX(300px)}}

.btl-dm-text{ display:grid; justify-items:center; text-align:center; padding:0 18px; }
.btl-dm-title{ grid-area:1/1; margin:0; color:#fffcf2; font-weight:800; letter-spacing:.5px;
  font-size:clamp(24px,6.4vw,34px); opacity:0; animation:btlDmRise .6s cubic-bezier(.2,.9,.3,1) .8s forwards; }
@keyframes btlDmRise{0%{opacity:0;transform:translateY(16px);letter-spacing:6px}100%{opacity:1;transform:translateY(0);letter-spacing:.5px}}
.btl-dm-sub{ margin:10px 0 0; color:rgba(255,252,242,.78); font-size:clamp(12px,3.4vw,15px); font-weight:600; grid-row:2; grid-column:1; opacity:0; }
.btl-dm-sub1{ animation:btlDmSub1 2.1s ease .85s both; }
@keyframes btlDmSub1{0%{opacity:0;transform:translateY(6px)}18%{opacity:1;transform:translateY(0)}82%{opacity:1}100%{opacity:0}}
.btl-dm-sub2{ color:#fca311; animation:btlDmSub2 .5s cubic-bezier(.2,1.4,.4,1) 2.9s forwards; }
@keyframes btlDmSub2{0%{opacity:0;transform:scale(.8)}100%{opacity:1;transform:scale(1)}}

.btl-dm-bar{ width:min(60vw,260px); height:5px; border-radius:99px; background:rgba(255,252,242,.14); overflow:hidden; }
.btl-dm-bar i{ display:block; height:100%; width:100%; border-radius:inherit; transform-origin:left center;
  background:linear-gradient(90deg,#fca311,#98c1d9); transform:scaleX(0); animation:btlDmBar 2.9s cubic-bezier(.4,.1,.3,1) .3s forwards; }
@keyframes btlDmBar{to{transform:scaleX(1)}}

.btl-dm-spark{ position:absolute; border-radius:50%; background:#fffcf2; opacity:0; box-shadow:0 0 10px 2px rgba(252,163,17,.7);
  animation:btlDmSpark 1.8s ease-out both; }
@keyframes btlDmSpark{0%{opacity:0;transform:translateY(12px) scale(.4)}30%{opacity:1}100%{opacity:0;transform:translateY(-46px) scale(1)}}

@media (prefers-reduced-motion: reduce){
  .btl-dm-spark,.btl-dm-sweep{ display:none; }
}
`;

function TabletArt() {
  return (
    <svg className="btl-dm-svg" viewBox="0 0 320 214" aria-hidden="true">
      <defs>
        <clipPath id="btlTmClip"><rect x="94" y="16" width="132" height="184" rx="6" /></clipPath>
        <linearGradient id="btlTmSweepG" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset=".5" stopColor="#fff" stopOpacity=".55" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect className="btl-dm-screen" x="94" y="16" width="132" height="184" rx="6" />
      <rect className="btl-dm-frame" x="84" y="6" width="152" height="204" rx="16" />
      {TABLET_TILES.map(([x, y, w, h, f], i) => (
        <rect key={i} className="btl-dm-tile" x={x} y={y} width={w} height={h} rx="3" fill={f}
          style={{ animationDelay: `${1.25 + i * 0.1}s` }} />
      ))}
      <g clipPath="url(#btlTmClip)">
        <rect className="btl-dm-sweep" x="94" y="16" width="46" height="184" fill="url(#btlTmSweepG)" style={{ animationName: "btlTmSweep" }} />
      </g>
      <style>{`@keyframes btlTmSweep{0%{opacity:0;transform:translateX(-70px)}15%{opacity:.9}85%{opacity:.9}100%{opacity:0;transform:translateX(220px)}}`}</style>
    </svg>
  );
}

export default function TabletModeFx({ kind = "tablet", onApply, onDone }) {
  const applyRef = useRef(onApply);
  const doneRef = useRef(onDone);
  applyRef.current = onApply;
  doneRef.current = onDone;

  useEffect(() => {
    const t1 = setTimeout(() => { if (applyRef.current) applyRef.current(); }, APPLY_MS);
    const t2 = setTimeout(() => { if (doneRef.current) doneRef.current(); }, TABLET_FX_MS);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, []);

  if (typeof document === "undefined") return null;
  const on = kind !== "standard";

  return createPortal(
    <div className="btl-dm-fx" role="status" aria-live="polite">
      <style>{FX_CSS}</style>
      <div className="btl-dm-glow" />
      {SPARKS.map((s, i) => (
        <span key={i} className="btl-dm-spark" style={{ left: s.l, top: s.t, width: s.s, height: s.s, animationDelay: `${s.d}s` }} />
      ))}
      <div className="btl-dm-stage" style={{ width: "min(70vw,380px)" }}>
        <TabletArt />
      </div>
      <div className="btl-dm-text">
        <h2 className="btl-dm-title">{on ? "Tablet Mode" : "Standard View"}</h2>
        <p className="btl-dm-sub btl-dm-sub1">
          {on ? "Saare widgets tablet ke hisaab se adjust ho rahe hain…" : "Layout wapas normal ho raha hai…"}
        </p>
        <p className="btl-dm-sub btl-dm-sub2">{on ? "✓ Tablet view ready" : "✓ Standard view ready"}</p>
      </div>
      <div className="btl-dm-bar"><i /></div>
    </div>,
    document.body
  );
}
