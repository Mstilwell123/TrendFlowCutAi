import { timelineFromCuts } from "./planCuts";
import { roundTime } from "./text";
import type { EditSegment, PlannedCut } from "./types";

const MIN_SPAN = 0.08;

export type PreviewMode = "before" | "after";

export function durationOf(segments: EditSegment[]): number {
  return segments.reduce((max, segment) => Math.max(max, segment.end), 0);
}

export function keptSeconds(segments: EditSegment[]): number {
  return roundTime(
    segments
      .filter((segment) => segment.action === "keep")
      .reduce((sum, segment) => sum + (segment.end - segment.start), 0),
  );
}

export function segmentAt(
  segments: EditSegment[],
  time: number,
): EditSegment | null {
  return (
    segments.find((segment) => time >= segment.start && time < segment.end) ||
    segments[segments.length - 1] ||
    null
  );
}

export function skipCutTime(
  time: number,
  segments: EditSegment[],
  mode: PreviewMode,
): number {
  if (mode === "before") return time;
  const hit = segments.find(
    (segment) =>
      segment.action === "cut" && time >= segment.start && time < segment.end,
  );
  if (!hit) return time;
  return hit.end;
}

export function nextCutAfter(
  time: number,
  segments: EditSegment[],
): EditSegment | null {
  return (
    segments.find(
      (segment) => segment.action === "cut" && segment.end > time && segment.start <= time + 0.05,
    ) ||
    segments.find((segment) => segment.action === "cut" && segment.start > time) ||
    null
  );
}

function cutsFrom(segments: EditSegment[]): PlannedCut[] {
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

export function moveBoundary(
  segments: EditSegment[],
  boundaryIndex: number,
  nextTime: number,
): EditSegment[] {
  if (boundaryIndex <= 0 || boundaryIndex >= segments.length) return segments;
  const left = segments[boundaryIndex - 1];
  const right = segments[boundaryIndex];
  const min = left.start + MIN_SPAN;
  const max = right.end - MIN_SPAN;
  const time = roundTime(Math.min(max, Math.max(min, nextTime)));
  const next = segments.map((segment) => ({ ...segment }));
  next[boundaryIndex - 1] = { ...left, end: time };
  next[boundaryIndex] = { ...right, start: time };
  return next;
}

export function splitAtPlayhead(
  segments: EditSegment[],
  time: number,
): EditSegment[] {
  const target = segmentAt(segments, time);
  if (!target) return segments;
  if (time - target.start < MIN_SPAN || target.end - time < MIN_SPAN) {
    return segments;
  }
  const cuts = cutsFrom(segments);
  if (target.action === "keep") {
    cuts.push({
      start: roundTime(time),
      end: target.end,
      reason: "manual",
      label: "Split cut",
      confidence: 1,
    });
  } else {
    const remaining = cuts.filter(
      (cut) => !(cut.start === target.start && cut.end === target.end),
    );
    remaining.push({
      start: target.start,
      end: roundTime(time),
      reason: target.reason ?? "manual",
      label: target.label ?? "Cut",
      confidence: target.confidence ?? 1,
    });
    return timelineFromCuts(durationOf(segments), remaining);
  }
  return timelineFromCuts(
    durationOf(segments),
    [...cuts].sort((a, b) => a.start - b.start),
  );
}

export function toggleSegment(
  segments: EditSegment[],
  segmentId: string,
): EditSegment[] {
  const target = segments.find((segment) => segment.id === segmentId);
  if (!target) return segments;
  const cuts = cutsFrom(segments);
  if (target.action === "cut") {
    return timelineFromCuts(
      durationOf(segments),
      cuts.filter((cut) => !(cut.start === target.start && cut.end === target.end)),
    );
  }
  cuts.push({
    start: target.start,
    end: target.end,
    reason: "manual",
    label: "Manual cut",
    confidence: 1,
  });
  return timelineFromCuts(
    durationOf(segments),
    [...cuts].sort((a, b) => a.start - b.start),
  );
}

export function clampPlayhead(time: number, duration: number): number {
  if (!Number.isFinite(time)) return 0;
  return Math.min(Math.max(0, time), Math.max(0, duration));
}
