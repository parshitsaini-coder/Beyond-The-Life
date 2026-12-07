"use client";
/* ============================================================
   EDGE LIGHT FX — rim glow + comets circling the app's edge
   ============================================================
   The app now runs FULL-SCREEN (no bezel / gutter around it). This overlay keeps
   only the part that orbits the edges and corners:
     1. a rotating conic "rim light" hugging the screen edge (layered strokes = glow
        without any CSS blur / backdrop-filter — the app-wide no-blur rule)
     2. two comets racing around the rim in opposite directions
     3. the rim brightens near the cursor, and pulses on every click/tap
   The old space background, stars, aurora, fireflies, constellation lines, shooting
   stars and click shockwave rings were removed on purpose.

   One fixed <canvas> portalled into <body>, pointer-events:none, aria-hidden.
   Colours + speed come from Setting → Background; its own switch is
   Setting → Background → Edge Light Animation (state.sideFx).
   prefers-reduced-motion → one static frame. Pauses while the tab is hidden.
   ============================================================ */
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

const FALLBACK = ["#FCA311", "#98C1D9", "#E07A5F", "#81B29A"];
const TAU = Math.PI * 2;
const RIM_RADIUS = 16; // corner radius of the light track

const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
const lerp = (a, b, t) => a + (b - a) * t;

function hexRgb(hex) {
  const ok = /^#[0-9a-fA-F]{6}$/.test(hex) ? hex : "#cccccc";
  return [parseInt(ok.slice(1, 3), 16), parseInt(ok.slice(3, 5), 16), parseInt(ok.slice(5, 7), 16)];
}
const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)].map(Math.round);

/* Pre-rendered soft glow sprite — much cheaper than a radial gradient per draw. */
function makeSprite(c) {
  const S = 128;
  const cv = document.createElement("canvas");
  cv.width = cv.height = S;
  const g = cv.getContext("2d");
  const grad = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  grad.addColorStop(0, rgba(mix(c, [255, 255, 255], 0.55), 1));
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

/* Clockwise outline of the rounded rect with cumulative length, so comets can be placed
   by arc-length `s` and flow smoothly round the corners. */
function buildPerimeter(x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  const step = 5;
  const pts = [];
  const push = (px, py, nx, ny) => pts.push({ x: px, y: py, nx, ny });
  const arc = (cx, cy, a0, a1) => {
    const n = Math.max(4, Math.ceil((r * Math.abs(a1 - a0)) / step));
    for (let i = 0; i < n; i++) { const a = lerp(a0, a1, i / n); push(cx + Math.cos(a) * r, cy + Math.sin(a) * r, Math.cos(a), Math.sin(a)); }
  };
  for (let px = x + r; px < x + w - r; px += step) push(px, y, 0, -1);
  arc(x + w - r, y + r, -Math.PI / 2, 0);
  for (let py = y + r; py < y + h - r; py += step) push(x + w, py, 1, 0);
  arc(x + w - r, y + h - r, 0, Math.PI / 2);
  for (let px = x + w - r; px > x + r; px -= step) push(px, y + h, 0, 1);
  arc(x + r, y + h - r, Math.PI / 2, Math.PI);
  for (let py = y + h - r; py > y + r; py -= step) push(x, py, -1, 0);
  arc(x + r, y + r, Math.PI, Math.PI * 1.5);
  const cum = new Array(pts.length);
  cum[0] = 0;
  for (let i = 1; i < pts.length; i++) cum[i] = cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  const last = pts[pts.length - 1], first = pts[0];
  return { pts, cum, L: cum[cum.length - 1] + Math.hypot(first.x - last.x, first.y - last.y) };
}

export default function SideAmbientFx({ containerRef, colors, speed = 1, dark = true, disabled = false, inset = 6 }) {
  const canvasRef = useRef(null);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const palKey = Array.isArray(colors) && colors.length === 4 ? colors.join("|") : FALLBACK.join("|");
  const spd = Number.isFinite(speed) && speed > 0 ? speed : 1;
  const inn = Number.isFinite(inset) && inset >= 0 ? Math.min(inset, 20) : 6;

  useEffect(() => {
    if (!mounted || disabled) return undefined;
    const canvas = canvasRef.current;
    const host = containerRef && containerRef.current;
    if (!canvas || !host) return undefined;
    const ctx = canvas.getContext("2d");
    if (!ctx) return undefined;

    /* Stacking guard: sit just above any numeric z-index an ancestor of the app forms. */
    function fitZ() {
      let top = 0;
      for (let el = host; el && el !== document.documentElement; el = el.parentElement) {
        const zi = parseInt(window.getComputedStyle(el).zIndex, 10);
        if (Number.isFinite(zi) && zi > top && zi < 9000) top = zi;
      }
      canvas.style.zIndex = String(top + 1);
    }
    fitZ();
    const zTimer = window.setTimeout(fitZ, 1200);

    const pal = palKey.split("|").map(hexRgb);
    const sprites = pal.map(makeSprite);
    const reduce = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let W = 0, H = 0, dpr = 1, raf = 0, timer = 0, alive = true, last = 0, frame = 0;
    let tSim = reduce ? 3 : 0, tReal = 0;
    let R = { x: 0, y: 0, w: 0, h: 0 };
    let per = null, rimPath = null;
    const comets = [
      { dir: 1, v: 260, len: 280, c: 0, w: 2.8, s: 0 },
      { dir: -1, v: 170, len: 220, c: 2, w: 2.2, s: 0 },
    ];
    let pulse = 0, hoverK = 0;
    const mouse = { x: -9999, y: -9999, valid: false };

    function at(s) {
      const { pts, cum, L } = per;
      const n = pts.length;
      s = ((s % L) + L) % L;
      let lo = 0, hi = n;
      while (lo < hi) { const m = (lo + hi) >> 1; if (cum[m] < s) lo = m + 1; else hi = m; }
      const i0 = lo === 0 ? 0 : lo - 1, i1 = lo >= n ? 0 : lo;
      const a = pts[i0], b = pts[i1];
      const segEnd = lo >= n ? L : cum[lo];
      const t = lo === 0 ? 0 : clamp((s - cum[i0]) / Math.max(1e-6, segEnd - cum[i0]), 0, 1);
      const nx = lerp(a.nx, b.nx, t), ny = lerp(a.ny, b.ny, t), nl = Math.hypot(nx, ny) || 1;
      return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), nx: nx / nl, ny: ny / nl };
    }
    const pos = (s, off) => { const p = at(s); return { x: p.x + p.nx * off, y: p.y + p.ny * off }; };

    function measure(force) {
      const hb = host.getBoundingClientRect();
      const x = hb.left + inn, y = hb.top + inn, w = hb.width - inn * 2, h = hb.height - inn * 2;
      if (!force && Math.abs(x - R.x) < 0.5 && Math.abs(y - R.y) < 0.5 && Math.abs(w - R.w) < 0.5 && Math.abs(h - R.h) < 0.5) return;
      R = { x, y, w, h };
      if (w < 40 || h < 40) { per = null; rimPath = null; return; }
      per = buildPerimeter(x, y, w, h, RIM_RADIUS);
      rimPath = new Path2D();
      rrPath(rimPath, x, y, w, h, RIM_RADIUS);
      comets[0].s = 0; comets[1].s = per.L / 2;
    }

    function resize() {
      W = window.innerWidth; H = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      canvas.style.width = W + "px"; canvas.style.height = H + "px";
      measure(true);
      if (reduce) draw(0);
    }

    const glow = (ci, x, y, r, a) => { ctx.globalAlpha = a; ctx.drawImage(sprites[((ci % 4) + 4) % 4], x - r, y - r, r * 2, r * 2); };
    const palAt = (t) => { const f = ((t % 4) + 4) % 4; const i = Math.floor(f); return mix(pal[i], pal[(i + 1) % 4], f - i); };

    function trail(s, dir, len, col, width, a, ci, headR) {
      const n = 16;
      let prev = pos(s, 0);
      const head = prev;
      ctx.lineCap = "round";
      for (let i = 1; i <= n; i++) {
        const q = pos(s - dir * len * (i / n), 0);
        const k = 1 - i / n;
        ctx.globalAlpha = 1;
        ctx.strokeStyle = rgba(col, a * k * k);
        ctx.lineWidth = width * (0.25 + 0.75 * k);
        ctx.beginPath(); ctx.moveTo(prev.x, prev.y); ctx.lineTo(q.x, q.y); ctx.stroke();
        prev = q;
      }
      glow(ci, head.x, head.y, headR, Math.min(1, a));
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

    function draw(dt) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
      ctx.clearRect(0, 0, W, H);
      if (!per) return;
      const intro = reduce ? 1 : 1 - Math.pow(1 - clamp(tReal / 1.6, 0, 1), 3);
      const add = dark ? "lighter" : "source-over";
      const boost = dark ? 1 : 0.75;
      pulse = Math.max(0, pulse - dt * 1.4);

      ctx.globalCompositeOperation = add;

      /* rim light — conic colour wheel, layered strokes (glow without blur) */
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
      const layers = [[14, 0.04], [8, 0.07], [4.5, 0.13], [2.2, 0.65]];
      for (let i = 0; i < layers.length; i++) {
        ctx.lineWidth = layers[i][0];
        ctx.globalAlpha = Math.min(1, layers[i][1] * breathe * boost);
        ctx.stroke(rimPath);
      }

      /* comets circling the edge and round the corners */
      const cdt = dt * spd * (1 + pulse * 1.6);
      for (let i = 0; i < comets.length; i++) {
        const c = comets[i];
        c.s += c.dir * c.v * cdt;
        trail(c.s, c.dir, c.len, palAt(tSim * 0.25 + c.c), c.w, 0.95 * intro, c.c, 22);
      }

      /* rim lights up near the cursor */
      let target = 0;
      if (mouse.valid) {
        const n = nearestOnRim();
        target = clamp(1 - n.d / 220, 0, 1);
        target *= target;
        if (target > 0.01) {
          const col = Math.floor((tSim * 0.5) % 4);
          glow(col, n.x, n.y, 110, 0.5 * target * boost);
          glow(col + 1, n.x, n.y, 40, 0.85 * target);
        }
      }
      hoverK = lerp(hoverK, target, 0.08);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
    }

    function tick(now) {
      if (!alive) return;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
      last = now;
      tReal += dt; tSim += dt * spd; frame++;
      if (frame % 24 === 0) measure(false);
      // Scroll smoothness: don't repaint the full-screen canvas while the page is being scrolled / touched.
      if (document.documentElement.dataset.btlScrolling !== "1") draw(dt);
      if (frame === 2) canvas.style.opacity = "1";
      raf = requestAnimationFrame(tick);
    }

    function onMove(e) { mouse.x = e.clientX; mouse.y = e.clientY; mouse.valid = true; }
    function onLeave() { mouse.valid = false; }
    function onDown() { pulse = 1; }
    function onUp(e) { if (e.pointerType === "touch" || e.pointerType === "pen") mouse.valid = false; }
    function onVis() {
      if (document.hidden) { cancelAnimationFrame(raf); last = 0; }
      else if (alive && !reduce) { last = 0; raf = requestAnimationFrame(tick); }
    }

    resize();
    window.addEventListener("resize", resize);
    let ro = null;
    if (typeof ResizeObserver === "function") { ro = new ResizeObserver(() => measure(false)); ro.observe(host); }
    if (reduce) canvas.style.opacity = "1";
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
      style={{ position: "fixed", inset: 0, zIndex: 1, pointerEvents: "none", opacity: 0, transition: "opacity 900ms ease", contain: "strict" }}
    />,
    document.body
  );
}
