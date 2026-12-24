import { normalizeWord, roundTime, tokenize } from "./text";
import type { RetakeSpan, Word } from "./types";

export type Phrase = {
  words: Word[];
  text: string;
  start: number;
  end: number;
};

const PHRASE_GAP_SEC = 0.55;
const LOOKAHEAD = 3;
const RESTART_CUES = [
  "start over",
  "let me start",
  "let me try",
  "try again",
  "one more time",
  "take two",
  "wait let me",
];

export function groupPhrases(words: Word[]): Phrase[] {
  const phrases: Phrase[] = [];
  let current: Word[] = [];

  const flush = () => {
    if (current.length === 0) return;
    phrases.push({
      words: current,
      text: current.map((word) => word.text.trim()).join(" "),
      start: current[0].start,
      end: current[current.length - 1].end,
    });
    current = [];
  };

  for (const word of words) {
    if (current.length > 0) {
      const gap = word.start - current[current.length - 1].end;
      const prevText = current[current.length - 1].text;
      const ended = /[.!?]$/.test(prevText.trim());
      if (gap >= PHRASE_GAP_SEC || ended) {
        flush();
      }
    }
    current.push(word);
  }
  flush();
  return phrases;
}

export function phraseSimilarity(a: string, b: string): number {
  const left = tokenize(a);
  const right = tokenize(b);
  if (left.length === 0 || right.length === 0) return 0;

  const rightSet = new Set(right);
  const overlap = left.filter((token) => rightSet.has(token)).length;
  const jaccard = overlap / new Set([...left, ...right]).size;

  const joinedLeft = left.join(" ");
  const joinedRight = right.join(" ");
  const prefix =
    joinedRight.startsWith(joinedLeft) || joinedLeft.startsWith(joinedRight)
      ? Math.min(joinedLeft.length, joinedRight.length) /
        Math.max(joinedLeft.length, joinedRight.length)
      : 0;

  return Math.max(jaccard, prefix);
}

function contentTokens(text: string): string[] {
  return tokenize(text).filter(
    (token) => !["um", "uh", "er", "ah", "hmm", "mm"].includes(token),
  );
}

function isRestartCue(text: string): boolean {
  const joined = contentTokens(text).join(" ");
  return RESTART_CUES.some((cue) => joined.includes(cue));
}

export function detectRetakesRuleBased(words: Word[]): RetakeSpan[] {
  const phrases = groupPhrases(words);
  const retakes: RetakeSpan[] = [];
  const claimed = new Set<number>();

  for (let i = 0; i < phrases.length; i += 1) {
    if (claimed.has(i)) continue;
    const earlier = phrases[i];
    if (isRestartCue(earlier.text)) {
      retakes.push({
        start: roundTime(earlier.start),
        end: roundTime(earlier.end),
        confidence: 0.86,
        label: `Restart cue "${earlier.text}"`,
      });
      claimed.add(i);
      continue;
    }

    const earlierTokens = contentTokens(earlier.text);
    if (earlierTokens.length < 3) continue;

    for (let j = i + 1; j <= Math.min(phrases.length - 1, i + LOOKAHEAD); j += 1) {
      if (claimed.has(j)) continue;
      const later = phrases[j];
      if (isRestartCue(later.text)) continue;
      const laterTokens = contentTokens(later.text);
      if (laterTokens.length < 3) continue;

      const similarity = phraseSimilarity(
        earlierTokens.join(" "),
        laterTokens.join(" "),
      );
      const earlierJoined = earlierTokens.join(" ");
      const laterJoined = laterTokens.join(" ");
      const falseStart =
        laterJoined.startsWith(earlierJoined) && earlierTokens.length >= 3;
      const repeatedLine = similarity >= 0.72;
      if (!falseStart && !repeatedLine) continue;

      const confidence = falseStart
        ? Math.max(0.8, similarity)
        : Math.min(0.98, 0.7 + similarity * 0.28);

      retakes.push({
        start: roundTime(earlier.start),
        end: roundTime(earlier.end),
        confidence: roundTime(confidence),
        label: falseStart
          ? `False start before later take "${later.text}"`
          : `Repeated line; kept later take "${later.text}"`,
      });
      claimed.add(i);
      break;
    }
  }

  return retakes.sort((a, b) => a.start - b.start);
}

export function retakeCutsFromSpans(retakes: RetakeSpan[]) {
  return retakes.map((retake) => ({
    start: retake.start,
    end: retake.end,
    reason: "retake" as const,
    label: retake.label,
    confidence: retake.confidence,
  }));
}

export function phraseHasContent(text: string): boolean {
  return contentTokens(text).some((token) => normalizeWord(token).length > 0);
}
