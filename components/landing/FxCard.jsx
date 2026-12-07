"use client";
import { useEffect, useRef } from "react";
import { motion, useInView } from "framer-motion";

export default function FxCard({ color, still, index, children }) {
  const box = useRef(null);
  const tilt = useRef(null);
  const seen = useInView(box);

  useEffect(() => {
    const el = tilt.current;
    if (still || !window.matchMedia("(pointer:fine)").matches) return;
    let dead = false;
    import("vanilla-tilt").then(({ default: Tilt }) => {
      if (!dead) Tilt.init(el, { max: 9, scale: 1.025, speed: 700, glare: true, "max-glare": 0.18 });
    });
    return () => { dead = true; el.vanillaTilt?.destroy(); };
  }, [still]);

  const spot = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--x", `${e.clientX - r.left}px`);
    e.currentTarget.style.setProperty("--y", `${e.clientY - r.top}px`);
  };

  return (
    <motion.article ref={box} className={seen ? "fx-wrap" : "fx-wrap paused"}
      initial={still ? false : { opacity: 0, y: 90, rotateX: -35, rotateY: index % 2 ? 18 : -18, scale: 0.85 }}
      whileInView={{ opacity: 1, y: 0, rotateX: 0, rotateY: 0, scale: 1 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ type: "spring", stiffness: 110, damping: 17, delay: (index % 2) * 0.12 }}
      style={{ "--c": color, transformPerspective: 1000 }}>
      <div ref={tilt} className="fx" onPointerMove={spot}>
        <div className="fx-in">{children}</div>
      </div>
    </motion.article>
  );
}
