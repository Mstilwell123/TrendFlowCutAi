import { describe, expect, it } from "vitest";
import { planCuts } from "./planCuts";
import {
  activeCutTranscript,
  transcriptTokens,
} from "./cutTranscript";
import type { Word } from "./types";

const openingWords: Word[] = [
  { text: "Hey", start: 0.2, end: 0.45 },
  { text: "everyone,", start: 0.48, end: 0.95 },
  { text: "um,", start: 1.05, end: 1.28 },
  { text: "today", start: 1.4, end: 1.7 },
  { text: "we", start: 1.74, end: 1.9 },
  { text: "ship", start: 1.94, end: 2.25 },
];

describe("active cut transcript", () => {
  it('marks leftover "um" as cut and omits it from the active cut text', () => {
    const planned = planCuts({
      duration: 2.4,
      words: openingWords,
      silences: [],
      retakes: [],
    });

    const tokens = transcriptTokens(openingWords, planned.segments);
    const um = tokens.find((token) => token.text.toLowerCase().includes("um"));
    expect(um).toBeTruthy();
    expect(um!.cut).toBe(true);

    const active = activeCutTranscript(openingWords, planned.segments);
    expect(active.toLowerCase()).not.toMatch(/\bum\b/);
    expect(active).toBe("Hey everyone, today we ship");
    expect(active).not.toContain("Hey everyone, um, today");
  });

  it("keeps cut words as restore tokens while the active text stays clean", () => {
    const planned = planCuts({
      duration: 2.4,
      words: openingWords,
      silences: [],
      retakes: [],
    });
    const tokens = transcriptTokens(openingWords, planned.segments);
    expect(tokens.map((token) => token.text)).toEqual([
      "Hey",
      "everyone,",
      "um,",
      "today",
      "we",
      "ship",
    ]);
    expect(tokens.filter((token) => token.cut).map((token) => token.text)).toEqual([
      "um,",
    ]);
  });
});
