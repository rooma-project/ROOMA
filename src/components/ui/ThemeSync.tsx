"use client";
import { useEffect } from "react";
import { applyTheme, useTheme } from "@/lib/useTheme";
export default function ThemeSync() {
  const { mode } = useTheme();
  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    applyTheme();
    media.addEventListener("change", applyTheme);
    return () => media.removeEventListener("change", applyTheme);
  }, [mode]);
  return null;
}
