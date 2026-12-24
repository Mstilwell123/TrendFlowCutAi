export const PLATFORMS = [
  "tiktok",
  "youtube",
  "instagram",
  "facebook",
  "linkedin",
  "x",
] as const;

export type Platform = (typeof PLATFORMS)[number];

export type SellerOffer = {
  product: string;
  price: string;
  action: string;
};

export type DemoMarker = {
  start: number;
  end: number;
};

export type VersionPlan = {
  index: 1 | 2 | 3;
  label: string;
  opening: string;
  ending: string;
  openingCard: string | null;
  closingCard: string | null;
};

export type PostDraft = {
  platform: Platform;
  title: string;
  body: string;
  source: "grok-bot" | "template-fallback";
};

export type PlatformLimit = {
  platform: Platform;
  label: string;
  body: number;
  title?: number;
};

export const PLATFORM_LIMITS: Record<Platform, PlatformLimit> = {
  tiktok: { platform: "tiktok", label: "TikTok", body: 2200 },
  youtube: { platform: "youtube", label: "YouTube", body: 5000, title: 100 },
  instagram: { platform: "instagram", label: "Instagram", body: 2200 },
  facebook: { platform: "facebook", label: "Facebook", body: 63206 },
  linkedin: { platform: "linkedin", label: "LinkedIn", body: 3000 },
  x: { platform: "x", label: "X", body: 280 },
};
