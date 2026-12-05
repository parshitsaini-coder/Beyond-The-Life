"use client";
import { useState, useEffect } from "react";

/* ---------------------------------------------------------------------------
   Tablet view — which of the three dashboard layouts (phone / tablet / desktop)
   this device should show.

   AUTOMATIC: a device counts as a TABLET when ALL of these hold:
     - its main input is touch ((pointer: coarse)) — so a PC with a mouse is never a tablet,
     - the SHORT side of its physical screen is >= 600 CSS px (phones are <= ~430 even in
       landscape, tablets are 600+) — so a phone turned sideways stays a phone,
     - the page is currently >= 601px wide.
   Such a tablet gets the tablet layout while the page is <= 1100px wide.

   TABLET MODE button (phone quick-nav + tablet header), saved in localStorage so it
   survives restarts:
     "on"  -> the full tablet view is forced on ANY touch device (a phone too: app/layout.jsx
              lays the page out 800px wide and the browser scales it to fit the screen, so the
              whole dashboard — header options + widgets — shows full screen, tablet style).
     "off" -> a real tablet falls back to the plain desktop layout.
     unset -> automatic (above).
   PCs (no touch) never change.
--------------------------------------------------------------------------- */

export const TABLET_FLAG_KEY = "btl-tablet-mode"; // "on" | "off" | (unset = automatic)
export const TABLET_MIN_W = 601;
export const TABLET_AUTO_MAX_W = 1100;
export const TABLET_3COL_W = 1000; // wide enough for 3 columns of widgets
const TABLET_MIN_SHORT_SIDE = 600;

export function readTabletFlag() {
  try {
    const v = window.localStorage.getItem(TABLET_FLAG_KEY);
    return v === "on" || v === "off" ? v : null;
  } catch (e) {
    return null;
  }
}

/* Save the choice, then ask app/layout.jsx's head script to re-apply the viewport width. */
export function writeTabletFlag(v) {
  try {
    if (v) window.localStorage.setItem(TABLET_FLAG_KEY, v);
    else window.localStorage.removeItem(TABLET_FLAG_KEY);
  } catch (e) { /* blocked storage: the choice just won't persist */ }
  try { if (typeof window.__btlApplyViewport === "function") window.__btlApplyViewport(); } catch (e) { /* ignore */ }
  try { window.dispatchEvent(new Event("btl-view-mode")); } catch (e) { /* ignore */ }
}

function isCoarsePointer() {
  try {
    return !!(window.matchMedia && window.matchMedia("(pointer: coarse)").matches);
  } catch (e) {
    return false;
  }
}

function isTabletSizedScreen() {
  try {
    return Math.min(window.screen.width || 0, window.screen.height || 0) >= TABLET_MIN_SHORT_SIDE;
  } catch (e) {
    return false;
  }
}

export function computeViewInfo(width, coarse, tabletScreen, flag, phoneMax = 768) {
  const forced = !!coarse && flag === "on";
  const autoDevice = !!coarse && !!tabletScreen && width >= TABLET_MIN_W;
  const tablet = forced || (autoDevice && flag !== "off" && width <= TABLET_AUTO_MAX_W);
  const mode = tablet ? "tablet" : width <= phoneMax ? "phone" : "desktop";
  return { mode, touchTablet: forced || autoDevice, forced, cols: width >= TABLET_3COL_W ? 3 : 2 };
}

function readViewInfo(phoneMax) {
  return computeViewInfo(window.innerWidth, isCoarsePointer(), isTabletSizedScreen(), readTabletFlag(), phoneMax);
}

/* Returns { mode: "phone" | "tablet" | "desktop", touchTablet, forced, cols }.
   Only re-renders when one of those actually changes (not on every pixel of a resize). */
export function useViewMode(phoneMax = 768) {
  const [info, setInfo] = useState(() =>
    typeof window !== "undefined"
      ? readViewInfo(phoneMax)
      : { mode: "desktop", touchTablet: false, forced: false, cols: 3 }
  );
  useEffect(() => {
    const update = () =>
      setInfo((prev) => {
        const n = readViewInfo(phoneMax);
        return n.mode === prev.mode && n.touchTablet === prev.touchTablet && n.forced === prev.forced && n.cols === prev.cols ? prev : n;
      });
    update();
    window.addEventListener("resize", update);
    window.addEventListener("orientationchange", update);
    window.addEventListener("btl-view-mode", update);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("orientationchange", update);
      window.removeEventListener("btl-view-mode", update);
    };
  }, [phoneMax]);
  return info;
}
