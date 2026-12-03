// Desktop Mode — a per-device switch that makes the dashboard render its
// DESKTOP layout on a phone/tablet. The page is then laid out as a 1024px wide
// page and the browser scales it to fit the screen, so every widget of the
// desktop view fits on the screen.
//
// The real work (setting the viewport width) lives in app/layout.jsx's head
// script, which also runs very early on every page load and reads the same
// localStorage key. This file only reads/writes the flag and asks that script
// to re-apply.

export const DESKTOP_MODE_KEY = "btl-desktop-mode";

export function readDesktopMode() {
  try {
    return typeof window !== "undefined" && window.localStorage.getItem(DESKTOP_MODE_KEY) === "1";
  } catch (e) {
    return false;
  }
}

export function writeDesktopMode(on) {
  try {
    window.localStorage.setItem(DESKTOP_MODE_KEY, on ? "1" : "0");
  } catch (e) { /* private mode / blocked storage: the switch just won't persist */ }
  try {
    if (typeof window.__btlApplyViewport === "function") window.__btlApplyViewport();
  } catch (e) { /* ignore */ }
}
