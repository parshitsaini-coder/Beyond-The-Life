/* ============================================================
   LIQUID GLASS — one shared recipe for the whole app (NO BLUR)
   ============================================================
   Rule: nothing in BTL may blur what is behind it (no backdrop-filter,
   no filter: blur()). Glass is built only from:
     1. a see-through tinted fill (the liquid background stays crisp),
     2. a diagonal sheen + a soft top-left specular highlight,
     3. a bright rim (inset 1px edge) + a faint inner refraction edge,
     4. a soft lifted shadow.
   `lgFill()` is used by inline-style call sites, `LG_CSS` is the global
   safety net (injected once from app/layout.jsx) that guarantees no
   blur survives anywhere and that any leftover solid-white surface is
   turned into the same glass.
   ============================================================ */

const clamp = (n, a, b) => Math.min(b, Math.max(a, n));

/* Sheen layers (light glass). Painted ABOVE the tinted fill. */
const SHEEN_LIGHT =
  "radial-gradient(120% 90% at 0% 0%, rgba(255,255,255,0.55) 0%, rgba(255,255,255,0.14) 38%, rgba(255,255,255,0) 62%), " +
  "linear-gradient(135deg, rgba(255,255,255,0.34) 0%, rgba(255,255,255,0.06) 42%, rgba(255,255,255,0.00) 58%, rgba(255,255,255,0.20) 100%)";
/* Dark glass: the sheen is whiter-on-black, so keep it subtler. */
const SHEEN_DARK =
  "radial-gradient(120% 90% at 0% 0%, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0.06) 40%, rgba(255,255,255,0) 64%), " +
  "linear-gradient(135deg, rgba(255,255,255,0.12) 0%, rgba(255,255,255,0.02) 45%, rgba(255,255,255,0.00) 60%, rgba(255,255,255,0.08) 100%)";

const RIM_LIGHT =
  "inset 0 1px 0 rgba(255,255,255,0.95), inset 0 -1px 0 rgba(255,255,255,0.35), inset 0 0 0 1px rgba(255,255,255,0.45), inset 2px 2px 6px rgba(255,255,255,0.35), inset -2px -2px 6px rgba(255,255,255,0.12)";
const RIM_DARK =
  "inset 0 1px 0 rgba(255,255,255,0.30), inset 0 -1px 0 rgba(255,255,255,0.08), inset 0 0 0 1px rgba(255,255,255,0.14), inset 2px 2px 6px rgba(255,255,255,0.10)";

const LIFT_LIGHT = "0 14px 34px rgba(37,36,34,0.18), 0 2px 6px rgba(37,36,34,0.08)";
const LIFT_DARK = "0 16px 38px rgba(0,0,0,0.42), 0 2px 6px rgba(0,0,0,0.25)";

/* Raw layers, for callers that build their own style objects. */
export const LG = {
  sheenLight: SHEEN_LIGHT,
  sheenDark: SHEEN_DARK,
  rimLight: RIM_LIGHT,
  rimDark: RIM_DARK,
  liftLight: LIFT_LIGHT,
  liftDark: LIFT_DARK,
  borderLight: "rgba(255,255,255,0.78)",
  borderDark: "rgba(255,255,255,0.22)",
};

/* Style fragment for a glass surface of any colour.
   r,g,b  : tint colour (0-255)   a : wanted fill alpha (0-1)
   opts.dark   : force dark/light recipe (default: guessed from r,g,b)
   opts.flat   : true -> no outer drop shadow (for rows/chips inside a card)
   Returns { background, boxShadow } — both plain longhand-safe values. */
export function lgFill(r, g, b, a = 0.6, opts = {}) {
  const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  const dark = opts.dark != null ? !!opts.dark : lum < 0.5;
  /* No blur behind the glass, so keep enough body in the fill that text
     stays readable over the animated background. */
  const alpha = clamp(a, dark ? 0.55 : 0.66, 0.92);
  const fill = `rgba(${r},${g},${b},${alpha})`;
  const sheen = dark ? SHEEN_DARK : SHEEN_LIGHT;
  const rim = dark ? RIM_DARK : RIM_LIGHT;
  const lift = opts.flat ? "" : ", " + (dark ? LIFT_DARK : LIFT_LIGHT);
  return {
    background: `${sheen}, ${fill}`,
    boxShadow: rim + lift,
  };
}

/* Hex ("#rrggbb") convenience wrapper. */
export function lgFillHex(hex, a = 0.6, opts = {}) {
  const ok = typeof hex === "string" && /^#[0-9a-fA-F]{6}$/.test(hex);
  const h = ok ? hex.slice(1) : "fffdf7";
  return lgFill(parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), a, opts);
}

/* Soft glow made WITHOUT any blur filter: a radial gradient that fades to
   transparent. Use as `background` on a round/oval div. */
export function lgGlow(color, stop = 68) {
  return `radial-gradient(closest-side, ${color}, transparent ${stop}%)`;
}

/* ------------------------------------------------------------
   Global safety net (injected once). Order matters:
   1. kill every backdrop blur, incl. framer-motion animated ones
   2. kill every inline `filter: blur(...)`
   3. any leftover solid white / cream inline surface -> liquid glass
   ------------------------------------------------------------ */
/* Inline styles reach the DOM in two spellings: React's server HTML keeps the
   source text ("background:#fff"), while the browser re-serialises anything
   set later ("background: rgb(255, 255, 255)"). Match both. */
const LIGHT_SPELLINGS = [
  "rgb(255, 255, 255)", "rgb(255, 253, 247)", "rgb(255, 252, 242)", "rgb(254, 252, 244)",
  "rgb(250, 248, 240)", "rgb(247, 248, 250)", "rgb(238, 241, 245)",
  "#fff", "#ffffff", "#fffdf7", "#fffcf2", "#fefcf4", "#faf8f0", "#f7f8fa", "#eef1f5", "white",
];
const DARK_SPELLINGS = ["rgb(37, 36, 34)", "rgb(64, 61, 57)", "#252422", "#403d39"];
const ACCENT_SPELLINGS = ["rgb(252, 163, 17)", "#fca311"];
const sel = (list, extra = "") =>
  ["background", "background-color"]
    .flatMap((prop) => list.flatMap((w) => [`[style*="${prop}: ${w}"]${extra}`, `[style*="${prop}:${w}"]${extra}`]))
    .join(",\n");
/* Elements we never want to restyle: tiny round knobs/dots, form checkmarks,
   swatches that must stay a true colour. */
const KEEP = ':not([style*="border-radius: 50%"]):not([data-lg-keep])';

export const LG_CSS = `
/* 1 — no backdrop blur, anywhere, ever */
*, *::before, *::after {
  -webkit-backdrop-filter: none !important;
  backdrop-filter: none !important;
}
/* 2 — no blur filter, anywhere (decorative glows are drawn with radial
   gradients instead, see lgGlow) */
[style*="blur("] { filter: none !important; }

/* 3 — solid white/cream surfaces become liquid glass */
${sel(LIGHT_SPELLINGS, KEEP)} {
  background-color: rgba(255,255,255,0.7) !important;
  background-image: ${SHEEN_LIGHT} !important;
  box-shadow: ${RIM_LIGHT} !important;
  border-color: rgba(255,255,255,0.7) !important;
}
/* 4 — solid dark / accent buttons get a glass sheen + bright top edge
   (colour kept, so contrast and meaning stay the same) */
${sel(DARK_SPELLINGS, KEEP)} {
  background-image: ${SHEEN_DARK} !important;
  box-shadow: inset 0 1px 0 rgba(255,255,255,0.35), inset 0 0 0 1px rgba(255,255,255,0.12) !important;
}
${sel(ACCENT_SPELLINGS, KEEP)} {
  background-image: ${SHEEN_LIGHT} !important;
  box-shadow: inset 0 1px 0 rgba(255,255,255,0.6), inset 0 0 0 1px rgba(255,255,255,0.22) !important;
}

/* Reusable class for any new element: <div className="btl-lg"> */
.btl-lg {
  background: ${SHEEN_LIGHT}, rgba(255,253,247,0.58);
  border: 1px solid ${LG.borderLight};
  box-shadow: ${RIM_LIGHT}, ${LIFT_LIGHT};
}
.btl-lg-dark {
  background: ${SHEEN_DARK}, rgba(24,26,32,0.56);
  border: 1px solid ${LG.borderDark};
  box-shadow: ${RIM_DARK}, ${LIFT_DARK};
}
`;
