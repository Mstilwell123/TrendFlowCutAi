import type { PlannedCut, TimeRange } from "../edit/types";

function subtractRange(piece: TimeRange, block: TimeRange): TimeRange[] {
  if (block.end <= piece.start || block.start >= piece.end) return [piece];
  const kept: TimeRange[] = [];
  if (block.start > piece.start) {
    kept.push({ start: piece.start, end: Math.min(piece.end, block.start) });
  }
  if (block.end < piece.end) {
    kept.push({ start: Math.max(piece.start, block.end), end: piece.end });
  }
  return kept.filter((range) => range.end - range.start >= 0.12);
}

export function protectDemoFootage(
  cuts: PlannedCut[],
  demos: TimeRange[],
): PlannedCut[] {
  const markers = demos.filter((demo) => demo.end > demo.start);
  if (markers.length === 0) return cuts.map((cut) => ({ ...cut }));

  const protectedCuts: PlannedCut[] = [];
  for (const cut of cuts) {
    if (cut.reason === "manual") {
      protectedCuts.push({ ...cut });
      continue;
    }

    let pieces: TimeRange[] = [{ start: cut.start, end: cut.end }];
    for (const demo of markers) {
      pieces = pieces.flatMap((piece) => subtractRange(piece, demo));
    }

    const fullyKept = pieces.length === 1 &&
      Math.abs(pieces[0].start - cut.start) < 0.001 &&
      Math.abs(pieces[0].end - cut.end) < 0.001;

    for (const piece of pieces) {
      protectedCuts.push({
        ...cut,
        start: piece.start,
        end: piece.end,
        label: fullyKept
          ? cut.label
          : `${cut.label}; silent demo kept`,
      });
    }
  }
  return protectedCuts;
}

export function silenceOverlapsDemo(
  silence: TimeRange,
  demos: TimeRange[],
): boolean {
  return demos.some(
    (demo) => silence.start < demo.end && silence.end > demo.start,
  );
}
