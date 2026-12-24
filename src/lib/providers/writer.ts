import { acceptDrafts, templateDrafts } from "../seller/drafts";
import {
  PLATFORMS,
  type PostDraft,
  type SellerOffer,
} from "../seller/types";
import { grokConfig, grokJson } from "./grok";

export type WriteResult = {
  provider: string;
  mode: "live" | "fallback";
  drafts: PostDraft[];
};

export async function writePostDrafts(
  offer: SellerOffer,
  transcript: string,
): Promise<WriteResult> {
  const fallback = templateDrafts(offer, transcript);
  if (!grokConfig()) {
    return {
      provider: "Template fallback",
      mode: "fallback",
      drafts: fallback,
    };
  }

  try {
    const parsed = await grokJson<{
      drafts?: { platform?: string; title?: string; body?: string }[];
    }>(
      [
        "You write social post drafts for TrendFlow.ai.",
        "Use only the seller's product, price, buyer action, and words they actually said.",
        "Never invent a price, claim, review, discount, or result.",
        "Return JSON {\"drafts\":[{\"platform\":\"tiktok|youtube|instagram|facebook|linkedin|x\",\"title\":\"\",\"body\":\"\"}]}",
        "Make a different draft for each of the six platforms.",
        "Stay inside these limits: TikTok 2200, YouTube title 100 and description 5000, Instagram 2200, Facebook 63206, LinkedIn 3000, X 280.",
      ].join(" "),
      JSON.stringify({
        product: offer.product,
        price: offer.price,
        action: offer.action,
        transcript,
      }),
    );

    const drafts: PostDraft[] = (parsed.drafts || [])
      .filter((draft) => PLATFORMS.includes(draft.platform as PostDraft["platform"]))
      .map((draft) => ({
        platform: draft.platform as PostDraft["platform"],
        title: String(draft.title || ""),
        body: String(draft.body || ""),
        source: "grok-bot" as const,
      }));

    const accepted = acceptDrafts(drafts, offer, transcript);
    if (!accepted) {
      return {
        provider: "Template fallback",
        mode: "fallback",
        drafts: fallback,
      };
    }
    return { provider: "Grok Bot", mode: "live", drafts: accepted };
  } catch {
    return {
      provider: "Template fallback",
      mode: "fallback",
      drafts: fallback,
    };
  }
}
