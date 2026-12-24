import { roundTime } from "./text";
import type { PlannedCut, TimeRange, Word } from "./types";

const DEFAULT_MIN_SILENCE = 0.45;
const DEFAULT_PAD = 0.12;

export function gapsBetweenWords(words: Word[], duration: number): TimeRange[] {
  if (words.length === 0) {
    return duration > 0 ? [{ start: 0, end: duration }] : [];
  }

  const gaps: TimeRange[] = [];
  const first = words[0];
  if (first.start > 0) {
    gaps.push({ start: 0, end: first.start });
  }

  for (let i = 1; i < words.length; i += 1) {
    const prev = words[i - 1];
    const next = words[i];
    if (next.start > prev.end) {
      gaps.push({ start: prev.end, end: next.start });
    }
  }

  const last = words[words.length - 1];
  if (duration > last.end) {
    gaps.push({ start: last.end, end: duration });
  }

  return gaps;
}

export function mergeRanges(ranges: TimeRange[]): TimeRange[] {
  const sorted = ranges
    .filter((range) => range.end > range.start)
    .map((range) => ({ start: range.start, end: range.end }))
    .sort((a, b) => a.start - b.start);

  const merged: TimeRange[] = [];
  for (const range of sorted) {
    const last = merged[merged.length - 1];
    if (!last || range.start > last.end + 0.02) {
      merged.push({ ...range });
    } else {
      last.end = Math.max(last.end, range.end);
    }
  }
  return merged;
}

export function findSilenceCuts(
  silences: TimeRange[],
  words: Word[],
  duration: number,
  minSilenceSec = DEFAULT_MIN_SILENCE,
  padSec = DEFAULT_PAD,
): PlannedCut[] {
  const combined = mergeRanges([...silences, ...gapsBetweenWords(words, duration)]);
  const cuts: PlannedCut[] = [];

  for (const silence of combined) {
    const rawDuration = silence.end - silence.start;
    if (rawDuration < minSilenceSec) continue;

    const start = roundTime(silence.start + padSec);
    const end = roundTime(silence.end - padSec);
    if (end - start < 0.12) continue;

    const overlapsWord = words.some(
      (word) => word.start < end - 0.01 && word.end > start + 0.01,
    );
    if (overlapsWord) continue;

    cuts.push({
      start,
      end,
      reason: "silence",
      label: `Silence or dead space (${rawDuration.toFixed(2)}s)`,
      confidence: 0.92,
    });
  }

  return cuts;
}
