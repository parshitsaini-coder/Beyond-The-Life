"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Check, LogOut } from "lucide-react";
import { useAuth, signInWithGoogle, signOutUser } from "@/lib/AuthContext";
import { BTLLogo, GoogleG } from "./icons";
import { T } from "./tokens";

const IGNORE = ["auth/popup-closed-by-user", "auth/cancelled-popup-request"];
function friendly(e) {
  switch (e?.code) {
    case "auth/popup-blocked": return "Your browser blocked the sign-in pop-up. Allow pop-ups for this site and try again.";
    case "auth/unauthorized-domain": return "This domain isn't authorised in Firebase yet.";
    case "auth/network-request-failed": return "Network problem. Check your connection and try again.";
    default: return "Sign-in didn't work this time. Please try again.";
  }
}

export default function LoginCard({ compact = false, buttonRef }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [state, setState] = useState("idle"); // idle | loading | success | error
  const [msg, setMsg] = useState("");
  const busy = useRef(false);

  const go = () => router.replace("/dashboard");
  const onSignIn = async () => {
    if (busy.current) return;
    busy.current = true; setState("loading"); setMsg("");
    try {
      await signInWithGoogle();
      setState("success");
      setTimeout(go, 700);
    } catch (e) {
      busy.current = false;
      if (IGNORE.includes(e?.code)) { setState("idle"); return; }
      setMsg(friendly(e)); setState("error");
    }
  };

  const glass = {
    background: "linear-gradient(160deg,rgba(255,252,242,.14),rgba(255,252,242,.05))",
    boxShadow: "inset 0 1px 0 rgba(255,255,255,.35), inset 0 0 0 1px rgba(255,252,242,.18), 0 30px 70px rgba(0,0,0,.45)",
  };

  return (
    <div data-no-contrast style={{ width: "100%", maxWidth: 400, borderRadius: 28, padding: compact ? 28 : 36, textAlign: "center", color: T.cream, ...glass }}>
      <div style={{ display: "flex", justifyContent: "center", marginBottom: 14 }}><BTLLogo size={56} /></div>
      <h2 style={{ fontSize: 28, lineHeight: 1.1 }}>Welcome back to <span className="serif hl">your life.</span></h2>
      <p style={{ color: "rgba(255,252,242,.72)", fontSize: 14, margin: "10px 0 24px" }}>Sign in to sync your goals, habits and story everywhere.</p>

      {loading ? (
        <div aria-hidden style={{ height: 48, borderRadius: 999, background: "rgba(255,252,242,.12)" }} />
      ) : user ? (
        <div>
          <button className="btn btn-primary" style={{ width: "100%" }} onClick={go}>Open Dashboard →</button>
          <div style={{ marginTop: 14, fontSize: 13, color: "rgba(255,252,242,.72)", display: "flex", gap: 10, justifyContent: "center", alignItems: "center" }}>
            {user.photoURL && <img src={user.photoURL} alt="" width="24" height="24" referrerPolicy="no-referrer" style={{ borderRadius: "50%" }} />}
            {(user.displayName || "").split(" ")[0] || "Signed in"}
            <button className="bar-btn" onClick={signOutUser} aria-label="Sign out" style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13 }}><LogOut size={14} /> Sign out</button>
          </div>
        </div>
      ) : (
        <motion.button
          ref={buttonRef} id="btl-google-btn" className="btn btn-primary" style={{ width: "100%", background: "#fffcf2", color: "#252422", position: "relative", overflow: "hidden" }}
          disabled={state === "loading" || state === "success"} onClick={onSignIn} whileTap={{ scale: 0.96 }}
          animate={state === "error" ? { x: [0, -8, 8, -6, 6, 0] } : { x: 0 }} transition={{ duration: 0.4 }}
        >
          {state === "loading" ? <span aria-hidden style={{ width: 18, height: 18, borderRadius: "50%", border: "2.5px solid #25242233", borderTopColor: T.amber, animation: "btl-spin .7s linear infinite" }} />
            : state === "success" ? <Check size={18} color="#1b9e5f" /> : <GoogleG />}
          {state === "loading" ? "Signing in…" : state === "success" ? "Welcome!" : "Continue with Google"}
        </motion.button>
      )}

      <div role="status" aria-live="polite">
        <AnimatePresence>
          {state === "error" && msg && (
            <motion.p initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}
              style={{ margin: "12px 0 0", fontSize: 13, color: "#ffb4a6", overflow: "hidden" }}>{msg}</motion.p>
          )}
        </AnimatePresence>
      </div>

      {!user && (
        <>
          <div style={{ display: "flex", alignItems: "center", gap: 12, margin: "22px 0 12px", color: "rgba(255,252,242,.55)", fontSize: 12 }}>
            <span style={{ flex: 1, height: 1, background: "rgba(255,252,242,.18)" }} />or<span style={{ flex: 1, height: 1, background: "rgba(255,252,242,.18)" }} />
          </div>
          <div className="mono" style={{ fontSize: 12, color: "rgba(255,252,242,.6)" }}>More sign-in options coming soon</div>
        </>
      )}
      <p style={{ margin: "18px 0 0", fontSize: 11.5, lineHeight: 1.5, color: "rgba(255,252,242,.6)" }}>
        We only use your Google name, email and photo to create your private dashboard.
      </p>
    </div>
  );
}
