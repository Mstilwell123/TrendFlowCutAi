"use client";

import { useEffect, useState } from "react";
import { DEFAULT_THEME, THEMES, parseTheme, themeCookie, type ThemeId } from "@/lib/theme";

export function ColorPicker() {
  const [theme, setTheme] = useState<ThemeId>(DEFAULT_THEME);

  useEffect(() => setTheme(parseTheme(document.documentElement.dataset.theme)), []);

  return (
    <div className="color-picks">
      {THEMES.map(({ id, name }) => (
        <button
          key={id}
          type="button"
          aria-pressed={theme === id}
          onClick={() => {
            document.documentElement.dataset.theme = id;
            document.cookie = themeCookie(id);
            setTheme(id);
          }}
        >
          <span className="swatch" data-theme={id} aria-hidden="true">
            <span>
              <i />
            </span>
          </span>
          {name}
        </button>
      ))}
    </div>
  );
}
