import { draftUsesOnlyGivenFacts } from "./facts";
import {
  PLATFORM_LIMITS,
  PLATFORMS,
  type Platform,
  type PostDraft,
  type SellerOffer,
} from "./types";
import { spokenLines } from "./versions";

function clip(text: string, limit: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= limit) return clean;
  const sliced = clean.slice(0, Math.max(0, limit - 1)).trimEnd();
  return `${sliced}…`;
}

function quoteFromSpeech(transcript: string, limit: number): string {
  const line = spokenLines(transcript).first;
  return clip(line, limit);
}

function fitBody(parts: string[], limit: number): string {
  const kept: string[] = [];
  for (const part of parts) {
    const next = [...kept, part].filter(Boolean).join("\n\n");
    if (next.length <= limit) {
      kept.push(part);
      continue;
    }
    const room = limit - kept.join("\n\n").length - (kept.length ? 2 : 0);
    if (room > 12) kept.push(clip(part, room));
    break;
  }
  return kept.filter(Boolean).join("\n\n");
}

export function templateDrafts(
  offer: SellerOffer,
  transcript: string,
): PostDraft[] {
  const product = offer.product.trim();
  const price = offer.price.trim();
  const action = offer.action.trim();
  const quote = quoteFromSpeech(transcript, 160);

  const drafts: Record<Platform, { title: string; body: string }> = {
    tiktok: {
      title: "",
      body: fitBody([product, quote, price, action], PLATFORM_LIMITS.tiktok.body),
    },
    youtube: {
      title: clip(product, PLATFORM_LIMITS.youtube.title || 100),
      body: fitBody(
        [quote, product, price, action],
        PLATFORM_LIMITS.youtube.body,
      ),
    },
    instagram: {
      title: "",
      body: fitBody([quote, product, price, action], PLATFORM_LIMITS.instagram.body),
    },
    facebook: {
      title: "",
      body: fitBody([product, quote, price, action], PLATFORM_LIMITS.facebook.body),
    },
    linkedin: {
      title: "",
      body: fitBody(
        [product, quote, `Price: ${price}`, action],
        PLATFORM_LIMITS.linkedin.body,
      ),
    },
    x: {
      title: "",
      body: fitBody([product, price, action], PLATFORM_LIMITS.x.body),
    },
  };

  return PLATFORMS.map((platform) => ({
    platform,
    title: drafts[platform].title,
    body: drafts[platform].body,
    source: "template-fallback" as const,
  }));
}

export function draftsFitLimits(drafts: PostDraft[]): boolean {
  return drafts.every((draft) => {
    const limit = PLATFORM_LIMITS[draft.platform];
    if (draft.body.length > limit.body) return false;
    if (limit.title && draft.title.length > limit.title) return false;
    return true;
  });
}

export function draftsStayWithinGivenFacts(
  drafts: PostDraft[],
  offer: SellerOffer,
  transcript: string,
): boolean {
  return drafts.every((draft) =>
    draftUsesOnlyGivenFacts(`${draft.title}\n${draft.body}`, offer, transcript),
  );
}

export function acceptDrafts(
  drafts: PostDraft[],
  offer: SellerOffer,
  transcript: string,
): PostDraft[] | null {
  if (drafts.length !== PLATFORMS.length) return null;
  if (!draftsFitLimits(drafts)) return null;
  if (!draftsStayWithinGivenFacts(drafts, offer, transcript)) return null;
  const platforms = new Set(drafts.map((draft) => draft.platform));
  if (PLATFORMS.some((platform) => !platforms.has(platform))) return null;
  return drafts;
}
