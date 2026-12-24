import { protectDemoFootage } from "../seller/demoProtect";
import { findFillerCuts } from "./fillers";
import { findSilenceCuts } from "./silence";
import { retakeCutsFromSpans } from "./retakes";
import { roundTime } from "./text";
import type {
  CutReason,
  EditSegment,
  PlanCutsInput,
  PlanCutsResult,
  PlannedCut,
} from "./types";

const REASON_PRIORITY: Record<CutReason, number> = {
  retake: 4,
  filler: 3,
  manual: 2,
  silence: 1,
};

function mergeCuts(cuts: PlannedCut[]): PlannedCut[] {
  const sorted = cuts
    .filter((cut) => cut.end - cut.start >= 0.04)
    .map((cut) => ({ ...cut }))
    .sort((a, b) => a.start - b.start || a.end - b.end);

  const merged: PlannedCut[] = [];
  for (const cut of sorted) {
    const last = merged[merged.length - 1];
    if (!last || cut.start > last.end + 0.03) {
      merged.push(cut);
      continue;
    }

    last.end = Math.max(last.end, cut.end);
    if (REASON_PRIORITY[cut.reason] > REASON_PRIORITY[last.reason]) {
      last.reason = cut.reason;
      last.label = cut.label;
      last.confidence = cut.confidence;
    } else if (cut.reason === last.reason && cut.label !== last.label) {
      last.label = `${last.label}; ${cut.label}`;
      last.confidence = Math.max(last.confidence, cut.confidence);
    }
  }
  return merged;
}

function segmentId(index: number, start: number, end: number): string {
  return `seg_${index}_${Math.round(start * 1000)}_${Math.round(end * 1000)}`;
}

export function timelineFromCuts(duration: number, cuts: PlannedCut[]): EditSegment[] {
  const segments: EditSegment[] = [];
  let cursor = 0;
  let index = 0;

  const push = (segment: Omit<EditSegment, "id">) => {
    if (segment.end - segment.start < 0.02) return;
    segments.push({
      ...segment,
      id: segmentId(index, segment.start, segment.end),
      start: roundTime(segment.start),
      end: roundTime(segment.end),
    });
    index += 1;
  };

  for (const cut of cuts) {
    const start = Math.max(0, cut.start);
    const end = Math.min(duration, cut.end);
    if (end <= start) continue;
    if (start > cursor) {
      push({
        start: cursor,
        end: start,
        action: "keep",
        restored: false,
      });
    }
    push({
      start: Math.max(cursor, start),
      end,
      action: "cut",
      reason: cut.reason,
      confidence: cut.confidence,
      label: cut.label,
      restored: false,
    });
    cursor = Math.max(cursor, end);
  }

  if (cursor < duration) {
    push({
      start: cursor,
      end: duration,
      action: "keep",
      restored: false,
    });
  }

  return segments;
}

export function planCuts(input: PlanCutsInput): PlanCutsResult {
  const duration = Math.max(0, input.duration);
  const fillerCuts = findFillerCuts(input.words);
  const silenceCuts = findSilenceCuts(
    input.silences,
    input.words,
    duration,
    input.minSilenceSec,
    input.padSec,
  );
  const retakeCuts = retakeCutsFromSpans(input.retakes);
  const cuts = protectDemoFootage(
    mergeCuts([...retakeCuts, ...fillerCuts, ...silenceCuts]).filter(
      (cut) => cut.start < duration && cut.end > 0,
    ),
    input.demoMarkers || [],
  );

  return {
    cuts,
    segments: timelineFromCuts(duration, cuts),
  };
}

export function keptDuration(segments: EditSegment[]): number {
  return roundTime(
    segments
      .filter((segment) => segment.action === "keep")
      .reduce((sum, segment) => sum + (segment.end - segment.start), 0),
  );
}

export function keepRanges(segments: EditSegment[]): { start: number; end: number }[] {
  return segments
    .filter((segment) => segment.action === "keep")
    .map((segment) => ({ start: segment.start, end: segment.end }));
}
