"use client";
import { useEffect, useState } from "react";
import { useAnimOff } from "@/lib/animPrefs";

export function useIsMobileView() {
  const [m, setM] = useState(false);
  useEffect(() => {
    const q = window.matchMedia("(max-width:768px)");
    const f = () => setM(q.matches);
    f(); q.addEventListener("change", f);
    return () => q.removeEventListener("change", f);
  }, []);
  return m;
}
/* true when motion should be rendered in its final/static state */
export function useStatic() {
  const off = useAnimOff("all");
  const [rm, setRm] = useState(false);
  useEffect(() => {
    try { setRm(window.matchMedia("(prefers-reduced-motion: reduce)").matches); } catch {}
  }, []);
  return off || rm;
}
export function useIsNativeOrStandalone() {
  const [v, setV] = useState(false);
  useEffect(() => {
    try {
      setV(!!window.Capacitor?.isNativePlatform?.() || window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true);
    } catch {}
  }, []);
  return v;
}
