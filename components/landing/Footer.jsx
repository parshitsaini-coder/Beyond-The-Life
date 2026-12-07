"use client";
import { ArrowUp } from "lucide-react";
export default function Footer({ onTop }) {
  return (
    <footer style={{ background: "#16150f", padding: "72px 24px 40px", textAlign: "center", color: "rgba(255,252,242,.7)" }}>
      <div aria-hidden className="hl" style={{ fontFamily: "Poppins,sans-serif", fontWeight: 800, fontSize: "clamp(80px,22vw,260px)", lineHeight: 1, letterSpacing: "-.04em" }}>BTL</div>
      <p style={{ margin: "16px 0 24px", fontSize: 14 }}>Built with care — Beyond The Life</p>
      <button className="btn btn-ghost" onClick={onTop} aria-label="Back to top"><ArrowUp size={18} /> Back to top</button>
    </footer>
  );
}
