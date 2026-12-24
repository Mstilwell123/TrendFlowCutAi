import { timelineFromCuts } from "./planCuts";
import { roundTime } from "./text";
import type { EditSegment, PlannedCut } from "./types";

function cutsFromSegments(segments: EditSegment[]): PlannedCut[] {
  return segments
    .filter((segment) => segment.action === "cut")
    .map((segment) => ({
      start: segment.start,
      end: segment.end,
      reason: segment.reason ?? "manual",
      label: segment.label ?? "Cut",
      confidence: segment.confidence ?? 1,
    }));
}

function durationOf(segments: EditSegment[]): number {
  return segments.reduce((max, segment) => Math.max(max, segment.end), 0);
}

export function restoreCut(segments: EditSegment[], segmentId: string): EditSegment[] {
  const target = segments.find((segment) => segment.id === segmentId);
  if (!target || target.action !== "cut") {
    return segments;
  }

  const remaining = cutsFromSegments(segments).filter(
    (cut) => !(cut.start === target.start && cut.end === target.end),
  );
  const rebuilt = timelineFromCuts(durationOf(segments), remaining);
  return rebuilt.map((segment) => {
    if (
      segment.action === "keep" &&
      segment.start <= target.start + 0.001 &&
      segment.end >= target.end - 0.001
    ) {
      return {
        ...segment,
        restored: true,
        reason: target.reason,
        label: `Restored: ${target.label ?? "cut"}`,
        confidence: target.confidence,
      };
    }
    return segment;
  });
}

export function addManualCut(
  segments: EditSegment[],
  start: number,
  end: number,
  label = "Manual cut",
): EditSegment[] {
  const duration = durationOf(segments);
  const cutStart = roundTime(Math.max(0, Math.min(start, end)));
  const cutEnd = roundTime(Math.min(duration, Math.max(start, end)));
  if (cutEnd - cutStart < 0.05) {
    return segments;
  }

  const cuts = cutsFromSegments(segments);
  cuts.push({
    start: cutStart,
    end: cutEnd,
    reason: "manual",
    label,
    confidence: 1,
  });
  return timelineFromCuts(duration, mergeManual(cuts));
}

function mergeManual(cuts: PlannedCut[]): PlannedCut[] {
  const sorted = [...cuts].sort((a, b) => a.start - b.start);
  const merged: PlannedCut[] = [];
  for (const cut of sorted) {
    const last = merged[merged.length - 1];
    if (!last || cut.start > last.end + 0.02) {
      merged.push({ ...cut });
    } else {
      last.end = Math.max(last.end, cut.end);
      if (cut.reason === "manual" && last.reason !== "manual") {
        last.label = `${last.label}; ${cut.label}`;
      }
    }
  }
  return merged;
}

export function remapWordsToEdit(
  words: { text: string; start: number; end: number }[],
  segments: EditSegment[],
): { text: string; start: number; end: number }[] {
  const keeps = segments.filter((segment) => segment.action === "keep");
  const mapped: { text: string; start: number; end: number }[] = [];

  for (const word of words) {
    const mid = (word.start + word.end) / 2;
    let outputCursor = 0;
    let placed = false;
    for (const keep of keeps) {
      const keepDur = keep.end - keep.start;
      if (mid >= keep.start && mid <= keep.end) {
        const start = outputCursor + Math.max(0, word.start - keep.start);
        const end = outputCursor + Math.min(keepDur, word.end - keep.start);
        mapped.push({
          text: word.text,
          start: roundTime(start),
          end: roundTime(Math.max(start + 0.04, end)),
        });
        placed = true;
        break;
      }
      outputCursor += keepDur;
    }
    if (!placed) continue;
  }

  return mapped;
}
