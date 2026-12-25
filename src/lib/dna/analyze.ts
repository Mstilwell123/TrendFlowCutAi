import { grokConfig, grokJson } from "../providers/grok";
import {
  buildDnaSnapshot,
  fallbackFindings,
  fallbackRecap,
  fallbackSuggestions,
  platformBaselines,
  postsWithMetrics,
} from "./engine";
import { listDnaPosts, replaceDnaFindings } from "./store";
import type { DnaFinding, DnaRecap, DnaSnapshot, DnaSuggestion } from "./types";

export async function analyzeDna(): Promise<DnaSnapshot> {
  const posts = listDnaPosts();
  const counted = postsWithMetrics(posts);
  if (counted.length < 3) {
    return buildDnaSnapshot(posts);
  }

  const baselines = platformBaselines(posts);
  let findings: DnaFinding[] = fallbackFindings(posts, baselines);
  let recap: DnaRecap = fallbackRecap(posts, findings);
  let suggestions: DnaSuggestion[] = fallbackSuggestions(findings);

  if (grokConfig()) {
    try {
      const parsed = await grokJson<{
        findings?: { postId?: string; whatDiffered?: string; suggestion?: string }[];
        recap?: string;
        suggestions?: string[];
        bestPostIds?: string[];
      }>(
        [
          "You study a seller's own posted videos.",
          "Use only the metrics provided. Never invent views, sales, or rankings.",
          "If a metric is missing, treat it as missing.",
          "Return JSON {\"findings\":[{\"postId\":\"\",\"whatDiffered\":\"\",\"suggestion\":\"\"}],\"recap\":\"\",\"suggestions\":[\"\"],\"bestPostIds\":[\"\"]}.",
          "Give one or two plain-word suggestions for the next video.",
        ].join(" "),
        JSON.stringify({ posts, baselines }),
      );
      const known = new Set(posts.map((post) => post.id));
      const nextFindings = (parsed.findings || [])
        .filter((item) => item.postId && known.has(item.postId) && item.suggestion)
        .map((item) => ({
          postId: String(item.postId),
          whatDiffered: String(item.whatDiffered || ""),
          suggestion: String(item.suggestion),
        }));
      if (nextFindings.length > 0) findings = nextFindings;
      if (parsed.recap && parsed.recap.trim()) {
        recap = {
          summary: parsed.recap.trim(),
          bestPostIds: (parsed.bestPostIds || []).filter((id) => known.has(id)),
          source: "grok-bot",
        };
      }
      const nextSuggestions = (parsed.suggestions || [])
        .map((text) => String(text).trim())
        .filter(Boolean)
        .slice(0, 2)
        .map((text, index) => ({
          id: `grok-${index + 1}`,
          text,
          source: "grok-bot" as const,
        }));
      if (nextSuggestions.length > 0) suggestions = nextSuggestions;
    } catch {
      // Keep the deterministic fallback when Grok Bot is unavailable.
    }
  }

  replaceDnaFindings(findings);
  return buildDnaSnapshot(posts, { recap, suggestions, findings });
}
