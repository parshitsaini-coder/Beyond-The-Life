/* ---------------------------------------------------------------
   PDF STUDIO — report builder
   Builds a pdfmake docDefinition for the Analytics → "PDF" export.
   Every chart / widget / hero banner is drawn on a <canvas> at a
   resolution set by the chosen QUALITY, so the PDF looks identical in
   every viewer (no emoji glyphs, no font surprises) and the quality
   dial genuinely changes sharpness + file size.
   Pure browser code (uses document.createElement("canvas")).
   --------------------------------------------------------------- */

export const PDF_CATEGORIES = [
  { id: "overview",   label: "Overview & Streak",  short: "Score, trend, heatmap", color: "#6366f1", ic: "chart" },
  { id: "mood",       label: "Mood",               short: "Daily mood & balance",  color: "#f59e0b", ic: "smile" },
  { id: "dailyGoals", label: "Daily Goals",        short: "Completion & log",      color: "#10b981", ic: "check" },
  { id: "extryGoals", label: "Extra Goals",        short: "Bonus goals progress",  color: "#ec4899", ic: "target" },
  { id: "timeTable",  label: "Time Table",         short: "Schedule adherence",    color: "#8b5cf6", ic: "clock" },
  { id: "focus",      label: "Focus Timer",        short: "Deep-work minutes",     color: "#06b6d4", ic: "timer" },
  { id: "fitness",    label: "Fitness",            short: "Exercise · Yoga · Pranayama", color: "#ef4444", ic: "dumbbell" },
  { id: "water",      label: "Water",              short: "Hydration vs goal",     color: "#3b82f6", ic: "drop" },
  { id: "money",      label: "Money",              short: "Earn, spend & photos",  color: "#f97316", ic: "wallet" },
  { id: "memories",   label: "Memories & Photos",  short: "Notes and day photos",  color: "#84cc16", ic: "camera" },
];

export const PDF_QUALITY = {
  draft:    { label: "Draft",    s: 1,   jpg: 0.6,  note: "Smallest file · quick share", dpi: "~72 dpi" },
  standard: { label: "Standard", s: 1.6, jpg: 0.78, note: "Balanced · great on screens", dpi: "~115 dpi" },
  high:     { label: "High",     s: 2.2, jpg: 0.88, note: "Crisp · zoom friendly",       dpi: "~160 dpi" },
  ultra:    { label: "Ultra",    s: 3,   jpg: 0.95, note: "Print-ready · biggest file",  dpi: "~216 dpi" },
};

export const PDF_THEMES = {
  sunrise:  { label: "Sunrise",  a: "#ff7e5f", b: "#feb47b", c: "#7b2ff7" },
  ocean:    { label: "Ocean",    a: "#2193b0", b: "#6dd5ed", c: "#1e3c72" },
  forest:   { label: "Forest",   a: "#11998e", b: "#38ef7d", c: "#0b3d2e" },
  midnight: { label: "Midnight", a: "#5b3df5", b: "#c471ed", c: "#12123a" },
};

/* ---------- tiny helpers ---------- */
const PAGE = "#f3f4f8", INK = "#1d2236", MUTED = "#6b7390", LINE = "#e4e7f0", CW = 531;
const FONT = 'Inter, "Segoe UI", system-ui, -apple-system, sans-serif';
const num = (v) => (Number.isFinite(+v) ? +v : 0);
const sumObj = (o) => Object.values(o || {}).reduce((a, b) => a + num(b), 0);
const dISO = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const isoRange = (from, to) => {
  const out = [];
  const a = new Date(from + "T00:00:00"), b = new Date(to + "T00:00:00");
  if (isNaN(a) || isNaN(b) || a > b) return out;
  for (const d = new Date(a); d <= b; d.setDate(d.getDate() + 1)) out.push(dISO(d));
  return out;
};
const fShort = (iso) => new Date(iso + "T00:00:00").toLocaleDateString(undefined, { day: "2-digit", month: "short" });
const fLong = (iso) => new Date(iso + "T00:00:00").toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" });
const fDay = (iso) => new Date(iso + "T00:00:00").toLocaleDateString(undefined, { weekday: "short", day: "2-digit", month: "short" });
const fMins = (m) => { m = Math.round(m); const h = Math.floor(m / 60); return h ? `${h}h ${m % 60}m` : `${m}m`; };
const strip = (s) => String(s || "").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
const clip = (s, n) => { s = String(s || ""); return s.length > n ? s.slice(0, n - 1) + "…" : s; };
const hexA = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
const shade = (hex, amt) => {
  const n = parseInt(hex.slice(1), 16);
  const f = (c) => Math.max(0, Math.min(255, Math.round(amt < 0 ? c * (1 + amt) : c + (255 - c) * amt)));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
};
const niceMax = (v) => {
  if (v <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v))), m = v / p;
  return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p;
};
const tick = () => new Promise((r) => setTimeout(r, 0));

function cv(w, h, s, draw) {
  const c = document.createElement("canvas");
  c.width = Math.round(w * s); c.height = Math.round(h * s);
  const x = c.getContext("2d");
  x.scale(s, s);
  x.textBaseline = "middle";
  draw(x, w, h);
  return c;
}
function rr(x, px, py, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  x.beginPath();
  x.moveTo(px + r, py);
  x.arcTo(px + w, py, px + w, py + h, r);
  x.arcTo(px + w, py + h, px, py + h, r);
  x.arcTo(px, py + h, px, py, r);
  x.arcTo(px, py, px + w, py, r);
  x.closePath();
}
function topRound(x, px, py, w, h, r) { // bar with rounded top only
  r = Math.min(r, w / 2, h);
  x.beginPath();
  x.moveTo(px, py + h); x.lineTo(px, py + r);
  x.arcTo(px, py, px + r, py, r);
  x.arcTo(px + w, py, px + w, py + r, r);
  x.lineTo(px + w, py + h); x.closePath();
}

/* ---------- line icons (drawn, never emoji) ---------- */
function icon(x, type, cx, cy, sz, col, lw = 2) {
  x.save();
  x.translate(cx, cy); x.scale(sz / 24, sz / 24);
  x.strokeStyle = col; x.fillStyle = col; x.lineWidth = lw; x.lineCap = "round"; x.lineJoin = "round";
  const circ = (px, py, r, fill) => { x.beginPath(); x.arc(px, py, r, 0, Math.PI * 2); fill ? x.fill() : x.stroke(); };
  const ln = (a, b, c, d) => { x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); x.stroke(); };
  switch (type) {
    case "flame":
      x.beginPath(); x.moveTo(0, -11); x.bezierCurveTo(7, -4, 9, 0, 9, 5); x.bezierCurveTo(9, 10, 5, 12, 0, 12);
      x.bezierCurveTo(-5, 12, -9, 10, -9, 5); x.bezierCurveTo(-9, 1, -6, -2, -4, -4); x.bezierCurveTo(-3, -1, -2, 0, 0, -11); x.stroke(); break;
    case "smile": circ(0, 0, 10); circ(-4, -3, 1.3, true); circ(4, -3, 1.3, true);
      x.beginPath(); x.arc(0, 1, 5.5, 0.15 * Math.PI, 0.85 * Math.PI); x.stroke(); break;
    case "check": circ(0, 0, 10); x.beginPath(); x.moveTo(-4.5, 0.5); x.lineTo(-1.2, 4); x.lineTo(5, -3.5); x.stroke(); break;
    case "target": circ(0, 0, 10); circ(0, 0, 5.5); circ(0, 0, 1.6, true); break;
    case "clock": circ(0, 0, 10); x.beginPath(); x.moveTo(0, -5.5); x.lineTo(0, 0); x.lineTo(4.2, 3); x.stroke(); break;
    case "timer": circ(0, 2, 8.5); ln(-3, -9.5, 3, -9.5); ln(0, 2, 0, -3); ln(6.5, -4, 8, -5.5); break;
    case "dumbbell": ln(-7, 0, 7, 0); ln(-7, -5.5, -7, 5.5); ln(7, -5.5, 7, 5.5); ln(-10.5, -3, -10.5, 3); ln(10.5, -3, 10.5, 3); break;
    case "drop":
      x.beginPath(); x.moveTo(0, -11); x.bezierCurveTo(6, -3, 8.5, 1, 8.5, 4.5); x.bezierCurveTo(8.5, 9, 4.5, 11.5, 0, 11.5);
      x.bezierCurveTo(-4.5, 11.5, -8.5, 9, -8.5, 4.5); x.bezierCurveTo(-8.5, 1, -6, -3, 0, -11); x.stroke(); break;
    case "wallet": rr(x, -10.5, -7, 21, 15, 3); x.stroke(); ln(-10.5, -3, 10.5, -3); circ(6, 3, 1.4, true); break;
    case "camera": rr(x, -10.5, -6, 21, 15, 3); x.stroke(); circ(0, 1.5, 4); ln(-3.5, -6, -2, -9); ln(-2, -9, 2, -9); ln(2, -9, 3.5, -6); break;
    case "chart": ln(-9, 10, 9, 10); rr(x, -8, 0, 4, 10, 1); x.stroke(); rr(x, -2, -6, 4, 16, 1); x.stroke(); rr(x, 4, -10, 4, 20, 1); x.stroke(); break;
    case "cal": rr(x, -10, -8, 20, 19, 3); x.stroke(); ln(-10, -2, 10, -2); ln(-5, -11, -5, -6); ln(5, -11, 5, -6); break;
    case "spark":
      x.beginPath(); x.moveTo(0, -11); x.quadraticCurveTo(1.5, -1.5, 11, 0); x.quadraticCurveTo(1.5, 1.5, 0, 11);
      x.quadraticCurveTo(-1.5, 1.5, -11, 0); x.quadraticCurveTo(-1.5, -1.5, 0, -11); x.fill(); break;
    default: circ(0, 0, 9);
  }
  x.restore();
}

/* ---------- widget frames ---------- */
function hero(s, q, { title, sub, color, ic, chips = [] }) {
  const H = 132;
  const c = cv(CW, H, s, (x) => {
    x.fillStyle = PAGE; x.fillRect(0, 0, CW, H);
    x.save(); rr(x, 0, 0, CW, H, 20); x.clip();
    const g = x.createLinearGradient(0, 0, CW, H);
    g.addColorStop(0, color); g.addColorStop(1, shade(color, -0.45));
    x.fillStyle = g; x.fillRect(0, 0, CW, H);
    const rg = x.createRadialGradient(CW - 70, 10, 5, CW - 70, 10, 190);
    rg.addColorStop(0, "rgba(255,255,255,0.34)"); rg.addColorStop(1, "rgba(255,255,255,0)");
    x.fillStyle = rg; x.fillRect(0, 0, CW, H);
    x.strokeStyle = "rgba(255,255,255,0.14)"; x.lineWidth = 1;
    for (let i = 0; i < 4; i++) { x.beginPath(); x.arc(CW - 56, 70, 40 + i * 24, 0, Math.PI * 2); x.stroke(); }
    icon(x, ic, CW - 56, 70, 84, "rgba(255,255,255,0.28)", 1.5);
    x.restore();
    x.fillStyle = "rgba(255,255,255,0.22)"; rr(x, 22, 22, 46, 46, 14); x.fill();
    icon(x, ic, 45, 45, 24, "#fff", 2);
    x.fillStyle = "#fff"; x.font = `800 23px ${FONT}`; x.textAlign = "left"; x.fillText(title, 82, 36);
    x.fillStyle = "rgba(255,255,255,0.82)"; x.font = `500 11.5px ${FONT}`; x.fillText(sub, 82, 58);
    let cx = 22;
    x.font = `700 10.5px ${FONT}`;
    chips.forEach((t) => {
      const w = x.measureText(t).width + 22;
      x.fillStyle = "rgba(255,255,255,0.2)"; rr(x, cx, 92, w, 24, 12); x.fill();
      x.fillStyle = "#fff"; x.fillText(t, cx + 11, 104.5);
      cx += w + 8;
    });
  });
  return { image: c.toDataURL("image/jpeg", q), width: CW, margin: [0, 0, 0, 12] };
}

function card(s, q, { w = CW, h, title, sub, color, inner }) {
  const c = cv(w, h, s, (x) => {
    x.fillStyle = PAGE; x.fillRect(0, 0, w, h);
    x.fillStyle = "#fff"; rr(x, 0.5, 0.5, w - 1, h - 1, 16); x.fill();
    x.strokeStyle = LINE; x.lineWidth = 1; x.stroke();
    x.fillStyle = color; rr(x, 16, 17, 4, 14, 2); x.fill();
    x.fillStyle = INK; x.font = `700 13px ${FONT}`; x.textAlign = "left"; x.fillText(title, 28, 24);
    if (sub) { x.fillStyle = MUTED; x.font = `500 10.5px ${FONT}`; x.textAlign = "right"; x.fillText(sub, w - 16, 24); }
    x.textAlign = "left";
    inner(x, { x: 16, y: 46, w: w - 32, h: h - 46 - 12 });
  });
  return { image: c.toDataURL("image/jpeg", q), width: w };
}

function kpis(s, q, tiles) {
  const n = tiles.length, gap = 10, tw = (CW - gap * (n - 1)) / n, h = 78;
  const c = cv(CW, h, s, (x) => {
    x.fillStyle = PAGE; x.fillRect(0, 0, CW, h);
    tiles.forEach((t, i) => {
      const px = i * (tw + gap);
      x.fillStyle = "#fff"; rr(x, px + 0.5, 0.5, tw - 1, h - 1, 14); x.fill();
      x.strokeStyle = LINE; x.lineWidth = 1; x.stroke();
      x.fillStyle = t.color; rr(x, px + 12, 14, 18, 4, 2); x.fill();
      x.textAlign = "left"; x.fillStyle = MUTED; x.font = `700 8.5px ${FONT}`;
      x.fillText(String(t.label).toUpperCase(), px + 12, 28);
      x.fillStyle = INK; x.font = `800 ${tw < 110 ? 17 : 20}px ${FONT}`;
      x.fillText(String(t.value), px + 12, 50);
      if (t.sub) { x.fillStyle = t.color; x.font = `600 9px ${FONT}`; x.fillText(clip(t.sub, Math.floor(tw / 5)), px + 12, 67); }
      if (t.ring !== undefined) {
        const rx = px + tw - 26, ry = 40, r = 13;
        x.lineWidth = 4; x.strokeStyle = hexA(t.color, 0.18); x.beginPath(); x.arc(rx, ry, r, 0, Math.PI * 2); x.stroke();
        x.strokeStyle = t.color; x.lineCap = "round"; x.beginPath();
        x.arc(rx, ry, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.001, Math.min(1, t.ring))); x.stroke();
      }
    });
  });
  return { image: c.toDataURL("image/jpeg", q), width: CW, margin: [0, 0, 0, 12] };
}

/* ---------- chart bodies ---------- */
function barsInner(x, b, { labels, series, goal, stacked, fmt = (v) => String(Math.round(v)), max }) {
  const n = labels.length; if (!n) return;
  const padL = 34, padB = 18, px = b.x + padL, py = b.y + 6, pw = b.w - padL, ph = b.h - padB - 6;
  const raw = max || Math.max(1, goal || 0, ...(stacked
    ? labels.map((_, i) => series.reduce((a, se) => a + num(se.values[i]), 0))
    : series.flatMap((se) => se.values.map(num))));
  const mx = max || niceMax(raw);
  x.font = `500 8.5px ${FONT}`; x.textAlign = "right"; x.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const y = py + ph - (ph * i) / 4;
    x.strokeStyle = i === 0 ? "#cfd4e4" : "#eef0f6"; x.beginPath(); x.moveTo(px, y); x.lineTo(px + pw, y); x.stroke();
    x.fillStyle = MUTED; x.fillText(fmt((mx * i) / 4), px - 6, y);
  }
  const slot = pw / n, per = stacked ? 1 : series.length;
  const bw = Math.max(1.5, Math.min(20, (slot * 0.74) / per));
  for (let i = 0; i < n; i++) {
    const gx = px + slot * i + slot / 2;
    let acc = 0;
    series.forEach((se, j) => {
      const v = num(se.values[i]); if (v <= 0) return;
      const h = Math.max(1.5, (v / mx) * ph);
      const bx = stacked ? gx - bw / 2 : gx - (bw * per) / 2 + bw * j;
      const by = stacked ? py + ph - ((acc + v) / mx) * ph : py + ph - h;
      const g = x.createLinearGradient(0, by, 0, by + h);
      g.addColorStop(0, se.color); g.addColorStop(1, hexA(se.color, 0.55));
      x.fillStyle = g; topRound(x, bx, by, bw - (per > 1 ? 0.8 : 0), h, Math.min(4, bw / 2)); x.fill();
      acc += v;
    });
  }
  const every = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(pw / 38))));
  x.fillStyle = MUTED; x.font = `500 8.5px ${FONT}`; x.textAlign = "center";
  labels.forEach((l, i) => { if (i % every === 0) x.fillText(l, px + slot * i + slot / 2, py + ph + 11); });
  if (goal) {
    const gy = py + ph - (goal / mx) * ph;
    x.setLineDash([4, 3]); x.strokeStyle = "#ef4444"; x.lineWidth = 1.2;
    x.beginPath(); x.moveTo(px, gy); x.lineTo(px + pw, gy); x.stroke(); x.setLineDash([]);
  }
  if (series.length > 1 || series[0]?.name) { // legend (top-right)
    x.textAlign = "left"; x.font = `600 8.5px ${FONT}`;
    let lx = b.x + b.w; const ly = b.y - 4;
    [...series].reverse().forEach((se) => {
      if (!se.name) return;
      const tw = x.measureText(se.name).width; lx -= tw + 22;
      x.fillStyle = se.color; rr(x, lx, ly - 4, 8, 8, 2.5); x.fill();
      x.fillStyle = MUTED; x.fillText(se.name, lx + 12, ly);
    });
  }
}

function lineInner(x, b, { labels, values, color, max = 100, fmt = (v) => `${Math.round(v)}%` }) {
  const n = labels.length; if (!n) return;
  const padL = 34, padB = 18, px = b.x + padL, py = b.y + 6, pw = b.w - padL, ph = b.h - padB - 6;
  x.font = `500 8.5px ${FONT}`; x.textAlign = "right"; x.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const y = py + ph - (ph * i) / 4;
    x.strokeStyle = i === 0 ? "#cfd4e4" : "#eef0f6"; x.beginPath(); x.moveTo(px, y); x.lineTo(px + pw, y); x.stroke();
    x.fillStyle = MUTED; x.fillText(fmt((max * i) / 4), px - 6, y);
  }
  const X = (i) => px + (n === 1 ? pw / 2 : (pw * i) / (n - 1));
  const Y = (v) => py + ph - (Math.min(max, Math.max(0, v)) / max) * ph;
  const pts = values.map((v, i) => (v === undefined || v === null ? null : [X(i), Y(v)])).filter(Boolean);
  if (pts.length > 1) {
    const g = x.createLinearGradient(0, py, 0, py + ph);
    g.addColorStop(0, hexA(color, 0.32)); g.addColorStop(1, hexA(color, 0));
    x.beginPath(); x.moveTo(pts[0][0], py + ph); pts.forEach((p) => x.lineTo(p[0], p[1])); x.lineTo(pts[pts.length - 1][0], py + ph); x.closePath();
    x.fillStyle = g; x.fill();
    x.beginPath(); pts.forEach((p, i) => (i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])));
    x.strokeStyle = color; x.lineWidth = 2.4; x.lineJoin = "round"; x.stroke();
  }
  if (pts.length <= 40) pts.forEach((p) => { x.beginPath(); x.arc(p[0], p[1], 3, 0, Math.PI * 2); x.fillStyle = "#fff"; x.fill(); x.lineWidth = 1.8; x.strokeStyle = color; x.stroke(); });
  const every = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(pw / 38))));
  x.fillStyle = MUTED; x.font = `500 8.5px ${FONT}`; x.textAlign = "center";
  labels.forEach((l, i) => { if (i % every === 0) x.fillText(l, X(i), py + ph + 11); });
}

function donutInner(x, b, { items, centerTop, centerSub, fmt = (v) => String(Math.round(v)) }) {
  const total = items.reduce((a, i) => a + i.value, 0);
  const R = Math.min(b.h / 2 - 2, 62), cx = b.x + R + 6, cy = b.y + b.h / 2;
  if (total <= 0) { x.fillStyle = MUTED; x.font = `500 11px ${FONT}`; x.textAlign = "center"; x.fillText("No data yet", b.x + b.w / 2, cy); return; }
  let a0 = -Math.PI / 2;
  items.forEach((it) => {
    const a1 = a0 + (it.value / total) * Math.PI * 2;
    x.beginPath(); x.arc(cx, cy, R, a0, a1); x.arc(cx, cy, R * 0.62, a1, a0, true); x.closePath();
    x.fillStyle = it.color; x.fill(); x.strokeStyle = "#fff"; x.lineWidth = 2; x.stroke();
    a0 = a1;
  });
  x.textAlign = "center"; x.fillStyle = INK; x.font = `800 ${R > 50 ? 15 : 12}px ${FONT}`; x.fillText(centerTop || "", cx, cy - 4);
  x.fillStyle = MUTED; x.font = `500 8.5px ${FONT}`; x.fillText(centerSub || "", cx, cy + 9);
  x.textAlign = "left";
  const lx = cx + R + 22, rows = items.slice(0, 7), rh = Math.min(20, (b.h - 4) / rows.length);
  const ly0 = cy - (rows.length * rh) / 2 + rh / 2;
  rows.forEach((it, i) => {
    const y = ly0 + i * rh;
    x.fillStyle = it.color; rr(x, lx, y - 4, 8, 8, 2.5); x.fill();
    x.fillStyle = INK; x.font = `600 9.5px ${FONT}`; x.textAlign = "left"; x.fillText(clip(it.label, 14), lx + 14, y);
    x.fillStyle = MUTED; x.font = `600 9px ${FONT}`; x.textAlign = "right";
    x.fillText(`${fmt(it.value)} · ${Math.round((it.value / total) * 100)}%`, b.x + b.w, y);
  });
}

function heatInner(x, b, { dates, map, color, max = 100 }) {
  if (!dates.length) return;
  const first = new Date(dates[0] + "T00:00:00");
  const lead = (first.getDay() + 6) % 7; // Monday-first
  const weeks = Math.ceil((lead + dates.length) / 7);
  const gap = 3, lbl = 16;
  const cell = Math.max(4, Math.min(16, (b.w - lbl) / weeks - gap, (b.h - 4) / 7 - gap));
  const totalW = weeks * (cell + gap);
  const ox = b.x + lbl + Math.max(0, (b.w - lbl - totalW) / 2), oy = b.y + 2;
  x.fillStyle = MUTED; x.font = `600 8px ${FONT}`; x.textAlign = "left";
  ["M", "W", "F"].forEach((l, i) => x.fillText(l, b.x, oy + i * 2 * (cell + gap) + cell / 2));
  dates.forEach((d, i) => {
    const k = lead + i, col = Math.floor(k / 7), row = k % 7, v = map[d];
    x.fillStyle = v === undefined ? "#eef0f6" : hexA(color, 0.18 + 0.82 * Math.min(1, v / max));
    rr(x, ox + col * (cell + gap), oy + row * (cell + gap), cell, cell, Math.min(3, cell / 3)); x.fill();
  });
  const lg = ["Less", 0.2, 0.45, 0.7, 1, "More"];
  let lx = b.x + b.w - 120; const ly = b.y + b.h - 4;
  x.font = `500 8px ${FONT}`;
  lg.forEach((v) => {
    if (typeof v === "string") { x.fillStyle = MUTED; x.textAlign = "left"; x.fillText(v, lx, ly); lx += x.measureText(v).width + 5; }
    else { x.fillStyle = hexA(color, 0.18 + 0.82 * v); rr(x, lx, ly - 4, 8, 8, 2); x.fill(); lx += 12; }
  });
}

/* ---------- tables / text ---------- */
function tbl(head, rows, widths, color, aligns = []) {
  const MAX = 140;
  const shown = rows.slice(0, MAX);
  const body = [
    head.map((h, i) => ({ text: String(h).toUpperCase(), fontSize: 7.5, bold: true, color: "#fff", fillColor: color, alignment: aligns[i] || "left" })),
    ...shown.map((r, ri) => r.map((c, i) => {
      const base = { fontSize: 9, color: INK, fillColor: ri % 2 ? "#f8f9fc" : "#ffffff", alignment: aligns[i] || "left" };
      return c && typeof c === "object" ? { ...base, ...c } : { ...base, text: String(c) };
    })),
  ];
  const out = [{
    table: { headerRows: 1, widths, body },
    layout: { hLineWidth: () => 0, vLineWidth: () => 0, paddingLeft: () => 9, paddingRight: () => 9, paddingTop: () => 5, paddingBottom: () => 5 },
    margin: [0, 2, 0, 12],
  }];
  if (rows.length > MAX) out.push({ text: `+ ${rows.length - MAX} more rows not shown`, fontSize: 8, color: MUTED, margin: [0, -6, 0, 10] });
  return out;
}
const h2 = (t, color) => ({ text: t, fontSize: 11.5, bold: true, color: color || INK, margin: [0, 4, 0, 2] });
const empty = (s, q, color, msg = "No data recorded in this date range.") =>
  card(s, q, { h: 70, title: "Nothing here yet", color, inner: (x, b) => { x.fillStyle = MUTED; x.font = `500 11px ${FONT}`; x.textAlign = "left"; x.fillText(msg, b.x, b.y + 8); } });
const twoUp = (a, b) => ({ columns: [{ width: "*", ...a }, { width: 12, text: "" }, { width: "*", ...b }], columnGap: 0, margin: [0, 0, 0, 12] });
const full = (n) => ({ ...n, margin: [0, 0, 0, 12] });

/* ---------- photo grid ---------- */
function loadImg(src, cors) {
  return new Promise((res) => {
    if (!src || typeof src !== "string") return res(null);
    const im = new window.Image();
    if (cors !== false && (cors || !/^(data|blob):/.test(src))) im.crossOrigin = "anonymous";
    im.onload = () => res(im); im.onerror = () => res(null);
    im.src = src;
  });
}
function gallery(s, q, photos, imgs, color) {
  const CAP = 48, list = photos.slice(0, CAP), cols = 4, gap = 8, tw = (CW - gap * (cols - 1)) / cols, th = tw * 1.05;
  const nodes = [];
  for (let i = 0; i < list.length; i += cols) {
    const row = list.slice(i, i + cols);
    const c = cv(CW, th, s, (x) => {
      x.fillStyle = PAGE; x.fillRect(0, 0, CW, th);
      row.forEach((p, k) => {
        const px = k * (tw + gap), im = imgs.get(p.src);
        x.save(); rr(x, px, 0, tw, th, 12); x.clip();
        if (im) {
          const r = Math.max(tw / im.width, th / im.height), w = im.width * r, h = im.height * r;
          x.drawImage(im, px + (tw - w) / 2, (th - h) / 2, w, h);
        } else { x.fillStyle = hexA(color, 0.15); x.fillRect(px, 0, tw, th); }
        const g = x.createLinearGradient(0, th - 44, 0, th);
        g.addColorStop(0, "rgba(10,12,24,0)"); g.addColorStop(1, "rgba(10,12,24,0.78)");
        x.fillStyle = g; x.fillRect(px, th - 44, tw, 44);
        x.restore();
        x.textAlign = "left"; x.fillStyle = "#fff"; x.font = `700 9px ${FONT}`; x.fillText(p.cap1 || "", px + 8, th - 20);
        x.fillStyle = "rgba(255,255,255,0.78)"; x.font = `500 8px ${FONT}`; x.fillText(clip(p.cap2 || "", 24), px + 8, th - 8);
        x.strokeStyle = "rgba(0,0,0,0.06)"; x.lineWidth = 1; rr(x, px + 0.5, 0.5, tw - 1, th - 1, 12); x.stroke();
      });
    });
    nodes.push({ image: c.toDataURL("image/jpeg", q), width: CW, margin: [0, 0, 0, gap] });
  }
  if (photos.length > CAP) nodes.push({ text: `+ ${photos.length - CAP} more photos not shown`, fontSize: 8, color: MUTED, margin: [0, 0, 0, 10] });
  return nodes;
}


/* ---------- generic designed list (replaces plain tables everywhere) ---------- */
function fitText(x, text, maxW) {
  text = String(text || ""); if (x.measureText(text).width <= maxW) return text;
  while (text.length > 1 && x.measureText(text + "…").width > maxW) text = text.slice(0, -1);
  return text + "…";
}
function wrapText(x, text, maxW, maxLines) {
  const words = String(text || "").split(/\s+/), lines = []; let cur = "";
  for (let i = 0; i < words.length; i++) {
    const tryL = cur ? cur + " " + words[i] : words[i];
    if (x.measureText(tryL).width <= maxW) cur = tryL;
    else { lines.push(cur); cur = words[i]; if (lines.length === maxLines - 1) { cur = words.slice(i).join(" "); break; } }
  }
  if (cur) lines.push(cur);
  return lines.slice(0, maxLines).map((l, i, a) => (i === a.length - 1 ? fitText(x, l, maxW) : l));
}
function listCards(s, q, { title, sub, color, items }) {
  const HH = 28, HR = 46, HW = 56, MAXH = 300, MAXROWS = 150;
  let rows = 0;
  items = items.filter((it) => (it.k === "row" ? ++rows <= MAXROWS : true));
  const hOf = (it) => (it.k === "head" ? HH : it.wrap ? HW : HR);
  const cards = []; let cur = [], h = 0;
  const push = (it) => {
    const need = hOf(it) + (it.k === "head" ? HR : 0);
    if (h + need > MAXH && cur.length) { cards.push(cur); cur = []; h = 0; if (it.k === "row" && it.head) { cur.push({ ...it.head, cont: true }); h += HH; } }
    cur.push(it); h += hOf(it);
  };
  items.forEach(push); if (cur.length) cards.push(cur);
  return cards.map((its, ci) => {
    const sum = its.reduce((a, it) => a + hOf(it), 0);
    const node = card(s, q, { h: 58 + sum + 4, title: ci ? `${title} (continued)` : title, sub: ci ? "" : sub, color, inner: (x, b) => {
      let y = b.y;
      its.forEach((it) => {
        if (it.k === "head") {
          x.fillStyle = "#f3f4f9"; rr(x, b.x, y + 2, b.w, HH - 6, 8); x.fill();
          x.fillStyle = INK; x.font = `800 10px ${FONT}`; x.textAlign = "left"; x.fillText(it.left + (it.cont ? "  (cont.)" : ""), b.x + 10, y + HH / 2 - 1);
          if (it.right) { x.textAlign = "right"; x.font = `700 9.5px ${FONT}`; x.fillStyle = it.rightCol || MUTED; x.fillText(it.right, b.x + b.w - 10, y + HH / 2 - 1); }
        } else {
          const H = hOf(it), cy = y + H / 2, tx = b.x + 6, col = it.col || color;
          const g = x.createLinearGradient(tx, cy - 15, tx + 30, cy + 15); g.addColorStop(0, col); g.addColorStop(1, shade(col, -0.3));
          x.fillStyle = g; rr(x, tx, cy - 15, 30, 30, 9); x.fill();
          icon(x, it.ic || "check", tx + 15, cy, 16, "#fff", 2.2);
          x.font = `800 12.5px ${FONT}`; const rw = it.right ? x.measureText(it.right).width : 0;
          x.font = `800 7.5px ${FONT}`; const pw = it.pill ? x.measureText(it.pill).width + 16 : 0;
          const rightEdge = b.x + b.w - 8, pillX = rightEdge - (rw ? rw + 14 : 0) - pw, textMax = (pw ? pillX : rightEdge - (rw ? rw + 14 : 0)) - (tx + 42) - 10;
          if (it.wrap) {
            x.font = `600 10px ${FONT}`; x.textAlign = "left"; x.fillStyle = INK;
            wrapText(x, it.title, textMax, 2).forEach((l, i, a) => x.fillText(l, tx + 42, cy + (i - (a.length - 1) / 2) * 13));
          } else {
            x.textAlign = "left"; x.font = `700 11px ${FONT}`; x.fillStyle = INK; x.fillText(fitText(x, it.title, textMax), tx + 42, cy - 10);
            if (it.sub) { x.font = `500 9px ${FONT}`; x.fillStyle = MUTED; x.fillText(fitText(x, it.sub, textMax), tx + 42, cy + 3); }
            if (it.bar !== undefined) {
              const bw = Math.min(170, textMax); x.fillStyle = "#eef0f6"; rr(x, tx + 42, cy + 11, bw, 5, 2.5); x.fill();
              x.fillStyle = col; rr(x, tx + 42, cy + 11, Math.max(5, bw * Math.max(0, Math.min(1, it.bar))), 5, 2.5); x.fill();
            }
          }
          if (it.pill) {
            x.fillStyle = hexA(it.pillCol || col, 0.14); rr(x, pillX, cy - 9, pw, 18, 9); x.fill();
            x.font = `800 7.5px ${FONT}`; x.fillStyle = shade(it.pillCol || col, -0.25); x.textAlign = "center"; x.fillText(it.pill, pillX + pw / 2, cy);
          }
          if (it.right) { x.textAlign = "right"; x.font = `800 12.5px ${FONT}`; x.fillStyle = it.rightCol || INK; x.fillText(it.right, rightEdge, cy); }
          x.strokeStyle = "#eef0f6"; x.lineWidth = 1; x.beginPath(); x.moveTo(b.x + 6, y + H - 0.5); x.lineTo(b.x + b.w - 6, y + H - 0.5); x.stroke();
        }
        y += hOf(it);
      });
    } });
    return { ...node, margin: [0, 0, 0, 10] };
  });
}

/* ---------- money ledger (day-grouped entries as designed cards) ---------- */
function ledger(s, q, entries, imgs, color) {
  const groups = [];
  entries.forEach((e) => {
    let g = groups[groups.length - 1];
    if (!g || g.date !== e.date) { g = { date: e.date, rows: [], earn: 0, spend: 0 }; groups.push(g); }
    g.rows.push(e); if (e.type === "earn") g.earn += num(e.amount); else g.spend += num(e.amount);
  });
  const E = entries.filter((e) => e.type === "earn").reduce((a, e) => a + num(e.amount), 0);
  const S = entries.filter((e) => e.type === "spend").reduce((a, e) => a + num(e.amount), 0);
  const HD = 28, HR = 42, HT = 56, MAXH = 300;
  const hOf = (it) => (it.k === "day" ? HD : it.k === "row" ? HR : HT);
  const cards = []; let cur = [], h = 0;
  const push = (it) => { const need = hOf(it) + (it.k === "day" ? HR : 0); if (h + need > MAXH && cur.length) { cards.push(cur); cur = []; h = 0; if (it.k === "row") { const d = { k: "day", g: it.g, cont: true }; cur.push(d); h += HD; } } cur.push(it); h += hOf(it); };
  groups.forEach((g) => { push({ k: "day", g }); g.rows.forEach((r) => push({ k: "row", r, g })); });
  push({ k: "total" });
  cards.push(cur);
  const money = (v) => `₹${Math.abs(Math.round(v)).toLocaleString("en-IN")}`;
  return cards.map((items, ci) => {
    const sum = items.reduce((a, it) => a + hOf(it), 0);
    const node = card(s, q, {
      h: 58 + sum + 4, title: items.length === 1 && items[0].k === "total" ? "Totals" : ci ? "Entries (continued)" : "Entries", sub: ci ? "" : `${entries.length} entries · ${groups.length} days`, color,
      inner: (x, b) => {
        let y = b.y;
        items.forEach((it) => {
          if (it.k === "day") {
            const g = it.g, net = g.earn - g.spend;
            x.fillStyle = "#f3f4f9"; rr(x, b.x, y + 2, b.w, HD - 6, 8); x.fill();
            x.fillStyle = INK; x.font = `800 10px ${FONT}`; x.textAlign = "left"; x.fillText(fDay(g.date) + (it.cont ? "  (cont.)" : ""), b.x + 10, y + HD / 2 - 1);
            x.textAlign = "right"; x.font = `700 9.5px ${FONT}`; x.fillStyle = net >= 0 ? "#10b981" : "#ef4444";
            x.fillText(`Net ${net < 0 ? "−" : "+"}${money(net)}`, b.x + b.w - 10, y + HD / 2 - 1);
            x.fillStyle = MUTED; x.font = `600 9px ${FONT}`;
            x.fillText(`↑ ${money(g.earn)}   ↓ ${money(g.spend)}`, b.x + b.w - 92, y + HD / 2 - 1);
          } else if (it.k === "row") {
            const r = it.r, earn = r.type === "earn", info = SPEND[r.category] || SPEND.other, col = earn ? "#10b981" : info[1];
            const cy = y + HR / 2, tx = b.x + 6, im = r.image ? imgs.get(r.image) : null;
            if (im) {
              x.save(); rr(x, tx, cy - 15, 30, 30, 9); x.clip();
              const k = Math.max(30 / im.width, 30 / im.height); x.drawImage(im, tx + (30 - im.width * k) / 2, cy - 15 + (30 - im.height * k) / 2, im.width * k, im.height * k); x.restore();
              x.strokeStyle = col; x.lineWidth = 1.5; rr(x, tx, cy - 15, 30, 30, 9); x.stroke();
            } else {
              const g = x.createLinearGradient(tx, cy - 15, tx + 30, cy + 15); g.addColorStop(0, col); g.addColorStop(1, shade(col, -0.3));
              x.fillStyle = g; rr(x, tx, cy - 15, 30, 30, 9); x.fill();
              x.strokeStyle = "#fff"; x.lineWidth = 2; x.lineCap = "round"; x.lineJoin = "round"; x.beginPath();
              const mx = tx + 15, d = earn ? -1 : 1;
              x.moveTo(mx, cy - 6 * d); x.lineTo(mx, cy + 6 * d); x.moveTo(mx - 4.5, cy + 1.5 * d); x.lineTo(mx, cy + 6 * d); x.lineTo(mx + 4.5, cy + 1.5 * d); x.stroke();
            }
            const note = strip(r.note);
            x.textAlign = "left"; x.fillStyle = INK; x.font = `700 11px ${FONT}`;
            x.fillText(clip(earn ? (note || "Income") : info[0], 34), tx + 42, cy - 6);
            x.fillStyle = MUTED; x.font = `500 9px ${FONT}`;
            x.fillText(clip(earn ? "Earned" + (r.image ? " · photo attached" : "") : (note || "Expense"), 52), tx + 42, cy + 8);
            const label = earn ? "EARN" : info[0].toUpperCase();
            x.font = `800 7.5px ${FONT}`; const pw = x.measureText(label).width + 16, px = b.x + b.w * 0.62 - pw / 2;
            x.fillStyle = hexA(col, 0.14); rr(x, px, cy - 9, pw, 18, 9); x.fill();
            x.fillStyle = shade(col, -0.25); x.textAlign = "center"; x.fillText(label, px + pw / 2, cy);
            x.textAlign = "right"; x.font = `800 12.5px ${FONT}`; x.fillStyle = earn ? "#10b981" : "#ef4444";
            x.fillText(`${earn ? "+" : "−"} ${money(r.amount)}`, b.x + b.w - 8, cy);
            x.strokeStyle = "#eef0f6"; x.lineWidth = 1; x.beginPath(); x.moveTo(b.x + 6, y + HR - 0.5); x.lineTo(b.x + b.w - 6, y + HR - 0.5); x.stroke();
          } else {
            const net = E - S, tw = (b.w - 20) / 3;
            [["EARNED", E, "#10b981"], ["SPENT", S, "#ef4444"], ["NET", net, net >= 0 ? "#6366f1" : "#ef4444"]].forEach(([l, v, c], i) => {
              const px = b.x + i * (tw + 10);
              x.fillStyle = hexA(c, 0.1); rr(x, px, y + 8, tw, 40, 12); x.fill();
              x.fillStyle = c; rr(x, px + 10, y + 16, 4, 24, 2); x.fill();
              x.textAlign = "left"; x.fillStyle = MUTED; x.font = `700 8px ${FONT}`; x.fillText(l, px + 22, y + 23);
              x.fillStyle = INK; x.font = `800 14px ${FONT}`; x.fillText(`${v < 0 ? "−" : ""}${money(v)}`, px + 22, y + 38);
            });
          }
          y += hOf(it);
        });
      },
    });
    return { ...node, margin: [0, 0, 0, 10] };
  });
}

/* ================================================================
   Per-category data helpers
   ================================================================ */
const SPEND = {
  food: ["Food", "#e07a5f"], health: ["Health", "#4a7c59"], cloth: ["Cloth", "#98c1d9"], friends: ["Friends", "#f4d35e"],
  travel: ["Traveling", "#fca311"], shopping: ["Shopping", "#b083f0"], bills: ["Bills", "#6b8f9c"],
  entertainment: ["Entertainment", "#e8998d"], other: ["Other", "#b3ac99"],
};
const FIT = [["exercise", "Exercise", "#ef4444"], ["yoga", "Yoga", "#10b981"], ["pranayama", "Pranayama", "#3b82f6"]];

export function categoryCounts(state, dates) {
  const set = new Set(dates);
  const days = (o, f = () => true) => Object.keys(o || {}).filter((d) => set.has(d) && f(o[d])).length;
  const ft = state.focusTimer || {};
  return {
    overview: days(state.completionHistory),
    mood: days(state.moodLog),
    dailyGoals: days(state.widgetHistory?.dailyGoals),
    extryGoals: days(state.widgetHistory?.extryGoals),
    timeTable: days(state.widgetHistory?.timeTable),
    focus: days(ft.history, (v) => sumObj(v) > 0),
    fitness: days(state.fitnessLog, (v) => sumObj(v) > 0),
    water: days(state.water?.log, (v) => num(v?.ml) > 0),
    money: (state.moneyEntries || []).filter((e) => set.has(e.date)).length || days(state.moneyHistory, (v) => num(v?.earn) + num(v?.spend) > 0),
    memories: (state.memories || []).filter((m) => set.has(m.date)).length +
      dates.reduce((a, d) => a + (state.dailyLogs?.[d]?.images?.length || 0) + (strip(state.dailyLogs?.[d]?.notes) ? 1 : 0), 0),
  };
}

function goalSection(id, state, dates, labels, ctx) {
  const { s, q } = ctx, meta = PDF_CATEGORIES.find((c) => c.id === id), color = meta.color;
  const hist = state.widgetHistory?.[id] || {};
  const vals = dates.map((d) => hist[d]);
  const def = vals.filter((v) => v !== undefined).map(num);
  const avg = def.length ? def.reduce((a, b) => a + b, 0) / def.length : 0;
  const bestIdx = def.length ? vals.findIndex((v) => v !== undefined && num(v) === Math.max(...def)) : -1;
  const list = state[id === "timeTable" ? "timeTable" : id] || [];
  const doneNow = list.filter((g) => g.done).length;
  const out = [hero(s, q, { title: meta.label, sub: `${fLong(dates[0])}  →  ${fLong(dates[dates.length - 1])}`, color, ic: meta.ic,
    chips: [`${def.length} days tracked`, `${Math.round(avg)}% average`, `streak ${state.widgetStreaks?.[id] || 0}d`] })];
  out.push(kpis(s, q, [
    { label: "Average", value: `${Math.round(avg)}%`, color, ring: avg / 100, sub: "completion" },
    { label: "Best day", value: bestIdx >= 0 ? `${Math.round(Math.max(...def))}%` : "—", color: "#10b981", sub: bestIdx >= 0 ? fShort(dates[bestIdx]) : "" },
    { label: "Streak", value: `${state.widgetStreaks?.[id] || 0}d`, color: "#f59e0b", sub: "current" },
    { label: "Today list", value: `${doneNow}/${list.length}`, color: "#6366f1", sub: "done now" },
  ]));
  if (!def.length) out.push(empty(s, q, color));
  else {
    out.push(full(card(s, q, { h: 190, title: "Daily completion", sub: "% of items done", color, inner: (x, b) => barsInner(x, b, { labels, series: [{ values: vals.map((v) => (v === undefined ? 0 : num(v))), color }], max: 100, fmt: (v) => `${Math.round(v)}%` }) })));
    out.push(full(card(s, q, { h: 176, title: "Consistency heatmap", sub: "darker = better", color, inner: (x, b) => heatInner(x, b, { dates, map: Object.fromEntries(dates.filter((d) => hist[d] !== undefined).map((d) => [d, num(hist[d])])), color }) })));
  }
  if (list.length) {
    out.push(...listCards(s, q, { title: id === "timeTable" ? "Current schedule" : "Current list", sub: `${doneNow}/${list.length} done`, color,
      items: list.map((g) => ({ k: "row", ic: g.done ? "check" : "clock", col: g.done ? "#10b981" : "#f59e0b", title: g.text || g.title || "Untitled",
        sub: id === "timeTable" ? (g.category || "") : id === "dailyGoals" ? "Daily goal" : "Extra goal", pill: g.done ? "DONE" : "PENDING", pillCol: g.done ? "#10b981" : "#f59e0b",
        right: id === "timeTable" ? g.time : undefined, rightCol: color })) }));
  }
  if (id !== "timeTable") {
    const key = id === "dailyGoals" ? "daily" : "extry", items = [];
    dates.forEach((d) => {
      const arr = state.dailyLogs?.[d]?.completedGoals?.[key] || []; if (!arr.length) return;
      const head = { k: "head", left: fDay(d), right: `${arr.length} completed`, rightCol: "#10b981" };
      items.push(head); arr.forEach((txt) => items.push({ k: "row", head, ic: "check", col: "#10b981", title: txt, sub: key === "daily" ? "Daily goal" : "Extra goal", pill: "DONE", pillCol: "#10b981" }));
    });
    if (items.length) out.push(...listCards(s, q, { title: "Completed-goals log", sub: "by day", color, items }));
  }
  return out;
}

/* ================================================================
   Main builder
   ================================================================ */
export async function buildPdfReport(state, { fromISO, toISO, ids, quality = "high", theme = "sunrise", user, onProgress = () => {} }) {
  const Q = PDF_QUALITY[quality] || PDF_QUALITY.high, s = Q.s, q = Q.jpg, TH = PDF_THEMES[theme] || PDF_THEMES.sunrise;
  const ctx = { s, q };
  const dates = isoRange(fromISO, toISO);
  if (!dates.length) throw new Error("Invalid date range");
  const labels = dates.map(fShort);
  const set = ids.length ? PDF_CATEGORIES.filter((c) => ids.includes(c.id)) : [];
  const name = (user?.displayName || user?.email || state.user?.name || "Explorer").trim();
  const counts = categoryCounts(state, dates);
  const total = set.length + 2; let step = 0;
  const prog = async (label) => { step++; onProgress(Math.min(98, Math.round((step / total) * 100)), label); await tick(); };

  onProgress(2, "Preparing…"); await tick();

  /* ---- avatar ---- */
  // Remote (Google) photos must be fetched with CORS or they taint the canvas and
  // toDataURL throws. Try CORS, prove the canvas is clean, else use an initials avatar.
  const avatarCanvas = await (async () => {
    const S = 160, make = (im) => {
      const c = document.createElement("canvas"); c.width = S; c.height = S; const x = c.getContext("2d");
      x.beginPath(); x.arc(S / 2, S / 2, S / 2, 0, Math.PI * 2); x.closePath(); x.clip();
      if (im) { const r = Math.max(S / im.width, S / im.height); x.drawImage(im, (S - im.width * r) / 2, (S - im.height * r) / 2, im.width * r, im.height * r); }
      else { x.fillStyle = "#fff"; x.fillRect(0, 0, S, S); x.fillStyle = TH.c; x.font = `800 ${S * 0.48}px ${FONT}`; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(name.charAt(0).toUpperCase(), S / 2, S / 2 + 4); }
      return c;
    };
    const url = user?.photoURL;
    if (url) {
      const im = await loadImg(url, !url.startsWith("data:"));
      if (im) { const c = make(im); try { c.toDataURL(); return c; } catch { /* tainted */ } }
    }
    return make(null);
  })();

  /* ---- cover ---- */
  const coverH = 300;
  const cover = cv(CW, coverH, s, (x) => {
    x.fillStyle = PAGE; x.fillRect(0, 0, CW, coverH);
    x.save(); rr(x, 0, 0, CW, coverH, 26); x.clip();
    const g = x.createLinearGradient(0, 0, CW, coverH);
    g.addColorStop(0, TH.a); g.addColorStop(0.5, TH.c); g.addColorStop(1, shade(TH.c, -0.4));
    x.fillStyle = g; x.fillRect(0, 0, CW, coverH);
    [[CW - 40, 20, 220, TH.b, 0.5], [60, coverH + 20, 200, TH.a, 0.35], [CW * 0.55, coverH - 30, 120, TH.b, 0.25]].forEach(([cx, cy, r, col, a]) => {
      const rg = x.createRadialGradient(cx, cy, 0, cx, cy, r); rg.addColorStop(0, hexA(col, a)); rg.addColorStop(1, hexA(col, 0));
      x.fillStyle = rg; x.fillRect(0, 0, CW, coverH);
    });
    x.fillStyle = "rgba(255,255,255,0.16)";
    for (let i = 0; i < 14; i++) for (let j = 0; j < 7; j++) { x.beginPath(); x.arc(CW - 150 + i * 11, 30 + j * 11, 1.2, 0, Math.PI * 2); x.fill(); }
    x.restore();
    x.fillStyle = "rgba(255,255,255,0.85)"; x.font = `800 10px ${FONT}`; x.textAlign = "left";
    x.save(); x.letterSpacing = "3px"; x.fillText("BEYOND THE LIFE", 34, 40); x.restore();
    x.drawImage(avatarCanvas, 34, 80, 84, 84);
    x.strokeStyle = "rgba(255,255,255,0.9)"; x.lineWidth = 3; x.beginPath(); x.arc(76, 122, 42, 0, Math.PI * 2); x.stroke();
    x.fillStyle = "#fff"; x.font = `800 30px ${FONT}`; x.fillText(clip(name, 24), 138, 104);
    x.font = `500 14px ${FONT}`; x.fillStyle = "rgba(255,255,255,0.88)"; x.fillText("Personal Life Report", 138, 130);
    x.font = `600 11.5px ${FONT}`; x.fillStyle = "rgba(255,255,255,0.7)";
    x.fillText(`${fLong(dates[0])}  →  ${fLong(dates[dates.length - 1])}`, 138, 152);
    const pill = (t, px) => { x.font = `700 10.5px ${FONT}`; const w = x.measureText(t).width + 24; x.fillStyle = "rgba(255,255,255,0.2)"; rr(x, px, 232, w, 28, 14); x.fill(); x.fillStyle = "#fff"; x.fillText(t, px + 12, 246.5); return w; };
    let px = 34;
    px += pill(`${dates.length} days`, px) + 8; px += pill(`${set.length} categories`, px) + 8;
    pill(`${Q.label} quality`, px);
    x.fillStyle = "rgba(255,255,255,0.6)"; x.font = `500 9.5px ${FONT}`;
    x.fillText(`Generated ${new Date().toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}`, 34, 278);
    icon(x, "spark", CW - 52, 40, 22, "rgba(255,255,255,0.9)", 1);
  });
  const content = [{ image: cover.toDataURL("image/jpeg", q), width: CW, margin: [0, 0, 0, 14] }];

  /* contents tiles */
  {
    const cols = 2, gap = 10, tw = (CW - gap) / cols, th = 52, rows = Math.ceil(set.length / cols), H = rows * (th + gap) + 22;
    const c = cv(CW, H, s, (x) => {
      x.fillStyle = PAGE; x.fillRect(0, 0, CW, H);
      x.fillStyle = INK; x.font = `800 12px ${FONT}`; x.textAlign = "left"; x.fillText("Inside this report", 2, 8);
      set.forEach((cat, i) => {
        const px = (i % cols) * (tw + gap), py = 22 + Math.floor(i / cols) * (th + gap);
        x.fillStyle = "#fff"; rr(x, px + 0.5, py + 0.5, tw - 1, th - 1, 14); x.fill(); x.strokeStyle = LINE; x.lineWidth = 1; x.stroke();
        const g = x.createLinearGradient(px, py, px + 36, py + 36); g.addColorStop(0, cat.color); g.addColorStop(1, shade(cat.color, -0.3));
        x.fillStyle = g; rr(x, px + 10, py + 9, 34, 34, 11); x.fill();
        icon(x, cat.ic, px + 27, py + 26, 18, "#fff", 2);
        x.fillStyle = INK; x.font = `700 11.5px ${FONT}`; x.fillText(cat.label, px + 54, py + 21);
        x.fillStyle = MUTED; x.font = `500 9px ${FONT}`; x.fillText(`${counts[cat.id]} ${cat.id === "money" || cat.id === "memories" ? "items" : "days"} · ${cat.short}`.slice(0, 44), px + 54, py + 37);
      });
    });
    content.push({ image: c.toDataURL("image/jpeg", q), width: CW, margin: [0, 0, 0, 6] });
  }

  /* ---- preload photos once ---- */
  const imgs = new Map();
  const moneyPhotos = (state.moneyEntries || []).filter((e) => dates.includes(e.date) && e.image)
    .map((e) => ({ src: e.image, cap1: `${fShort(e.date)} · Rs.${Math.round(num(e.amount))}`, cap2: e.note || SPEND[e.category]?.[0] || "Earned" }));
  const memPhotos = dates.flatMap((d) => (state.dailyLogs?.[d]?.images || []).map((src) => ({ src, cap1: fDay(d), cap2: "Memory" })));
  if (set.some((c) => c.id === "money")) await Promise.all(moneyPhotos.slice(0, 48).map(async (p) => imgs.set(p.src, await loadImg(p.src))));
  if (set.some((c) => c.id === "memories")) await Promise.all(memPhotos.slice(0, 48).map(async (p) => imgs.set(p.src, await loadImg(p.src))));

  /* ---- sections ---- */
  for (const cat of set) {
    await prog(`Drawing ${cat.label}…`);
    const color = cat.color;
    const range = `${fLong(dates[0])}  →  ${fLong(dates[dates.length - 1])}`;
    let out = [];

    if (cat.id === "overview") {
      const hist = state.completionHistory || {};
      const vals = dates.map((d) => hist[d]); const def = vals.filter((v) => v !== undefined).map(num);
      const avg = def.length ? def.reduce((a, b) => a + b, 0) / def.length : 0;
      const mx = def.length ? Math.max(...def) : 0, bi = vals.findIndex((v) => v !== undefined && num(v) === mx);
      const strong = def.filter((v) => v >= 75).length;
      out.push(hero(s, q, { title: cat.label, sub: range, color, ic: cat.ic, chips: [`${def.length} active days`, `${Math.round(avg)}% avg`, `${state.streak || 0}-day streak`] }));
      out.push(kpis(s, q, [
        { label: "Average", value: `${Math.round(avg)}%`, color, ring: avg / 100, sub: "all goals" },
        { label: "Best day", value: def.length ? `${Math.round(mx)}%` : "—", color: "#10b981", sub: bi >= 0 ? fShort(dates[bi]) : "" },
        { label: "Streak", value: `${state.streak || 0}d`, color: "#f59e0b", sub: "current" },
        { label: "Strong days", value: strong, color: "#ec4899", sub: "75% or more" },
      ]));
      out.push(def.length
        ? full(card(s, q, { h: 200, title: "Completion trend", sub: "daily goals + extra goals", color, inner: (x, b) => lineInner(x, b, { labels, values: vals.map((v) => (v === undefined ? undefined : num(v))), color }) }))
        : empty(s, q, color));
      out.push(full(card(s, q, { h: 176, title: "Consistency heatmap", sub: "Monday-first weeks", color, inner: (x, b) => heatInner(x, b, { dates, map: Object.fromEntries(dates.filter((d) => hist[d] !== undefined).map((d) => [d, num(hist[d])])), color }) })));
      const rows = [["Daily Goals", "dailyGoals", "#10b981"], ["Extra Goals", "extryGoals", "#ec4899"], ["Time Table", "timeTable", "#8b5cf6"]].map(([l, k, col]) => {
        const v = dates.map((d) => state.widgetHistory?.[k]?.[d]).filter((z) => z !== undefined).map(num);
        return { label: l, value: v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0, color: col };
      });
      out.push(full(card(s, q, { h: 120, title: "Widget averages", sub: "% completion", color, inner: (x, b) => {
        rows.forEach((r, i) => {
          const y = b.y + 8 + i * 28;
          x.fillStyle = INK; x.font = `600 10px ${FONT}`; x.textAlign = "left"; x.fillText(r.label, b.x, y);
          x.fillStyle = "#eef0f6"; rr(x, b.x + 90, y - 5, b.w - 150, 10, 5); x.fill();
          const g = x.createLinearGradient(b.x + 90, 0, b.x + b.w - 60, 0); g.addColorStop(0, r.color); g.addColorStop(1, shade(r.color, 0.4));
          x.fillStyle = g; rr(x, b.x + 90, y - 5, Math.max(10, (b.w - 150) * (r.value / 100)), 10, 5); x.fill();
          x.fillStyle = MUTED; x.font = `700 10px ${FONT}`; x.textAlign = "right"; x.fillText(`${Math.round(r.value)}%`, b.x + b.w, y);
        });
      } })));
    }

    else if (cat.id === "mood") {
      const log = state.moodLog || {}; const MC = { happy: "#10b981", neutral: "#f59e0b", sad: "#ef4444" }, ML = { happy: "Happy", neutral: "Neutral", sad: "Low" };
      const cnt = { happy: 0, neutral: 0, sad: 0 }; dates.forEach((d) => { if (cnt[log[d]] !== undefined) cnt[log[d]]++; });
      const logged = cnt.happy + cnt.neutral + cnt.sad;
      const score = logged ? (cnt.happy * 100 + cnt.neutral * 50) / logged : 0;
      out.push(hero(s, q, { title: cat.label, sub: range, color, ic: cat.ic, chips: [`${logged} days logged`, `${cnt.happy} happy`, `${Math.round(score)} mood index`] }));
      out.push(kpis(s, q, [
        { label: "Happy days", value: cnt.happy, color: MC.happy, ring: logged ? cnt.happy / logged : 0 },
        { label: "Neutral days", value: cnt.neutral, color: MC.neutral },
        { label: "Low days", value: cnt.sad, color: MC.sad },
        { label: "Mood index", value: Math.round(score), color, sub: "0 – 100" },
      ]));
      if (!logged) out.push(empty(s, q, color));
      else {
        out.push(twoUp(
          card(s, q, { w: (CW - 12) / 2, h: 150, title: "Mood balance", color, inner: (x, b) => donutInner(x, b, { items: Object.keys(cnt).map((k) => ({ label: ML[k], value: cnt[k], color: MC[k] })).filter((i) => i.value), centerTop: `${logged}`, centerSub: "days" }) }),
          card(s, q, { w: (CW - 12) / 2, h: 150, title: "Mood index", sub: "per day", color, inner: (x, b) => barsInner(x, b, { labels, series: [{ values: dates.map((d) => (log[d] === "happy" ? 100 : log[d] === "neutral" ? 50 : log[d] === "sad" ? 12 : 0)), color }], max: 100, fmt: (v) => `${Math.round(v)}` }) }),
        ));
        out.push(full(card(s, q, { h: 100, title: "Mood timeline", sub: "each dot = a day", color, inner: (x, b) => {
          const gap = 3, cols = Math.min(dates.length, Math.floor(b.w / 14)), d0 = Math.max(0, dates.length - cols), cell = Math.min(14, (b.w - gap * (cols - 1)) / cols);
          dates.slice(d0).forEach((d, i) => { x.fillStyle = MC[log[d]] || "#e9ebf3"; x.beginPath(); x.arc(b.x + i * (cell + gap) + cell / 2, b.y + 14, cell / 2 - 0.5, 0, Math.PI * 2); x.fill(); });
          x.fillStyle = MUTED; x.font = `500 8.5px ${FONT}`; x.textAlign = "left"; x.fillText(fShort(dates[d0]), b.x, b.y + 38); x.textAlign = "right"; x.fillText(fShort(dates[dates.length - 1]), b.x + b.w, b.y + 38);
        } })));
        out.push(...listCards(s, q, { title: "Mood log", sub: `${logged} days`, color, items: dates.filter((d) => log[d]).map((d) => { const idx = log[d] === "happy" ? 100 : log[d] === "neutral" ? 50 : 12; return { k: "row", ic: "smile", col: MC[log[d]] || color, title: fDay(d), sub: `Mood index ${idx}`, pill: (ML[log[d]] || log[d]).toUpperCase(), bar: idx / 100, right: `${idx}` }; }) }));
      }
    }

    else if (cat.id === "dailyGoals" || cat.id === "extryGoals" || cat.id === "timeTable") out = goalSection(cat.id, state, dates, labels, ctx);

    else if (cat.id === "focus") {
      const ft = state.focusTimer || { categories: [], history: {} }, cats = ft.categories || [], H = ft.history || {};
      const perDay = dates.map((d) => sumObj(H[d]) / 60);
      const totalM = perDay.reduce((a, b) => a + b, 0), act = perDay.filter((v) => v > 0).length;
      const bi = perDay.indexOf(Math.max(...perDay, 0));
      const byCat = cats.map((c) => ({ label: c.label, color: c.color, value: dates.reduce((a, d) => a + num(H[d]?.[c.id]) / 60, 0) })).filter((c) => c.value > 0).sort((a, b) => b.value - a.value);
      out.push(hero(s, q, { title: cat.label, sub: range, color, ic: cat.ic, chips: [`${fMins(totalM)} total`, `${act} active days`, `${fMins(act ? totalM / act : 0)} / active day`] }));
      out.push(kpis(s, q, [
        { label: "Total focus", value: fMins(totalM), color }, { label: "Daily average", value: fMins(totalM / dates.length), color: "#6366f1", sub: "over range" },
        { label: "Best day", value: totalM ? fMins(perDay[bi]) : "—", color: "#10b981", sub: totalM ? fShort(dates[bi]) : "" }, { label: "Active days", value: act, color: "#f59e0b", ring: act / dates.length },
      ]));
      if (!totalM) out.push(empty(s, q, color));
      else {
        out.push(full(card(s, q, { h: 195, title: "Focus minutes per day", sub: "stacked by category", color, inner: (x, b) => barsInner(x, b, { labels, stacked: true, fmt: (v) => `${Math.round(v)}m`, series: cats.map((c) => ({ name: c.label, color: c.color, values: dates.map((d) => num(H[d]?.[c.id]) / 60) })).filter((se) => se.values.some((v) => v > 0)) }) })));
        out.push(full(card(s, q, { h: 150, title: "Where the time went", sub: "by category", color, inner: (x, b) => donutInner(x, b, { items: byCat, fmt: fMins, centerTop: fMins(totalM), centerSub: "total" }) })));
        out.push(...listCards(s, q, { title: "Focus by category", sub: fMins(totalM) + " total", color, items: byCat.map((c) => ({ k: "row", ic: "timer", col: c.color, title: c.label, sub: `${Math.round((c.value / totalM) * 100)}% of focus time`, bar: c.value / totalM, right: fMins(c.value) })) }));
      }
    }

    else if (cat.id === "fitness") {
      const L = state.fitnessLog || {};
      const perDay = dates.map((d) => sumObj(L[d]) / 60), totalM = perDay.reduce((a, b) => a + b, 0), act = perDay.filter((v) => v > 0).length;
      const bySec = FIT.map(([k, l, col]) => ({ label: l, color: col, value: dates.reduce((a, d) => a + num(L[d]?.[k]) / 60, 0) })).filter((c) => c.value > 0);
      out.push(hero(s, q, { title: cat.label, sub: range, color, ic: cat.ic, chips: [`${fMins(totalM)} trained`, `${act} workout days`, ...(bySec[0] ? [`top: ${bySec[0].label}`] : [])] }));
      out.push(kpis(s, q, [
        { label: "Total time", value: fMins(totalM), color }, { label: "Workout days", value: act, color: "#10b981", ring: act / dates.length },
        { label: "Avg / active day", value: fMins(act ? totalM / act : 0), color: "#6366f1" }, { label: "Longest day", value: fMins(Math.max(0, ...perDay)), color: "#f59e0b" },
      ]));
      if (!totalM) out.push(empty(s, q, color));
      else {
        out.push(full(card(s, q, { h: 195, title: "Training minutes per day", sub: "stacked by type", color, inner: (x, b) => barsInner(x, b, { labels, stacked: true, fmt: (v) => `${Math.round(v)}m`, series: FIT.map(([k, l, col]) => ({ name: l, color: col, values: dates.map((d) => num(L[d]?.[k]) / 60) })).filter((se) => se.values.some((v) => v > 0)) }) })));
        out.push(full(card(s, q, { h: 140, title: "Exercise · Yoga · Pranayama", sub: "split", color, inner: (x, b) => donutInner(x, b, { items: bySec, fmt: fMins, centerTop: fMins(totalM), centerSub: "total" }) })));
        const mxDay = Math.max(1, ...perDay);
        out.push(...listCards(s, q, { title: "Workout log", sub: `${act} days`, color, items: dates.filter((d) => sumObj(L[d]) > 0).map((d) => ({ k: "row", ic: "dumbbell", col: "#ef4444", title: fDay(d),
          sub: FIT.filter(([k]) => L[d]?.[k]).map(([k, l]) => `${l} ${fMins(L[d][k] / 60)}`).join("  ·  "), bar: sumObj(L[d]) / 60 / mxDay, right: fMins(sumObj(L[d]) / 60) })) }));
      }
    }

    else if (cat.id === "water") {
      const W = state.water || {}, log = W.log || {}, goal = num(W.goalMl) || 2000;
      const ml = dates.map((d) => num(log[d]?.ml)), tot = ml.reduce((a, b) => a + b, 0), act = ml.filter((v) => v > 0).length, hit = ml.filter((v) => v >= goal).length;
      out.push(hero(s, q, { title: cat.label, sub: range, color, ic: cat.ic, chips: [`${(tot / 1000).toFixed(1)} L total`, `${hit} goal days`, `goal ${(goal / 1000).toFixed(1)} L`] }));
      out.push(kpis(s, q, [
        { label: "Total", value: `${(tot / 1000).toFixed(1)}L`, color }, { label: "Daily average", value: `${act ? Math.round(tot / act) : 0}ml`, color: "#06b6d4", sub: "on logged days" },
        { label: "Goal reached", value: `${hit}d`, color: "#10b981", ring: dates.length ? hit / dates.length : 0 }, { label: "Best day", value: `${Math.max(0, ...ml)}ml`, color: "#f59e0b" },
      ]));
      if (!act) out.push(empty(s, q, color));
      else {
        out.push(full(card(s, q, { h: 200, title: "Water intake per day", sub: `dashed = ${goal} ml goal`, color, inner: (x, b) => barsInner(x, b, { labels, series: [{ values: ml, color }], goal, fmt: (v) => `${Math.round(v)}` }) })));
        out.push(...listCards(s, q, { title: "Hydration log", sub: `${hit} goal days`, color, items: dates.filter((d) => num(log[d]?.ml) > 0).map((d) => { const pc = Math.round((log[d].ml / goal) * 100), ok = log[d].ml >= goal; return { k: "row", ic: "drop", col: color, title: fDay(d), sub: `${log[d].ml} ml of ${goal} ml goal`, pill: ok ? "GOAL MET" : `${pc}%`, pillCol: ok ? "#10b981" : "#f59e0b", bar: log[d].ml / goal, right: `${log[d].ml} ml` }; }) }));
      }
    }

    else if (cat.id === "money") {
      const MH = state.moneyHistory || {}, entries = (state.moneyEntries || []).filter((e) => dates.includes(e.date)).sort((a, b) => (a.date < b.date ? 1 : -1));
      const earnD = dates.map((d) => num(MH[d]?.earn)), spendD = dates.map((d) => num(MH[d]?.spend));
      const E = earnD.reduce((a, b) => a + b, 0), Sp = spendD.reduce((a, b) => a + b, 0), net = E - Sp;
      const bySpend = Object.keys(SPEND).map((k) => ({ label: SPEND[k][0], color: SPEND[k][1], value: entries.filter((e) => e.type === "spend" && (e.category || "other") === k).reduce((a, e) => a + num(e.amount), 0) })).filter((c) => c.value > 0).sort((a, b) => b.value - a.value);
      out.push(hero(s, q, { title: cat.label, sub: range, color, ic: cat.ic, chips: [`earned Rs.${Math.round(E)}`, `spent Rs.${Math.round(Sp)}`, `${entries.length} entries`] }));
      out.push(kpis(s, q, [
        { label: "Earned", value: `₹${Math.round(E)}`, color: "#10b981" }, { label: "Spent", value: `₹${Math.round(Sp)}`, color: "#ef4444" },
        { label: "Net", value: `${net < 0 ? "-" : ""}₹${Math.abs(Math.round(net))}`, color: net >= 0 ? "#6366f1" : "#ef4444", sub: net >= 0 ? "saved" : "overspent" },
        { label: "Saved rate", value: `${E ? Math.max(0, Math.round((net / E) * 100)) : 0}%`, color, ring: E ? Math.max(0, net / E) : 0 },
      ]));
      if (!E && !Sp && !entries.length) out.push(empty(s, q, color));
      else {
        out.push(full(card(s, q, { h: 195, title: "Earn vs Spend", sub: "per day, ₹", color, inner: (x, b) => barsInner(x, b, { labels, series: [{ name: "Earned", color: "#10b981", values: earnD }, { name: "Spent", color: "#ef4444", values: spendD }], fmt: (v) => `${Math.round(v)}` }) })));
        if (bySpend.length) out.push(full(card(s, q, { h: 150, title: "Spend by category", color, inner: (x, b) => donutInner(x, b, { items: bySpend, fmt: (v) => `Rs.${Math.round(v)}`, centerTop: `₹${Math.round(bySpend.reduce((a, c) => a + c.value, 0))}`, centerSub: "spent" }) })));
        if (entries.length) out.push(...ledger(s, q, entries, imgs, color));
        if (moneyPhotos.length) { { const gl = gallery(s, q, moneyPhotos, imgs, color); out.push({ unbreakable: true, stack: [h2("Money photo memories", color), gl[0]] }, ...gl.slice(1)); } }
      }
    }

    else if (cat.id === "memories") {
      const notes = [], noteItems = [];
      dates.forEach((d) => {
        const dn = strip(state.dailyLogs?.[d]?.notes), ms = (state.memories || []).filter((m) => m.date === d);
        if (!dn && !ms.length) return;
        const head = { k: "head", left: fDay(d), right: `${(dn ? 1 : 0) + ms.length} note${(dn ? 1 : 0) + ms.length === 1 ? "" : "s"}`, rightCol: "#84cc16" };
        noteItems.push(head); notes.push(d);
        if (dn) noteItems.push({ k: "row", head, wrap: true, ic: "cal", col: "#6366f1", title: dn, pill: "DAY NOTE", pillCol: "#6366f1" });
        ms.forEach((m) => noteItems.push({ k: "row", head, wrap: true, ic: "spark", col: "#84cc16", title: strip(m.text), pill: "MEMORY", pillCol: "#84cc16" }));
      });
      out.push(hero(s, q, { title: cat.label, sub: range, color, ic: cat.ic, chips: [`${memPhotos.length} photos`, `${noteItems.filter((i) => i.k === "row").length} notes`] }));
      if (!memPhotos.length && !noteItems.length) out.push(empty(s, q, color, "No photos or notes saved in this date range."));
      if (noteItems.length) out.push(...listCards(s, q, { title: "Notes & memories", sub: `${noteItems.filter((i) => i.k === "row").length} notes`, color, items: noteItems }));
      if (memPhotos.length) { { const gl = gallery(s, q, memPhotos, imgs, color); out.push({ unbreakable: true, stack: [h2("Photo wall", color), gl[0]] }, ...gl.slice(1)); } }
    }

    content.push({ stack: out, pageBreak: "before" });
  }

  await prog("Finishing layout…");
  return {
    info: { title: `BTL Report ${fromISO} to ${toISO}`, author: name, subject: "Beyond The Life — Personal Life Report", creator: "BTL PDF Studio" },
    pageSize: "A4", pageMargins: [32, 34, 32, 40],
    background: (_p, size) => ({ canvas: [{ type: "rect", x: 0, y: 0, w: size.width, h: size.height, color: PAGE }] }),
    footer: (p, n) => ({ margin: [32, 12, 32, 0], columns: [{ text: `Beyond The Life  ·  ${name}`, fontSize: 7.5, color: MUTED }, { text: `${p} / ${n}`, fontSize: 7.5, color: MUTED, alignment: "right" }] }),
    content, defaultStyle: { font: "Roboto", fontSize: 10, color: INK },
  };
}
