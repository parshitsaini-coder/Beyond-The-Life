"use client";
import { useState, useEffect } from "react";

/* ---------------------------------------------------------------------------
   Tablet view — which of the three dashboard layouts (phone / tablet / desktop)
   this device should show.

   A device counts as a TABLET when ALL of these hold:
     - its main input is touch ((pointer: coarse)) — so a PC with a mouse is never a tablet,
     - the SHORT side of its physical screen is >= 600 CSS px (phones are <= ~430 even in
       landscape, tablets are 600+) — so a phone turned sideways stays a phone,
     - the page is currently >= 601px wide.
   A tablet automatically gets the tablet layout while the page is <= 1100px wide
   (portrait, or small landscape). Phones and PCs never switch layout because of this.
--------------------------------------------------------------------------- */

export const TABLET_MIN_W = 601;
export const TABLET_AUTO_MAX_W = 1100;
export const TABLET_3COL_W = 1000; // wide enough for 3 columns of widgets
const TABLET_MIN_SHORT_SIDE = 600;

function isTouchTabletDevice() {
  try {
    const coarse = !!(window.matchMedia && window.matchMedia("(pointer: coarse)").matches);
    const shortSide = Math.min(window.screen.width || 0, window.screen.height || 0);
    return coarse && shortSide >= TABLET_MIN_SHORT_SIDE;
  } catch (e) {
    return false;
  }
}

export function computeViewInfo(width, tabletDevice, phoneMax = 768) {
  const touchTablet = !!tabletDevice && width >= TABLET_MIN_W;
  const tablet = touchTablet && width <= TABLET_AUTO_MAX_W;
  const mode = tablet ? "tablet" : width <= phoneMax ? "phone" : "desktop";
  return { mode, touchTablet, cols: width >= TABLET_3COL_W ? 3 : 2 };
}

function readViewInfo(phoneMax) {
  return computeViewInfo(window.innerWidth, isTouchTabletDevice(), phoneMax);
}

/* Returns { mode: "phone" | "tablet" | "desktop", touchTablet, cols }.
   Only re-renders when one of those three actually changes (not on every
   pixel of a window resize). */
export function useViewMode(phoneMax = 768) {
  const [info, setInfo] = useState(() =>
    typeof window !== "undefined"
      ? readViewInfo(phoneMax)
      : { mode: "desktop", touchTablet: false, cols: 3 }
  );
  useEffect(() => {
    const update = () =>
      setInfo((prev) => {
        const n = readViewInfo(phoneMax);
        return n.mode === prev.mode && n.touchTablet === prev.touchTablet && n.cols === prev.cols ? prev : n;
      });
    update();
    window.addEventListener("resize", update);
    window.addEventListener("orientationchange", update);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("orientationchange", update);
    };
  }, [phoneMax]);
  return info;
}
