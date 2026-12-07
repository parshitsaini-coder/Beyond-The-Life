"use client";
/* BTL landing + login. Pure client component (static-export safe), no new deps.
   Own fixed scroll container because layout.jsx sets body{overflow:hidden}.
   No backdrop-filter / blur() anywhere (LG_CSS strips them) — glass = fill + rim + gradient. */
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  motion, AnimatePresence, useReducedMotion, useScroll, useSpring, useInView,
} from "framer-motion";
import { Target, CalendarClock, Droplets, Wallet, Dumbbell, BookOpen, BarChart3, Users, Check, LogOut } from "lucide-react";
import { useAuth, signInWithGoogle, signOutUser } from "@/lib/AuthContext";
import { useAnimOff } from "@/lib/animPrefs";

const T = {
  ink: "#16150f", char: "#252422", brown: "#403d39", cream: "#fffcf2",
  amber: "#fca311", sky: "#98c1d9", mist: "#c0d6df",
};
const FEATURES = [
  { icon: Target, label: "Goals", accent: "#ffb340", text: "Daily and extra goals with subtasks, streaks that burn, and a celebration when the day is done." },
  { icon: CalendarClock, label: "Daily Works", accent: "#ff7a7a", text: "Time table, calendar, focus timer and an analog clock you double-click to set an alarm." },
  { icon: Droplets, label: "Water", accent: "#4dd0ff", text: "A bottle that fills as you drink, with reminders and a hydration score." },
  { icon: Wallet, label: "Money", accent: "#3ddc97", text: "Log what you earn and spend, with categories, receipts, budgets and bills." },
  { icon: Dumbbell, label: "Fitness", accent: "#ff8a3d", text: "Guided workouts with get-ready and rest timers, plus 20 yoga poses." },
  { icon: BookOpen, label: "Life Story", accent: "#c58bff", text: "A private diary you can lock with a password and style with ten page themes." },
  { icon: BarChart3, label: "Analytics", accent: "#5eead4", text: "Life score, heatmap, weekday trends and a PDF report you can download." },
  { icon: Users, label: "Friends", accent: "#ff7ad9", text: "Invite a friend, see goals side by side, and chat in the VS screen." },
];

const CSS = `
.btl-l{position:fixed;inset:0;overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;background:${T.ink};color:${T.cream};font-family:Inter,system-ui,sans-serif;scroll-behavior:smooth;z-index:5}
.btl-l *{box-sizing:border-box}
.btl-l h1,.btl-l h2,.btl-l h3{font-family:Poppins,Inter,sans-serif;margin:0;letter-spacing:-.03em}
.btl-l a,.btl-l button{font-family:inherit}
.btl-l :focus-visible{outline:3px solid ${T.amber};outline-offset:3px}
.btl-glass{background:linear-gradient(135deg,rgba(255,255,255,.14),rgba(255,255,255,.04) 55%,rgba(255,255,255,.1));border:1px solid rgba(255,255,255,.16);box-shadow:inset 0 1px 0 rgba(255,255,255,.3),0 18px 40px rgba(0,0,0,.4);border-radius:24px}
.btl-btn{display:inline-flex;align-items:center;justify-content:center;gap:10px;border:0;border-radius:999px;padding:14px 24px;font-weight:700;font-size:15px;cursor:pointer;min-height:44px;transition:transform .2s,box-shadow .2s}
.btl-btn:hover{transform:translateY(-2px)}
.btl-amber{background:${T.amber};color:${T.ink};box-shadow:0 10px 30px rgba(252,163,17,.35)}
.btl-ghost{background:rgba(255,255,255,.08);color:${T.cream};box-shadow:inset 0 0 0 1px rgba(255,255,255,.22)}
.btl-wrap{max-width:1180px;margin:0 auto;padding:0 24px}
@keyframes btl-aurora{0%{transform:translate3d(-6%,-4%,0) scale(1)}50%{transform:translate3d(6%,5%,0) scale(1.12)}100%{transform:translate3d(-6%,-4%,0) scale(1)}}
@keyframes btl-spin{to{transform:rotate(360deg)}}
@keyframes btl-flick{0%,100%{transform:scale(1) rotate(-2deg)}50%{transform:scale(1.1,.95) rotate(3deg)}}
@keyframes btl-wave{to{transform:translateX(-50%)}}
@media (max-width:860px){.btl-hero{grid-template-columns:1fr!important;padding-top:110px!important}.btl-nav-links{display:none!important}.btl-steps{grid-template-columns:1fr!important}}
@media (prefers-reduced-motion:reduce){.btl-l *{animation:none!important;transition:none!important;scroll-behavior:auto!important}}
`;

function GoogleG() {
  return (
    <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5h-1.9V20H24v8h11.3c-1.6 4.6-6 8-11.3 8-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 7.9 3l5.7-5.7C34.6 6.1 29.6 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.7-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.6 15.9 18.9 13 24 13c3 0 5.8 1.1 7.9 3l5.7-5.7C34.6 6.1 29.6 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.5 0 10.4-1.9 14.3-5.1l-6.6-5.4C29.6 35.4 26.9 36.3 24 36.3c-5.2 0-9.6-3.3-11.2-7.9l-6.6 5.1C9.6 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H24v8h11.3c-.8 2.3-2.2 4.2-4.1 5.6l6.6 5.4C41.5 36.2 44 30.6 44 24c0-1.3-.1-2.7-.4-3.5z" />
    </svg>
  );
}

/* Brand mark from app/icon.svg: B draws itself, amber dot orbits in and snaps. */
function Logo({ size = 40, draw = false }) {
  const rm = useReducedMotion();
  const anim = draw && !rm;
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label="Beyond The Life">
      <circle cx="32" cy="32" r="30" fill={T.char} />
      <motion.path d="M20 46 V18 H34 A9 9 0 0 1 34 36 H20 M27 36 H36 A9 9 0 0 1 36 46 H20"
        stroke={T.cream} strokeWidth="5" fill="none" strokeLinecap="round" strokeLinejoin="round"
        initial={anim ? { pathLength: 0 } : false} animate={{ pathLength: 1 }} transition={{ duration: 1.1, ease: "easeInOut" }} />
      <motion.circle r="4" fill={T.amber} data-no-contrast
        initial={anim ? { cx: 8, cy: 56 } : false} animate={{ cx: 46, cy: 20 }}
        transition={{ delay: anim ? 0.9 : 0, type: "spring", stiffness: 140, damping: 12 }} />
    </svg>
  );
}

/* Signature motif: arrow flies in and hits the bullseye every ~6 s. */
function Bullseye({ still }) {
  const loop = { duration: 6, repeat: Infinity, times: [0, 0.3, 0.38, 1] };
  return (
    <svg viewBox="0 0 400 400" style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} aria-hidden="true" data-no-contrast>
      <g style={{ transformOrigin: "200px 200px", animation: still ? "none" : "btl-spin 60s linear infinite" }}>
        {[190, 150, 110, 70, 30].map((r, i) => (
          <circle key={r} cx="200" cy="200" r={r} fill="none" stroke={i % 2 ? T.amber : T.cream}
            strokeOpacity={i % 2 ? 0.5 : 0.14} strokeWidth="2" strokeDasharray={i === 0 ? "4 10" : undefined} />
        ))}
      </g>
      <circle cx="200" cy="200" r="9" fill={T.amber} />
      {!still && (
        <>
          <motion.circle cx="200" cy="200" r="12" fill="none" stroke={T.amber} strokeWidth="3"
            animate={{ scale: [0.4, 0.4, 4, 4], opacity: [0, 0, 0.8, 0] }} transition={{ ...loop, times: [0, 0.3, 0.34, 0.5] }}
            style={{ transformOrigin: "200px 200px" }} />
          <motion.g animate={{ x: [-260, -260, 0, 0], y: [-200, -200, 0, 0], opacity: [0, 1, 1, 0] }}
            transition={{ ...loop, times: [0, 0.02, 0.3, 1], ease: "easeIn" }}>
            <g transform="translate(200 200) rotate(45)">
              <rect x="-70" y="-1.5" width="62" height="3" rx="1.5" fill={T.cream} />
              <path d="M-76 -7 L-62 0 L-76 7 Z" fill={T.cream} opacity=".7" />
              <path d="M-8 -6 L8 0 L-8 6 L-4 0 Z" fill={T.amber} />
            </g>
          </motion.g>
        </>
      )}
    </svg>
  );
}

function Ring({ pct, color, label, still }) {
  const r = 26, c = 2 * Math.PI * r;
  return (
    <div style={{ textAlign: "center" }}>
      <svg width="68" height="68" viewBox="0 0 68 68" role="img" aria-label={`${label} ${pct}%`}>
        <circle cx="34" cy="34" r={r} fill="none" stroke="rgba(255,255,255,.12)" strokeWidth="6" />
        <motion.circle cx="34" cy="34" r={r} fill="none" stroke={color} strokeWidth="6" strokeLinecap="round"
          strokeDasharray={c} transform="rotate(-90 34 34)"
          initial={{ strokeDashoffset: still ? c * (1 - pct / 100) : c }}
          animate={{ strokeDashoffset: c * (1 - pct / 100) }} transition={{ duration: 1.6, delay: 0.8, ease: [0.22, 1, 0.36, 1] }} />
        <text x="34" y="39" textAnchor="middle" fontSize="15" fontWeight="800" fill={T.cream}>{pct}</text>
      </svg>
      <div style={{ fontSize: 11, opacity: 0.7 }}>{label}</div>
    </div>
  );
}

function HeroMock({ still }) {
  const ref = useRef(null);
  const [done, setDone] = useState(2);
  const tasks = ["Wake up at 5 AM", "Workout 30 min", "Read 20 pages", "Drink 3 L water", "Write today"];
  useEffect(() => {
    if (still) { setDone(tasks.length); return; }
    const id = setInterval(() => setDone((d) => (d >= tasks.length ? 0 : d + 1)), 1500);
    return () => clearInterval(id);
  }, [still]); // eslint-disable-line
  useEffect(() => {
    let tilt;
    if (still || !ref.current || window.matchMedia("(pointer: coarse)").matches) return;
    import("vanilla-tilt").then((m) => {
      const VT = m.default || m;
      if (ref.current) { VT.init(ref.current, { max: 8, speed: 500, glare: true, "max-glare": 0.2, perspective: 1000 }); tilt = ref.current.vanillaTilt; }
    }).catch(() => {});
    return () => { try { tilt && tilt.destroy(); } catch (e) {} };
  }, [still]);
  return (
    <div ref={ref} className="btl-glass" data-no-contrast style={{ padding: 20, position: "relative", width: "100%", maxWidth: 420, transformStyle: "preserve-3d" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
        <strong style={{ fontSize: 15 }}>Today</strong>
        <span style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, fontWeight: 700 }}>
          <svg width="18" height="22" viewBox="0 0 18 22" style={{ animation: still ? "none" : "btl-flick 1.2s ease-in-out infinite", transformOrigin: "50% 90%" }} aria-hidden="true">
            <path d="M9 1c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-4 3-6 1 1 1 2 2 2 0-3-1-5 1-8z" fill={T.amber} />
            <path d="M9 11c1 2 3 3 3 5a3 3 0 0 1-6 0c0-2 2-3 3-5z" fill="#ffe29a" />
          </svg>
          14 day streak
        </span>
      </div>
      <div style={{ display: "flex", justifyContent: "space-around", marginBottom: 16 }}>
        <Ring pct={82} color={T.amber} label="Daily" still={still} />
        <Ring pct={64} color={T.sky} label="Extra" still={still} />
        <Ring pct={91} color="#3ddc97" label="Overall" still={still} />
      </div>
      <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 8 }}>
        {tasks.map((t, i) => {
          const on = i < done;
          return (
            <li key={t} style={{ display: "flex", alignItems: "center", gap: 10, padding: "9px 12px", borderRadius: 12, background: on ? "rgba(61,220,151,.14)" : "rgba(255,255,255,.05)", transition: "background .3s", fontSize: 14 }}>
              <motion.span animate={{ scale: on ? [1, 1.35, 1] : 1 }} transition={{ duration: 0.35 }}
                style={{ width: 20, height: 20, borderRadius: 7, display: "grid", placeItems: "center", background: on ? "#3ddc97" : "transparent", border: on ? 0 : "2px solid rgba(255,255,255,.3)" }}>
                {on && <Check size={13} color={T.ink} strokeWidth={4} />}
              </motion.span>
              <span style={{ opacity: on ? 0.6 : 1, textDecoration: on ? "line-through" : "none" }}>{t}</span>
            </li>
          );
        })}
      </ul>
      <div style={{ marginTop: 14, borderRadius: 14, overflow: "hidden", background: "rgba(77,208,255,.1)", height: 54, position: "relative" }} aria-label="Water 70 percent">
        <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: "70%", background: "rgba(77,208,255,.28)" }} />
        <svg width="200%" height="22" viewBox="0 0 400 22" preserveAspectRatio="none" style={{ position: "absolute", left: 0, bottom: "62%", animation: still ? "none" : "btl-wave 5s linear infinite" }} aria-hidden="true">
          <path d="M0 11 Q25 0 50 11 T100 11 T150 11 T200 11 T250 11 T300 11 T350 11 T400 11 V22 H0Z" fill="rgba(77,208,255,.4)" />
        </svg>
        <span style={{ position: "absolute", left: 12, top: 8, fontSize: 13, fontWeight: 700 }}>2.1 / 3 L</span>
      </div>
    </div>
  );
}

function Count({ to, suffix = "", still }) {
  const ref = useRef(null);
  const seen = useInView(ref, { once: true, root: undefined });
  const [n, setN] = useState(still ? to : 0);
  useEffect(() => {
    if (!seen || still) return;
    let raf, t0;
    const step = (t) => { t0 = t0 || t; const p = Math.min(1, (t - t0) / 1400); setN(Math.round(to * (1 - Math.pow(1 - p, 3)))); if (p < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [seen, still, to]);
  return <span ref={ref}>{n}{suffix}</span>;
}

function LoginCard({ user, loading, onDone }) {
  const [state, setState] = useState("idle");
  const [msg, setMsg] = useState("");
  const router = useRouter();
  const go = async () => {
    if (state === "loading" || state === "ok") return;
    setState("loading"); setMsg("");
    try {
      await signInWithGoogle();
      setState("ok");
      setTimeout(() => router.replace("/dashboard"), 700);
    } catch (e) {
      const c = e && e.code;
      if (c === "auth/popup-closed-by-user" || c === "auth/cancelled-popup-request") { setState("idle"); return; }
      setState("error");
      setMsg(
        c === "auth/popup-blocked" ? "Your browser blocked the sign-in window. Allow pop-ups for this site and try again." :
        c === "auth/unauthorized-domain" ? "This domain is not authorised in Firebase yet. Add it under Authentication > Settings > Authorized domains." :
        c === "auth/network-request-failed" ? "No connection. Check your internet and try again." :
        "Sign-in did not complete. Try again. On the Android app, Google sign-in may need the native plugin."
      );
    }
  };
  const label = state === "loading" ? "Opening Google…" : state === "ok" ? "Signed in" : "Continue with Google";
  return (
    <div className="btl-glass" data-no-contrast style={{ padding: 32, width: "100%", maxWidth: 400, textAlign: "center" }}>
      <div style={{ display: "grid", placeItems: "center", marginBottom: 14 }}><Logo size={56} /></div>
      {user ? (
        <>
          <h3 style={{ fontSize: 24, marginBottom: 6 }}>Welcome back{user.displayName ? `, ${user.displayName.split(" ")[0]}` : ""}</h3>
          <p style={{ opacity: 0.7, fontSize: 14, margin: "0 0 20px" }}>Your goals and streaks are waiting.</p>
          <button className="btl-btn btl-amber" style={{ width: "100%" }} onClick={() => router.push("/dashboard")}>Open dashboard</button>
          <button className="btl-btn btl-ghost" style={{ width: "100%", marginTop: 10 }} onClick={signOutUser}><LogOut size={16} /> Sign out</button>
        </>
      ) : (
        <>
          <h3 style={{ fontSize: 24, marginBottom: 6 }}>Sign in to BTL</h3>
          <p style={{ opacity: 0.7, fontSize: 14, margin: "0 0 20px" }}>One tap. Your dashboard syncs on every device.</p>
          <motion.button className="btl-btn" disabled={loading} onClick={go} whileTap={{ scale: 0.97 }}
            animate={state === "error" ? { x: [0, -8, 8, -6, 6, 0] } : { x: 0 }} transition={{ duration: 0.4 }}
            style={{ width: "100%", background: "#fff", color: T.char, opacity: loading ? 0.6 : 1 }}>
            {state === "ok" ? <Check size={20} color="#1a9d5f" strokeWidth={3} /> : state === "loading" ?
              <span style={{ width: 18, height: 18, borderRadius: "50%", border: "3px solid #ddd", borderTopColor: T.amber, animation: "btl-spin .8s linear infinite" }} /> : <GoogleG />}
            {loading ? "Checking session…" : label}
          </motion.button>
          <div role="status" aria-live="polite">
            <AnimatePresence>
              {msg && (
                <motion.p initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}
                  style={{ margin: "14px 0 0", fontSize: 13, color: "#ffb4a8", overflow: "hidden" }}>{msg}</motion.p>
              )}
            </AnimatePresence>
          </div>
          <p style={{ margin: "18px 0 0", fontSize: 12, opacity: 0.55, lineHeight: 1.5 }}>
            We use your Google name, email and photo only to create your private dashboard. Email sign-in is not available yet.
          </p>
        </>
      )}
    </div>
  );
}

function Splash({ onEnd }) {
  useEffect(() => { const t = setTimeout(onEnd, 2300); return () => clearTimeout(t); }, [onEnd]);
  return (
    <motion.div role="dialog" aria-label="Loading" onClick={onEnd}
      initial={{ clipPath: "circle(150% at 50% 50%)" }} exit={{ clipPath: "circle(0% at 50% 50%)" }} transition={{ duration: 0.8, ease: [0.65, 0, 0.35, 1] }}
      style={{ position: "fixed", inset: 0, zIndex: 50, background: T.ink, display: "grid", placeItems: "center", cursor: "pointer" }}>
      <div style={{ textAlign: "center" }}>
        <Logo size={120} draw />
        <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.2, duration: 0.6 }}
          style={{ marginTop: 18, fontFamily: "Poppins,sans-serif", fontWeight: 800, fontSize: 22, letterSpacing: "-.02em", color: T.cream }}>Beyond The Life</motion.div>
      </div>
      <button onClick={onEnd} className="btl-btn btl-ghost" style={{ position: "absolute", bottom: 28, right: 24, padding: "8px 16px", fontSize: 13 }}>Skip</button>
    </motion.div>
  );
}

export default function LandingPage({ loginOnly = false }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const off = useAnimOff("all");
  const rm = useReducedMotion();
  const still = off || rm;
  const root = useRef(null);
  const [splash, setSplash] = useState(false);
  const { scrollYProgress } = useScroll({ container: root });
  const bar = useSpring(scrollYProgress, { stiffness: 120, damping: 24 });

  useEffect(() => {
    try {
      if (!still && !loginOnly && !sessionStorage.getItem("btl_intro_seen")) { setSplash(true); sessionStorage.setItem("btl_intro_seen", "1"); }
    } catch (e) {}
  }, [still, loginOnly]);
  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches || !!window.Capacitor;
    if (standalone && !loading && user) router.replace("/dashboard");
  }, [loading, user, router]);
  useEffect(() => { // login page: if already signed in, a visit to /login should go straight in
    if (loginOnly && !loading && user) router.replace("/dashboard");
  }, [loginOnly, loading, user, router]);

  const jump = (id) => (e) => { e.preventDefault(); const el = document.getElementById(id); if (el) el.scrollIntoView({ behavior: still ? "auto" : "smooth" }); if (id === "login") setTimeout(() => el && el.querySelector("button") && el.querySelector("button").focus({ preventScroll: true }), 600); };
  const headline = useMemo(() => "Live the life beyond the list.".split(" "), []);
  const cta = user
    ? <button className="btl-btn btl-amber" onClick={() => router.push("/dashboard")}>Open dashboard</button>
    : <button className="btl-btn btl-amber" onClick={jump("login")}><GoogleG /> Continue with Google</button>;

  return (
    <div ref={root} className="btl-l" data-no-contrast>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <AnimatePresence>{splash && <Splash onEnd={() => setSplash(false)} />}</AnimatePresence>
      <a href="#main" style={{ position: "absolute", left: -999, top: 8, background: T.amber, color: T.ink, padding: 10, borderRadius: 8, zIndex: 60 }} onFocus={(e) => (e.target.style.left = "8px")} onBlur={(e) => (e.target.style.left = "-999px")}>Skip to content</a>

      {/* aurora: radial gradients only, no blur */}
      <div aria-hidden="true" style={{ position: "fixed", inset: 0, pointerEvents: "none", overflow: "hidden", zIndex: 0 }}>
        <div style={{ position: "absolute", width: "70vmax", height: "70vmax", left: "-15%", top: "-25%", background: "radial-gradient(circle,rgba(252,163,17,.22),transparent 62%)", animation: still ? "none" : "btl-aurora 22s ease-in-out infinite" }} />
        <div style={{ position: "absolute", width: "60vmax", height: "60vmax", right: "-20%", top: "10%", background: "radial-gradient(circle,rgba(152,193,217,.2),transparent 62%)", animation: still ? "none" : "btl-aurora 28s ease-in-out infinite reverse" }} />
      </div>

      <header style={{ position: "sticky", top: 0, zIndex: 20, padding: "12px 0" }}>
        <div className="btl-wrap">
          <nav aria-label="Main" className="btl-glass" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "8px 10px 8px 16px", borderRadius: 999 }}>
            <a href="#top" onClick={jump("top")} style={{ display: "flex", alignItems: "center", gap: 10, color: T.cream, textDecoration: "none", fontWeight: 800, fontFamily: "Poppins" }}><Logo size={30} />BTL</a>
            {!loginOnly && (
              <div className="btl-nav-links" style={{ display: "flex", gap: 26, fontSize: 14 }}>
                <a href="#features" onClick={jump("features")} style={{ color: T.cream, opacity: 0.8, textDecoration: "none" }}>Features</a>
                <a href="#how" onClick={jump("how")} style={{ color: T.cream, opacity: 0.8, textDecoration: "none" }}>How it works</a>
              </div>
            )}
            {user
              ? <button className="btl-btn btl-amber" style={{ padding: "9px 18px" }} onClick={() => router.push("/dashboard")}>Open dashboard</button>
              : <a href="#login" onClick={jump("login")} className="btl-btn btl-amber" style={{ padding: "9px 18px", textDecoration: "none" }}>Log in</a>}
          </nav>
          <motion.div style={{ scaleX: bar, transformOrigin: "0 50%", height: 2, background: T.amber, margin: "6px 24px 0", borderRadius: 2 }} />
        </div>
      </header>

      <main id="main" style={{ position: "relative", zIndex: 1 }}>
        <section id="top" style={{ display: loginOnly ? "none" : "block" }}>
          <div className="btl-wrap btl-hero" style={{ display: "grid", gridTemplateColumns: "1.1fr .9fr", gap: 40, alignItems: "center", minHeight: "88vh", paddingTop: 40, paddingBottom: 60 }}>
            <div>
              <h1 style={{ fontSize: "clamp(44px,7.4vw,104px)", fontWeight: 800, lineHeight: 0.98 }} aria-label="Live the life beyond the list.">
                {headline.map((w, i) => (
                  <span key={i} style={{ display: "inline-block", overflow: "hidden", verticalAlign: "top", marginRight: "0.22em", paddingBottom: ".08em" }}>
                    <motion.span style={{ display: "inline-block" }} initial={still ? false : { y: "110%" }} animate={{ y: 0 }} transition={{ delay: (splash ? 2.2 : 0.1) + i * 0.09, duration: 0.8, ease: [0.22, 1, 0.36, 1] }}>{w}</motion.span>
                  </span>
                ))}
              </h1>
              <p style={{ fontSize: 18, lineHeight: 1.6, maxWidth: 520, opacity: 0.78, margin: "24px 0 30px" }}>
                Goals, habits, water, money, fitness and your life story in one dashboard that syncs on every device.
              </p>
              <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
                {loading ? <div style={{ width: 220, height: 48, borderRadius: 999, background: "rgba(255,255,255,.1)" }} /> : cta}
                <a href="#features" onClick={jump("features")} className="btl-btn btl-ghost" style={{ textDecoration: "none" }}>See what is inside</a>
              </div>
              <p style={{ fontSize: 13, opacity: 0.55, marginTop: 18 }}>Free. Works on web, as an installable app, and on Android.</p>
            </div>
            <div style={{ position: "relative", display: "grid", placeItems: "center", minHeight: 420 }}>
              <div style={{ position: "absolute", width: "min(560px,100%)", aspectRatio: "1", opacity: 0.9 }}><Bullseye still={still} /></div>
              <motion.div initial={still ? false : { opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: splash ? 2.6 : 0.5, duration: 0.9, ease: [0.22, 1, 0.36, 1] }} style={{ position: "relative", width: "100%", display: "grid", placeItems: "center" }}>
                <HeroMock still={still} />
              </motion.div>
            </div>
          </div>
        </section>

        <section id="features" style={{ background: T.cream, color: T.char, padding: "110px 0", display: loginOnly ? "none" : "block", borderRadius: "40px 40px 0 0" }} data-no-contrast>
          <div className="btl-wrap">
            <h2 style={{ fontSize: "clamp(32px,5vw,60px)", fontWeight: 800, maxWidth: 760, lineHeight: 1.05 }}>Eight parts of your life, one place to run them.</h2>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(250px,1fr))", gap: 16, marginTop: 48 }}>
              {FEATURES.map((f, i) => {
                const I = f.icon;
                return (
                  <motion.article key={f.label} initial={still ? false : { opacity: 0, y: 40 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, root, amount: 0.3 }}
                    transition={{ delay: (i % 4) * 0.08, duration: 0.6, ease: [0.22, 1, 0.36, 1] }} whileHover={still ? undefined : { y: -6 }}
                    style={{ padding: 24, borderRadius: 24, background: "#fff", boxShadow: `inset 0 0 0 1px ${f.accent}55, 0 14px 30px rgba(37,36,34,.08)`, minHeight: 210 }}>
                    <motion.div whileHover={still ? undefined : { rotate: [0, -10, 10, 0] }} style={{ width: 52, height: 52, borderRadius: 16, display: "grid", placeItems: "center", background: `${f.accent}30`, color: T.char, marginBottom: 18 }}>
                      <I size={26} color={f.accent === "#ffb340" ? "#b36b00" : T.char} strokeWidth={2.2} />
                    </motion.div>
                    <h3 style={{ fontSize: 20, marginBottom: 8 }}>{f.label}</h3>
                    <p style={{ margin: 0, fontSize: 15, lineHeight: 1.55, color: T.brown }}>{f.text}</p>
                  </motion.article>
                );
              })}
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))", gap: 20, marginTop: 70, textAlign: "center" }}>
              {[[9, "life areas"], [108, "exercise and yoga visuals"], [8, "theme presets"], [3, "platforms"]].map(([n, l]) => (
                <div key={l}><div style={{ fontFamily: "Poppins", fontWeight: 800, fontSize: 52, color: T.char }}><Count to={n} suffix={n === 108 ? "" : ""} still={still} /></div><div style={{ fontSize: 14, color: T.brown }}>{l}</div></div>
              ))}
            </div>
          </div>
        </section>

        <section id="how" style={{ background: T.cream, color: T.char, padding: "0 0 110px", display: loginOnly ? "none" : "block" }} data-no-contrast>
          <div className="btl-wrap btl-steps" style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 24 }}>
            {[["Sign in with Google", "No new password to remember."], ["Your dashboard loads", "Goals, timetable, water and money are ready to fill."], ["Everything syncs", "Open it on your phone or laptop and pick up where you stopped."]].map(([h, p], i) => (
              <motion.div key={h} initial={still ? false : { opacity: 0, x: -20 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true, root }} transition={{ delay: i * 0.15, duration: 0.6 }}
                style={{ borderLeft: `3px solid ${T.amber}`, paddingLeft: 18 }}>
                <h3 style={{ fontSize: 20, marginBottom: 6 }}>{h}</h3><p style={{ margin: 0, color: T.brown, lineHeight: 1.55 }}>{p}</p>
              </motion.div>
            ))}
          </div>
        </section>

        <section id="login" style={{ position: "relative", padding: loginOnly ? "12vh 0" : "120px 0", minHeight: loginOnly ? "90vh" : undefined, overflow: "hidden", display: "grid", placeItems: "center" }}>
          <div aria-hidden="true" style={{ position: "absolute", width: "min(900px,140vw)", aspectRatio: "1", opacity: 0.5 }}><Bullseye still={loginOnly ? true : still} /></div>
          <div style={{ position: "relative", width: "100%", display: "grid", placeItems: "center", padding: "0 20px" }}>
            <h2 style={{ fontSize: "clamp(30px,4.5vw,54px)", fontWeight: 800, textAlign: "center", marginBottom: 28, lineHeight: 1.05 }}>Welcome back to your life.</h2>
            <LoginCard user={user} loading={loading} />
          </div>
        </section>
      </main>

      <footer style={{ position: "relative", zIndex: 1, padding: "40px 0 60px", textAlign: "center", opacity: 0.6, fontSize: 13 }}>
        Beyond The Life. Built with care.
      </footer>
    </div>
  );
}
