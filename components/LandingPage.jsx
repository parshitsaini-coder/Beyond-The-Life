"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  motion, useScroll, useSpring, useInView, useReducedMotion,
  useMotionValue, useTransform, animate,
} from "framer-motion";
import {
  Target, Droplets, Wallet, CalendarCheck, BarChart3, Users, Sparkles,
  ArrowRight, LogIn, Zap, ShieldCheck, Smartphone,
} from "lucide-react";
import { useAuth } from "@/lib/AuthContext";

const C = { bg: "#0d0c0b", ink: "#fffcf2", mute: "#a8a294", card: "#1a1917", accent: "#fca311", blue: "#98c1d9" };
const EASE = [0.23, 1, 0.32, 1]; // strong ease-out (animate skill token)

const CSS = `
.btl-l{background:${C.bg};color:${C.ink};min-height:100vh;overflow-x:hidden;position:relative;font-family:Inter,-apple-system,"Segoe UI",system-ui,sans-serif}
.btl-l *{box-sizing:border-box}
.btl-grad{background:linear-gradient(110deg,#fca311,#ffe3a3 35%,#98c1d9 70%,#fca311);background-size:250% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;animation:btl-shim 6s linear infinite}
.btl-glass{background:rgba(255,252,242,.05);border:1px solid rgba(255,252,242,.1);backdrop-filter:blur(18px) saturate(1.4);-webkit-backdrop-filter:blur(18px) saturate(1.4)}
.btl-spot{position:fixed;inset:0;pointer-events:none;z-index:1;background:radial-gradient(520px circle at var(--mx,50%) var(--my,30%),rgba(252,163,17,.09),transparent 60%)}
.btl-orb{position:absolute;border-radius:50%;filter:blur(90px);opacity:.5;animation:btl-drift 18s ease-in-out infinite alternate}
.btl-ring{transform-origin:50% 50%;animation:btl-spin 14s linear infinite}
.btl-ring.r2{animation-duration:22s;animation-direction:reverse}
.btl-float{animation:btl-float 5s ease-in-out infinite}
.btl-marq{display:flex;gap:14px;width:max-content;animation:btl-marq 38s linear infinite}
.btl-marq:hover{animation-play-state:paused}
.btl-btn{display:inline-flex;align-items:center;gap:8px;padding:14px 26px;border-radius:999px;font-weight:800;font-size:15px;cursor:pointer;text-decoration:none;border:0;transition:transform .16s cubic-bezier(.23,1,.32,1)}
.btl-btn:active{transform:scale(.97)}
.btl-pri{background:linear-gradient(135deg,#fca311,#ffc457);color:#1b1608;box-shadow:0 10px 40px -8px rgba(252,163,17,.6)}
.btl-sec{background:rgba(255,252,242,.06);color:${C.ink};border:1px solid rgba(255,252,242,.18)}
.btl-card{border-radius:24px;padding:26px;position:relative;overflow:hidden;transform-style:preserve-3d}
.btl-card::before{content:"";position:absolute;inset:0;background:radial-gradient(300px circle at var(--cx,50%) var(--cy,0%),rgba(252,163,17,.16),transparent 60%);opacity:0;transition:opacity .3s}
@media (hover:hover){.btl-card:hover::before{opacity:1}}
@keyframes btl-shim{to{background-position:-250% 0}}
@keyframes btl-spin{to{transform:rotate(360deg)}}
@keyframes btl-float{50%{transform:translateY(-12px)}}
@keyframes btl-drift{to{transform:translate(70px,-50px) scale(1.2)}}
@keyframes btl-marq{to{transform:translateX(-50%)}}
@media (prefers-reduced-motion:reduce){.btl-l *{animation:none!important}}
`;

/* ---------- Animated logo (self-drawing SVG, orbiting rings, pulsing core) ---------- */
function Logo({ size = 44 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-label="BTL logo">
      <defs>
        <linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fca311" /><stop offset="1" stopColor="#98c1d9" /></linearGradient>
      </defs>
      <g className="btl-ring"><circle cx="50" cy="50" r="44" fill="none" stroke="url(#lg)" strokeWidth="2.5" strokeDasharray="70 40 20 60" strokeLinecap="round" /><circle cx="50" cy="6" r="4" fill="#fca311" /></g>
      <g className="btl-ring r2"><circle cx="50" cy="50" r="33" fill="none" stroke="#98c1d9" strokeOpacity=".6" strokeWidth="1.5" strokeDasharray="4 8" /><circle cx="50" cy="83" r="3" fill="#98c1d9" /></g>
      <motion.path d="M34 30 V70 H50 Q62 70 62 60 Q62 51 50 50 Q60 49 60 40 Q60 30 50 30 Z" fill="none" stroke="url(#lg)" strokeWidth="5" strokeLinejoin="round"
        initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.8, ease: EASE, delay: 0.2 }} />
      <motion.circle cx="50" cy="50" r="3" fill="#fffcf2" animate={{ scale: [1, 1.8, 1], opacity: [1, .4, 1] }} transition={{ duration: 2.4, repeat: Infinity }} />
    </svg>
  );
}

/* ---------- Particle constellation background (canvas, pauses when hidden) ---------- */
function Particles() {
  const ref = useRef(null);
  const reduce = useReducedMotion();
  useEffect(() => {
    const cv = ref.current; if (!cv) return;
    const ctx = cv.getContext("2d"); let raf, w, h, vis = true;
    const m = { x: -999, y: -999 };
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const resize = () => { w = cv.clientWidth; h = cv.clientHeight; cv.width = w * dpr; cv.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
    resize();
    const N = w < 700 ? 38 : 80;
    const P = Array.from({ length: N }, () => ({ x: Math.random() * w, y: Math.random() * h, vx: (Math.random() - .5) * .35, vy: (Math.random() - .5) * .35 }));
    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      for (const p of P) {
        const dx = m.x - p.x, dy = m.y - p.y, d = Math.hypot(dx, dy);
        if (d < 160) { p.vx += dx / d * .012; p.vy += dy / d * .012; }
        p.vx *= .995; p.vy *= .995; p.x += p.vx; p.y += p.vy;
        if (p.x < 0 || p.x > w) p.vx *= -1; if (p.y < 0 || p.y > h) p.vy *= -1;
        ctx.fillStyle = "rgba(252,163,17,.8)"; ctx.beginPath(); ctx.arc(p.x, p.y, 1.6, 0, 6.3); ctx.fill();
      }
      for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
        const d = Math.hypot(P[i].x - P[j].x, P[i].y - P[j].y);
        if (d < 120) { ctx.strokeStyle = `rgba(152,193,217,${(1 - d / 120) * .28})`; ctx.beginPath(); ctx.moveTo(P[i].x, P[i].y); ctx.lineTo(P[j].x, P[j].y); ctx.stroke(); }
      }
      if (!reduce && vis) raf = requestAnimationFrame(draw);
    };
    draw();
    const mv = (e) => { const r = cv.getBoundingClientRect(); m.x = e.clientX - r.left; m.y = e.clientY - r.top; };
    const io = new IntersectionObserver(([e]) => { vis = e.isIntersecting; if (vis && !reduce) { cancelAnimationFrame(raf); draw(); } });
    io.observe(cv); window.addEventListener("pointermove", mv); window.addEventListener("resize", resize);
    return () => { cancelAnimationFrame(raf); io.disconnect(); window.removeEventListener("pointermove", mv); window.removeEventListener("resize", resize); };
  }, [reduce]);
  return <canvas ref={ref} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", opacity: .85 }} />;
}

/* ---------- Magnetic wrapper (spring, follows pointer, snaps back) ---------- */
function Magnetic({ children }) {
  const x = useMotionValue(0), y = useMotionValue(0);
  const sx = useSpring(x, { stiffness: 220, damping: 16 }), sy = useSpring(y, { stiffness: 220, damping: 16 });
  const move = (e) => { const r = e.currentTarget.getBoundingClientRect(); x.set((e.clientX - r.left - r.width / 2) * .25); y.set((e.clientY - r.top - r.height / 2) * .35); };
  return <motion.div style={{ x: sx, y: sy, display: "inline-block" }} onPointerMove={move} onPointerLeave={() => { x.set(0); y.set(0); }}>{children}</motion.div>;
}

/* ---------- Count-up number ---------- */
function Count({ to, suffix = "" }) {
  const ref = useRef(null), inView = useInView(ref, { once: true, margin: "-60px" });
  const [v, setV] = useState(0);
  useEffect(() => { if (inView) { const c = animate(0, to, { duration: 1.8, ease: EASE, onUpdate: (n) => setV(Math.round(n)) }); return () => c.stop(); } }, [inView, to]);
  return <span ref={ref}>{v.toLocaleString()}{suffix}</span>;
}

/* ---------- Animated icon: float idle + personality on hover ---------- */
const ICON_HOVER = {
  target: { rotate: [0, -20, 20, 0], scale: 1.2 }, drop: { y: [0, 6, -4, 0], scale: 1.15 },
  wallet: { rotate: [0, -10, 8, 0], y: -3 }, cal: { scale: [1, 1.25, 1] },
  chart: { scaleY: [1, 1.3, 1] }, users: { x: [0, -4, 4, 0], scale: 1.12 },
};
function AIcon({ I, k }) {
  return (
    <motion.span whileHover={ICON_HOVER[k]} transition={{ duration: .6, ease: EASE }} style={{ display: "inline-flex", width: 52, height: 52, borderRadius: 16, alignItems: "center", justifyContent: "center", background: "linear-gradient(135deg,rgba(252,163,17,.25),rgba(152,193,217,.18))", border: "1px solid rgba(252,163,17,.35)" }}>
      <I size={24} color={C.accent} />
    </motion.span>
  );
}

const FEATURES = [
  { k: "target", I: Target, t: "Goals Hub", d: "Break big dreams into milestones with progress rings that actually feel alive." },
  { k: "drop", I: Droplets, t: "Water Reminder", d: "Liquid-wave hydration tracking with smart reminders and custom sounds." },
  { k: "wallet", I: Wallet, t: "Money Pro", d: "Income, spends and budgets in one calm, glassy money view." },
  { k: "cal", I: CalendarCheck, t: "Daily Hub", d: "Time-table, habits and yoga/fitness routines planned for every day." },
  { k: "chart", I: BarChart3, t: "Analytics", d: "Beautiful charts that turn your streaks into insight." },
  { k: "users", I: Users, t: "Friends & Celebrations", d: "Share wins with friends and celebrate every milestone together." },
];
const MODS = ["Goals", "Water", "Money", "Daily Hub", "Analytics", "Life Story", "Friends", "Focus Mode", "Yoga", "Fitness", "Time-table", "PWA"];

function FeatureCard({ f, i }) {
  const ref = useRef(null);
  useEffect(() => { // vanilla-tilt (lightweight-3d-effects skill), desktop only
    let t; if (matchMedia("(hover:hover)").matches && ref.current) import("vanilla-tilt").then((m) => { if (ref.current) { m.default.init(ref.current, { max: 8, speed: 500, glare: false, scale: 1.02 }); t = ref.current; } });
    return () => t?.vanillaTilt?.destroy();
  }, []);
  const spot = (e) => { const r = e.currentTarget.getBoundingClientRect(); e.currentTarget.style.setProperty("--cx", e.clientX - r.left + "px"); e.currentTarget.style.setProperty("--cy", e.clientY - r.top + "px"); };
  return (
    <motion.div initial={{ opacity: 0, y: 40 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-80px" }} transition={{ duration: .7, ease: EASE, delay: (i % 3) * .08 }}>
      <div ref={ref} className="btl-card btl-glass" onPointerMove={spot}>
        <AIcon I={f.I} k={f.k} />
        <h3 style={{ fontSize: 20, fontWeight: 800, margin: "18px 0 8px" }}>{f.t}</h3>
        <p style={{ color: C.mute, fontSize: 14.5, lineHeight: 1.6, margin: 0 }}>{f.d}</p>
      </div>
    </motion.div>
  );
}

/* ---------- Hero dashboard preview ---------- */
function Preview() {
  const R = 46, L = 2 * Math.PI * R;
  return (
    <div className="btl-float" style={{ perspective: 1200 }}>
      <motion.div initial={{ opacity: 0, rotateX: 18, y: 60 }} animate={{ opacity: 1, rotateX: 0, y: 0 }} transition={{ duration: 1.1, ease: EASE, delay: .7 }}
        className="btl-glass" style={{ borderRadius: 28, padding: 22, width: "min(460px,100%)", margin: "0 auto", boxShadow: "0 40px 100px -30px rgba(252,163,17,.35)" }}>
        <div style={{ display: "flex", gap: 6, marginBottom: 16 }}>{["#ff5f57", "#febc2e", "#28c840"].map((c) => <i key={c} style={{ width: 10, height: 10, borderRadius: 9, background: c }} />)}</div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
          <div style={{ background: "rgba(0,0,0,.3)", borderRadius: 18, padding: 14, textAlign: "center" }}>
            <svg width="110" height="110" viewBox="0 0 110 110"><circle cx="55" cy="55" r={R} fill="none" stroke="rgba(255,252,242,.1)" strokeWidth="9" />
              <motion.circle cx="55" cy="55" r={R} fill="none" stroke={C.accent} strokeWidth="9" strokeLinecap="round" strokeDasharray={L} transform="rotate(-90 55 55)"
                initial={{ strokeDashoffset: L }} animate={{ strokeDashoffset: L * .22 }} transition={{ duration: 2, ease: EASE, delay: 1.2 }} />
              <text x="55" y="61" textAnchor="middle" fill={C.ink} fontSize="20" fontWeight="800">78%</text></svg>
            <div style={{ fontSize: 12, color: C.mute }}>Goal progress</div>
          </div>
          <div style={{ background: "rgba(0,0,0,.3)", borderRadius: 18, padding: 14, display: "flex", alignItems: "flex-end", gap: 7, height: 152 }}>
            {[40, 65, 50, 85, 60, 95, 75].map((h, i) => <motion.div key={i} initial={{ height: 0 }} animate={{ height: h + "%" }} transition={{ duration: .9, ease: EASE, delay: 1.3 + i * .07 }} style={{ flex: 1, borderRadius: 6, background: `linear-gradient(${C.accent},${C.blue})` }} />)}
          </div>
          <div style={{ gridColumn: "1/3", background: "rgba(0,0,0,.3)", borderRadius: 18, padding: 14, overflow: "hidden", position: "relative", height: 74 }}>
            <div style={{ fontSize: 12, color: C.mute, position: "relative", zIndex: 2 }}>💧 Water today <b style={{ color: C.ink }}>1.8 / 2.5 L</b></div>
            <svg viewBox="0 0 400 40" preserveAspectRatio="none" style={{ position: "absolute", left: 0, bottom: 0, width: "200%", height: 40 }}>
              <motion.path d="M0 20 Q50 0 100 20 T200 20 T300 20 T400 20 V40 H0Z" fill="rgba(152,193,217,.55)" animate={{ x: [0, -200] }} transition={{ duration: 5, ease: "linear", repeat: Infinity }} />
            </svg>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

export default function LandingPage() {
  const { user } = useAuth();
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const bar = useSpring(scrollYProgress, { stiffness: 140, damping: 24 });
  const heroRef = useRef(null);
  const { scrollYProgress: hp } = useScroll({ target: heroRef, offset: ["start start", "end start"] });
  const heroY = useTransform(hp, [0, 1], [0, reduce ? 0 : 120]);
  const heroO = useTransform(hp, [0, .8], [1, 0]);

  useEffect(() => {
    if (!matchMedia("(pointer:fine)").matches) return;
    const el = document.documentElement;
    const mv = (e) => { el.style.setProperty("--mx", e.clientX + "px"); el.style.setProperty("--my", e.clientY + "px"); };
    window.addEventListener("pointermove", mv, { passive: true });
    return () => window.removeEventListener("pointermove", mv);
  }, []);

  const cta = user ? { href: "/dashboard", label: "Open Dashboard", I: ArrowRight } : { href: "/login", label: "Login / Get Started", I: LogIn };
  const words = "Design your life, beautifully.".split(" ");

  return (
    <div className="btl-l">
      <style>{CSS}</style>
      <motion.div style={{ scaleX: bar, transformOrigin: "0 50%", position: "fixed", top: 0, left: 0, right: 0, height: 3, zIndex: 100, background: `linear-gradient(90deg,${C.accent},${C.blue})` }} />
      <div className="btl-spot" />

      {/* NAV */}
      <motion.nav initial={{ y: -80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: .8, ease: EASE }}
        className="btl-glass" style={{ position: "fixed", top: 14, left: "50%", translate: "-50% 0", zIndex: 90, width: "min(1080px,calc(100% - 24px))", borderRadius: 999, padding: "8px 10px 8px 16px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, fontWeight: 900 }}><Logo size={36} /><span>Beyond The Life</span></div>
        <div style={{ display: "flex", gap: 8 }}>
          {!user && <Link href="/login" className="btl-btn btl-sec" style={{ padding: "10px 18px", fontSize: 14 }}>Login</Link>}
          <Link href={cta.href} className="btl-btn btl-pri" style={{ padding: "10px 18px", fontSize: 14 }}>{user ? "Dashboard" : "Get Started"}</Link>
        </div>
      </motion.nav>

      {/* HERO */}
      <section ref={heroRef} style={{ position: "relative", minHeight: "100vh", display: "flex", alignItems: "center", padding: "110px 20px 60px", overflow: "hidden" }}>
        <div className="btl-orb" style={{ width: 460, height: 460, background: C.accent, top: -80, left: -100 }} />
        <div className="btl-orb" style={{ width: 520, height: 520, background: C.blue, bottom: -160, right: -120, animationDelay: "-6s" }} />
        <Particles />
        <motion.div style={{ y: heroY, opacity: heroO, position: "relative", zIndex: 2, maxWidth: 1180, margin: "0 auto", width: "100%", display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(320px,1fr))", gap: 48, alignItems: "center" }}>
          <div>
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .7, ease: EASE, delay: .1 }} className="btl-glass" style={{ display: "inline-flex", gap: 8, alignItems: "center", padding: "7px 14px", borderRadius: 999, fontSize: 13, fontWeight: 700, color: C.accent }}>
              <Sparkles size={15} /> Your personal life-goals dashboard
            </motion.div>
            <h1 style={{ fontSize: "clamp(40px,7vw,78px)", lineHeight: 1.04, fontWeight: 900, letterSpacing: "-.03em", margin: "22px 0" }}>
              {words.map((w, i) => (
                <span key={i} style={{ display: "inline-block", overflow: "hidden", verticalAlign: "top", paddingBottom: 6, marginRight: ".25em" }}>
                  <motion.span className={i > 1 ? "btl-grad" : ""} style={{ display: "inline-block" }} initial={{ y: "110%", rotate: 6 }} animate={{ y: 0, rotate: 0 }} transition={{ duration: .9, ease: EASE, delay: .25 + i * .09 }}>{w}</motion.span>
                </span>
              ))}
            </h1>
            <motion.p initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .8, ease: EASE, delay: .8 }} style={{ color: C.mute, fontSize: 18, lineHeight: 1.65, maxWidth: 520, margin: "0 0 32px" }}>
              Goals, water, money, daily habits aur life story — sab kuch ek hi smooth, animated jagah par. Login karo aur apni life ko next level par le jao.
            </motion.p>
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .8, ease: EASE, delay: 1 }} style={{ display: "flex", gap: 14, flexWrap: "wrap" }}>
              <Magnetic><Link href={cta.href} className="btl-btn btl-pri"><cta.I size={18} />{cta.label}</Link></Magnetic>
              <Magnetic><a href="#features" className="btl-btn btl-sec"><Zap size={18} />Explore features</a></Magnetic>
            </motion.div>
            <div style={{ display: "flex", gap: 18, marginTop: 28, color: C.mute, fontSize: 13, flexWrap: "wrap" }}>
              <span style={{ display: "flex", gap: 6, alignItems: "center" }}><ShieldCheck size={15} color={C.accent} />Secure Google login</span>
              <span style={{ display: "flex", gap: 6, alignItems: "center" }}><Smartphone size={15} color={C.accent} />Installable PWA</span>
            </div>
          </div>
          <Preview />
        </motion.div>
      </section>

      {/* MARQUEE */}
      <div style={{ overflow: "hidden", padding: "26px 0", borderBlock: "1px solid rgba(255,252,242,.08)", position: "relative", zIndex: 2 }}>
        <div className="btl-marq">{[...MODS, ...MODS].map((m, i) => <span key={i} className="btl-glass" style={{ padding: "10px 22px", borderRadius: 999, fontWeight: 700, fontSize: 14, whiteSpace: "nowrap" }}>✦ {m}</span>)}</div>
      </div>

      {/* FEATURES */}
      <section id="features" style={{ position: "relative", zIndex: 2, maxWidth: 1180, margin: "0 auto", padding: "110px 20px 40px" }}>
        <motion.div initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: .8, ease: EASE }} style={{ textAlign: "center", marginBottom: 54 }}>
          <h2 style={{ fontSize: "clamp(32px,5vw,54px)", fontWeight: 900, letterSpacing: "-.02em", margin: 0 }}>Sab kuch, <span className="btl-grad">ek jagah.</span></h2>
          <p style={{ color: C.mute, marginTop: 12, fontSize: 17 }}>Har module smooth, glassy aur fast.</p>
        </motion.div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(290px,1fr))", gap: 20, perspective: 1000 }}>{FEATURES.map((f, i) => <FeatureCard key={f.t} f={f} i={i} />)}</div>
      </section>

      {/* STATS */}
      <section style={{ position: "relative", zIndex: 2, maxWidth: 1000, margin: "0 auto", padding: "80px 20px", display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))", gap: 20, textAlign: "center" }}>
        {[[12, "+", "Powerful modules"], [60, "+", "Yoga & fitness moves"], [7, "", "Alarm sounds"], [100, "%", "Free to start"]].map(([n, s, l]) => (
          <div key={l}><div className="btl-grad" style={{ fontSize: 54, fontWeight: 900 }}><Count to={n} suffix={s} /></div><div style={{ color: C.mute, fontSize: 14 }}>{l}</div></div>
        ))}
      </section>

      {/* FINAL CTA */}
      <section style={{ position: "relative", zIndex: 2, padding: "40px 20px 110px" }}>
        <motion.div initial={{ opacity: 0, scale: .94, y: 40 }} whileInView={{ opacity: 1, scale: 1, y: 0 }} viewport={{ once: true, margin: "-80px" }} transition={{ duration: .9, ease: EASE }}
          className="btl-glass" style={{ maxWidth: 820, margin: "0 auto", borderRadius: 36, padding: "56px 28px", textAlign: "center", position: "relative", overflow: "hidden" }}>
          <div className="btl-orb" style={{ width: 300, height: 300, background: C.accent, top: -140, left: "30%", opacity: .35 }} />
          <div style={{ position: "relative", display: "grid", justifyItems: "center", gap: 18 }}>
            <Logo size={84} />
            <h2 style={{ fontSize: "clamp(28px,4.5vw,46px)", fontWeight: 900, margin: 0 }}>Ready to go <span className="btl-grad">beyond?</span></h2>
            <p style={{ color: C.mute, margin: 0, maxWidth: 460 }}>Ek click me Google se login karo aur apna dashboard sync karo — har device par.</p>
            <Magnetic><Link href={cta.href} className="btl-btn btl-pri"><cta.I size={18} />{cta.label}</Link></Magnetic>
          </div>
        </motion.div>
      </section>

      <footer style={{ position: "relative", zIndex: 2, textAlign: "center", color: C.mute, fontSize: 13, padding: "0 20px 36px" }}>© {new Date().getFullYear()} Beyond The Life · Made with ♥</footer>
    </div>
  );
}
