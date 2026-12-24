import type { SellerOffer, VersionPlan } from "./types";

function cleanLine(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

export function spokenLines(transcript: string): { first: string; last: string } {
  const parts = transcript
    .split(/(?<=[.!?])\s+/)
    .map(cleanLine)
    .filter(Boolean);
  if (parts.length === 0) {
    const fallback = cleanLine(transcript) || "Your recording";
    return { first: fallback, last: fallback };
  }
  return { first: parts[0], last: parts[parts.length - 1] };
}

export function planThreeVersions(
  transcript: string,
  offer: SellerOffer,
): VersionPlan[] {
  const lines = spokenLines(transcript);
  const product = cleanLine(offer.product);
  const price = cleanLine(offer.price);
  const action = cleanLine(offer.action);
  const close = [price, action].filter(Boolean).join(". ");

  return [
    {
      index: 1,
      label: "Opens with what you said",
      opening: lines.first,
      ending: lines.last,
      openingCard: null,
      closingCard: null,
    },
    {
      index: 2,
      label: "Opens with what you sell",
      opening: product,
      ending: lines.last,
      openingCard: product,
      closingCard: null,
    },
    {
      index: 3,
      label: "Ends with the price and what to do",
      opening: lines.first,
      ending: close,
      openingCard: null,
      closingCard: close,
    },
  ];
}

export function versionsDiffer(plans: VersionPlan[]): boolean {
  if (plans.length !== 3) return false;
  for (let i = 0; i < plans.length; i += 1) {
    for (let j = i + 1; j < plans.length; j += 1) {
      const left = plans[i];
      const right = plans[j];
      const sameOpen = left.opening === right.opening && left.openingCard === right.openingCard;
      const sameEnd = left.ending === right.ending && left.closingCard === right.closingCard;
      if (sameOpen && sameEnd) return false;
    }
  }
  return true;
}
