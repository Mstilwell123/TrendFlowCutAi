import { detectRetakesRuleBased } from "../edit/retakes";
import type { RetakeSpan, Word } from "../edit/types";

export type RetakeResult = {
  provider: string;
  mode: "live" | "fallback";
  retakes: RetakeSpan[];
};

function llmConfig(): { url: string; key: string; model: string; provider: string } | null {
  if (process.env.XAI_API_KEY) {
    return {
      url: "https://api.x.ai/v1/chat/completions",
      key: process.env.XAI_API_KEY,
      model: process.env.XAI_MODEL || "grok-4-1-fast-non-reasoning",
      provider: "Grok Bot",
    };
  }
  if (process.env.OPENAI_API_KEY) {
    return {
      url: "https://api.openai.com/v1/chat/completions",
      key: process.env.OPENAI_API_KEY,
      model: process.env.OPENAI_MODEL || "gpt-4o-mini",
      provider: "openai-llm",
    };
  }
  if (process.env.GROQ_API_KEY) {
    return {
      url: "https://api.groq.com/openai/v1/chat/completions",
      key: process.env.GROQ_API_KEY,
      model: process.env.GROQ_MODEL || "llama-3.1-8b-instant",
      provider: "groq-llm",
    };
  }
  return null;
}

async function detectRetakesLlm(words: Word[]): Promise<RetakeResult> {
  const llm = llmConfig();
  if (!llm) throw new Error("No LLM key configured");

  const transcript = words
    .map((word) => `${word.start.toFixed(2)}-${word.end.toFixed(2)} ${word.text}`)
    .join("\n");

  const response = await fetch(llm.url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${llm.key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: llm.model,
      temperature: 0,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content:
            "You find retakes in a talking-head transcript. Return JSON {\"retakes\":[{\"start\":number,\"end\":number,\"confidence\":number,\"label\":string}]}. Mark earlier false starts or repeated lines for cutting and keep the best later take. Times are seconds. If none, return an empty array.",
        },
        { role: "user", content: transcript },
      ],
    }),
  });
  if (!response.ok) {
    throw new Error(`LLM retake pass failed: ${response.status}`);
  }
  const payload = (await response.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const content = payload.choices?.[0]?.message?.content || "{\"retakes\":[]}";
  const parsed = JSON.parse(content) as { retakes?: RetakeSpan[] };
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

  return { provider: llm.provider, mode: "live", retakes };
}

export async function detectRetakes(words: Word[]): Promise<RetakeResult> {
  if (llmConfig()) {
    try {
      return await detectRetakesLlm(words);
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
