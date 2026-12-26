import { describe, expect, it } from "vitest";
import { DEFAULT_THEME, THEMES, parseTheme, themeCookie } from "./theme";

describe("theme", () => {
  it("falls back to golden hour for anything unknown", () => {
    expect(DEFAULT_THEME).toBe("golden");
    for (const value of [undefined, null, "", "neon", "constructor"]) {
      expect(parseTheme(value)).toBe("golden");
    }
  });

  it("remembers each of the three looks", () => {
    expect(THEMES.map((theme) => theme.id)).toEqual(["golden", "night", "sky"]);
    for (const theme of THEMES) {
      const saved = themeCookie(theme.id).split(";")[0].split("=")[1];
      expect(parseTheme(saved)).toBe(theme.id);
    }
  });
});
