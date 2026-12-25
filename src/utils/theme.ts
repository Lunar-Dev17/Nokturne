import { CustomTheme, ThemeTokens } from '../types';

export const DEFAULT_THEME_TOKENS: ThemeTokens = {
  bg: '#08080c',
  surface: '#121216',
  border: 'rgba(255, 255, 255, 0.16)',
  accent: '#f4f4f5',
  text: '#f4f4f5',
  textMuted: '#a1a1aa',
  radius: 20,
};

export const CHRISTMAS_PRESET: CustomTheme = {
  id: 'christmas',
  name: 'Christmas',
  tokens: {
    bg: '#0a0f0d',
    surface: '#111a16',
    border: 'rgba(248, 250, 252, 0.16)',
    accent: '#d4a259',
    text: '#f4f4f5',
    textMuted: '#a1a1aa',
    radius: 20,
  },
};

export function applyThemeTokens(tokens: ThemeTokens) {
  const root = document.documentElement.style;
  root.setProperty('--lunar-bg', tokens.bg || DEFAULT_THEME_TOKENS.bg);
  root.setProperty('--lunar-surface', tokens.surface || DEFAULT_THEME_TOKENS.surface);
  root.setProperty('--lunar-border', tokens.border || DEFAULT_THEME_TOKENS.border);
  root.setProperty('--lunar-accent', tokens.accent || DEFAULT_THEME_TOKENS.accent);
  root.setProperty('--lunar-text', tokens.text || DEFAULT_THEME_TOKENS.text);
  root.setProperty('--lunar-text-muted', tokens.textMuted || DEFAULT_THEME_TOKENS.textMuted);
  root.setProperty(
    '--lunar-radius',
    `${Math.max(10, Math.min(32, Number(tokens.radius ?? DEFAULT_THEME_TOKENS.radius)))}px`
  );
}

export function resolveThemeTokens(
  activeThemeId?: string,
  customThemes?: CustomTheme[]
): ThemeTokens {
  if (activeThemeId === CHRISTMAS_PRESET.id) {
    return CHRISTMAS_PRESET.tokens;
  }
  const custom = customThemes?.find((t) => t.id === activeThemeId);
  if (custom) {
    return custom.tokens;
  }
  return DEFAULT_THEME_TOKENS;
}

export function parseBorderRgba(border: string): { hex: string; alpha: number } {
  const match = border.match(
    /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?\s*\)/i
  );
  if (match) {
    const r = Math.min(255, Math.max(0, Number(match[1])));
    const g = Math.min(255, Math.max(0, Number(match[2])));
    const b = Math.min(255, Math.max(0, Number(match[3])));
    const a = match[4] !== undefined ? Math.min(1, Math.max(0, Number(match[4]))) : 1;
    const toHex = (n: number) => n.toString(16).padStart(2, '0');
    return { hex: `#${toHex(r)}${toHex(g)}${toHex(b)}`, alpha: a };
  }
  if (/^#[0-9a-f]{6}$/i.test(border.trim())) {
    return { hex: border.trim(), alpha: 1 };
  }
  return { hex: '#ffffff', alpha: 0.16 };
}

export function formatBorderRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(255, 255, 255, ${alpha.toFixed(2)})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if ([r, g, b].some(Number.isNaN)) {
    return `rgba(255, 255, 255, ${alpha.toFixed(2)})`;
  }
  return `rgba(${r}, ${g}, ${b}, ${Math.min(1, Math.max(0, alpha)).toFixed(2)})`;
}
