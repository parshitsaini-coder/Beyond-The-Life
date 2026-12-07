"use client";
import { motion } from "framer-motion";
import LoginCard from "./LoginCard";

const STEPS = [
  ["Sign in", "Use your Google account."],
  ["Your dashboard opens", "Goals, water, money and more in one place."],
  ["Data stays in sync", "Pick up where you left off on another device."],
];
const DOTS = [["#ffb340", "-7px", "50%"], ["#4dd0ff", "50%", "-7px"], ["#3ddc97", "calc(100% - 7px)", "50%"], ["#ff7ad9", "50%", "calc(100% - 7px)"]];

export default function LoginSection({ still }) {
  return (
    <section id="login">
      <div className="join">
        <div>
          <h2>Your next day starts here.</h2>
          <ol className="steps">
            {STEPS.map(([title, text], i) => (
              <motion.li key={title} initial={still ? false : { opacity: 0, x: -50 }} whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }} transition={{ type: "spring", stiffness: 130, damping: 16, delay: i * 0.2 }}>
                <b>{i + 1}</b><span><strong>{title}</strong><small>{text}</small></span>
              </motion.li>
            ))}
          </ol>
        </div>
        <div className="orbitbox">
          <div className="ring" aria-hidden="true">
            {DOTS.map(([color, left, top]) => <i key={color} style={{ color, left, top }} />)}
          </div>
          <motion.div initial={still ? false : { opacity: 0, rotateY: -50, scale: 0.8 }} whileInView={{ opacity: 1, rotateY: 0, scale: 1 }}
            viewport={{ once: true }} transition={{ type: "spring", stiffness: 100, damping: 15 }} style={{ transformPerspective: 1000 }}>
            <LoginCard />
          </motion.div>
        </div>
      </div>
    </section>
  );
}
