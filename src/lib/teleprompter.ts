export type TeleprompterFontSize = "md" | "lg" | "xl";

export type TeleprompterPrefs = {
  speed: number;
  fontSize: TeleprompterFontSize;
  playing: boolean;
};

export const SPEED_PRESETS = {
  slow: 3,
  medium: 6,
  fast: 9,
} as const;

export const FONT_SIZES: TeleprompterFontSize[] = ["md", "lg", "xl"];

export const DEFAULT_TELEPROMPTER_PREFS: TeleprompterPrefs = {
  speed: SPEED_PRESETS.medium,
  fontSize: "lg",
  playing: false,
};

export const TELEPROMPTER_STORAGE_KEY = "trendflow.teleprompter";

const FONT_PX: Record<TeleprompterFontSize, number> = {
  md: 20,
  lg: 26,
  xl: 32,
};

export function clampSpeed(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_TELEPROMPTER_PREFS.speed;
  return Math.min(10, Math.max(1, Math.round(value)));
}

/** Medium is about 14px a second, close to normal talking pace on a phone. */
export function speedToPxPerSec(speed: number): number {
  return 2 + clampSpeed(speed) * 2;
}

export function fontSizePx(size: TeleprompterFontSize): number {
  return FONT_PX[size];
}

export function nextFontSize(current: TeleprompterFontSize): TeleprompterFontSize {
  const index = FONT_SIZES.indexOf(current);
  return FONT_SIZES[(index + 1) % FONT_SIZES.length];
}

export function nextScrollTop(input: {
  scrollTop: number;
  maxScroll: number;
  elapsedMs: number;
  speed: number;
  playing: boolean;
  reducedMotion: boolean;
}): number {
  const maxScroll = Math.max(0, input.maxScroll);
  const current = Math.min(maxScroll, Math.max(0, input.scrollTop));
  if (!input.playing || input.elapsedMs <= 0 || maxScroll === 0) return current;

  if (input.reducedMotion) {
    const line = Math.round(fontSizePx("lg") * 1.35);
    if ((speedToPxPerSec(input.speed) * input.elapsedMs) / 1000 < line) return current;
    return Math.min(maxScroll, current + line);
  }

  const delta = (speedToPxPerSec(input.speed) * input.elapsedMs) / 1000;
  return Math.min(maxScroll, current + delta);
}

export function serializePrefs(prefs: TeleprompterPrefs): string {
  return JSON.stringify({
    speed: clampSpeed(prefs.speed),
    fontSize: FONT_SIZES.includes(prefs.fontSize)
      ? prefs.fontSize
      : DEFAULT_TELEPROMPTER_PREFS.fontSize,
    playing: Boolean(prefs.playing),
  });
}

export function parsePersistedPrefs(raw: string | null): TeleprompterPrefs {
  if (!raw) return { ...DEFAULT_TELEPROMPTER_PREFS };
  try {
    const parsed = JSON.parse(raw) as Partial<TeleprompterPrefs>;
    const fontSize = FONT_SIZES.includes(parsed.fontSize as TeleprompterFontSize)
      ? (parsed.fontSize as TeleprompterFontSize)
      : DEFAULT_TELEPROMPTER_PREFS.fontSize;
    return {
      speed:
        parsed.speed === undefined
          ? DEFAULT_TELEPROMPTER_PREFS.speed
          : clampSpeed(Number(parsed.speed)),
      fontSize,
      playing: false,
    };
  } catch {
    return { ...DEFAULT_TELEPROMPTER_PREFS };
  }
}
