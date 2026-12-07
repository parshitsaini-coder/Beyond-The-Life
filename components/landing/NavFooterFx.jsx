"use client";
import { useEffect, useRef, useState } from "react";
import { motion, useInView } from "framer-motion";

const S = ".btl-landing";
const SECTIONS = ["features", "login"];
const EMBERS = [8, 22, 35, 48, 61, 74, 88];

/* ---------- NAV: Features + Login ---------- */
export function NavLinks({ scrollRef, still, user, onLogin }) {
  const [active, setActive] = useState("");

  // Which section is under the middle of the screen -> sliding pill follows it.
  useEffect(() => {
    const root = scrollRef.current;
    if (!root || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => {
        const id = e.target.id;
        if (e.isIntersecting) setActive(id);
        else setActive((cur) => (cur === id ? "" : cur));
      }),
      { root, rootMargin: "-45% 0px -45% 0px" }
    );
    SECTIONS.forEach((id) => { const el = document.getElementById(id); if (el) io.observe(el); });
    return () => io.disconnect();
  }, [scrollRef]);

  const pill = still ? { duration: 0 } : { type: "spring", duration: 0.35, bounce: 0.15 };

  return (
    <div className="navlinks">
      <a className="navlink hide" href="#features" data-active={active === "features"} aria-current={active === "features" ? "location" : undefined}>
        {active === "features" && <motion.span layoutId="navpill" className="navpill" transition={pill} />}
        <span className="navlabel">Features</span>
      </a>
      {user
        ? <a className="navlink navcta" href="/dashboard"><span className="navlabel">Open dashboard</span></a>
        : <a className="navlink navcta" href="#login" onClick={onLogin} data-active={active === "login"} aria-current={active === "login" ? "location" : undefined}>
            <span className="navlabel">Login</span>
          </a>}
    </div>
  );
}

/* ---------- FOOTER: Beyond The Life + Back to top ---------- */
export function SiteFooter({ scrollRef, still }) {
  const ref = useRef(null);
  const seen = useInView(ref, { root: scrollRef, once: true, amount: 0.5 });
  const on = still || seen;
  const [lift, setLift] = useState(false);

  const goTop = () => {
    setLift(true);
    scrollRef.current?.scrollTo({ top: 0, behavior: still ? "auto" : "smooth" });
    setTimeout(() => setLift(false), 700);
  };

  const letters = "Beyond The Life".split("");

  return (
    <footer ref={ref} className="foot" data-on={on}>
      {!still && <div className="embers" aria-hidden="true">{EMBERS.map((l, i) => <b key={l} style={{ left: `${l}%`, animationDelay: `${-i * 1.3}s`, animationDuration: `${6 + (i % 3) * 2}s` }} />)}</div>}
      <span className="footline" aria-hidden="true" />
      <p className="footbrand" aria-label="Beyond The Life">
        {letters.map((c, i) => (
          <span key={i} aria-hidden="true" className="fl" style={{ transitionDelay: on && !still ? `${i * 35}ms` : "0ms" }}>
            {c === " " ? "\u00A0" : c}
          </span>
        ))}
      </p>
      <button className={`totop${lift ? " go" : ""}`} onClick={goTop} type="button">
        <span className="totop-arrow" aria-hidden="true">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M8 13V3M3.5 7.5 8 3l4.5 4.5" /></svg>
        </span>
        Back to top
      </button>
    </footer>
  );
}

/* ---------- CSS (strong ease-out, hover gated, transform/opacity only) ---------- */
export const NAVFOOT_CSS = `
${S}{--ease-out:cubic-bezier(.23,1,.32,1);--ease-io:cubic-bezier(.77,0,.175,1)}

/* nav */
${S} nav{transition:box-shadow .25s ease}
${S} .navlinks{display:flex;align-items:center}
${S} nav strong{display:inline-block;letter-spacing:.02em}
${S} nav .wrap>strong,${S} .navlink{animation:navIn .45s var(--ease-out) both}
${S} .navlink:nth-child(1){animation-delay:.08s}${S} .navlink:nth-child(2){animation-delay:.14s}
${S} a.navlink{position:relative;padding:0 14px;margin-left:8px;border-radius:999px;transition:color .2s ease,transform .16s var(--ease-out)}
${S} .navlabel{position:relative;z-index:1}
${S} .navlink .navlabel::after{content:"";position:absolute;left:0;right:0;bottom:-2px;height:2px;border-radius:2px;background:#fca311;transform:scaleX(0);transform-origin:right;transition:transform .25s var(--ease-out)}
${S} .navlink[data-active="true"]{color:#fca311}
${S} .navpill{position:absolute;inset:6px 0;border-radius:999px;background:rgba(252,163,17,.14);box-shadow:inset 0 0 0 1px rgba(252,163,17,.35)}
${S} .navlink:active{transform:scale(.97)}
${S} a.navcta{border:1.5px solid rgba(252,163,17,.7);color:#fffcf2;overflow:hidden;margin-left:12px;transition:background-color .2s ease,color .2s ease,transform .16s var(--ease-out)}
${S} a.navcta::after{content:"";position:absolute;inset:0;background:linear-gradient(110deg,transparent 35%,rgba(255,252,242,.35) 50%,transparent 65%);transform:translateX(-120%)}
${S} a.navcta[data-active="true"]{background:#fca311;color:#252422}
@media (hover:hover) and (pointer:fine){
  ${S} .navlink:hover .navlabel::after{transform:scaleX(1);transform-origin:left}
  ${S} a.navcta:hover{background:#fca311;color:#252422}
  ${S} a.navcta:hover::after{transform:translateX(120%);transition:transform .6s var(--ease-out)}
  ${S} a.navcta:hover .navlabel::after{transform:scaleX(0)}
}
@keyframes navIn{from{opacity:0;transform:translateY(-8px)}to{opacity:1;transform:none}}

/* footer */
${S} .foot{position:relative;overflow:hidden;display:flex;flex-direction:column;align-items:center;gap:6px;padding:56px 20px 120px}
${S} .footline{width:min(260px,60%);height:2px;border-radius:2px;background:linear-gradient(90deg,transparent,#fca311,transparent);transform:scaleX(0);transition:transform .9s var(--ease-out)}
${S} .foot[data-on="true"] .footline{transform:scaleX(1)}
${S} .footbrand{margin:14px 0 4px;font:700 clamp(22px,4vw,30px) Poppins,sans-serif;letter-spacing:-.01em;background:linear-gradient(100deg,#fffcf2 0 40%,#fca311 50%,#fffcf2 60% 100%);background-size:250% 100%;background-position:100% 0;-webkit-background-clip:text;background-clip:text;color:transparent;animation:foot-sheen 5s ease-in-out 1.2s infinite}
${S} .fl{display:inline-block;opacity:0;transform:translateY(14px);transition:opacity .45s var(--ease-out),transform .55s var(--ease-out)}
${S} .foot[data-on="true"] .fl{opacity:1;transform:none}
${S} .totop{position:relative;display:inline-flex;align-items:center;gap:10px;min-height:44px;padding:0 20px;border:1.5px solid rgba(255,252,242,.28);border-radius:999px;background:transparent;color:inherit;font:600 15px Inter,system-ui,sans-serif;cursor:pointer;opacity:0;transform:translateY(10px);transition:opacity .45s var(--ease-out) .5s,transform .45s var(--ease-out) .5s,border-color .2s ease,background-color .2s ease,color .2s ease}
${S} .foot[data-on="true"] .totop{opacity:1;transform:none}
${S} .totop-arrow{display:grid;place-items:center;width:26px;height:26px;border-radius:50%;background:#fca311;color:#252422;transition:transform .3s var(--ease-out)}
${S} .totop:active{transform:scale(.97);transition-delay:0s}
${S} .totop.go .totop-arrow{animation:launch .6s var(--ease-out)}
@media (hover:hover) and (pointer:fine){
  ${S} .totop:hover{border-color:#fca311;background:rgba(252,163,17,.1);color:#fca311}
  ${S} .totop:hover .totop-arrow{transform:translateY(-3px)}
}
${S} .embers{position:absolute;inset:0;pointer-events:none;z-index:-1}
${S} .embers b{position:absolute;bottom:0;width:4px;height:4px;border-radius:50%;background:#fca311;opacity:0;animation:rise linear infinite}
@keyframes foot-sheen{0%,60%{background-position:100% 0}100%{background-position:-50% 0}}
@keyframes launch{0%{transform:none;opacity:1}45%{transform:translateY(-22px);opacity:0}46%{transform:translateY(18px);opacity:0}100%{transform:none;opacity:1}}

@media(prefers-reduced-motion:reduce){
  ${S} .fl,${S} .totop,${S} .footline{transition:opacity .2s ease!important;transform:none!important}
  ${S} .footbrand{animation:none!important;color:#fffcf2;background:none}
}
`;
