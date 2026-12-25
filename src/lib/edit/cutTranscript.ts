import { isFillerWord } from "./text";
import type { EditSegment, Word } from "./types";

export type TranscriptToken = {
  text: string;
  start: number;
  end: number;
  cut: boolean;
  cutId: string | null;
  reason: string | null;
};

function midpoint(word: Word): number {
  return (word.start + word.end) / 2;
}

function coveringCut(word: Word, segments: EditSegment[]): EditSegment | null {
  const mid = midpoint(word);
  return (
    segments.find(
      (segment) =>
        segment.action === "cut" && mid >= segment.start && mid <= segment.end,
    ) || null
  );
}

export function transcriptTokens(
  words: Word[],
  segments: EditSegment[],
): TranscriptToken[] {
  return words.map((word) => {
    const cut = coveringCut(word, segments);
    const fillerCut =
      !cut && isFillerWord(word.text)
        ? segments.find(
            (segment) =>
              segment.action === "cut" &&
              segment.reason === "filler" &&
              word.start < segment.end &&
              word.end > segment.start,
          ) || null
        : null;
    const hit = cut || fillerCut;
    return {
      text: word.text,
      start: word.start,
      end: word.end,
      cut: Boolean(hit),
      cutId: hit?.id ?? null,
      reason: hit?.reason ?? null,
    };
  });
}

export function activeCutTranscript(
  words: Word[],
  segments: EditSegment[],
): string {
  return transcriptTokens(words, segments)
    .filter((token) => !token.cut)
    .map((token) => token.text.trim())
    .filter(Boolean)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

export function keptWords(words: Word[], segments: EditSegment[]): Word[] {
  const tokens = transcriptTokens(words, segments);
  return words.filter((_, index) => !tokens[index]?.cut);
}
