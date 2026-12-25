import { describe, expect, it } from "vitest";
import { planCuts } from "./planCuts";
import {
  keptSeconds,
  moveBoundary,
  skipCutTime,
  splitAtPlayhead,
  toggleSegment,
} from "./liveCut";
import { buildConcatFilter, buildExportFilter, parseQuality } from "./cutFilter";
import type { EditSegment, Word } from "./types";

const words: Word[] = [
  { text: "Hey", start: 0.2, end: 0.45 },
  { text: "everyone,", start: 0.48, end: 0.95 },
  { text: "um,", start: 1.05, end: 1.28 },
  { text: "today", start: 1.4, end: 1.7 },
];

function sampleSegments(): EditSegment[] {
  return planCuts({
    duration: 2.4,
    words,
    silences: [],
    retakes: [],
  }).segments;
}

describe("live cut playback skip", () => {
  it("jumps over a cut range in After mode and leaves Raw mode alone", () => {
    const segments = sampleSegments();
    const cut = segments.find((segment) => segment.action === "cut");
    expect(cut).toBeTruthy();
    const inside = (cut!.start + cut!.end) / 2;
    expect(skipCutTime(inside, segments, "after")).toBe(cut!.end);
    expect(skipCutTime(inside, segments, "before")).toBe(inside);
    expect(skipCutTime(0.3, segments, "after")).toBe(0.3);
  });
});

describe("draggable cut range math", () => {
  it("moves a shared boundary without collapsing either side", () => {
    const segments = sampleSegments();
    expect(segments.length).toBeGreaterThan(1);
    const moved = moveBoundary(segments, 1, segments[0].end + 0.12);
    expect(moved[0].end).toBeCloseTo(moved[1].start, 3);
    expect(moved[0].end).toBeGreaterThan(segments[0].end);
    expect(moved[0].end - moved[0].start).toBeGreaterThan(0.07);
    expect(moved[1].end - moved[1].start).toBeGreaterThan(0.07);
  });

  it("clamps a drag so a segment cannot shrink below the minimum span", () => {
    const segments = sampleSegments();
    const moved = moveBoundary(segments, 1, segments[0].start);
    expect(moved[0].end).toBeGreaterThan(moved[0].start);
    expect(moved[1].start).toBe(moved[0].end);
  });

  it("splits at the playhead and can toggle a kept span to a cut", () => {
    const segments = sampleSegments();
    const keep = segments.find((segment) => segment.action === "keep" && segment.end - segment.start > 0.4);
    expect(keep).toBeTruthy();
    const at = (keep!.start + keep!.end) / 2;
    const split = splitAtPlayhead(segments, at);
    expect(split.length).toBeGreaterThan(segments.length);
    const toggled = toggleSegment(split, split.find((segment) => segment.action === "keep")!.id);
    expect(keptSeconds(toggled)).toBeLessThan(keptSeconds(split));
  });
});

describe("ffmpeg cut filter generation", () => {
  it("emits trim and concat filters for every kept range", () => {
    const segments = sampleSegments();
    const built = buildConcatFilter(segments);
    expect(built.count).toBeGreaterThan(0);
    expect(built.filter).toContain("trim=start=");
    expect(built.filter).toContain("atrim=start=");
    expect(built.filter).toContain(`concat=n=${built.count}:v=1:a=1`);
  });

  it("adds the selected export size and never invents a watermark overlay", () => {
    const segments = sampleSegments();
    const filter = buildExportFilter(
      segments,
      "scale=1080:1920",
      "/tmp/captions.ass",
      parseQuality("720p"),
    );
    expect(filter).toContain("scale=720:1280");
    expect(filter.toLowerCase()).not.toContain("watermark");
    expect(parseQuality("4K")).toBe("4K");
    expect(parseQuality("nope")).toBe("1080p");
  });
});
