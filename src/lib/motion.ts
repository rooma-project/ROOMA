export const motion = {
  quick: 140,
  enter: 240,
  reorder: 320,
  stagger: 45,
  maxStagger: 180,
  ease: "cubic-bezier(.2,.8,.2,1)",
} as const;

export type Position = { x: number; y: number };
export function layoutDelta(previous: Position, next: Position): Position {
  return { x: previous.x - next.x, y: previous.y - next.y };
}
export function staggerDelay(index: number): number {
  return Math.min(Math.max(0, index) * motion.stagger, motion.maxStagger);
}
