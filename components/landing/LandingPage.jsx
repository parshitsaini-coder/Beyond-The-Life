"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { LayoutGroup, motion } from "framer-motion";
import { useAuth } from "@/lib/AuthContext";
import { LANDING_CSS, T } from "./tokens";
import { BTLLogo, Bullseye, GoogleG } from "./icons";
import { useIsNativeOrStandalone, useStatic } from "./useLanding";
import LoginCard from "./LoginCard";
import Hero from "./Hero";
import Features from "./Features";
import Footer from "./Footer";

const LINKS = [["features", "Features"], ["login", "Login"]];

export default function LandingPage({ loginOnly = false }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const root = useRef(null);
  const native = useIsNativeOrStandalone();
  const still = useStatic();
  const [scrolled, setScrolled] = useState(false);
  const [progress, setProgress] = useState(0);
  const [active, setActive] = useState("top");

  useEffect(() => { if ((native || loginOnly) && !loading && user) router.replace("/dashboard"); }, [native, loginOnly, loading, user, router]);

  useEffect(() => {
    const el = root.current; if (!el) return;
    const f = () => {
      setScrolled(el.scrollTop > 40);
      setProgress(el.scrollTop / Math.max(1, el.scrollHeight - el.clientHeight));
      const l = document.getElementById("login");
      setActive(l && l.offsetTop - el.scrollTop < el.clientHeight * 0.5 ? "login" : "features");
    };
    el.addEventListener("scroll", f, { passive: true }); f();
    return () => el.removeEventListener("scroll", f);
  }, []);

  const scrollTo = (id, focus) => {
    const t = document.getElementById(id);
    root.current?.scrollTo({ top: id === "top" ? 0 : t?.offsetTop ?? 0, behavior: still ? "auto" : "smooth" });
    if (focus) setTimeout(() => document.getElementById("btl-google-btn")?.focus({ preventScroll: true }), still ? 0 : 700);
  };

  const cta = loading ? <div aria-hidden style={{ width: 230, height: 48, borderRadius: 999, background: "rgba(255,252,242,.12)" }} />
    : user ? <button className="btn btn-primary" onClick={() => router.push("/dashboard")}>Open Dashboard →</button>
    : <button className="btn btn-primary" onClick={() => scrollTo("login", true)}><GoogleG /> Continue with Google</button>;

  // Installed app / native shell: compact login only
  if (loginOnly || native) {
    return (
      <div ref={root} className="btl-landing" data-no-contrast style={{ display: "grid", placeItems: "center", padding: 24, background: "var(--bg-hero)" }}>
        <style>{LANDING_CSS}</style>
        <main><LoginCard compact /></main>
      </div>
    );
  }

  return (
    <div ref={root} className="btl-landing" data-no-contrast>
      <style>{LANDING_CSS}</style>
      <a className="skip" href="#main" onClick={(e) => { e.preventDefault(); scrollTo("features"); }}>Skip to content</a>
      <header style={{ position: "sticky", top: 0, zIndex: 20, height: 0 }}>
        <nav aria-label="Main" style={{ position: "absolute", left: "50%", top: scrolled ? 10 : 18, transform: "translateX(-50%)", width: "min(960px, calc(100% - 24px))",
          display: "flex", alignItems: "center", justifyContent: "space-between", padding: scrolled ? "6px 10px 6px 14px" : "10px 14px", borderRadius: 999, color: T.cream,
          background: "linear-gradient(160deg,rgba(37,36,34,.82),rgba(22,21,15,.7))",
          boxShadow: scrolled ? "inset 0 0 0 1px rgba(252,163,17,.35), 0 12px 40px rgba(0,0,0,.4)" : "inset 0 0 0 1px rgba(255,252,242,.16)",
          transition: "all .4s cubic-bezier(.22,1,.36,1)" }}>
          <button className="bar-btn" onClick={() => scrollTo("top")} aria-label="Beyond The Life — top" style={{ display: "flex", alignItems: "center", gap: 10, fontWeight: 800, fontFamily: "Poppins,sans-serif" }}>
            <BTLLogo size={30} /> BTL
          </button>
          <LayoutGroup>
            <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
              {LINKS.map(([id, l]) => (
                <button key={id} className="bar-btn" onClick={() => scrollTo(id, id === "login")} style={{ position: "relative", fontSize: 14, fontWeight: 600 }}>
                  {l}{active === id && <motion.span layoutId="nav-underline" style={{ position: "absolute", left: 14, right: 14, bottom: 6, height: 2, borderRadius: 2, background: T.amber }} />}
                </button>
              ))}
              {!loading && (user
                ? <button className="btn btn-primary" style={{ minHeight: 40, padding: "0 16px", marginLeft: 6 }} onClick={() => router.push("/dashboard")}>Open Dashboard →</button>
                : <button className="btn btn-primary" style={{ minHeight: 40, padding: "0 16px", marginLeft: 6 }} onClick={() => scrollTo("login", true)}>Get started</button>)}
            </div>
          </LayoutGroup>
          <div aria-hidden style={{ position: "absolute", left: 24, right: 24, bottom: -4, height: 2, borderRadius: 2, background: "rgba(252,163,17,.2)" }}>
            <div style={{ height: "100%", width: `${progress * 100}%`, background: T.amber, borderRadius: 2 }} />
          </div>
        </nav>
      </header>

      <main id="main">
        <Hero cta={cta} onExplore={() => scrollTo("features")} />
        <Features />
        <section id="login" aria-label="Login" style={{ position: "relative", overflow: "hidden", background: "var(--bg-hero)", padding: "120px 24px", display: "grid", placeItems: "center", minHeight: "100svh" }}>
          <div aria-hidden style={{ position: "absolute", left: "50%", top: "50%", transform: "translate(-50%,-50%)", opacity: 0.35 }}><Bullseye size={900} still={still} /></div>
          <div style={{ position: "relative", display: "grid", gap: 40, justifyItems: "center", gridTemplateColumns: "minmax(0,1fr)", width: "100%" }}>
            <LoginCard />
          </div>
        </section>
      </main>
      <Footer onTop={() => scrollTo("top")} />
    </div>
  );
}
