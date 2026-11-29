/** Proposed V2.1 design tokens. Opt-in only; no global theme changes. */
export const everydayThemes = {
  light: {
    canvas: '#F7F6F2', surface: '#FFFFFF', raised: '#F0EFEA', ink: '#242424',
    muted: '#595959', line: '#D5D2CA', control: '#84817A', accent: '#C8E66B',
    onAccent: '#242424', link: '#435D20', focus: '#435D20', sand: '#D9C8B6',
  },
  dark: {
    canvas: '#171717', surface: '#232323', raised: '#2D2D2D', ink: '#F2EFE9',
    muted: '#BABABA', line: '#393939', control: '#858585', accent: '#C8E66B',
    onAccent: '#242424', link: '#C8E66B', focus: '#C8E66B', sand: '#D9C8B6',
  },
} as const;
export type EverydayTheme = keyof typeof everydayThemes;
export const everydayMetrics = {
  space: [4, 8, 12, 16, 24, 32, 48],
  radius: { control: 10, card: 14, panel: 16, pill: 999 },
  motion: { fast: 120, normal: 180, page: 220 },
  target: 44,
} as const;
export function everydayThemeCss(theme: EverydayTheme): string {
  const declarations = Object.entries(everydayThemes[theme]).map(([key, value]) =>
    `--el-${key.replace(/[A-Z]/g, c => '-' + c.toLowerCase())}:${value};`).join('');
  return `.el-lab[data-preview-theme="${theme}"]{${declarations}color-scheme:${theme};}`;
}
