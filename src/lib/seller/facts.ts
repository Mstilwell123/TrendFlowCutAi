import type { SellerOffer } from "./types";

const CLAIM_PATTERNS = [
  /\b\d+(?:\.\d+)?\s*%/g,
  /\$\s*\d+(?:\.\d+)?/g,
  /\b\d+(?:\.\d+)?\s*(?:dollars|usd)\b/gi,
  /\b(?:discount|sale|review|rated|guarantee|guaranteed|best[- ]?seller|sold out|free shipping|limited time)\b/gi,
];

export function allowedCorpus(offer: SellerOffer, transcript: string): string {
  return [offer.product, offer.price, offer.action, transcript]
    .map((part) => part.trim())
    .filter(Boolean)
    .join("\n");
}

function normalize(text: string): string {
  return text.toLowerCase().replace(/\s+/g, " ").trim();
}

export function factsNotGiven(
  draft: string,
  offer: SellerOffer,
  transcript: string,
): string[] {
  const allowed = normalize(allowedCorpus(offer, transcript));
  const found = new Set<string>();

  for (const pattern of CLAIM_PATTERNS) {
    const matches = draft.match(pattern) || [];
    for (const match of matches) {
      if (!allowed.includes(normalize(match))) found.add(match);
    }
  }

  const price = offer.price.trim();
  if (price) {
    const priceDigits = price.replace(/[^0-9.]/g, "");
    const draftMoney = draft.match(/\$\s*\d+(?:\.\d+)?|\b\d+(?:\.\d+)?\s*(?:dollars|usd)\b/gi) || [];
    for (const match of draftMoney) {
      const digits = match.replace(/[^0-9.]/g, "");
      if (digits && priceDigits && digits !== priceDigits && !allowed.includes(normalize(match))) {
        found.add(match);
      }
    }
  }

  return [...found];
}

export function draftUsesOnlyGivenFacts(
  draft: string,
  offer: SellerOffer,
  transcript: string,
): boolean {
  return factsNotGiven(draft, offer, transcript).length === 0;
}
