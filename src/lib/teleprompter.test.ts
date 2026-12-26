import { describe, expect, it } from "vitest";
import {
  DEFAULT_TELEPROMPTER_PREFS,
  FONT_SIZES,
  SPEED_PRESETS,
  clampSpeed,
  fontSizePx,
  nextFontSize,
  nextScrollTop,
  parsePersistedPrefs,
  serializePrefs,
  speedToPxPerSec,
} from "./teleprompter";

describe("teleprompter speed", () => {
  it("maps slow, medium, and fast presets to increasing pixels per second", () => {
    expect(speedToPxPerSec(SPEED_PRESETS.slow)).toBeLessThan(
      speedToPxPerSec(SPEED_PRESETS.medium),
    );
    expect(speedToPxPerSec(SPEED_PRESETS.medium)).toBeLessThan(
      speedToPxPerSec(SPEED_PRESETS.fast),
    );
    expect(speedToPxPerSec(SPEED_PRESETS.slow)).toBeGreaterThan(0);
  });

  it("clamps the speed slider into a usable range", () => {
    expect(clampSpeed(-4)).toBe(1);
    expect(clampSpeed(0)).toBe(1);
    expect(clampSpeed(5)).toBe(5);
    expect(clampSpeed(99)).toBe(10);
    expect(clampSpeed(Number.NaN)).toBe(DEFAULT_TELEPROMPTER_PREFS.speed);
  });

  it("advances scroll while playing and holds still while paused", () => {
    const playing = nextScrollTop({
      scrollTop: 40,
      maxScroll: 400,
      elapsedMs: 1000,
      speed: SPEED_PRESETS.medium,
      playing: true,
      reducedMotion: false,
    });
    expect(playing).toBeGreaterThan(40);

    const paused = nextScrollTop({
      scrollTop: 40,
      maxScroll: 400,
      elapsedMs: 1000,
      speed: SPEED_PRESETS.medium,
      playing: false,
      reducedMotion: false,
    });
    expect(paused).toBe(40);
  });

  it("does not scroll past the end of the script", () => {
    const next = nextScrollTop({
      scrollTop: 390,
      maxScroll: 400,
      elapsedMs: 5000,
      speed: SPEED_PRESETS.fast,
      playing: true,
      reducedMotion: false,
    });
    expect(next).toBe(400);
  });

  it("uses stepped jumps instead of continuous motion when reduced motion is on", () => {
    const smooth = nextScrollTop({
      scrollTop: 0,
      maxScroll: 400,
      elapsedMs: 200,
      speed: SPEED_PRESETS.medium,
      playing: true,
      reducedMotion: false,
    });
    const stepped = nextScrollTop({
      scrollTop: 0,
      maxScroll: 400,
      elapsedMs: 200,
      speed: SPEED_PRESETS.medium,
      playing: true,
      reducedMotion: true,
    });
    expect(smooth).toBeGreaterThan(0);
    expect(stepped).toBe(0);

    const afterStep = nextScrollTop({
      scrollTop: 0,
      maxScroll: 400,
      elapsedMs: 2600,
      speed: SPEED_PRESETS.medium,
      playing: true,
      reducedMotion: true,
    });
    expect(afterStep).toBeGreaterThan(0);
    expect(Number.isInteger(afterStep)).toBe(true);
  });
});

describe("teleprompter font and persistence", () => {
  it("toggles readable font sizes without leaving the allowed set", () => {
    expect(FONT_SIZES).toEqual(["md", "lg", "xl"]);
    expect(nextFontSize("md")).toBe("lg");
    expect(nextFontSize("lg")).toBe("xl");
    expect(nextFontSize("xl")).toBe("md");
    expect(fontSizePx("md")).toBeGreaterThanOrEqual(18);
    expect(fontSizePx("lg")).toBeGreaterThan(fontSizePx("md"));
    expect(fontSizePx("xl")).toBeGreaterThan(fontSizePx("lg"));
  });

  it("restores persisted speed and font size from local state", () => {
    const raw = serializePrefs({ speed: 8, fontSize: "xl", playing: false });
    expect(parsePersistedPrefs(raw)).toEqual({
      speed: 8,
      fontSize: "xl",
      playing: false,
    });
  });

  it("falls back to defaults when persisted state is missing or invalid", () => {
    expect(parsePersistedPrefs(null)).toEqual(DEFAULT_TELEPROMPTER_PREFS);
    expect(parsePersistedPrefs("{not json")).toEqual(DEFAULT_TELEPROMPTER_PREFS);
    expect(parsePersistedPrefs(JSON.stringify({ speed: 99, fontSize: "huge" }))).toEqual({
      speed: 10,
      fontSize: DEFAULT_TELEPROMPTER_PREFS.fontSize,
      playing: false,
    });
  });
});
