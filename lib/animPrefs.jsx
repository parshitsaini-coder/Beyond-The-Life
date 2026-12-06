"use client";
/* Animation on/off preferences (Setting → Animations).

   Stored per device in localStorage as a list of switched-OFF scope ids:
     "all"        master — every animation in the app
     "sidebar"    the left rail
     "analytics"  the Analytics screen
     "background" Liquid background + edge-light FX (not mounted at all)
     "w:<id>"     one dashboard widget (w:clock, w:water, …)

   Applying an "off" scope works in three layers so it is thorough but needs no per-widget edits:
     1. <html data-anim-off="…"> + CSS below  → kills CSS animations/transitions inside the scope
     2. <MotionConfig reducedMotion="always"> around a widget → framer-motion transforms/layout stop
     3. components read useAnimOff(scope) where they own their own loops (sidebar, analytics, background)
   "all" additionally sets framer's global skipAnimations and speeds the GSAP timeline to instant. */
import { useSyncExternalStore, useEffect, useCallback } from "react";
import { MotionConfig, MotionGlobalConfig } from "framer-motion";
import gsap from "gsap";

const KEY = "btl_anim_off_v1";
const EMPTY = [];
let cache = null;
const listeners = new Set();

function read() {
  if (cache) return cache;
  try {
    const raw = localStorage.getItem(KEY);
    const arr = raw ? JSON.parse(raw) : EMPTY;
    cache = Array.isArray(arr) ? arr.filter((x) => typeof x === "string") : EMPTY;
  } catch { cache = EMPTY; }
  return cache;
}
function write(next) {
  cache = next;
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch {}
  listeners.forEach((l) => l());
}
function subscribe(l) {
  listeners.add(l);
  const onStorage = (e) => { if (e.key === KEY) { cache = null; l(); } };
  window.addEventListener("storage", onStorage);
  return () => { listeners.delete(l); window.removeEventListener("storage", onStorage); };
}

export function useAnimOffList() {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}
/* true when `scope` (or the master switch) is off */
export function useAnimOff(scope) {
  const list = useAnimOffList();
  return list.includes("all") || list.includes(scope);
}
export function useAnimPrefsActions() {
  const setOff = useCallback((scope, off) => {
    const cur = read();
    const has = cur.includes(scope);
    if (off && !has) write([...cur, scope]);
    else if (!off && has) write(cur.filter((x) => x !== scope));
  }, []);
  const setMany = useCallback((scopes, off) => {
    const cur = read().filter((x) => !scopes.includes(x));
    write(off ? [...cur, ...scopes] : cur);
  }, []);
  const reset = useCallback(() => write([]), []);
  return { setOff, setMany, reset };
}

const CSS = `
html[data-anim-off~="all"] *, html[data-anim-off~="all"] *::before, html[data-anim-off~="all"] *::after {
  animation: none !important; transition: none !important; scroll-behavior: auto !important;
}
html[data-anim-off~="sidebar"] .btl-desktop-sidebar *, html[data-anim-off~="sidebar"] .btl-desktop-sidebar *::before, html[data-anim-off~="sidebar"] .btl-desktop-sidebar *::after,
html[data-anim-off~="sidebar"] .btl-desktop-sidebar { animation: none !important; transition: none !important; }
html[data-anim-off~="analytics"] [data-an-glass], html[data-anim-off~="analytics"] [data-an-glass] *,
html[data-anim-off~="analytics"] [data-an-glass]::before, html[data-anim-off~="analytics"] [data-an-glass]::after,
html[data-anim-off~="analytics"] .an-bob, html[data-anim-off~="analytics"] .an-pulse, html[data-anim-off~="analytics"] .an-nudge,
html[data-anim-off~="analytics"] .an-orbit, html[data-anim-off~="analytics"] .an-shimmer-text, html[data-anim-off~="analytics"] .an-dust,
html[data-anim-off~="analytics"] .an-bar-fill::after, html[data-anim-off~="analytics"] .an-heat-cell { animation: none !important; transition: none !important; }
`;
function widgetCss(list) {
  return list.filter((x) => x.startsWith("w:")).map((x) => {
    const id = x.slice(2).replace(/[^a-zA-Z0-9_-]/g, "");
    const s = `html[data-anim-off~="w:${id}"] [data-anim-widget="${id}"]`;
    return `${s}, ${s} *, ${s} *::before, ${s} *::after { animation: none !important; transition: none !important; }`;
  }).join("\n");
}

/* Mount once near the app root. Renders the scoped CSS and mirrors prefs onto <html>. */
export function AnimPrefsApplier() {
  const list = useAnimOffList();
  useEffect(() => {
    const el = document.documentElement;
    if (list.length) el.setAttribute("data-anim-off", list.join(" ")); else el.removeAttribute("data-anim-off");
    const all = list.includes("all");
    try { MotionGlobalConfig.skipAnimations = all; } catch {}
    try { gsap.globalTimeline.timeScale(all ? 200 : 1); } catch {}
  }, [list]);
  return <style dangerouslySetInnerHTML={{ __html: CSS + widgetCss(list) }} />;
}

/* Wrap one widget: tags it for the CSS and quiets framer-motion inside when it is off. */
export function AnimWidgetScope({ id, children }) {
  const off = useAnimOff("w:" + id);
  return (
    <MotionConfig reducedMotion={off ? "always" : "user"}>
      <div data-anim-widget={id} style={{ display: "contents" }}>{children}</div>
    </MotionConfig>
  );
}
