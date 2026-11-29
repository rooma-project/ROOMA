"use client";

import { useLayoutEffect, useRef } from "react";
import { layoutDelta, motion, staggerDelay, type Position } from "./motion";

/** Animate keyed, direct grid children, without changing their DOM order or focus. */
export function useMotionList(order: string, layoutKey: string) {
  const grid = useRef<HTMLDivElement>(null);
  const previous = useRef(new Map<string, Position>());
  const previousLayout = useRef(layoutKey);
  const running = useRef<Animation[]>([]);

  useLayoutEffect(() => {
    const layoutChanged = previousLayout.current !== layoutKey;
    previousLayout.current = layoutKey;
    const element = grid.current;
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const cancel = () => { running.current.forEach(animation => animation.cancel()); running.current = []; };
    cancel();
    if (!element) { previous.current.clear(); return; }
    const bounds = element.getBoundingClientRect();
    const next = new Map<string, Position>();
    const cards = Array.from(element.querySelectorAll<HTMLElement>(":scope > [data-motion-key]"));
    cards.forEach((card, index) => {
      const key = card.dataset.motionKey;
      if (!key) return;
      const rect = card.getBoundingClientRect();
      const position = { x: rect.left - bounds.left, y: rect.top - bounds.top };
      next.set(key, position);
      if (layoutChanged || media.matches || typeof card.animate !== "function") return;
      const old = previous.current.get(key);
      const delta = old && layoutDelta(old, position);
      if (delta && (Math.abs(delta.x) > 1 || Math.abs(delta.y) > 1)) {
        running.current.push(card.animate([
          { transform: `translate(${delta.x}px, ${delta.y}px)` }, { transform: "none" },
        ], { duration: motion.reorder, easing: motion.ease }));
      } else if (!old) {
        running.current.push(card.animate([
          { opacity: .75, transform: "translateY(8px)" }, { opacity: 1, transform: "none" },
        ], { duration: motion.enter, delay: staggerDelay(index), easing: motion.ease, fill: "backwards" }));
      }
    });
    previous.current = next;
    media.addEventListener("change", cancel);
    // Responsive reflow must not be mistaken for a sort operation.
    const resetPositions = () => {
      cancel();
      const container = element.getBoundingClientRect();
      previous.current = new Map(Array.from(element.querySelectorAll<HTMLElement>(":scope > [data-motion-key]")).flatMap(card => {
        const key = card.dataset.motionKey;
        if (!key) return [];
        const rect = card.getBoundingClientRect();
        return [[key, { x: rect.left - container.left, y: rect.top - container.top }] as const];
      }));
    };
    window.addEventListener("resize", resetPositions);
    return () => { cancel(); media.removeEventListener("change", cancel); window.removeEventListener("resize", resetPositions); };
  }, [order, layoutKey]);
  return grid;
}
