"use client";
/* ============================================================
   BTL LANDING — front intro page + Google login
   - No new npm deps (framer-motion + lucide-react already installed)
   - No blur anywhere (project Liquid Glass rule): glass = tinted fill + sheen + rim
   - data-no-contrast keeps ContrastGuard from recolouring this page
   - Native Capacitor app skips the landing and goes straight to /dashboard
   ============================================================ */
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  motion, useScroll, useTransform, useMotionValue, useSpring,
  useReducedMotion, useMotionValueEvent, useInView, animate,
} from "framer-motion";
import { Loader2 } from "lucide-react";
import { useAuth, signInWithGoogle } from "@/lib/AuthContext";

const EASE = [0.23, 1, 0.32, 1];
const C = { ink: "#1b1a18", char: "#403d39", cream: "#fffcf2", amber: "#fca311", sky: "#98c1d9", mist: "#c0d6df" };

const glass = (a = 0.07) => ({
  background: `radial-gradient(120% 90% at 0% 0%, rgba(255,255,255,.14), rgba(255,255,255,0) 60%), rgba(255,252,242,${a})`,
  boxShadow: "inset 0 1px 0 rgba(255,255,255,.28), inset 0 0 0 1px rgba(255,255,255,.12), 0 18px 40px rgba(0,0,0,.35)",
});

const CSS = `
.btl-land{font-family:Poppins,system-ui,sans-serif;color:${C.cream};-webkit-font-smoothing:antialiased}
.btl-land *{box-sizing:border-box}
.btl-serif{font-family:"Playfair Display",Georgia,serif}
.btl-btn{display:inline-flex;align-items:center;justify-content:center;gap:10px;border:0;cursor:pointer;font-family:inherit;font-weight:600;border-radius:999px;transition:box-shadow 200ms cubic-bezier(.23,1,.32,1),background-color 200ms cubic-bezier(.23,1,.32,1)}
.btl-btn:focus-visible{outline:2px solid ${C.sky};outline-offset:3px}
.btl-btn:disabled{cursor:default;opacity:.85}
.btl-primary{background:${C.cream};color:${C.ink};box-shadow:0 0 0 1px rgba(255,255,255,.4),0 10px 30px rgba(252,163,17,.28)}
.btl-ghost{background:rgba(255,252,242,.06);color:${C.cream};box-shadow:inset 0 0 0 1px rgba(255,252,242,.22)}
@media (hover:hover) and (pointer:fine){
  .btl-primary:hover:not(:disabled){box-shadow:0 0 0 1px rgba(255,255,255,.6),0 14px 38px rgba(252,163,17,.5)}
  .btl-ghost:hover{background:rgba(255,252,242,.12)}
}
@keyframes btl-spin{to{transform:rotate(360deg)}}
@keyframes btl-cue{from{transform:translateY(-16px)}to{transform:translateY(44px)}}
.btl-spin{animation:btl-spin .8s linear infinite}
@media (prefers-reduced-motion:reduce){.btl-spin{animation-duration:2.4s}.btl-cue-dot{animation:none!important}}
`;

/* ---------------- small pieces ---------------- */

function GoogleG() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5h-1.9V20H24v8h11.3c-1.6 4.6-6 8-11.3 8-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 7.9 3l5.7-5.7C34.6 6.1 29.6 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.7-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.6 15.9 18.9 13 24 13c3 0 5.8 1.1 7.9 3l5.7-5.7C34.6 6.1 29.6 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.5 0 10.4-1.9 14.3-5.1l-6.6-5.4C29.6 35.4 26.9 36.3 24 36.3c-5.2 0-9.6-3.3-11.2-7.9l-6.6 5.1C9.6 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H24v8h11.3c-.8 2.3-2.2 4.2-4.1 5.6l6.6 5.4C41.5 36.2 44 30.6 44 24c0-1.3-.1-2.7-.4-3.5z" />
    </svg>
  );
}

function LogoMark({ size = 30, reduce }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden>
      <circle cx="24" cy="24" r="8" fill={C.amber} />
      <motion.g style={{ transformOrigin: "24px 24px", transformBox: "view-box" }}
        animate={reduce ? undefined : { rotate: 360 }} transition={{ duration: 16, ease: "linear", repeat: Infinity }}>
        <ellipse cx="24" cy="24" rx="21" ry="9" stroke={C.cream} strokeWidth="2" transform="rotate(-24 24 24)" opacity=".9" />
        <circle cx="42" cy="17" r="3" fill={C.sky} />
      </motion.g>
    </svg>
  );
}

function AuthButton({ onClick, busy, loading, user, size = "lg", label }) {
  const big = size === "lg";
  const text = busy ? "Signing in" : loading ? "Checking session" : user ? "Open dashboard" : label || "Continue with Google";
  return (
    <motion.button
      className="btl-btn btl-primary" onClick={onClick} disabled={busy || loading}
      whileTap={{ scale: 0.97 }} transition={{ duration: 0.12, ease: EASE }}
      style={{ padding: big ? "15px 28px" : "9px 18px", fontSize: big ? 15 : 13 }}
    >
      {busy || loading ? <Loader2 className="btl-spin" size={big ? 18 : 14} /> : user ? null : <GoogleG />}
      <span>{text}</span>
    </motion.button>
  );
}

function Reveal({ text, delay = 0, reduce }) {
  return (
    <span style={{ display: "inline-block", whiteSpace: "nowrap" }} aria-label={text}>
      {[...text].map((ch, i) => (
        <span key={i} aria-hidden style={{ display: "inline-block", overflow: "hidden", verticalAlign: "top", paddingBottom: ".14em", marginBottom: "-.14em" }}>
          <motion.span
            style={{ display: "inline-block", whiteSpace: "pre" }}
            initial={reduce ? { opacity: 0 } : { transform: "translateY(105%)" }}
            animate={reduce ? { opacity: 1 } : { transform: "translateY(0%)" }}
            transition={{ duration: 0.9, ease: EASE, delay: delay + i * 0.04 }}
          >{ch === " " ? "\u00A0" : ch}</motion.span>
        </span>
      ))}
    </span>
  );
}

/* ---------------- hero canvas: a sun with pseudo-3D orbiting particles ---------------- */

function Orbs({ reduce }) {
  const ref = useRef(null);
  useEffect(() => {
    const cv = ref.current;
    const ctx = cv.getContext("2d");
    let w = 0, h = 0, u = 0, raf = 0, vis = true, mx = 0, my = 0, tx = 0, ty = 0;
    const rnd = (a, b) => a + Math.random() * (b - a);
    const stars = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random(), r: rnd(0.8, 2), p: rnd(0, 6.28) }));
    const spec = [
      { k: 0.45, n: 26, rot: -0.22, sp: 0.22, rgb: "252,163,17" },
      { k: 0.7, n: 34, rot: 0.12, sp: -0.16, rgb: "255,252,242" },
      { k: 0.95, n: 44, rot: -0.08, sp: 0.12, rgb: "152,193,217" },
      { k: 1.2, n: 56, rot: 0.2, sp: -0.09, rgb: "252,163,17" },
    ].map((r) => ({ ...r, off: Array.from({ length: r.n }, () => rnd(0, 6.28)), size: Array.from({ length: r.n }, () => rnd(1.2, 2.6)) }));

    const size = () => {
      const p = cv.parentElement; const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = p.clientWidth; h = p.clientHeight; u = Math.min(w * 0.42, h * 0.55);
      cv.width = w * dpr; cv.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const pt = (r, a, cx, cy) => {
      const rx = r.k * u, ry = rx * 0.3, px = rx * Math.cos(a), py = ry * Math.sin(a);
      const c = Math.cos(r.rot), s = Math.sin(r.rot);
      return { x: cx + px * c - py * s, y: cy + px * s + py * c, d: Math.sin(a) };
    };
    const draw = (t) => {
      ctx.clearRect(0, 0, w, h);
      const cx = w / 2 + mx * 18, cy = h * 0.66 + my * 10, sunR = u * 0.2;
      for (const s of stars) {
        ctx.fillStyle = `rgba(255,252,242,${0.18 + 0.6 * (0.5 + 0.5 * Math.sin(t * 0.9 + s.p))})`;
        ctx.fillRect(s.x * w, s.y * h * 0.8, s.r, s.r);
      }
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, u * 1.5);
      g.addColorStop(0, "rgba(252,163,17,.55)"); g.addColorStop(0.25, "rgba(252,163,17,.2)"); g.addColorStop(1, "rgba(252,163,17,0)");
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "rgba(255,252,242,.09)"; ctx.lineWidth = 1;
      for (const r of spec) { ctx.beginPath(); ctx.ellipse(cx, cy, r.k * u, r.k * u * 0.3, r.rot, 0, 6.2832); ctx.stroke(); }
      const dots = (front) => {
        for (const r of spec) for (let k = 0; k < r.n; k++) {
          const p = pt(r, r.off[k] + t * r.sp, cx, cy);
          if ((p.d > 0) !== front) continue;
          ctx.fillStyle = `rgba(${r.rgb},${0.35 + 0.55 * (0.5 + 0.5 * p.d)})`;
          ctx.beginPath(); ctx.arc(p.x, p.y, r.size[k] * (0.7 + 0.5 * p.d), 0, 6.2832); ctx.fill();
        }
      };
      dots(false);
      const sg = ctx.createRadialGradient(cx - sunR * 0.3, cy - sunR * 0.3, 0, cx, cy, sunR * 1.1);
      sg.addColorStop(0, "#ffe2a0"); sg.addColorStop(0.55, C.amber); sg.addColorStop(1, "#d97b05");
      ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(cx, cy, sunR, 0, 6.2832); ctx.fill();
      dots(true);
    };

    size();
    const ro = new ResizeObserver(() => { size(); if (reduce) draw(2); });
    ro.observe(cv.parentElement);
    let cleanup = () => ro.disconnect();
    if (reduce) { draw(2); return cleanup; }

    const onMove = (e) => { tx = (e.clientX / window.innerWidth - 0.5) * 2; ty = (e.clientY / window.innerHeight - 0.5) * 2; };
    window.addEventListener("pointermove", onMove);
    const io = new IntersectionObserver(([e]) => { vis = e.isIntersecting; });
    io.observe(cv);
    const loop = (ts) => {
      if (vis && !document.hidden) { mx += (tx - mx) * 0.06; my += (ty - my) * 0.06; draw(ts / 1000); }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cleanup(); cancelAnimationFrame(raf); io.disconnect(); window.removeEventListener("pointermove", onMove); };
  }, [reduce]);
  return <canvas ref={ref} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", display: "block" }} />;
}

/* ---------------- dashboard preview card (tilts with the pointer) ---------------- */

function Ring() {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: "-15% 0px" });
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!inView) return;
    const c = animate(0, 72, { duration: 1.6, ease: EASE, onUpdate: (v) => setN(Math.round(v)) });
    return () => c.stop();
  }, [inView]);
  return (
    <div ref={ref} style={{ position: "relative", width: 132, height: 132 }}>
      <svg viewBox="0 0 100 100" width="132" height="132" style={{ transform: "rotate(-90deg)" }} aria-hidden>
        <circle cx="50" cy="50" r="42" fill="none" stroke="rgba(255,252,242,.12)" strokeWidth="8" />
        <motion.circle cx="50" cy="50" r="42" fill="none" stroke={C.amber} strokeWidth="8" strokeLinecap="round"
          initial={{ pathLength: 0 }} animate={{ pathLength: inView ? 0.72 : 0 }} transition={{ duration: 1.6, ease: EASE }} />
      </svg>
      <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", textAlign: "center" }}>
        <div><div className="btl-serif" style={{ fontSize: 30, fontWeight: 700, lineHeight: 1 }}>{n}%</div>
          <div style={{ fontSize: 11, opacity: 0.65, marginTop: 4 }}>focus today</div></div>
      </div>
    </div>
  );
}

function Water({ reduce }) {
  const glassPath = "M20 14h60l-6 92a8 8 0 0 1-8 7H34a8 8 0 0 1-8-7z";
  return (
    <svg viewBox="0 0 100 120" width="104" height="124" aria-hidden>
      <defs><clipPath id="btl-wclip"><path d={glassPath} /></clipPath>
        <linearGradient id="btl-wg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={C.sky} stopOpacity=".95" /><stop offset="1" stopColor="#5f95b3" stopOpacity=".95" /></linearGradient></defs>
      <g clipPath="url(#btl-wclip)">
        <motion.g initial={{ y: 125 }} whileInView={{ y: 56 }} viewport={{ once: true }} transition={{ duration: 1.8, ease: EASE, delay: 0.3 }}>
          <motion.g animate={reduce ? undefined : { x: [0, -100] }} transition={{ duration: 4, ease: "linear", repeat: Infinity }}>
            <path fill="url(#btl-wg)" d="M-100 0q25-10 50 0t50 0t50 0t50 0t50 0t50 0t50 0t50 0V90H-100z" />
          </motion.g>
        </motion.g>
      </g>
      <path d={glassPath} fill="none" stroke={C.cream} strokeOpacity=".7" strokeWidth="2.5" strokeLinejoin="round" />
    </svg>
  );
}

function Peek({ reduce }) {
  const ref = useRef(null);
  const rx = useMotionValue(0), ry = useMotionValue(0);
  const srx = useSpring(rx, { stiffness: 170, damping: 22 }), sry = useSpring(ry, { stiffness: 170, damping: 22 });
  const onMove = (e) => {
    if (reduce || e.pointerType === "touch") return;
    const r = ref.current.getBoundingClientRect();
    ry.set(((e.clientX - r.left) / r.width - 0.5) * 10); rx.set(-((e.clientY - r.top) / r.height - 0.5) * 8);
  };
  const goals = [["Morning workout", true], ["Read 20 pages", true], ["Review the budget", true], ["Evening walk", false]];
  return (
    <motion.div ref={ref} onPointerMove={onMove} onPointerLeave={() => { rx.set(0); ry.set(0); }}
      initial={{ opacity: 0, transform: "translateY(40px)" }} whileInView={{ opacity: 1, transform: "translateY(0px)" }}
      viewport={{ once: true, margin: "-10% 0px" }} transition={{ duration: 0.7, ease: EASE }}
      style={{ maxWidth: 980, margin: "0 auto", borderRadius: 28, padding: 22, rotateX: srx, rotateY: sry, transformPerspective: 1100, ...glass(0.07) }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 18 }}>
        {["#ff6b5e", C.amber, "#5ec27a"].map((c) => <span key={c} style={{ width: 10, height: 10, borderRadius: 9, background: c, opacity: 0.85 }} />)}
        <span style={{ marginLeft: 10, fontSize: 13, fontWeight: 600 }}>Today</span>
        <span style={{ marginLeft: "auto", fontSize: 11, opacity: 0.6 }}>Preview</span>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))", gap: 14 }}>
        <div style={{ borderRadius: 20, padding: 18, ...glass(0.05), boxShadow: "inset 0 0 0 1px rgba(255,255,255,.1)" }}>
          <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 12 }}>Daily goals <span style={{ opacity: 0.6, fontWeight: 400 }}>3 of 4</span></div>
          {goals.map(([label, done], i) => (
            <div key={label} style={{ display: "flex", alignItems: "center", gap: 10, padding: "7px 0", fontSize: 13 }}>
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden>
                <rect x="1" y="1" width="18" height="18" rx="6" stroke={done ? C.amber : "rgba(255,252,242,.35)"} strokeWidth="2" />
                {done && <motion.path d="M5 10.5l3.2 3.2L15 7" stroke={C.amber} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"
                  initial={{ pathLength: 0 }} whileInView={{ pathLength: 1 }} viewport={{ once: true }} transition={{ duration: 0.45, ease: EASE, delay: 0.5 + i * 0.35 }} />}
              </svg>
              <span style={{ opacity: done ? 1 : 0.7 }}>{label}</span>
            </div>
          ))}
        </div>
        <div style={{ borderRadius: 20, padding: 18, display: "grid", placeItems: "center", ...glass(0.05), boxShadow: "inset 0 0 0 1px rgba(255,255,255,.1)" }}><Ring /></div>
        <div style={{ borderRadius: 20, padding: 18, display: "grid", placeItems: "center", textAlign: "center", ...glass(0.05), boxShadow: "inset 0 0 0 1px rgba(255,255,255,.1)" }}>
          <div><Water reduce={reduce} /><div style={{ fontSize: 13, fontWeight: 600, marginTop: 6 }}>1.4 L <span style={{ opacity: 0.6, fontWeight: 400 }}>of 2 L</span></div></div>
        </div>
      </div>
    </motion.div>
  );
}

/* ---------------- animated feature icons (play on view + on hover) ---------------- */

const svgP = { width: 48, height: 48, viewBox: "0 0 48 48", fill: "none", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true };
const centre = { transformOrigin: "24px 24px", transformBox: "view-box" };

const IconGoal = () => (
  <svg {...svgP}>
    <motion.circle cx="24" cy="24" r="19" stroke={C.amber} strokeWidth="2.5"
      variants={{ rest: { pathLength: 0 }, show: { pathLength: 1, transition: { duration: 0.9, ease: EASE } }, hover: { pathLength: [0.2, 1], transition: { duration: 0.7, ease: EASE } } }} />
    <motion.path d="M15 25l6 6 12-13" stroke={C.cream} strokeWidth="3"
      variants={{ rest: { pathLength: 0 }, show: { pathLength: 1, transition: { duration: 0.5, delay: 0.5, ease: EASE } }, hover: { pathLength: [0, 1], transition: { duration: 0.45, ease: EASE } } }} />
  </svg>
);
const IconClock = () => (
  <svg {...svgP}>
    <circle cx="24" cy="24" r="19" stroke={C.cream} strokeWidth="2.5" opacity=".9" />
    {[[24, 8, 24, 11], [40, 24, 37, 24], [24, 40, 24, 37], [8, 24, 11, 24]].map((l, i) => <line key={i} x1={l[0]} y1={l[1]} x2={l[2]} y2={l[3]} stroke={C.cream} strokeWidth="2" opacity=".6" />)}
    <line x1="24" y1="24" x2="31" y2="28" stroke={C.cream} strokeWidth="3" />
    <motion.g style={centre} variants={{ rest: { rotate: 0 }, show: { rotate: 300, transition: { duration: 1.4, ease: EASE } }, hover: { rotate: 660, transition: { duration: 1.1, ease: EASE } } }}>
      <line x1="24" y1="24" x2="24" y2="10" stroke={C.amber} strokeWidth="3" />
    </motion.g>
    <circle cx="24" cy="24" r="2.4" fill={C.amber} />
  </svg>
);
const IconMoney = () => (
  <svg {...svgP}>
    <motion.g variants={{ rest: { y: 8, opacity: 0 }, show: { y: 0, opacity: 1, transition: { type: "spring", duration: 0.7, bounce: 0.35 } }, hover: { y: [0, -6, 0], transition: { duration: 0.5, ease: EASE } } }}>
      <circle cx="29" cy="19" r="11" stroke={C.sky} strokeWidth="2.5" />
      <circle cx="21" cy="28" r="13" fill={C.amber} />
      <circle cx="21" cy="28" r="8" stroke={C.ink} strokeWidth="2" opacity=".55" />
    </motion.g>
  </svg>
);
const IconWater = () => {
  const d = "M24 5C24 5 10 20 10 29a14 14 0 0 0 28 0C38 20 24 5 24 5z";
  return (
    <svg {...svgP}>
      <defs><clipPath id="btl-dclip"><path d={d} /></clipPath></defs>
      <g clipPath="url(#btl-dclip)">
        <motion.rect x="6" width="36" height="44" fill={C.sky}
          variants={{ rest: { y: 46 }, show: { y: 26, transition: { duration: 1, ease: EASE } }, hover: { y: [32, 20, 26], transition: { duration: 0.8, ease: EASE } } }} />
      </g>
      <path d={d} stroke={C.cream} strokeWidth="2.5" />
    </svg>
  );
};
const IconChart = () => (
  <svg {...svgP}>
    {[[9, 14], [21, 24], [33, 32]].map(([x, hgt], j) => (
      <motion.rect key={x} x={x} y={40 - hgt} width="7" height={hgt} rx="2.5" fill={j === 2 ? C.amber : C.sky} custom={j}
        style={{ transformOrigin: `${x + 3.5}px 40px`, transformBox: "view-box" }}
        variants={{ rest: { scaleY: 0 }, show: (i) => ({ scaleY: 1, transition: { duration: 0.6, ease: EASE, delay: i * 0.12 } }), hover: (i) => ({ scaleY: [0.3, 1], transition: { duration: 0.55, ease: EASE, delay: i * 0.08 } }) }} />
    ))}
    <line x1="6" y1="42" x2="42" y2="42" stroke={C.cream} strokeWidth="2" opacity=".6" />
  </svg>
);
const IconFocus = () => (
  <svg {...svgP}>
    <motion.circle cx="24" cy="24" r="19" stroke={C.sky} strokeWidth="2.5" style={centre}
      variants={{ rest: { scale: 0.8, opacity: 0 }, show: { scale: 1, opacity: 1, transition: { duration: 0.6, ease: EASE } }, hover: { scale: [1, 1.08, 1], transition: { duration: 0.6, ease: EASE } } }} />
    <motion.circle cx="24" cy="24" r="10" stroke={C.amber} strokeWidth="2.5" style={centre}
      variants={{ rest: { scale: 0.6, opacity: 0 }, show: { scale: 1, opacity: 1, transition: { duration: 0.6, delay: 0.15, ease: EASE } }, hover: { scale: [1, 1.15, 1], transition: { duration: 0.6, delay: 0.05, ease: EASE } } }} />
    <motion.circle cx="24" cy="24" r="3.5" fill={C.cream} style={centre}
      variants={{ rest: { scale: 0 }, show: { scale: 1, transition: { type: "spring", duration: 0.6, bounce: 0.4, delay: 0.3 } }, hover: { scale: [1, 1.5, 1], transition: { duration: 0.5, ease: EASE } } }} />
  </svg>
);

const FEATURES = [
  [IconGoal, "Daily goals", "Set the day's goals and tick them off as you go."],
  [IconClock, "Time table", "Plan every hour and always know what's next."],
  [IconMoney, "Money", "Track spending and savings in one clear view."],
  [IconWater, "Water", "Gentle reminders that keep you hydrated."],
  [IconChart, "Analytics", "See your streaks and progress over time."],
  [IconFocus, "Focus mode", "Shut out the noise and work in one block."],
];

function Tile({ Icon, title, text, i }) {
  const spot = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--mx", `${e.clientX - r.left}px`);
    e.currentTarget.style.setProperty("--my", `${e.clientY - r.top}px`);
  };
  return (
    <motion.div custom={i} initial="rest" whileInView="show" whileHover="hover" viewport={{ once: true, margin: "-8% 0px" }} onPointerMove={spot}
      variants={{
        rest: { opacity: 0, y: 24 },
        show: (n) => ({ opacity: 1, y: 0, transition: { duration: 0.55, ease: EASE, delay: (n % 3) * 0.07 } }),
        hover: { y: -4, transition: { duration: 0.2, ease: EASE } },
      }}
      style={{
        borderRadius: 24, padding: 24, minHeight: 190,
        background: "radial-gradient(240px circle at var(--mx,-300px) var(--my,-300px), rgba(252,163,17,.18), rgba(252,163,17,0) 70%), radial-gradient(120% 90% at 0% 0%, rgba(255,255,255,.12), rgba(255,255,255,0) 60%), rgba(255,252,242,.06)",
        boxShadow: "inset 0 1px 0 rgba(255,255,255,.24), inset 0 0 0 1px rgba(255,255,255,.1), 0 14px 30px rgba(0,0,0,.28)",
      }}>
      <Icon />
      <h3 className="btl-serif" style={{ margin: "20px 0 6px", fontSize: 24, fontWeight: 700 }}>{title}</h3>
      <p style={{ margin: 0, fontSize: 14, lineHeight: 1.6, opacity: 0.72, maxWidth: 280 }}>{text}</p>
    </motion.div>
  );
}

/* ---------------- page ---------------- */

export default function Landing() {
  const router = useRouter();
  const { user, loading } = useAuth();
  const reduce = useReducedMotion();
  const scroller = useRef(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [native, setNative] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  const { scrollY, scrollYProgress } = useScroll({ container: scroller });
  const bg = useTransform(scrollYProgress, [0, 0.55, 1], [C.ink, "#2a2725", C.char]);
  const glowO = useTransform(scrollYProgress, [0, 0.5, 1], [0, 0.55, 1]);
  const heroY = useTransform(scrollY, [0, 700], [0, reduce ? 0 : 110]);
  const heroO = useTransform(scrollY, [0, 520], [1, 0]);
  useMotionValueEvent(scrollY, "change", (v) => setScrolled(v > 24));

  useEffect(() => {
    try {
      if (window.Capacitor?.isNativePlatform?.()) { setNative(true); router.replace("/dashboard"); }
    } catch (e) { /* web: ignore */ }
  }, [router]);

  const go = async () => {
    if (user) { router.push("/dashboard"); return; }
    setErr(""); setBusy(true);
    try {
      await signInWithGoogle();
      router.push("/dashboard");
    } catch (e) {
      const quiet = e?.code === "auth/popup-closed-by-user" || e?.code === "auth/cancelled-popup-request";
      if (!quiet) setErr("Sign-in didn't finish. Check your connection and try again.");
      setBusy(false);
    }
  };
  const toFeatures = () => document.getElementById("btl-features")?.scrollIntoView({ behavior: reduce ? "auto" : "smooth" });

  if (native) return <div data-no-contrast style={{ position: "fixed", inset: 0, background: C.ink, zIndex: 20 }} />;

  const fade = (delay) => ({ initial: { opacity: 0, transform: "translateY(14px)" }, animate: { opacity: 1, transform: "translateY(0px)" }, transition: { duration: 0.7, ease: EASE, delay } });

  return (
    <div ref={scroller} data-no-contrast className="btl-land" style={{ position: "fixed", inset: 0, zIndex: 20, overflowY: "auto", overflowX: "hidden", background: C.ink }}>
      <style>{CSS}</style>
      <motion.div aria-hidden style={{ position: "fixed", inset: 0, backgroundColor: bg }} />
      <motion.div aria-hidden style={{ position: "fixed", inset: 0, pointerEvents: "none", opacity: glowO, background: "radial-gradient(90% 55% at 50% 112%, rgba(252,163,17,.38), rgba(252,163,17,0) 70%)" }} />

      <div style={{ position: "relative" }}>
        {/* nav */}
        <header style={{ position: "sticky", top: 0, zIndex: 30, height: 68, marginBottom: -68, display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 clamp(16px,4vw,40px)",
          ...(scrolled ? { background: "rgba(27,26,24,.82)", boxShadow: "0 1px 0 rgba(255,252,242,.1)" } : {}), transition: "background-color 200ms cubic-bezier(.23,1,.32,1)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <LogoMark reduce={reduce} />
            <span className="btl-serif" style={{ fontSize: 19, fontWeight: 700 }}>Beyond The Life</span>
          </div>
          <AuthButton size="sm" onClick={go} busy={busy} loading={loading} user={user} label="Sign in" />
        </header>

        {/* hero */}
        <section style={{ position: "relative", minHeight: "100svh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center", padding: "96px 20px 80px" }}>
          <div aria-hidden style={{ position: "absolute", inset: 0, WebkitMaskImage: "linear-gradient(to bottom,#000 72%,transparent)", maskImage: "linear-gradient(to bottom,#000 72%,transparent)" }}>
            <Orbs reduce={reduce} />
          </div>
          <motion.div style={{ y: heroY, opacity: heroO, position: "relative" }}>
            <h1 className="btl-serif" style={{ margin: 0, fontWeight: 700, fontSize: "clamp(52px,11vw,132px)", lineHeight: 0.98, letterSpacing: "-0.03em" }}>
              <Reveal text="Beyond" delay={0.15} reduce={reduce} /><br /><Reveal text="The Life" delay={0.5} reduce={reduce} />
            </h1>
            <motion.p {...fade(1.2)} style={{ margin: "26px auto 0", maxWidth: 460, fontSize: "clamp(15px,2vw,18px)", lineHeight: 1.6, opacity: 0.8 }}>
              One calm place for your goals, time, money and focus.
            </motion.p>
            <motion.div {...fade(1.4)} style={{ marginTop: 34, display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
              <AuthButton onClick={go} busy={busy} loading={loading} user={user} />
              <motion.button className="btl-btn btl-ghost" onClick={toFeatures} whileTap={{ scale: 0.97 }} transition={{ duration: 0.12, ease: EASE }} style={{ padding: "15px 26px", fontSize: 15 }}>
                See what's inside
              </motion.button>
            </motion.div>
            <p role="alert" style={{ minHeight: 20, margin: "14px 0 0", fontSize: 13, color: "#ffb4a2" }}>{err}</p>
          </motion.div>
          <div aria-hidden style={{ position: "absolute", bottom: 22, left: "50%", width: 2, height: 44, marginLeft: -1, borderRadius: 2, overflow: "hidden", background: "rgba(255,252,242,.18)" }}>
            <span className="btl-cue-dot" style={{ display: "block", width: 2, height: 16, background: C.amber, animation: "btl-cue 1.8s cubic-bezier(.77,0,.175,1) infinite" }} />
          </div>
        </section>

        {/* preview */}
        <section style={{ padding: "40px 20px 120px" }}>
          <div style={{ textAlign: "center", marginBottom: 36 }}>
            <h2 className="btl-serif" style={{ margin: 0, fontSize: "clamp(32px,5vw,52px)", fontWeight: 700, letterSpacing: "-0.02em" }}>Your day at a glance</h2>
            <p style={{ margin: "12px auto 0", maxWidth: 440, opacity: 0.7, lineHeight: 1.6 }}>Goals, water and focus sit together on one screen. Move your pointer over the card.</p>
          </div>
          <Peek reduce={reduce} />
        </section>

        {/* features */}
        <section id="btl-features" style={{ padding: "20px 20px 120px", maxWidth: 1120, margin: "0 auto" }}>
          <div style={{ textAlign: "center", marginBottom: 40 }}>
            <h2 className="btl-serif" style={{ margin: 0, fontSize: "clamp(32px,5vw,52px)", fontWeight: 700, letterSpacing: "-0.02em" }}>Six tools, one dashboard</h2>
            <p style={{ margin: "12px auto 0", maxWidth: 460, opacity: 0.7, lineHeight: 1.6 }}>Each one syncs to your account, so every device stays in step.</p>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(260px,1fr))", gap: 16 }}>
            {FEATURES.map(([Icon, title, text], i) => <Tile key={title} Icon={Icon} title={title} text={text} i={i} />)}
          </div>
        </section>

        {/* final call to action */}
        <section style={{ padding: "0 20px 80px" }}>
          <motion.div initial={{ opacity: 0, transform: "translateY(32px)" }} whileInView={{ opacity: 1, transform: "translateY(0px)" }} viewport={{ once: true, margin: "-10% 0px" }} transition={{ duration: 0.7, ease: EASE }}
            style={{ maxWidth: 720, margin: "0 auto", borderRadius: 32, padding: "48px 24px", textAlign: "center", ...glass(0.08) }}>
            <div style={{ display: "grid", placeItems: "center" }}><LogoMark size={84} reduce={reduce} /></div>
            <h2 className="btl-serif" style={{ margin: "18px 0 0", fontSize: "clamp(34px,6vw,56px)", fontWeight: 700, letterSpacing: "-0.02em" }}>Start with today</h2>
            <p style={{ margin: "12px auto 28px", maxWidth: 380, opacity: 0.75, lineHeight: 1.6 }}>Sign in with Google and your dashboard is ready.</p>
            <AuthButton onClick={go} busy={busy} loading={loading} user={user} />
            <p role="alert" style={{ minHeight: 20, margin: "14px 0 0", fontSize: 13, color: "#ffb4a2" }}>{err}</p>
          </motion.div>
        </section>

        <footer style={{ padding: "0 20px 40px", textAlign: "center", fontSize: 12, opacity: 0.5 }}>Beyond The Life</footer>
      </div>
    </div>
  );
}
