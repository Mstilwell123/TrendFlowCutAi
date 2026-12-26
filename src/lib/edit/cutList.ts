import type { EditSegment } from "./types";

export type CutItem = { key: string; start: number; end: number; text: string };

type CutToken = { text: string; cutId: string | null };

/** Everything we took out, in words a seller can recognise. */
export function listCuts(segments: EditSegment[], tokens: CutToken[]): CutItem[] {
  return segments
    .filter((segment) => segment.action === "cut")
    .map((segment) => {
      const words = tokens
        .filter((token) => token.cutId === segment.id)
        .map((token) => token.text)
        .join(" ")
        .trim();
      const long = segment.end - segment.start >= 1;
      return {
        key: `${segment.start}-${segment.end}`,
        start: segment.start,
        end: segment.end,
        text: words ? `“${words}”` : long ? "A long pause" : "A short pause",
      };
    });
}
