/* ==========================================================================
   Liquid Glass — shared material (NO BLUR anywhere)
   --------------------------------------------------------------------------
   Apple's Liquid Glass is built from: a clear, tinted body, real refraction of
   whatever sits behind it (content bends near the edges like a lens), a
   specular highlight on the lit edge, and a thin bright rim. There is no frost
   / no Gaussian blur in this implementation at all.

   Web mapping (the AppKit guide's NSGlassEffectView → CSS):
     NSGlassEffectView.cornerRadius  → borderRadius on the element
     NSGlassEffectView.tintColor     → the tinted translucent fill
     NSGlassEffectContainerView      → neighbouring glass shares one lens map,
                                       and sits inside one <LiquidGlassDefs/>
     refraction                      → backdrop-filter: url(#btl-lg…) displacement
     specular rim + sheen            → app/liquid-glass.css (keyed on --btl-lg*)

   Rules enforced by this file:
     • No blur() in backdrop-filter or filter, ever.
     • Browsers that cannot do url() backdrop filters (Safari/Firefox) fall back
       to saturate()+brightness() only — still no blur.
   ========================================================================== */

export const LG_FILTER_IDS = { soft: "btl-lg-soft", mid: "btl-lg", strong: "btl-lg-strong" };

/* Displacement strength, as a fraction of the element's own box (SVG
   primitiveUnits="objectBoundingBox"), so a small chip and a big panel both
   get a proportionate lens instead of the same absolute pixel shift. */
export const LG_SCALES = { soft: 0.04, mid: 0.07, strong: 0.11 };

let _supportsRefraction = null;
export function lgSupportsRefraction() {
  if (_supportsRefraction !== null) return _supportsRefraction;
  if (typeof CSS === "undefined" || typeof CSS.supports !== "function") return false; // SSR: don't cache
  try {
    // Escape hatch for slow devices: localStorage.setItem("btl-lg-refraction","off") → saturate-only glass.
    if (typeof localStorage !== "undefined" && localStorage.getItem("btl-lg-refraction") === "off") { _supportsRefraction = false; return false; }
    _supportsRefraction =
      CSS.supports("backdrop-filter", "url(#btl-lg) saturate(1)") ||
      CSS.supports("-webkit-backdrop-filter", "url(#btl-lg) saturate(1)");
  } catch (e) { _supportsRefraction = false; }
  return _supportsRefraction;
}

/* Old Settings → Theme knob stored a blur radius (4–40px). Blur is gone, so the
   same stored number now simply picks how strong the lens refraction is. */
export function lgLevelFromAmount(n) {
  const v = Number(n);
  if (!Number.isFinite(v)) return "mid";
  if (v < 14) return "soft";
  if (v > 28) return "strong";
  return "mid";
}

/* The backdrop-filter value. Never contains blur(). */
export function lgBackdropValue(level = "mid", sat = 1.6, bright = 1.05) {
  const id = LG_FILTER_IDS[level] || LG_FILTER_IDS.mid;
  const refract = lgSupportsRefraction() ? `url(#${id}) ` : "";
  return `${refract}saturate(${sat}) brightness(${bright})`;
}

/* Spread into any style object to turn that element into a Liquid Glass
   surface:  style={{ background: "rgba(255,255,255,0.4)", ...lgFx() }}
   `--btl-lgx` = panel (CSS adds sheen + specular rim ring).
   `--btl-lgs` = self-sufficient surface (glassCardStyle; rim comes from its own
                 inset shadows so it also works on scrolling cards). */
export function lgFx(opts) {
  const o = opts || {};
  const v = lgBackdropValue(o.level || "mid", o.sat ?? 1.6, o.bright ?? 1.05);
  const out = { backdropFilter: v, WebkitBackdropFilter: v };
  out[o.self ? "--btl-lgs" : "--btl-lgx"] = 1;
  return out;
}

/* Inner pieces that sit ON a glass panel (chips, inputs, inner cards, buttons).
   A child of a backdrop-filter element can only "see" its parent's own surface,
   so a second lens there would cost GPU time and show nothing — these get the
   tint + sheen + specular rim only (all from app/liquid-glass.css), no filter. */
export function lgInner() {
  return { "--btl-lgx": 1 };
}

/* ---- displacement-map builders (used by <LiquidGlassDefs/>) ----
   Two gradients — red = horizontal shift, green = vertical shift — neutral
   (128) in the middle and pushing inward at the edges so the backdrop is only
   ever sampled from inside the element. Pure gradients: no filter, no blur. */
function ramp(ch) {
  const pts = [];
  const N = 8;
  for (let i = 0; i <= N; i++) { const t = i / N; pts.push([0.22 * t, Math.round(128 + 127 * (1 - t) * (1 - t))]); }
  for (let i = 0; i <= N; i++) { const t = i / N; pts.push([0.78 + 0.22 * t, Math.round(128 - 128 * t * t)]); }
  return pts.map(([off, v]) => {
    const h = v.toString(16).padStart(2, "0");
    const col = ch === "r" ? `#${h}0000` : `#00${h}00`;
    return `<stop offset='${off.toFixed(3)}' stop-color='${col}'/>`;
  }).join("");
}
export function lgMapDataUri(ch) {
  const x2 = ch === "r" ? 1 : 0, y2 = ch === "r" ? 0 : 1;
  const svg = "<svg xmlns='http://www.w3.org/2000/svg' width='100' height='100' preserveAspectRatio='none'><defs>" +
    `<linearGradient id='g' x1='0' y1='0' x2='${x2}' y2='${y2}'>${ramp(ch)}</linearGradient></defs>` +
    "<rect width='100' height='100' fill='url(#g)'/></svg>";
  return "data:image/svg+xml," + encodeURIComponent(svg);
}
