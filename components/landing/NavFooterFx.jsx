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


/* ---------- NAV LOGO: icon + BTL name ---------- */
export function BrandLogo({ scrollRef, still }) {
  const spring = { type: "spring", duration: 0.6, bounce: 0.25 };
  const go = (e) => { e.preventDefault(); scrollRef.current?.scrollTo({ top: 0, behavior: still ? "auto" : "smooth" }); };
  return (
    <a className="brand" href="#top" onClick={go} aria-label="BTL, Beyond The Life. Back to top">
      <span className="brand-mark" aria-hidden="true">
        {!still && <span className="brand-orbit" />}
        <svg viewBox="0 0 64 64" width="38" height="38">
          <circle cx="32" cy="32" r="30" fill="#252422" stroke="rgba(252,163,17,.55)" strokeWidth="1.5" />
          <motion.path d="M20 46V18H34A9 9 0 0 1 34 36H20M27 36H36A9 9 0 0 1 36 46H20" fill="none" stroke="#fffcf2" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round"
            initial={still ? false : { pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: still ? 0 : 0.9, ease: [0.23, 1, 0.32, 1], delay: 0.15 }} />
          <motion.circle className="brand-dot" cx="46" cy="20" r="4" fill="#fca311"
            initial={still ? false : { scale: 0, y: -14 }} animate={{ scale: 1, y: 0 }} transition={still ? { duration: 0 } : { ...spring, delay: 0.8 }} style={{ transformBox: "fill-box", transformOrigin: "center" }} />
        </svg>
      </span>
      <span className="brand-name" aria-hidden="true">
        {"BTL".split("").map((c, i) => (
          <motion.span key={c} className="brand-l" style={{ "--i": i }}
            initial={still ? false : { y: 14, opacity: 0 }} animate={{ y: 0, opacity: 1 }}
            transition={still ? { duration: 0 } : { ...spring, delay: 0.35 + i * 0.07 }}>{c}</motion.span>
        ))}
      </span>
    </a>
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
${S} nav .wrap>.brand,${S} .navlink{animation:navIn .45s var(--ease-out) both}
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

/* brand logo */
${S} a.brand{margin-left:0;gap:10px;font:800 22px Poppins,sans-serif;letter-spacing:.02em;color:#fffcf2;transition:transform .16s var(--ease-out)}
${S} .brand:active{transform:scale(.97)}
${S} .brand-mark{position:relative;display:grid;place-items:center;width:38px;height:38px}
${S} .brand-mark svg{position:relative;z-index:1;transition:transform .35s var(--ease-out)}
${S} .brand-orbit{position:absolute;inset:-5px;border-radius:50%;border:1.5px dashed rgba(252,163,17,.5);animation:brand-spin 14s linear infinite}
${S} .brand-orbit::after{content:"";position:absolute;top:-3px;left:50%;width:6px;height:6px;margin-left:-3px;border-radius:50%;background:#fca311;box-shadow:0 0 8px #fca311}
${S} .brand-name{display:inline-flex;overflow:hidden;padding:2px 0;background:linear-gradient(100deg,#fffcf2 0 42%,#fca311 50%,#fffcf2 58% 100%);background-size:260% 100%;background-position:100% 0;-webkit-background-clip:text;background-clip:text;color:transparent;animation:foot-sheen 6s ease-in-out 2s infinite}
${S} .brand-l{display:inline-block;transition:transform .3s var(--ease-out)}
@media (hover:hover) and (pointer:fine){
  ${S} .brand:hover .brand-mark svg{transform:rotate(-8deg) scale(1.06)}
  ${S} .brand:hover .brand-dot{animation:brand-bounce .5s var(--ease-out)}
  ${S} .brand:hover .brand-l{transform:translateY(-3px);transition-delay:calc(var(--i)*45ms)}
}
@keyframes brand-spin{to{transform:rotate(360deg)}}
@keyframes brand-bounce{40%{transform:translateY(-6px) scale(1.25)}}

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
