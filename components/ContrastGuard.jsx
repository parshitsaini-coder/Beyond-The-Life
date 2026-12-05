"use client";
import { useEffect } from "react";
import { startContrastGuard } from "@/components/contrastGuard";

/* Mounted once in app/layout.jsx — keeps text readable on glass (see contrastGuard.js). */
export default function ContrastGuard() {
  useEffect(() => startContrastGuard(), []);
  return null;
}
