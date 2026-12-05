"use client";
/* ============================================================
   SIDE AMBIENT FX — "Aurora Rim"
   ============================================================
   Fills the empty gutter AROUND the dashboard card (the strips left /
   top / right / bottom of the rounded panel) with a living, cursor-
   reactive scene. It is a single fixed <canvas> portalled into <body>;
   everything is clipped (even-odd) so NOTHING is ever painted over the
   dashboard card itself — only the gutter.

   What you see
     1. Deep-space base + aurora lobes that drift around the card's edge
     2. Parallax star field (twinkle + 4-point sparkles), shifts with mouse
     3. A rotating conic "rim light" hugging the card (soft layered glow)
     4. Two comets racing around the rim in opposite directions
     5. Fireflies that orbit the card + constellation lines between them
     6. Shooting stars that streak around the rim every few seconds
     7. Rim light + sparks that follow the cursor (even from inside the card)
     8. Every click sends a shockwave that "leaks" out around the card

   Rules kept
     - NO CSS blur / backdrop-filter anywhere (app-wide liquid-glass rule):
       glows are pre-rendered radial-gradient sprites.
     - Colours come from Setting → Background (4 colours) + its speed.
     - prefers-reduced-motion → one static frame, no loop, no listeners.
     - Pauses when the tab is hidden; sleeps when there is no gutter.
     - pointer-events: none, aria-hidden — purely decorative.
   ============================================================ */
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

const FALLBACK = ["#FCA311", "#98C1D9", "#E07A5F", "#81B29A"];
const TAU = Math.PI * 2;
const CORNER_R = 12; // visual corner radius of the dashboard card (14px * 80% zoom ≈ 11)

const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);

function hexRgb(hex) {
  const ok = /^#[0-9a-fA-F]{6}$/.test(hex) ? hex : "#cccccc";
  return [parseInt(ok.slice(1, 3), 16), parseInt(ok.slice(3, 5), 16), parseInt(ok.slice(5, 7), 16)];
}
const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)].map(Math.round);

/* Pre-rendered soft glow (white-hot core -> colour -> transparent). Drawing
   a scaled sprite is far cheaper than building a radial gradient per particle. */
function makeSprite(c) {
  const S = 128;
  const cv = document.createElement("canvas");
  cv.width = cv.height = S;
  const g = cv.getContext("2d");
  const grad = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  const hot = mix(c, [255, 255, 255], 0.55);
  grad.addColorStop(0, rgba(hot, 1));
  grad.addColorStop(0.18, rgba(c, 0.8));
  grad.addColorStop(0.5, rgba(c, 0.2));
  grad.addColorStop(1, rgba(c, 0));
  g.fillStyle = grad;
  g.fillRect(0, 0, S, S);
  return cv;
}

function rrPath(path, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  path.moveTo(x + r, y);
  path.lineTo(x + w - r, y);
  path.arc(x + w - r, y + r, r, -Math.PI / 2, 0);
  path.lineTo(x + w, y + h - r);
  path.arc(x + w - r, y + h - r, r, 0, Math.PI / 2);
  path.lineTo(x + r, y + h);
  path.arc(x + r, y + h - r, r, Math.PI / 2, Math.PI);
  path.lineTo(x, y + r);
  path.arc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
  path.closePath();
}

/* Walk the card's rounded-rect outline clockwise and store points with their
   outward normal and the gutter thickness at that spot. Everything (comets,
   fireflies, aurora lobes, meteors) is then positioned by arc-length `s`
   along this loop, so it all flows smoothly around corners. */
function buildPerimeter(R, r, thick) {
  const { x, y, w, h } = R;
  r = Math.min(r, w / 2, h / 2);
  const step = 5;
  const pts = [];
  const push = (px, py, nx, ny, th) => pts.push({ x: px, y: py, nx, ny, th });
  const arc = (cx, cy, a0, a1, th) => {
    const n = Math.max(4, Math.ceil((r * Math.abs(a1 - a0)) / step));
    for (let i = 0; i < n; i++) {
      const a = lerp(a0, a1, i / n);
      push(cx + Math.cos(a) * r, cy + Math.sin(a) * r, Math.cos(a), Math.sin(a), th);
    }
  };
  for (let px = x + r; px < x + w - r; px += step) push(px, y, 0, -1, thick.t);
  arc(x + w - r, y + r, -Math.PI / 2, 0, Math.min(thick.t, thick.r));
  for (let py = y + r; py < y + h - r; py += step) push(x + w, py, 1, 0, thick.r);
  arc(x + w - r, y + h - r, 0, Math.PI / 2, Math.min(thick.r, thick.b));
  for (let px = x + w - r; px > x + r; px -= step) push(px, y + h, 0, 1, thick.b);
  arc(x + r, y + h - r, Math.PI / 2, Math.PI, Math.min(thick.b, thick.l));
  for (let py = y + h - r; py > y + r; py -= step) push(x, py, -1, 0, thick.l);
  arc(x + r, y + r, Math.PI, Math.PI * 1.5, Math.min(thick.l, thick.t));
  const cum = new Array(pts.length);
  cum[0] = 0;
  for (let i = 1; i < pts.length; i++) cum[i] = cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  const last = pts[pts.length - 1], first = pts[0];
  const L = cum[cum.length - 1] + Math.hypot(first.x - last.x, first.y - last.y);
  return { pts, cum, L };
}

export default function SideAmbientFx({ containerRef, colors, speed = 1, dark = true, disabled = false, inset = 0 }) {
  const canvasRef = useRef(null);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const palKey = Array.isArray(colors) && colors.length === 4 ? colors.join("|") : FALLBACK.join("|");
  const spd = Number.isFinite(speed) && speed > 0 ? speed : 1;
  const inn = Number.isFinite(inset) && inset > 0 ? Math.min(inset, 14) : 0;

  useEffect(() => {
    if (!mounted || disabled) return undefined;
    const canvas = canvasRef.current;
    const host = containerRef && containerRef.current;
    if (!canvas || !host) return undefined;
    const ctx = canvas.getContext("2d");
    if (!ctx) return undefined;

    /* Stacking guard: if an ancestor of the dashboard (a page wrapper that paints the white
       gutter) forms its own stacking context with an explicit z-index, a plain z-index:1 canvas
       in <body> would end up UNDER that wrapper and the gutter would look empty. Walk up from
       the dashboard, find the outermost numeric z-index and sit just above it. */
    function fitZ() {
      let top = 0;
      for (let el = host; el && el !== document.documentElement; el = el.parentElement) {
        const zi = parseInt(window.getComputedStyle(el).zIndex, 10);
        if (Number.isFinite(zi) && zi > top && zi < 9000) top = zi;
      }
      canvas.style.zIndex = String(top + 1);
    }
    fitZ();
    const zTimer = window.setTimeout(fitZ, 1200); // layout/wrappers may settle after first paint

    const pal = palKey.split("|").map(hexRgb);
    const sprites = pal.map(makeSprite);
    const reduce = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const coarse = typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches;

    let W = 0, H = 0, dpr = 1;
    let raf = 0, timer = 0, alive = true, last = 0;
    let tSim = reduce ? 3 : 0, tReal = 0, frame = 0;
    let R = { x: 0, y: 0, w: 0, h: 0, r: CORNER_R };
    let thick = { t: 0, r: 0, b: 0, l: 0 };
    let maxThick = 0;
    let per = null, clipPath = null, rimPath = null;
    let stars = [], parts = [], sparks = [], rings = [], meteors = [];
    const comets = [
      { dir: 1, v: 250, off: 3, len: 270, c: 0, w: 2.8, s: 0 },
      { dir: -1, v: 165, off: 3, len: 210, c: 2, w: 2.2, s: 0 },
    ];
    let pulse = 0, hoverK = 0, parX = 0, nextMeteor = 1.8;
    const mouse = { x: -9999, y: -9999, valid: false, lastSpark: 0 };

    /* ---------- geometry ---------- */
    function at(s) {
      const { pts, cum, L } = per;
      const n = pts.length;
      s = ((s % L) + L) % L;
      let lo = 0, hi = n;
      while (lo < hi) { const m = (lo + hi) >> 1; if (cum[m] < s) lo = m + 1; else hi = m; }
      const i0 = lo === 0 ? 0 : lo - 1;
      const i1 = lo >= n ? 0 : lo;
      const a = pts[i0], b = pts[i1];
      const c0 = cum[i0];
      const segEnd = lo >= n ? L : cum[lo];
      const t = lo === 0 ? 0 : clamp((s - c0) / Math.max(1e-6, segEnd - c0), 0, 1);
      const nx = lerp(a.nx, b.nx, t), ny = lerp(a.ny, b.ny, t);
      const nl = Math.hypot(nx, ny) || 1;
      return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), nx: nx / nl, ny: ny / nl, th: lerp(a.th, b.th, t) };
    }
    const pos = (s, off) => { const p = at(s); return { x: p.x + p.nx * off, y: p.y + p.ny * off, th: p.th }; };
    const span = (th) => clamp(th - 6, 0, 150);

    function seed() {
      stars = []; parts = [];
      if (!per || maxThick < 5) return;
      const area = W * H - R.w * R.h;
      const nStars = clamp(Math.round(area / 2300), 36, 260);
      let guard = 0;
      while (stars.length < nStars && guard++ < nStars * 12) {
        const x = Math.random() * W, y = Math.random() * H;
        if (x > R.x - 2 && x < R.x + R.w + 2 && y > R.y - 2 && y < R.y + R.h + 2) continue;
        const z = 1 + Math.floor(Math.random() * 3);
        stars.push({ x, y, z, r: 0.35 + Math.random() * 0.45 * z, ph: Math.random() * TAU, w: rand(0.6, 2.4), big: Math.random() < 0.07, tint: Math.random() < 0.45 ? 1 + Math.floor(Math.random() * 4) : 0 });
      }
      const nParts = clamp(Math.round(per.L / (coarse ? 38 : 26)), 24, coarse ? 80 : 120);
      for (let i = 0; i < nParts; i++) {
        parts.push({ s: Math.random() * per.L, v: rand(8, 42) * (Math.random() < 0.5 ? 1 : -1), ph: Math.random() * TAU, w: rand(0.25, 0.8), size: rand(1.1, 2.6), c: Math.floor(Math.random() * 4), tw: Math.random() * TAU, x: 0, y: 0, a: 0 });
      }
      comets[0].s = 0; comets[1].s = per.L / 2;
    }

    function measure(force) {
      const hb = host.getBoundingClientRect();
      // `inn` (tablet mode) pulls the frame INSIDE the card: the card's own empty
      // padding band becomes part of the animated frame, so the effect is visible
      // even when the card runs edge-to-edge and there is no outer gutter.
      const b = { left: hb.left + inn, top: hb.top + inn, width: hb.width - inn * 2, height: hb.height - inn * 2 };
      if (!force && Math.abs(b.left - R.x) < 0.5 && Math.abs(b.top - R.y) < 0.5 && Math.abs(b.width - R.w) < 0.5 && Math.abs(b.height - R.h) < 0.5) return;
      R = { x: b.left, y: b.top, w: b.width, h: b.height, r: Math.max(3, CORNER_R - inn) };
      thick = { t: Math.max(0, b.top), r: Math.max(0, W - (b.left + b.width)), b: Math.max(0, H - (b.top + b.height)), l: Math.max(0, b.left) };
      maxThick = Math.max(thick.t, thick.r, thick.b, thick.l);
      if (b.width < 40 || b.height < 40) { per = null; clipPath = null; rimPath = null; return; }
      per = buildPerimeter(R, R.r, thick);
      clipPath = new Path2D();
      clipPath.rect(0, 0, W, H);
      rrPath(clipPath, R.x, R.y, R.w, R.h, R.r);
      rimPath = new Path2D();
      rrPath(rimPath, R.x - 2.5, R.y - 2.5, R.w + 5, R.h + 5, R.r + 2.5);
      seed();
    }

    function resize() {
      W = window.innerWidth; H = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 2);
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      canvas.style.width = W + "px"; canvas.style.height = H + "px";
      measure(true);
      if (reduce) draw(0);
    }

    /* ---------- drawing helpers ---------- */
    const glow = (ci, x, y, r, a) => { ctx.globalAlpha = a; ctx.drawImage(sprites[((ci % 4) + 4) % 4], x - r, y - r, r * 2, r * 2); };
    const palAt = (t) => { const f = ((t % 4) + 4) % 4; const i = Math.floor(f); return mix(pal[i], pal[(i + 1) % 4], f - i); };

    function trail(s, dir, len, off, col, width, aMul, ci, headR) {
      const n = 16;
      let prev = pos(s, off);
      const head = prev;
      ctx.lineCap = "round";
      for (let i = 1; i <= n; i++) {
        const q = pos(s - dir * len * (i / n), off);
        const k = 1 - i / n;
        ctx.globalAlpha = 1;
        ctx.strokeStyle = rgba(col, aMul * k * k);
        ctx.lineWidth = width * (0.25 + 0.75 * k);
        ctx.beginPath(); ctx.moveTo(prev.x, prev.y); ctx.lineTo(q.x, q.y); ctx.stroke();
        prev = q;
      }
      glow(ci, head.x, head.y, headR, Math.min(1, aMul));
    }

    function nearestOnRim() {
      const cx = clamp(mouse.x, R.x, R.x + R.w), cy = clamp(mouse.y, R.y, R.y + R.h);
      const inside = mouse.x >= R.x && mouse.x <= R.x + R.w && mouse.y >= R.y && mouse.y <= R.y + R.h;
      if (!inside) return { x: cx, y: cy, d: Math.hypot(mouse.x - cx, mouse.y - cy) };
      const dl = mouse.x - R.x, dr = R.x + R.w - mouse.x, dt = mouse.y - R.y, db = R.y + R.h - mouse.y;
      const m = Math.min(dl, dr, dt, db);
      if (m === dl) return { x: R.x, y: mouse.y, d: m };
      if (m === dr) return { x: R.x + R.w, y: mouse.y, d: m };
      if (m === dt) return { x: mouse.x, y: R.y, d: m };
      return { x: mouse.x, y: R.y + R.h, d: m };
    }

    /* ---------- one frame ---------- */
    function draw(dt) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
      ctx.clearRect(0, 0, W, H);
      if (!per || maxThick < 5) return;

      const sp = spd;
      const intro = reduce ? 1 : 1 - Math.pow(1 - clamp(tReal / 1.6, 0, 1), 3);
      const add = dark ? "lighter" : "source-over";
      const boost = dark ? 1 : 0.7;

      pulse = Math.max(0, pulse - dt * 1.4);
      ctx.save();
      ctx.clip(clipPath, "evenodd");

      /* 1 — base */
      const base = ctx.createLinearGradient(0, 0, W, H);
      if (dark) { base.addColorStop(0, "#04060d"); base.addColorStop(0.5, "#0a1228"); base.addColorStop(1, "#05101e"); }
      else { base.addColorStop(0, "#f4f6fb"); base.addColorStop(0.5, "#e6ecf6"); base.addColorStop(1, "#f1f3f9"); }
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, W, H);

      /* 2 — aurora lobes drifting around the rim (+ a few big slow ones) */
      ctx.globalCompositeOperation = add;
      for (let i = 0; i < 4; i++) {
        const s = (per.L * i) / 4 + tSim * 38 + Math.sin(tSim * 0.23 + i) * 120;
        const p = pos(s, span(at(s).th) * (0.3 + 0.3 * Math.sin(tSim * 0.4 + i * 2)));
        glow(i, p.x, p.y, 210 + 70 * Math.sin(tSim * 0.31 + i), 0.32 * intro * boost);
      }
      for (let i = 0; i < 3; i++) {
        const s = (per.L * i) / 3 - tSim * 21;
        const p = pos(s, 20);
        glow(i + 1, p.x, p.y, 420, 0.13 * intro * boost);
      }

      /* 3 — stars (parallax with mouse, twinkle) */
      parX = lerp(parX, mouse.valid ? (mouse.x / W - 0.5) * -16 : 0, 0.05);
      ctx.globalCompositeOperation = "source-over";
      const starBase = dark ? [255, 255, 255] : [60, 70, 110];
      for (let i = 0; i < stars.length; i++) {
        const st = stars[i];
        const tw = 0.5 + 0.5 * Math.sin(tSim * st.w + st.ph);
        const a = (dark ? 0.25 : 0.2) + tw * (dark ? 0.75 : 0.5);
        const x = st.x + parX * st.z, y = st.y;
        ctx.globalAlpha = a * intro;
        ctx.fillStyle = rgba(st.tint ? mix(starBase, pal[st.tint - 1], 0.7) : starBase, 1);
        if (st.r < 1) ctx.fillRect(x - st.r, y - st.r, st.r * 2, st.r * 2);
        else { ctx.beginPath(); ctx.arc(x, y, st.r, 0, TAU); ctx.fill(); }
        if (st.big && tw > 0.55) {
          const L = 3 + tw * 5;
          ctx.globalAlpha = a * 0.6 * intro;
          ctx.fillRect(x - L, y - 0.4, L * 2, 0.8);
          ctx.fillRect(x - 0.4, y - L, 0.8, L * 2);
        }
      }

      /* 4 — rim light (conic colour wheel, layered strokes = glow without blur) */
      ctx.globalCompositeOperation = add;
      let grad;
      if (typeof ctx.createConicGradient === "function") {
        grad = ctx.createConicGradient(tSim * 0.35, R.x + R.w / 2, R.y + R.h / 2);
        for (let i = 0; i < 4; i++) grad.addColorStop(i / 4, rgba(pal[i], 1));
        grad.addColorStop(1, rgba(pal[0], 1));
      } else {
        grad = ctx.createLinearGradient(R.x, R.y, R.x + R.w, R.y + R.h);
        for (let i = 0; i < 4; i++) grad.addColorStop(i / 3, rgba(pal[i], 1));
      }
      const breathe = (0.82 + 0.18 * Math.sin(tSim * 0.9)) * (1 + pulse * 1.3 + hoverK * 0.5) * intro;
      ctx.strokeStyle = grad;
      const layers = [[18, 0.035], [11, 0.06], [6, 0.11], [2.6, 0.62]];
      for (let i = 0; i < layers.length; i++) { ctx.lineWidth = layers[i][0]; ctx.globalAlpha = Math.min(1, layers[i][1] * breathe * boost); ctx.stroke(rimPath); }

      /* 5 — comets */
      const cdt = dt * sp * (1 + pulse * 1.6);
      for (let i = 0; i < comets.length; i++) {
        const c = comets[i];
        c.s += c.dir * c.v * cdt;
        const col = palAt(tSim * 0.25 + c.c);
        trail(c.s, c.dir, c.len, c.off, col, c.w, 0.95 * intro, c.c, 24);
      }

      /* 6 — fireflies (cursor-attracted) + constellation links */
      for (let i = 0; i < parts.length; i++) {
        const p = parts[i];
        p.s += p.v * dt * sp;
        const q = at(p.s);
        const f = 0.5 + 0.5 * Math.sin(tSim * p.w + p.ph);
        let x = q.x + q.nx * (2.5 + f * span(q.th)), y = q.y + q.ny * (2.5 + f * span(q.th));
        let near = 0;
        if (mouse.valid) {
          const dx = mouse.x - x, dy = mouse.y - y, dd = Math.hypot(dx, dy);
          if (dd < 130) { near = 1 - dd / 130; x += dx * near * 0.35; y += dy * near * 0.35; }
        }
        p.x = x; p.y = y;
        p.a = clamp(0.45 + 0.4 * Math.sin(tSim * 1.7 + p.tw) + near * 0.4, 0.15, 1);
        glow(p.c, x, y, p.size * (5 + near * 5), p.a * 0.85 * intro);
      }
      ctx.lineWidth = 0.7;
      for (let i = 0; i < parts.length; i++) {
        const a = parts[i];
        for (let j = i + 1; j < parts.length; j++) {
          const b = parts[j];
          const dx = a.x - b.x; if (dx > 66 || dx < -66) continue;
          const dy = a.y - b.y; if (dy > 66 || dy < -66) continue;
          const d = Math.hypot(dx, dy);
          if (d < 66) {
            ctx.globalAlpha = 1;
            ctx.strokeStyle = rgba(pal[a.c], (1 - d / 66) * 0.3 * intro);
            ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
          }
        }
      }

      /* 7 — shooting stars */
      nextMeteor -= dt;
      if (nextMeteor <= 0 && !reduce) {
        nextMeteor = rand(2.6, 6.5) / sp;
        const s0 = Math.random() * per.L;
        meteors.push({ s: s0, dir: Math.random() < 0.5 ? 1 : -1, v: rand(560, 860), len: rand(170, 300), f: Math.random(), c: Math.floor(Math.random() * 4), age: 0, life: 1.7 });
      }
      for (let i = meteors.length - 1; i >= 0; i--) {
        const m = meteors[i];
        m.age += dt; m.s += m.dir * m.v * dt * sp;
        if (m.age > m.life) { meteors.splice(i, 1); continue; }
        const fade = Math.sin(clamp(m.age / m.life, 0, 1) * Math.PI);
        const th = at(m.s).th;
        trail(m.s, m.dir, m.len, 2.5 + m.f * span(th) * 0.7, mix(pal[m.c], [255, 255, 255], 0.5), 1.9, 0.95 * fade, m.c, 10);
      }

      /* 8 — cursor: rim light follows + halo + sparks */
      let target = 0;
      if (mouse.valid) {
        const n = nearestOnRim();
        target = clamp(1 - n.d / 240, 0, 1);
        target = target * target;
        if (target > 0.01) {
          const col = Math.floor((tSim * 0.5) % 4);
          glow(col, n.x, n.y, 130, 0.55 * target * boost);
          glow(col + 1, n.x, n.y, 46, 0.9 * target);
        }
        const outside = !(mouse.x >= R.x && mouse.x <= R.x + R.w && mouse.y >= R.y && mouse.y <= R.y + R.h);
        if (outside) glow(Math.floor((tSim * 0.7) % 4), mouse.x, mouse.y, 70, 0.4);
      }
      hoverK = lerp(hoverK, target, 0.08);
      for (let i = sparks.length - 1; i >= 0; i--) {
        const sk = sparks[i];
        sk.life -= dt;
        if (sk.life <= 0) { sparks.splice(i, 1); continue; }
        sk.vy += 90 * dt; sk.x += sk.vx * dt; sk.y += sk.vy * dt;
        glow(sk.c, sk.x, sk.y, 3 + sk.life * 7, clamp(sk.life / 0.9, 0, 1) * 0.9);
      }

      /* 9 — click shockwaves leaking around the card */
      ctx.globalCompositeOperation = add;
      for (let i = rings.length - 1; i >= 0; i--) {
        const rg = rings[i];
        rg.age += dt;
        if (rg.age > 1.15) { rings.splice(i, 1); continue; }
        const k = rg.age / 1.15;
        ctx.globalAlpha = Math.pow(1 - k, 2) * 0.65 * boost;
        ctx.strokeStyle = rgba(pal[rg.c], 1);
        ctx.lineWidth = 2.2 * (1 - k) + 0.6;
        ctx.beginPath(); ctx.arc(rg.x, rg.y, k * 560, 0, TAU); ctx.stroke();
      }

      ctx.restore();
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
    }

    /* ---------- loop ---------- */
    function tick(now) {
      if (!alive) return;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
      last = now;
      tReal += dt; tSim += dt * spd; frame++;
      if (frame % 24 === 0) measure(false);
      if (!per || maxThick < 5) {
        ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height);
        timer = window.setTimeout(() => { last = 0; raf = requestAnimationFrame(tick); }, 400);
        return;
      }
      draw(dt);
      if (frame === 2) canvas.style.opacity = "1";
      raf = requestAnimationFrame(tick);
    }

    /* ---------- events ---------- */
    function onMove(e) {
      mouse.x = e.clientX; mouse.y = e.clientY; mouse.valid = true;
      if (!per) return;
      const n = nearestOnRim();
      const outside = !(mouse.x >= R.x && mouse.x <= R.x + R.w && mouse.y >= R.y && mouse.y <= R.y + R.h);
      if ((outside || n.d < 30) && tReal - mouse.lastSpark > 0.035 && sparks.length < 90) {
        mouse.lastSpark = tReal;
        const sx = outside ? mouse.x : n.x, sy = outside ? mouse.y : n.y;
        sparks.push({ x: sx, y: sy, vx: rand(-40, 40), vy: rand(-55, 10), life: rand(0.5, 0.9), c: Math.floor(Math.random() * 4) });
      }
    }
    function onLeave() { mouse.valid = false; }
    function onUp(e) { if (e.pointerType === "touch" || e.pointerType === "pen") mouse.valid = false; }
    function onDown(e) { rings.push({ x: e.clientX, y: e.clientY, age: 0, c: Math.floor(Math.random() * 4) }); pulse = 1; }
    function onVis() {
      if (document.hidden) { cancelAnimationFrame(raf); clearTimeout(timer); last = 0; }
      else if (alive && !reduce) { last = 0; raf = requestAnimationFrame(tick); }
    }

    resize();
    window.addEventListener("resize", resize);
    let ro = null;
    if (typeof ResizeObserver === "function") { ro = new ResizeObserver(() => measure(false)); ro.observe(host); }
    if (reduce) { canvas.style.opacity = "1"; }
    else {
      window.addEventListener("pointermove", onMove, { passive: true });
      window.addEventListener("pointerdown", onDown, { passive: true });
      window.addEventListener("pointerup", onUp, { passive: true });
      window.addEventListener("pointercancel", onUp, { passive: true });
      document.documentElement.addEventListener("pointerleave", onLeave);
      document.addEventListener("visibilitychange", onVis);
      raf = requestAnimationFrame(tick);
    }

    return () => {
      alive = false;
      cancelAnimationFrame(raf); clearTimeout(timer); clearTimeout(zTimer);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      document.removeEventListener("visibilitychange", onVis);
      if (ro) ro.disconnect();
    };
  }, [mounted, disabled, dark, palKey, spd, inn, containerRef]);

  if (!mounted || disabled) return null;
  return createPortal(
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-lg-keep="1"
      style={{
        position: "fixed", inset: 0, zIndex: 1, pointerEvents: "none",
        opacity: 0, transition: "opacity 900ms ease", contain: "strict",
      }}
    />,
    document.body
  );
}
