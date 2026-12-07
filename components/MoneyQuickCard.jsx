"use client";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight, ArrowDownRight } from "lucide-react";

/* DASHBOARD "Earn / Spend money" widget — minimal.
   Sirf do big buttons: Earn aur Spend. Click karne par popup (MoneyEntryModal) khulta hai,
   jahan amount (+ photo / category / note) daalke entry add hoti hai. */

const GREEN = "#2fa36b", ROSE = "#e0556b";

const BTNS = [
  { id: "earn", label: "Earn", sub: "Income add karo", color: GREEN, Ico: ArrowUpRight },
  { id: "spend", label: "Spend", sub: "Kharcha add karo", color: ROSE, Ico: ArrowDownRight },
];

export default function MoneyQuickCard({ onOpenEarn, onOpenSpend, textColor }) {
  const reduce = useReducedMotion();
  const fg = textColor || "#fffcf2";
  const open = { earn: onOpenEarn, spend: onOpenSpend };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10, height: "100%", justifyContent: "center", color: fg }}>
      {BTNS.map(({ id, label, sub, color, Ico }) => (
        <motion.button key={id} type="button" onClick={() => open[id]?.()}
          whileHover={reduce ? undefined : { y: -2, scale: 1.02 }} whileTap={reduce ? undefined : { scale: 0.96 }}
          style={{
            flex: 1, minHeight: 52, border: `1.5px solid ${color}`, borderRadius: 16, cursor: "pointer",
            background: `linear-gradient(135deg, ${color}40, ${color}14)`, color: fg,
            boxShadow: `0 8px 20px ${color}33, inset 0 1px 0 rgba(255,255,255,0.18)`,
            display: "flex", alignItems: "center", justifyContent: "center", gap: 10, padding: "6px 12px",
          }}>
          <span style={{ width: 32, height: 32, borderRadius: "50%", background: color, color: "#fff", display: "inline-flex", alignItems: "center", justifyContent: "center", flexShrink: 0, boxShadow: `0 4px 12px ${color}88` }}>
            <Ico size={18} />
          </span>
          <span style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", lineHeight: 1.15 }}>
            <span style={{ fontSize: 15, fontWeight: 900 }}>{label}</span>
            <span style={{ fontSize: 9, fontWeight: 700, opacity: 0.7 }}>{sub}</span>
          </span>
        </motion.button>
      ))}
    </div>
  );
}
