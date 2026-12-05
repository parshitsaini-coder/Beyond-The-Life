/* ============================================================
   CONTRAST GUARD — text colour always matches what is behind it
   ============================================================
   Glass is see-through, so the same widget can sit on cream, on a dark
   navy theme, or on a coloured liquid blob. Hard-coded text colours
   (dark brown on "light" cards, grey-gold "muted" labels, ...) then
   become unreadable. This watches the page and, for every piece of text
   / icon whose contrast against its REAL background is too low, nudges
   its colour (same hue, lighter or darker) until it is readable.
   - Works from the composited background (all translucent ancestors
     blended on top of the dashboard base colour).
   - Skips anything on an unknown gradient/image (accent buttons, hero
     cards) so designed colours there are left alone.
   - Fully reversible: the original inline colour is restored whenever
     the surface changes (theme switch, Light/Dark toggle...).
   - Opt out for any element with  data-no-contrast.
   ============================================================ */

const SHEEN_SIG = "120% 90% at 0% 0%"; // geometry of the liquid-glass sheen layer
const MIN_RATIO = 3.8;                  // fail below this
const GOAL_RATIO = 4.6;                 // aim for this when fixing
const CHUNK = 450;

const parse = (c) => {
  const m = /rgba?\(([^)]+)\)/.exec(c || "");
  if (!m) return null;
  const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
  if (p.length < 3 || p.some(Number.isNaN)) return null;
  return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
};
const lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
const lum = (c) => 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b);
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const over = (t, b) => {
  const a = t.a + b.a * (1 - t.a);
  if (a <= 0) return { r: 0, g: 0, b: 0, a: 0 };
  const f = (x, y) => (x * t.a + y * b.a * (1 - t.a)) / a;
  return { r: f(t.r, b.r), g: f(t.g, b.g), b: f(t.b, b.b), a };
};
const mix = (c, to, t) => ({ r: c.r + (to[0] - c.r) * t, g: c.g + (to[1] - c.g) * t, b: c.b + (to[2] - c.b) * t, a: 1 });
const css = (c) => `rgb(${Math.round(c.r)}, ${Math.round(c.g)}, ${Math.round(c.b)})`;

/* Real background colour behind `el`, or null when it can't be known
   (an ancestor paints its own gradient/image). */
function effectiveBg(el) {
  const layers = [];
  let n = el;
  let opaque = false;
  while (n && n.nodeType === 1) {
    const cs = getComputedStyle(n);
    const bi = cs.backgroundImage;
    if (bi && bi !== "none" && bi.indexOf(SHEEN_SIG) === -1) return null;
    const bg = parse(cs.backgroundColor);
    if (bg && bg.a > 0) {
      layers.push(bg);
      if (bg.a >= 0.99) { opaque = true; break; }
    }
    n = n.parentElement;
  }
  let base = { r: 255, g: 252, b: 242, a: 1 };
  if (!opaque) {
    const bodyBg = parse(getComputedStyle(document.body).backgroundColor);
    if (bodyBg && bodyBg.a > 0.99) base = bodyBg;
  }
  let out = opaque ? layers.pop() : base;
  while (layers.length) out = over(layers.pop(), out);
  return { r: out.r, g: out.g, b: out.b, a: 1 };
}

function fixedColor(fg, bg) {
  const eff = fg.a < 1 ? over(fg, bg) : fg;
  if (ratio(eff, bg) >= MIN_RATIO) return null;
  const toLight = ratio({ r: 255, g: 255, b: 255 }, bg) >= ratio({ r: 20, g: 19, b: 17 }, bg);
  const target = toLight ? [255, 255, 255] : [20, 19, 17];
  const start = { r: eff.r, g: eff.g, b: eff.b, a: 1 };
  for (const t of [0.2, 0.35, 0.5, 0.65, 0.8, 0.92, 1]) {
    const c = mix(start, target, t);
    if (ratio(c, bg) >= GOAL_RATIO) return css(c);
  }
  return css(mix(start, target, 1));
}

const SKIP_TAGS = new Set(["SCRIPT", "STYLE", "IMG", "CANVAS", "VIDEO", "AUDIO", "IFRAME", "NOSCRIPT", "PATH", "G", "CIRCLE", "RECT", "LINE", "TSPAN", "DEFS"]);

/* Which colour property carries the "text" of this element? */
function target(el) {
  const tag = el.tagName;
  if (SKIP_TAGS.has(tag.toUpperCase())) return null;
  if (el.closest && el.closest("[data-no-contrast]")) return null;
  const lower = tag.toLowerCase();
  if (lower === "text") return "fill";                       // chart labels
  if (lower === "svg") return /lucide/.test(el.getAttribute("class") || "") ? "stroke" : null; // icons
  if (el instanceof SVGElement) return null;
  if (lower === "input" || lower === "textarea" || lower === "select") return "color";
  for (let c = el.firstChild; c; c = c.nextSibling) {
    if (c.nodeType === 3 && c.nodeValue && c.nodeValue.trim()) return "color";
  }
  return null;
}

export function startContrastGuard() {
  if (typeof window === "undefined" || window.__btlContrastGuard) return () => {};
  window.__btlContrastGuard = true;

  const applied = new WeakMap(); // el -> { prop, orig, origPrio, value }
  const sig = new WeakMap();
  const queue = new Set();
  let timer = null;
  let mo = null;

  const signature = (t) => {
    const s = t.style;
    return s ? `${s.color}|${s.backgroundColor}|${s.background}|${s.backgroundImage}|${s.fill}|${s.stroke}` : "";
  };
  const schedule = (ms = 220) => { if (!timer) timer = setTimeout(run, ms); };
  const enqueue = (n) => { queue.add(n); schedule(); };

  function restore(el) {
    const a = applied.get(el);
    if (!a) return;
    applied.delete(el);
    // only restore if nobody (React) changed it since we applied ours
    if (el.style.getPropertyValue(a.prop) !== a.value) return;
    if (a.orig) el.style.setProperty(a.prop, a.orig, a.origPrio);
    else el.style.removeProperty(a.prop);
  }

  function processBatch(els) {
    mo && mo.disconnect();
    // A) put back anything we changed earlier, so we measure the designed colours
    els.forEach(restore);
    // B) measure
    const plan = [];
    for (const el of els) {
      if (!el.isConnected) continue;
      const prop = target(el);
      if (!prop) continue;
      const cs = getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden" || cs.opacity === "0") continue;
      if (prop === "color") {
        if (cs.webkitBackgroundClip === "text" || cs.backgroundClip === "text") continue;
        if (cs.webkitTextFillColor && cs.webkitTextFillColor !== cs.color) continue;
      }
      const fg = parse(prop === "color" ? cs.color : prop === "fill" ? cs.fill : cs.stroke);
      if (!fg || fg.a === 0) continue;
      const bg = effectiveBg(el);
      if (!bg) continue;
      // strongly coloured surfaces (orange/green buttons, badges) are designed colours: leave them
      if (Math.max(bg.r, bg.g, bg.b) - Math.min(bg.r, bg.g, bg.b) > 120) continue;
      const fix = fixedColor(fg, bg);
      if (fix) plan.push([el, prop, fix]);
    }
    // C) write
    for (const [el, prop, value] of plan) {
      applied.set(el, { prop, orig: el.style.getPropertyValue(prop), origPrio: el.style.getPropertyPriority(prop), value });
      el.style.setProperty(prop, value, "important");
      applied.get(el).value = el.style.getPropertyValue(prop);
    }
    els.forEach((el) => { if (el.nodeType === 1) sig.set(el, signature(el)); });
    mo && mo.takeRecords();
    mo && observe();
  }

  function run() {
    timer = null;
    const roots = Array.from(queue);
    queue.clear();
    const all = [];
    const seen = new Set();
    for (const r of roots) {
      if (!r.isConnected) continue;
      if (!seen.has(r)) { seen.add(r); all.push(r); }
      r.querySelectorAll && r.querySelectorAll("*").forEach((e) => { if (!seen.has(e)) { seen.add(e); all.push(e); } });
    }
    let i = 0;
    const step = () => {
      processBatch(all.slice(i, i + CHUNK));
      i += CHUNK;
      if (i < all.length) setTimeout(step, 16);
    };
    if (all.length) step();
  }

  function observe() {
    mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["style"] });
  }

  mo = new MutationObserver((recs) => {
    for (const r of recs) {
      if (r.type === "childList") {
        r.addedNodes.forEach((n) => { if (n.nodeType === 1) enqueue(n); });
      } else if (r.type === "attributes") {
        const t = r.target;
        if (t.nodeType !== 1) continue;
        const s = signature(t);
        if (sig.get(t) !== s) { sig.set(t, s); enqueue(t); }
      }
    }
  });
  observe();
  enqueue(document.body);
  const t2 = setTimeout(() => enqueue(document.body), 1500); // after late hydration / fonts
  const onResize = () => schedule(400);
  window.addEventListener("resize", onResize);

  return () => {
    mo && mo.disconnect();
    clearTimeout(timer); clearTimeout(t2);
    window.removeEventListener("resize", onResize);
    window.__btlContrastGuard = false;
  };
}
