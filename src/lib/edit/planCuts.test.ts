import { describe, expect, it } from "vitest";
import { findFillerCuts } from "./fillers";
import { planCuts, keptDuration } from "./planCuts";
import { detectRetakesRuleBased } from "./retakes";
import { addManualCut, restoreCut } from "./restore";
import { findSilenceCuts } from "./silence";
import type { Word } from "./types";

const words: Word[] = [
  { text: "Hey", start: 0.2, end: 0.45 },
  { text: "everyone", start: 0.48, end: 0.95 },
  { text: "um", start: 1.05, end: 1.28 },
  { text: "today", start: 1.4, end: 1.7 },
  { text: "we", start: 1.74, end: 1.9 },
  { text: "ship", start: 1.94, end: 2.25 },
  { text: "the", start: 3.4, end: 3.55 },
  { text: "the", start: 3.58, end: 3.72 },
  { text: "product", start: 3.76, end: 4.2 },
];

describe("silence cuts", () => {
  it("cuts a long pause and keeps padding around speech", () => {
    const cuts = findSilenceCuts(
      [{ start: 2.25, end: 3.4 }],
      words,
      4.4,
      0.45,
      0.12,
    );
    expect(cuts).toHaveLength(1);
    expect(cuts[0].reason).toBe("silence");
    expect(cuts[0].start).toBeCloseTo(2.37, 2);
    expect(cuts[0].end).toBeCloseTo(3.28, 2);
  });

  it("leaves short natural pauses in place", () => {
    const tight: Word[] = [
      { text: "Hey", start: 0.2, end: 0.45 },
      { text: "everyone", start: 0.5, end: 0.95 },
      { text: "today", start: 1.05, end: 1.4 },
    ];
    const cuts = findSilenceCuts(
      [{ start: 0.95, end: 1.05 }],
      tight,
      1.5,
      0.45,
      0.12,
    );
    expect(cuts).toHaveLength(0);
  });
});

describe("filler cuts", () => {
  it("marks um and repeated words", () => {
    const cuts = findFillerCuts(words);
    expect(cuts.map((cut) => cut.label)).toEqual([
      'Filler word "um"',
      'Repeated word "the"',
    ]);
    expect(cuts[0].start).toBeCloseTo(1.05, 2);
    expect(cuts[1].start).toBeCloseTo(3.4, 2);
  });
});

describe("retake detection", () => {
  it("cuts the earlier take of a repeated line", () => {
    const spoken: Word[] = [
      { text: "The", start: 0.1, end: 0.3 },
      { text: "quality", start: 0.32, end: 0.7 },
      { text: "is", start: 0.72, end: 0.85 },
      { text: "amazing", start: 0.88, end: 1.3 },
      { text: "The", start: 2.4, end: 2.55 },
      { text: "quality", start: 2.58, end: 2.95 },
      { text: "is", start: 2.98, end: 3.1 },
      { text: "amazing", start: 3.12, end: 3.5 },
      { text: "and", start: 3.54, end: 3.7 },
      { text: "I", start: 3.72, end: 3.82 },
      { text: "use", start: 3.85, end: 4.05 },
      { text: "it", start: 4.08, end: 4.2 },
    ];
    const retakes = detectRetakesRuleBased(spoken);
    expect(retakes).toHaveLength(1);
    expect(retakes[0].start).toBeCloseTo(0.1, 2);
    expect(retakes[0].end).toBeCloseTo(1.3, 2);
    expect(retakes[0].confidence).toBeGreaterThan(0.7);
    expect(retakes[0].label.toLowerCase()).toMatch(/repeated|false start/);
  });

  it("cuts an earlier take even when a restart cue sits between the two lines", () => {
    const spoken: Word[] = [
      { text: "The", start: 0.1, end: 0.3 },
      { text: "quality", start: 0.32, end: 0.7 },
      { text: "is", start: 0.72, end: 0.85 },
      { text: "amazing.", start: 0.88, end: 1.3 },
      { text: "Wait,", start: 2.0, end: 2.3 },
      { text: "let", start: 2.32, end: 2.5 },
      { text: "me", start: 2.52, end: 2.7 },
      { text: "start", start: 2.72, end: 3.0 },
      { text: "over.", start: 3.02, end: 3.4 },
      { text: "The", start: 4.1, end: 4.25 },
      { text: "quality", start: 4.28, end: 4.65 },
      { text: "is", start: 4.68, end: 4.8 },
      { text: "amazing", start: 4.83, end: 5.2 },
      { text: "and", start: 5.24, end: 5.4 },
      { text: "I", start: 5.42, end: 5.52 },
      { text: "use", start: 5.55, end: 5.75 },
      { text: "it.", start: 5.78, end: 6.0 },
    ];
    const retakes = detectRetakesRuleBased(spoken);
    expect(retakes.some((span) => span.start < 1.4 && span.end <= 1.4)).toBe(true);
    expect(retakes.some((span) => span.label.toLowerCase().includes("restart"))).toBe(
      true,
    );
  });
});

describe("planCuts", () => {
  it("combines silence, filler, and retake into a shorter keep timeline", () => {
    const spoken: Word[] = [
      { text: "The", start: 0.1, end: 0.28 },
      { text: "quality", start: 0.3, end: 0.68 },
      { text: "is", start: 0.7, end: 0.82 },
      { text: "amazing", start: 0.85, end: 1.25 },
      { text: "um", start: 2.3, end: 2.5 },
      { text: "The", start: 2.6, end: 2.75 },
      { text: "quality", start: 2.78, end: 3.15 },
      { text: "is", start: 3.18, end: 3.3 },
      { text: "amazing", start: 3.33, end: 3.75 },
    ];
    const retakes = detectRetakesRuleBased(spoken);
    const result = planCuts({
      duration: 4.2,
      words: spoken,
      silences: [{ start: 1.25, end: 2.3 }],
      retakes,
    });

    const cutReasons = result.segments
      .filter((segment) => segment.action === "cut")
      .map((segment) => segment.reason);
    expect(cutReasons).toContain("retake");
    expect(cutReasons).toContain("silence");
    expect(cutReasons).toContain("filler");
    expect(keptDuration(result.segments)).toBeLessThan(4.2);
    expect(keptDuration(result.segments)).toBeGreaterThan(1);
  });
});

describe("restore and manual cuts", () => {
  it("restores one cut so that range is kept again", () => {
    const result = planCuts({
      duration: 4.4,
      words,
      silences: [{ start: 2.25, end: 3.4 }],
      retakes: [],
    });
    const silence = result.segments.find(
      (segment) => segment.action === "cut" && segment.reason === "silence",
    );
    expect(silence).toBeTruthy();
    const before = keptDuration(result.segments);
    const restored = restoreCut(result.segments, silence!.id);
    const after = keptDuration(restored);
    expect(after).toBeGreaterThan(before);
    expect(
      restored.some(
        (segment) =>
          segment.action === "keep" &&
          segment.start <= silence!.start &&
          segment.end >= silence!.end,
      ),
    ).toBe(true);
  });

  it("adds a manual cut on a kept range", () => {
    const result = planCuts({
      duration: 4.4,
      words,
      silences: [],
      retakes: [],
    });
    const next = addManualCut(result.segments, 0.48, 0.95, "Drop greeting");
    const manual = next.find(
      (segment) => segment.action === "cut" && segment.reason === "manual",
    );
    expect(manual).toBeTruthy();
    expect(manual!.start).toBeCloseTo(0.48, 2);
    expect(manual!.end).toBeCloseTo(0.95, 2);
    expect(keptDuration(next)).toBeLessThan(keptDuration(result.segments));
  });
});
