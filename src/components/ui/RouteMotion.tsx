"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { motion } from "@/lib/motion";

/** A short entrance on the new main content, never a blocking overlay. */
export default function RouteMotion() {
  const pathname = usePathname();
  const previous = useRef(pathname);
  useEffect(() => {
    if (!pathname || previous.current === pathname) return;
    previous.current = pathname;
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (media.matches) return;
    let animation: Animation | undefined;
    const frame = requestAnimationFrame(() => {
      const main = document.querySelector<HTMLElement>("main");
      if (!media.matches && main && typeof main.animate === "function") {
        animation = main.animate([{ opacity: .84 }, { opacity: 1 }], { duration: motion.enter, easing: motion.ease });
      }
    });
    const cancel = () => { cancelAnimationFrame(frame); animation?.cancel(); };
    media.addEventListener("change", cancel);
    return () => { cancel(); media.removeEventListener("change", cancel); };
  }, [pathname]);
  return null;
}
