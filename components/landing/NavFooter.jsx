"use client";
import { useState } from "react";
import { motion, useMotionValue, useSpring } from "framer-motion";
import { LayoutGrid, LogIn, ArrowUp, Rocket } from "lucide-react";

/* Pulls the child a few pixels towards the pointer. */
function Magnetic({ still, children }) {
  const x = useMotionValue(0), y = useMotionValue(0);
  const sx = useSpring(x, { stiffness: 220, damping: 14 }), sy = useSpring(y, { stiffness: 220, damping: 14 });
  const move = (e) => {
    if (still || e.pointerType !== "mouse") return;
    const r = e.currentTarget.getBoundingClientRect();
    x.set(((e.clientX - r.left) / r.width - 0.5) * 12);
    y.set(((e.clientY - r.top) / r.height - 0.5) * 12);
  };
  return <motion.span style={{ x: sx, y: sy, display: "inline-block" }} onPointerMove={move} onPointerLeave={() => { x.set(0); y.set(0); }}>{children}</motion.span>;
}

export function NavLinks({ user, onLogin, still }) {
  const [hot, setHot] = useState(null);
  const items = [
    { id: "features", label: "Features", href: "#features", Icon: LayoutGrid, className: "nl hide" },
    user
      ? { id: "dash", label: "Open dashboard", href: "/dashboard", Icon: Rocket, className: "nl cta" }
      : { id: "login", label: "Login", href: "#login", Icon: LogIn, className: "nl cta", onClick: onLogin },
  ];
  return (
    <motion.div className="pill" onPointerLeave={() => setHot(null)} initial={still ? false : { y: -60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: "spring", stiffness: 160, damping: 15, delay: 0.2 }}>
      {items.map(({ id, label, Icon, ...link }) => (
        <Magnetic key={id} still={still}>
          <motion.a {...link} whileTap={{ scale: 0.92 }} onPointerEnter={() => setHot(id)} onFocus={() => setHot(id)} onBlur={() => setHot(null)}>
            {hot === id && <motion.i layoutId="nav-hot" className="hot" transition={{ type: "spring", stiffness: 320, damping: 26 }} />}
            <Icon size={16} aria-hidden="true" /><span>{label}</span>
          </motion.a>
        </Magnetic>
      ))}
    </motion.div>
  );
}

export function Footer({ progress, still, onTop }) {
  return (
    <footer className="foot">
      <p className="word-mark" aria-label="Beyond The Life">
        {"Beyond The Life".split("").map((ch, i) => (
          <motion.span key={i} aria-hidden="true" initial={still ? false : { y: 50, opacity: 0, rotateX: -90 }}
            whileInView={{ y: 0, opacity: 1, rotateX: 0 }} viewport={{ once: true }} whileHover={still ? undefined : { y: -14, scale: 1.2 }}
            transition={{ type: "spring", stiffness: 240, damping: 13, delay: i * 0.04 }}>
            <b style={{ animationDelay: `${-i * 0.2}s` }}>{ch === " " ? "\u00a0" : ch}</b>
          </motion.span>
        ))}
      </p>
      <Magnetic still={still}>
        <motion.button className="totop" onClick={onTop} whileHover={{ scale: 1.08 }} whileTap={{ scale: 0.9, y: -12 }}>
          <span className="dial">
            <svg viewBox="0 0 64 64" aria-hidden="true">
              <circle cx="32" cy="32" r="29" fill="none" stroke="#fffcf233" strokeWidth="3" />
              <motion.circle cx="32" cy="32" r="29" fill="none" stroke="#fca311" strokeWidth="4" transform="rotate(-90 32 32)" style={{ pathLength: progress }} />
            </svg>
            <ArrowUp size={24} aria-hidden="true" />
          </span>
          Back to top
        </motion.button>
      </Magnetic>
    </footer>
  );
}

export function Brand({ still, onClick }) {
  return (
    <motion.button type="button" className="brand" aria-label="Beyond The Life, back to top" onClick={onClick}
      initial="hidden" animate="show" whileHover={still ? undefined : "hover"} whileTap={{ scale: 0.92 }}>
      <motion.span className="mark" aria-hidden="true"
        variants={{ hidden: still ? {} : { scale: 0, rotate: -180 }, show: { scale: 1, rotate: 0 }, hover: { rotateY: 360, scale: 1.15 } }}
        transition={{ type: "spring", stiffness: 140, damping: 13 }}>
        <svg viewBox="0 0 64 64" width="48" height="48">
          <circle cx="32" cy="32" r="30" fill="#16150f" />
          <motion.path d="M20 46V18H34A9 9 0 0 1 34 36H20M27 36H36A9 9 0 0 1 36 46H20" fill="none" stroke="#fffcf2" strokeWidth="5" strokeLinecap="round"
            initial={still ? false : { pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.3, delay: 0.3 }} />
          <g className="orbit-dot"><circle cx="50" cy="14" r="5.5" fill="#fca311" /></g>
        </svg>
      </motion.span>
      <span className="brand-text" aria-hidden="true">
        <strong>
          {["B", "T", "L"].map((ch, i) => (
            <motion.span key={ch} variants={{ hidden: still ? {} : { y: 24, opacity: 0 }, show: { y: 0, opacity: 1 }, hover: { y: [0, -7, 0], opacity: 1 } }}
              transition={{ duration: 0.45, delay: i * 0.1 }}>{ch}</motion.span>
          ))}
        </strong>
        <small>Beyond The Life</small>
      </span>
    </motion.button>
  );
}
