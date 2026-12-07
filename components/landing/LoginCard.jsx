"use client";
import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { useAnimOff } from "@/lib/animPrefs";
import LoginWarp from "./LoginWarp";
import { WARP_CSS } from "./effectsCss";
import { LOGIN_CSS } from "./loginCss";
import { useRouter } from "next/navigation";
import { useAuth, signInWithGoogle, signOutUser } from "@/lib/AuthContext";

const ERR = {
  "auth/popup-blocked": "Your browser blocked the Google window. Allow pop-ups and try again.",
  "auth/unauthorized-domain": "This domain isn't authorised in Firebase yet.",
  "auth/network-request-failed": "No network connection. Check it and try again.",
};
const QUIET = ["auth/popup-closed-by-user", "auth/cancelled-popup-request"];

export function AuthCTA({ id }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [state, setState] = useState("idle");
  const [error, setError] = useState("");
  const busy = useRef(false);
  const attempt = useRef(0);
  const timer = useRef(null);
  const [warp, setWarp] = useState(null);
  const reduced = useReducedMotion();
  const off = useAnimOff("all");
  const still = reduced || off;
  useEffect(() => () => clearTimeout(timer.current), []);
  const cancel = () => { attempt.current++; busy.current = false; setWarp(null); setState("idle"); };

  const signIn = async (event) => {
    if (busy.current) return;
    busy.current = true; setError(""); setState("loading");
    const id = ++attempt.current;
    const box = event.currentTarget.getBoundingClientRect();
    const host = event.currentTarget.closest(".btl-landing");
    if (!still && host) setWarp({ host, origin: { x: box.left + box.width / 2, y: box.top + box.height / 2 } });
    router.prefetch("/dashboard");
    try {
      await signInWithGoogle(); // called straight from the click so the popup is not blocked
      setState("success");
      timer.current = setTimeout(() => router.replace("/dashboard"), still ? 0 : 1600);
    } catch (e) {
      if (id !== attempt.current) return;
      busy.current = false; setWarp(null); setState("idle");
      if (QUIET.includes(e?.code)) return;
      setError(window.Capacitor?.isNativePlatform?.()
        ? "Google sign-in doesn't work inside the Android app yet. Please use the website."
        : ERR[e?.code] || "Sign-in failed. Please try again.");
    }
  };

  if (loading) return <button className="btn" disabled>Checking your account…</button>;
  if (user && state === "idle") return (
    <div className="row">
      <button id={id} className="btn" onClick={() => router.push("/dashboard")}>Open dashboard</button>
      <button className="link" onClick={() => signOutUser().catch(() => setError("Sign out failed."))}>
        Sign out {user.displayName?.split(" ")[0]}
      </button>
    </div>
  );
  return (
    <div>
      <button id={id} className="btn" onClick={signIn} disabled={state !== "idle"} aria-busy={state === "loading"}>
        {state === "loading" ? <><i className="spin" />Signing in…</> : state === "success" ? "✓ Signed in" : <><b className="g">G</b>Continue with Google</>}
      </button>
      <AnimatePresence>
        {warp && <LoginWarp {...warp} done={state === "success"} name={user?.displayName?.split(" ")[0]} onCancel={cancel} />}
      </AnimatePresence>
      <p role="status" aria-live="polite" className={error ? "err" : ""}>{error}</p>
    </div>
  );
}

export default function LoginCard() {
  const reduced = useReducedMotion();
  const off = useAnimOff("all");
  const still = reduced || off;
  const tilt = useRef(null);
  useEffect(() => {
    const el = tilt.current;
    if (still || !window.matchMedia("(pointer:fine)").matches) return;
    let dead = false;
    import("vanilla-tilt").then(({ default: Tilt }) => { if (!dead) Tilt.init(el, { max: 5, speed: 800, glare: true, "max-glare": 0.12 }); });
    return () => { dead = true; el.vanillaTilt?.destroy(); };
  }, [still]);
  const spot = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--x", `${e.clientX - r.left}px`);
    e.currentTarget.style.setProperty("--y", `${e.clientY - r.top}px`);
  };
  return (
    <div className="login-box">
      <div ref={tilt} className="login-shell">
        <div className="card login" onPointerMove={spot}>
          <svg width="72" height="72" viewBox="0 0 64 64" aria-hidden="true">
            <circle cx="32" cy="32" r="31" fill="#16150f" />
            <motion.path d="M20 46V18H34A9 9 0 0 1 34 36H20M27 36H36A9 9 0 0 1 36 46H20" fill="none" stroke="#fffcf2" strokeWidth="5" strokeLinecap="round"
              initial={still ? false : { pathLength: 0 }} whileInView={{ pathLength: 1 }} viewport={{ once: true }} transition={{ duration: 1.4 }} />
            <motion.circle cx="50" cy="14" r="5" fill="#fca311" animate={still ? undefined : { scale: [1, 1.4, 1] }} transition={{ repeat: Infinity, duration: 2 }} />
          </svg>
          <h2>Welcome back to your life.</h2>
          <p>One tap and your day is ready.</p>
          <AuthCTA id="google-login" />
          <div className="chips"><span>Free</span><span>Cloud sync</span><span>Private dashboard</span></div>
          <small>We only use your Google name, email and photo to create your private dashboard.</small>
          <small>More sign-in options coming soon.</small>
        </div>
      </div>
    </div>
  );
}

export const BASE_CSS = WARP_CSS + `
.btl-landing{position:fixed;inset:0;overflow:hidden auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;background:#252422;color:#fffcf2;font-family:Inter,system-ui,sans-serif;line-height:1.6;scroll-behavior:smooth}
.btl-landing *{box-sizing:border-box}
.btl-landing h1,.btl-landing h2,.btl-landing h3{font-family:Poppins,sans-serif;line-height:1.08;letter-spacing:-.03em;margin:0 0 16px}
.btl-landing .btn{min-height:48px;display:inline-flex;align-items:center;justify-content:center;gap:10px;padding:12px 24px;border:0;border-radius:999px;background:#fca311;color:#252422;font:700 16px Poppins,sans-serif;cursor:pointer;transition:transform .2s}
.btl-landing .btn:hover{transform:translateY(-2px)}.btl-landing .btn:active{transform:scale(.97)}
.btl-landing .btn:disabled{opacity:.7;cursor:wait}
.btl-landing :focus-visible{outline:3px solid #fca311;outline-offset:3px}
.btl-landing .link{min-height:44px;background:none;border:0;color:inherit;font:inherit;text-decoration:underline;cursor:pointer}
.btl-landing .row{display:flex;flex-wrap:wrap;gap:16px;align-items:center}
.btl-landing .g{font-size:20px}
.btl-landing .spin{width:16px;height:16px;border:2px solid #252422;border-top-color:transparent;border-radius:50%;animation:spin .8s linear infinite}
.btl-landing .err{color:#ffc2b8;animation:shake .35s}
.btl-landing .card{border-radius:28px;padding:32px;background:linear-gradient(150deg,rgba(255,252,242,.14),rgba(255,252,242,.05));box-shadow:inset 0 1px 0 rgba(255,252,242,.35),0 20px 50px rgba(0,0,0,.3)}
.btl-landing .login{max-width:420px;margin:auto;text-align:center}
.btl-landing .login .row{justify-content:center}
.btl-landing small{display:block;margin-top:12px;color:#d9d4c7}
@keyframes spin{to{transform:rotate(360deg)}}
@keyframes shake{25%{transform:translateX(-6px)}75%{transform:translateX(6px)}}
@media(prefers-reduced-motion:reduce){.btl-landing,.btl-landing *{animation:none!important;transition:none!important;scroll-behavior:auto!important}}
` + LOGIN_CSS;
