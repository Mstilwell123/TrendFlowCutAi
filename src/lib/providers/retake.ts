import { detectRetakesRuleBased } from "../edit/retakes";
import type { RetakeSpan, Word } from "../edit/types";
import { grokConfig, grokJson } from "./grok";

export type RetakeResult = {
  provider: string;
  mode: "live" | "fallback";
  retakes: RetakeSpan[];
};

async function detectRetakesGrok(words: Word[]): Promise<RetakeResult> {
  const transcript = words
    .map((word) => `${word.start.toFixed(2)}-${word.end.toFixed(2)} ${word.text}`)
    .join("\n");

  const parsed = await grokJson<{ retakes?: RetakeSpan[] }>(
    "You find retakes in a talking-head transcript. Return JSON {\"retakes\":[{\"start\":number,\"end\":number,\"confidence\":number,\"label\":string}]}. Mark earlier false starts or repeated lines for cutting and keep the best later take. Times are seconds. If none, return an empty array.",
    transcript,
  );
  const duration = words.length ? words[words.length - 1].end : 0;
  const retakes = (parsed.retakes || [])
    .filter(
      (item) =>
        Number.isFinite(item.start) &&
        Number.isFinite(item.end) &&
        item.end > item.start &&
        item.start >= 0 &&
        item.end <= duration + 0.5,
    )
    .map((item) => ({
      start: item.start,
      end: item.end,
      confidence: Math.min(1, Math.max(0, Number(item.confidence || 0.7))),
      label: item.label || "Retake",
    }));

  return { provider: "Grok Bot", mode: "live", retakes };
}

export async function detectRetakes(words: Word[]): Promise<RetakeResult> {
  if (grokConfig()) {
    try {
      return await detectRetakesGrok(words);
    } catch {
      return {
        provider: "rule-based-retake",
        mode: "fallback",
        retakes: detectRetakesRuleBased(words),
      };
    }
  }
  return {
    provider: "rule-based-retake",
    mode: "fallback",
    retakes: detectRetakesRuleBased(words),
  };
}
