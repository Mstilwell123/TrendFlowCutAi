export const THEMES = [
  { id: "golden", name: "Golden hour" },
  { id: "night", name: "Night studio" },
  { id: "sky", name: "Fresh sky" },
] as const;

export type ThemeId = (typeof THEMES)[number]["id"];

export const DEFAULT_THEME: ThemeId = "golden";
export const THEME_COOKIE = "tf-theme";

export function parseTheme(value: string | null | undefined): ThemeId {
  return THEMES.find((theme) => theme.id === value)?.id ?? DEFAULT_THEME;
}

export function themeCookie(theme: ThemeId): string {
  return `${THEME_COOKIE}=${theme}; path=/; max-age=31536000; samesite=lax`;
}
