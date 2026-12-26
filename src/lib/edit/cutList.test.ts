import { describe, expect, it } from "vitest";
import { listCuts } from "./cutList";
import type { EditSegment } from "./types";

const segment = (id: string, start: number, end: number, action: "keep" | "cut") =>
  ({ id, start, end, action, restored: false }) as EditSegment;

describe("listCuts", () => {
  it("names a cut by the words in it, and silence by its length", () => {
    const cuts = listCuts(
      [
        segment("a", 0, 1, "keep"),
        segment("b", 1, 1.6, "cut"),
        segment("c", 1.6, 3, "keep"),
        segment("d", 3, 5, "cut"),
        segment("e", 5, 5.4, "cut"),
      ],
      [
        { text: "Hey", cutId: null },
        { text: "um,", cutId: "b" },
        { text: "so", cutId: "b" },
      ],
    );
    expect(cuts.map((cut) => cut.text)).toEqual(["“um, so”", "A long pause", "A short pause"]);
  });
});
