// Tablet Mode — a per-device switch for TABLETS ONLY (Acer One 8, iPad, Android tabs...).
//
// A "tablet" = a touch device whose SHORT screen side is 500–999 CSS px.
// Phones (short side < 600) and real desktop browsers (mouse pointer) are never
// touched: the button is not shown there and the layout code below never runs.
//
// On a tablet the mode is ON by default. The header button switches it off/on and
// the choice is remembered in localStorage. The real work (viewport + the
// <html data-btl-tablet="1"> flag that the tablet CSS and the tablet widget grid
// key off) lives in app/layout.jsx's head script, which runs very early on every
// page load and reads the same key. This file only reads/writes the flag and asks
// that script to re-apply.

export const TABLET_MODE_KEY = "btl-tablet-mode"; // "0" = switched off, anything else = on

export function isTabletDevice() {
  try {
    if (typeof window === "undefined") return false;
    try { if (window.localStorage.getItem("btl-tablet-force") === "1") return true; } catch (e) {}
    const mm = window.matchMedia;
    const touch = (mm && (mm("(pointer: coarse)").matches || mm("(hover: none)").matches)) ||
      /Android|iPad|Tablet/i.test(navigator.userAgent || "");
    const minSide = Math.min(window.screen.width, window.screen.height);
    return !!touch && minSide >= 500 && minSide < 1000;
  } catch (e) {
    return false;
  }
}

// true only when this is a tablet AND the user has not switched Tablet Mode off.
export function isTabletModeActive() {
  try {
    return typeof document !== "undefined" && document.documentElement.getAttribute("data-btl-tablet") === "1";
  } catch (e) {
    return false;
  }
}

export function writeTabletMode(on) {
  try {
    window.localStorage.setItem(TABLET_MODE_KEY, on ? "1" : "0");
    if (on) window.localStorage.setItem("btl-tablet-force", "1"); // remember: this device is a tablet
  } catch (e) { /* private mode / blocked storage: the switch just won't persist */ }
  try {
    if (typeof window.__btlApplyViewport === "function") window.__btlApplyViewport();
  } catch (e) { /* ignore */ }
}
