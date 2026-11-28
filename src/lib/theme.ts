export const themeModes = ["light", "dark", "system"] as const;
export type ThemeMode = (typeof themeModes)[number];
export type ResolvedTheme = "light" | "dark";
export const themeKey = "rooma:theme:v1";
export function parseTheme(value: unknown): ThemeMode {
  return value === "light" || value === "dark" ? value : "system";
}
export function resolveTheme(mode: ThemeMode, prefersDark: boolean): ResolvedTheme {
  return mode === "system" ? (prefersDark ? "dark" : "light") : mode;
}
// Static script, no user input. Run before paint to avoid a light-theme flash.
export const themeBootScript = `(()=>{try{const v=localStorage.getItem(${JSON.stringify(themeKey)});const m=v==='light'||v==='dark'?v:'system';document.documentElement.dataset.theme=m==='system'?(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):m;}catch{document.documentElement.dataset.theme=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';}})();`;
