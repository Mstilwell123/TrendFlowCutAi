"use client";

import { useEffect, useRef, useState } from "react";
import {
  DEFAULT_TELEPROMPTER_PREFS,
  SPEED_PRESETS,
  TELEPROMPTER_STORAGE_KEY,
  clampSpeed,
  fontSizePx,
  nextFontSize,
  nextScrollTop,
  parsePersistedPrefs,
  serializePrefs,
  type TeleprompterFontSize,
} from "@/lib/teleprompter";

export function Teleprompter({
  script,
  filming,
}: {
  script: string;
  filming: boolean;
}) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const frameRef = useRef<number | null>(null);
  const lastTickRef = useRef<number>(0);
  const reducedMotionRef = useRef(false);
  const [speed, setSpeed] = useState(DEFAULT_TELEPROMPTER_PREFS.speed);
  const [fontSize, setFontSize] = useState<TeleprompterFontSize>(
    DEFAULT_TELEPROMPTER_PREFS.fontSize,
  );
  const [playing, setPlaying] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const prefs = parsePersistedPrefs(
      window.localStorage.getItem(TELEPROMPTER_STORAGE_KEY),
    );
    setSpeed(prefs.speed);
    setFontSize(prefs.fontSize);
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncMotion = () => {
      reducedMotionRef.current = media.matches;
      setReducedMotion(media.matches);
    };
    syncMotion();
    media.addEventListener("change", syncMotion);
    return () => media.removeEventListener("change", syncMotion);
  }, []);

  useEffect(() => {
    window.localStorage.setItem(
      TELEPROMPTER_STORAGE_KEY,
      serializePrefs({ speed, fontSize, playing: false }),
    );
  }, [speed, fontSize]);

  useEffect(() => {
    if (filming && script.trim()) setPlaying(true);
  }, [filming, script]);

  useEffect(() => {
    const node = scrollerRef.current;
    if (!node) return;
    if (!playing) {
      if (frameRef.current) cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
      return;
    }
    lastTickRef.current = performance.now();
    const tick = (now: number) => {
      const elapsedMs = now - lastTickRef.current;
      lastTickRef.current = now;
      const maxScroll = Math.max(0, node.scrollHeight - node.clientHeight);
      node.scrollTop = nextScrollTop({
        scrollTop: node.scrollTop,
        maxScroll,
        elapsedMs,
        speed,
        playing: true,
        reducedMotion: reducedMotionRef.current,
      });
      if (node.scrollTop >= maxScroll - 0.5) {
        setPlaying(false);
        return;
      }
      frameRef.current = requestAnimationFrame(tick);
    };
    frameRef.current = requestAnimationFrame(tick);
    return () => {
      if (frameRef.current) cancelAnimationFrame(frameRef.current);
    };
  }, [playing, speed, script, fontSize]);

  function reset() {
    setPlaying(false);
    if (scrollerRef.current) scrollerRef.current.scrollTop = 0;
  }

  const empty = !script.trim();

  return (
    <div className={`teleprompter${filming ? " filming" : ""}`}>
      <div className="teleprompter-head">
        <strong>{filming ? "Read while you film" : "Teleprompter"}</strong>
        <span className="muted">
          {reducedMotion ? "Stepped scroll is on" : "Scroll the script at your pace"}
        </span>
      </div>
      <div
        ref={scrollerRef}
        className="teleprompter-stage"
        style={{ fontSize: fontSizePx(fontSize) }}
        tabIndex={0}
        aria-live="off"
      >
        {empty ? (
          <p className="muted">Add a script, or leave it empty and just talk.</p>
        ) : (
          <p>{script}</p>
        )}
      </div>
      <div className="teleprompter-controls">
        <button
          className="btn secondary tp-btn"
          type="button"
          onClick={() => setPlaying((current) => !current)}
          disabled={empty}
        >
          {playing ? "Pause" : "Play"}
        </button>
        <button className="btn secondary tp-btn" type="button" onClick={reset}>
          Reset
        </button>
        <button
          className="btn secondary tp-btn"
          type="button"
          onClick={() => setFontSize((current) => nextFontSize(current))}
        >
          Text {fontSize === "md" ? "M" : fontSize === "lg" ? "L" : "XL"}
        </button>
      </div>
      <div className="teleprompter-speed">
        <div className="chip-row">
          {(
            [
              ["Slow", SPEED_PRESETS.slow],
              ["Medium", SPEED_PRESETS.medium],
              ["Fast", SPEED_PRESETS.fast],
            ] as const
          ).map(([label, value]) => (
            <button
              key={label}
              className={`chip${speed === value ? " active" : ""}`}
              type="button"
              onClick={() => setSpeed(value)}
            >
              {label}
            </button>
          ))}
        </div>
        <label className="field speed-field">
          Speed
          <input
            type="range"
            min={1}
            max={10}
            step={1}
            value={speed}
            onChange={(event) => setSpeed(clampSpeed(Number(event.target.value)))}
          />
        </label>
      </div>
    </div>
  );
}
