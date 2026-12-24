import { isFillerWord, normalizeWord, roundTime } from "./text";
import type { PlannedCut, Word } from "./types";

export function findFillerCuts(words: Word[]): PlannedCut[] {
  const cuts: PlannedCut[] = [];

  for (let i = 0; i < words.length; i += 1) {
    const word = words[i];
    if (isFillerWord(word.text)) {
      cuts.push({
        start: roundTime(word.start),
        end: roundTime(word.end),
        reason: "filler",
        label: `Filler word "${word.text.trim()}"`,
        confidence: 0.96,
      });
    }

    if (i === 0) continue;
    const prev = words[i - 1];
    const currentNorm = normalizeWord(word.text);
    const prevNorm = normalizeWord(prev.text);
    if (!currentNorm || currentNorm !== prevNorm) continue;
    if (isFillerWord(prev.text)) continue;

    cuts.push({
      start: roundTime(prev.start),
      end: roundTime(prev.end),
      reason: "filler",
      label: `Repeated word "${prev.text.trim()}"`,
      confidence: 0.9,
    });
  }

  return cuts;
}
