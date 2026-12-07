"use client";
import { motion } from "framer-motion";
import { T } from "./tokens";

const F = [
  ["Goals", "Daily & Extry goals with subtasks, per-goal 🔥 streaks and a ribbon celebration at 100%.", T.accents.Goals],
  ["Daily Works", "Time Table, calendar marks, analog clock & alarm with 4 ringtones, and a Focus Timer.", T.accents.Daily],
  ["Water", "An animated bottle that fills with waves and bubbles, plus reminders and a hydration score.", T.accents.Water],
  ["Money", "Earn/Spend quick-add, category donut, budgets, savings goals, bills and receipt photos.", T.accents.Money],
  ["Fitness", "A guided full-screen workout player with 88 exercise visuals and 20 yoga poses.", T.accents.Fitness],
  ["Life Story", "A private diary with password lock, 10 page themes and select-to-format tools.", T.accents.Story],
  ["Analytics", "Life Score, heatmap, streak records, mood donut and a PDF report export.", T.accents.Analytics],
  ["Friends", "Invite by email, the VS clash animation, split-screen dashboards and live chat.", T.accents.Friends],
];

export default function Features() {
  return (
    <section id="features" style={{ background: "var(--bg-section)", color: T.charcoal, padding: "120px 24px", borderRadius: "48px 48px 0 0", marginTop: -48, position: "relative" }}>
      <div style={{ maxWidth: 1280, margin: "0 auto" }}>
        <div className="mono" style={{ color: "#a66a00", fontSize: 13, letterSpacing: ".12em" }}>EVERYTHING IN ONE PLACE</div>
        <h2 style={{ fontSize: "clamp(34px,5vw,64px)", margin: "12px 0 48px", maxWidth: 800 }}>Eight areas of life, <span className="serif hl">one</span> dashboard.</h2>
        <div className="cards">
          {F.map(([t, d, c], i) => (
            <motion.article key={t} className="fcard" initial={{ opacity: 0, y: 40 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-60px" }}
              transition={{ delay: (i % 4) * 0.07, duration: 0.7, ease: T.ease }}>
              <div aria-hidden style={{ width: 44, height: 44, borderRadius: 14, background: `radial-gradient(circle at 30% 30%, ${c}, ${c}66)`, marginBottom: 18, boxShadow: `0 10px 24px ${c}55` }} />
              <h3 style={{ margin: "0 0 8px", fontSize: 20, fontFamily: "Poppins,sans-serif" }}>{t}</h3>
              <p style={{ margin: 0, fontSize: 15, lineHeight: 1.6, color: T.ink }}>{d}</p>
            </motion.article>
          ))}
        </div>
      </div>
    </section>
  );
}
