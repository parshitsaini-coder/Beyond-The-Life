"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { useAuth } from "@/lib/AuthContext";
import { useAnimOff } from "@/lib/animPrefs";
import LoginCard, { AuthCTA, BASE_CSS } from "./LoginCard";
import { Splash, Sky, Marquee } from "./Effects";
import FxCard from "./FxCard";
import FeatureShot from "./FeatureShot";
import LoginSection from "./LoginSection";
import { FX_CSS, CARD_CSS, ROW_CSS } from "./effectsCss";

const FEATURES = [
  ["Goals", "#ffb340", "Daily goals with subtasks and a streak for each one.", ["Swipe to complete", "Life goals and life rules", "Ribbon celebration at 100%"]],
  ["Daily works", "#ff7a7a", "Plan the day and keep time.", ["Time table and calendar", "Analog clock with alarm", "Focus timer"]],
  ["Water", "#4dd0ff", "Watch your bottle fill as you drink.", ["Reminders", "Hydration score", "Gold glow at 100%"]],
  ["Money", "#3ddc97", "See what you earn and where it goes.", ["Quick earn and spend", "Budgets, bills, savings goals", "Receipt photos"]],
  ["Fitness", "#ff8a3d", "Follow a guided full-screen workout.", ["Exercise, yoga, pranayama", "Get-ready countdown", "Rest between moves"]],
  ["Life story", "#c58bff", "A private diary that is yours.", ["Password lock", "10 page themes", "Select text to format"]],
  ["Analytics", "#5eead4", "One Life Score and the trends behind it.", ["Heatmap and streak records", "Mood and money charts", "PDF report"]],
  ["Friends", "#ff7ad9", "Invite a friend and go head to head.", ["VS clash", "Split-screen dashboards", "Live chat"]],
];

const ABOUT = {
  "Goals": "Break your day into daily and extra goals, set a category and priority, and tick off subtasks. Every goal keeps its own streak, so you can see your consistency grow.",
  "Daily works": "Lay out your time table and mark each day on the calendar. Set an alarm on the analog clock, or start a focus timer for study, deep work or screen time.",
  "Water": "An animated bottle fills as you log each glass. Reminders nudge you through the day and a hydration score shows how you are doing.",
  "Money": "Add what you earn or spend in a few taps. A category chart, heat calendar, budgets, savings goals and bills show where your money goes.",
  "Fitness": "Pick exercise, yoga or pranayama and follow the full-screen player. It counts you in, times each move and gives you a rest in between.",
  "Life story": "Write your diary behind a password. Choose from 10 page themes and select any text to format it.",
  "Analytics": "Your Life Score, heatmap, weekday performance, streak records and mood chart sit together. Export a PDF report when you want to keep a copy.",
  "Friends": "Invite a friend by email, watch the VS clash, compare dashboards side by side and chat live.",
};

const CSS = `
.btl-landing .wrap{max-width:1120px;margin:auto;padding:0 20px}
.btl-landing nav{position:sticky;top:0;z-index:5;background:#252422;padding-top:env(safe-area-inset-top)}
.btl-landing nav .wrap{display:flex;justify-content:space-between;align-items:center;min-height:68px}
.btl-landing a{color:inherit;display:inline-flex;align-items:center;min-height:44px;margin-left:20px;text-decoration:none}
.btl-landing .bar{height:2px;background:#fca311;transform-origin:left}
.btl-landing .hero{min-height:calc(100% - 70px);display:grid;grid-template-columns:1.2fr 1fr;gap:32px;align-items:center;padding-block:48px}
.btl-landing h1{font-size:clamp(44px,7.5vw,100px)}
.btl-landing h1 em{font-family:'Playfair Display',serif;color:#fca311}
.btl-landing .target{width:100%;max-width:440px;margin:auto}
.btl-landing .arrow{animation:hit 6s cubic-bezier(.22,1,.36,1) infinite}
@keyframes hit{0%{transform:translate(-150px,150px);opacity:0}8%{opacity:1}22%,90%{transform:none;opacity:1}100%{opacity:0}}
.btl-landing section{scroll-margin-top:72px}
.btl-landing .light{background:#fffcf2;color:#252422;padding:96px 0;border-radius:48px 48px 0 0}
.btl-landing h2{font-size:clamp(30px,4.5vw,56px)}
.btl-landing .feat{display:grid;grid-template-columns:1fr 1fr;gap:24px;padding:40px 0;border-top:6px solid}
.btl-landing .gifs{display:flex;gap:12px;grid-column:1/-1}
.btl-landing .gifs img{width:33%;aspect-ratio:1;object-fit:contain;border-radius:20px}
.btl-landing #login{padding:112px 20px;background:radial-gradient(circle,rgba(252,163,17,.22),transparent 65%)}
.btl-landing footer{text-align:center;padding:32px 20px 120px}
@media(max-width:820px){.btl-landing .hero,.btl-landing .feat{grid-template-columns:1fr}.btl-landing nav .hide{display:none}}
`;

export default function LandingPage() {
  const ref = useRef(null);
  const router = useRouter();
  const { user, loading } = useAuth();
  const reduced = useReducedMotion();
  const off = useAnimOff("all");
  const still = reduced || off;
  const [app, setApp] = useState(null);
  const { scrollYProgress } = useScroll({ container: ref });
  const { scrollY } = useScroll({ container: ref });
  const drift = useTransform(scrollY, [0, 700], [0, 140]);
  const turn = useTransform(scrollY, [0, 700], [0, 25]);

  useEffect(() => {
    setApp(Boolean(window.matchMedia("(display-mode: standalone)").matches || window.Capacitor?.isNativePlatform?.()));
  }, []);
  useEffect(() => { if (app && !loading && user) router.replace("/dashboard"); }, [app, loading, user, router]);

  const toLogin = (e) => {
    e.preventDefault();
    document.getElementById("login")?.scrollIntoView();
    document.getElementById("google-login")?.focus({ preventScroll: true });
  };

  return (
    <div ref={ref} className="btl-landing" data-no-contrast>
      <style dangerouslySetInnerHTML={{ __html: BASE_CSS + CSS + FX_CSS + CARD_CSS + ROW_CSS }} />
      {app ? <main style={{ padding: "15vh 20px" }}><LoginCard /></main> : <>
        <Splash still={still} />
        <nav aria-label="Main">
          <div className="wrap">
            <strong>BTL</strong>
            <div>
              <a className="hide" href="#features">Features</a>
              {user ? <a href="/dashboard">Open dashboard</a> : <a href="#login" onClick={toLogin}>Login</a>}
            </div>
          </div>
          <motion.div className="bar" style={{ scaleX: scrollYProgress }} />
        </nav>
        <main>
          <header className="wrap hero" style={{ isolation: "isolate" }}>
            <Sky />
            <motion.div initial={{ y: 24 }} animate={{ y: 0 }} transition={{ duration: still ? 0 : 0.8, ease: [0.22, 1, 0.36, 1] }}>
              <h1 aria-label="Live the life beyond the list.">
                {"Live the life beyond the list.".split(" ").map((w, i) => (
                  <motion.span key={w + i} aria-hidden="true" className="word" initial={{ y: 60, rotate: 6 }} animate={{ y: 0, rotate: 0 }}
                    transition={still ? { duration: 0 } : { type: "spring", stiffness: 140, damping: 14, delay: i * 0.09 }}>
                    {w === "beyond" ? <em>{w}</em> : w}
                  </motion.span>
                ))}
              </h1>
              <p>Goals, habits, water, money, fitness and your life story in one dashboard that syncs across devices.</p>
              <AuthCTA />
              <a href="#features" style={{ marginLeft: 0 }}>Explore features ↓</a>
            </motion.div>
            <motion.svg style={still ? undefined : { y: drift, rotate: turn }} className="target" viewBox="0 0 400 400" aria-hidden="true">
              {[180, 135, 90, 45].map((r, i) => <circle key={r} cx="200" cy="200" r={r} fill={i === 3 ? "#fca311" : "none"} stroke={i % 2 ? "#98c1d9" : "#fffcf2"} strokeWidth="10" />)}
              <g className={still ? undefined : "arrow"}>
                <path d="M80 320L190 210" stroke="#fffcf2" strokeWidth="9" />
                <path d="M204 196L194 234L166 206Z" fill="#fca311" />
                <path d="M80 320h-30M80 320v30M100 300H70M100 300v30" stroke="#98c1d9" strokeWidth="7" />
              </g>
            </motion.svg>
          </header>
          <Marquee items={FEATURES} />
          <section id="features" className="light">
            <div className="wrap">
              <h2>Eight parts of your day, one place.</h2>
              <div className="grid">
              {FEATURES.map(([name, color, line, points], index) => (
                <FxCard key={name} color={color} still={still} index={index}>
                  <FeatureShot name={name} color={color} still={still} />
                  <div className="info">
                    <h3>{name}</h3>
                    <p>{line}</p>
                    <p className="about">{ABOUT[name]}</p>
                    <ul>{points.map((p) => <li key={p}>{p}</li>)}</ul>
                    {name === "Fitness" && <div className="gifs">
                      {[["fitness/push-up", "Push-up"], ["fitness/plank", "Plank"], ["yoga/navasana-boat-pose", "Boat pose"]].map(([f, alt]) =>
                        <img key={f} src={`/${f}.gif`} alt={alt} loading="lazy" />)}
                    </div>}
                  </div>
                </FxCard>
              ))}
              </div>
              <p>Use it on the web, install it as an app, or run it on Android.</p>
            </div>
          </section>
          <LoginSection still={still} />
        </main>
        <footer>Beyond The Life<br /><button className="link" onClick={() => ref.current.scrollTo({ top: 0 })}>Back to top</button></footer>
      </>}
    </div>
  );
}
