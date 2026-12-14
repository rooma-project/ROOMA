import type { ReactNode } from "react";
const paths = {
  user: "M20 21v-2a7 7 0 0 0-14 0v2M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z",
  campus: "m2 9 10-5 10 5-10 5L2 9Zm4 2v6c4 3 8 3 12 0v-6m4-2v7",
  book: "M12 6c-3-3-7-3-10-2v15c3-1 7-1 10 2 3-3 7-3 10-2V4c-3-1-7-1-10 2v15",
  wallet: "M3 5h17v15H3zM3 5l13-3v3m4 6h-6v4h6m-4-2h.01",
  note: "M5 3h14v18H5zM8 7h8M8 11h8M8 15h5",
  dna: "M3 3c0 9 18 9 18 18M21 3c0 9-18 9-18 18M5 6h14M7 9h10M7 15h10M5 18h14",
  heart: "M20.8 4.6a5.6 5.6 0 0 0-8.8 1.6 5.6 5.6 0 0 0-8.8-1.6c-3 3-1.5 6.8 1.5 9.8L12 21l7.3-6.6c3-3 4.5-6.8 1.5-9.8Z",
  message: "M21 11.5a9 9 0 0 1-9 9c-1.6 0-3-.4-4.3-1L3 21l1.5-4.7A9 9 0 1 1 21 11.5Z",
  arrow: "M5 12h14m-6-6 6 6-6 6",
  back: "M19 12H5m6-6-6 6 6 6",
  check: "m5 12 4 4L19 6",
  info: "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM12 11v5m0-9h.01",
  sliders: "M4 6h16M4 12h16M4 18h16M8 3v6m8 0v6m-6 0v6",
  moon: "M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11Z",
  sparkle: "m12 2 2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5L12 2Z",
  people: "M16 21v-2a6 6 0 0 0-12 0v2m9-14a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm5-4a4 4 0 0 1 0 8m0 3a5 5 0 0 1 4 5v2",
  shield: "M12 2 3 6v6c0 5 4 8 9 10 5-2 9-5 9-10V6l-9-4Z m-4 10 3 3 5-6",
  reset: "M3 12a9 9 0 1 0 3-7L3 8m0-5v5h5",
  listing: "M3 10 12 3l9 7v11H3V10Zm6 11v-8h6v8",
} as const;
export type AccountIconName = keyof typeof paths;
export default function AccountIcon({ name, size = 20 }: { name: AccountIconName; size?: number }) { return <svg aria-hidden="true" data-directional={name === "arrow" || name === "back" ? "true" : undefined} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><path d={paths[name]}/></svg>; }
// Preserve the existing color prop for callers, but map legacy V2 tiles to
// semantic surfaces. Accent is reserved for the existing lime variants.
export function IconTile({ name, color, children }: { name: AccountIconName; color?: string; children?: ReactNode }) {
  const accent = color?.toLowerCase() === "#d4f65a" || color?.toLowerCase() === "#c8e66b" || color === "var(--rooma-lime)";
  return <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-[10px]" style={{background:accent?"var(--rooma-lime)":"var(--rooma-raised)",color:accent?"var(--rooma-on-accent)":"var(--rooma-ink)"}}><AccountIcon name={name} size={24}/>{children}</span>;
}
